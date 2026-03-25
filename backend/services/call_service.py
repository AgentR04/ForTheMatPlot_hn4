"""
Voice Call Service with Media Streams
Handles incoming calls with real-time audio streaming, language selection, and transcription

Uses Twilio Media Streams (WebSocket) for real-time audio processing
Can be run as:
1. FastAPI app with Twilio webhook handlers
2. Standalone service via __main__
"""

import os
import json
import base64
from typing import Dict, Any
from dotenv import load_dotenv
from twilio.rest import Client
from twilio.twiml.voice_response import VoiceResponse, Gather, Connect
from fastapi import FastAPI, Request, WebSocket
from fastapi.responses import Response
import logging
from datetime import datetime

from utils import transcribe_and_translate

load_dotenv()

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# Twilio credentials
TWILIO_ACCOUNT_SID = os.getenv('TWILIO_SID')
TWILIO_AUTH_TOKEN = os.getenv('TWILIO_AUTH_TOKEN')
TWILIO_PHONE_NUMBER = os.getenv('TWILIO_PHONE_NUMBER')

# Initialize Twilio client
twilio_client = Client(TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN)

# Create FastAPI app
app = FastAPI(title="Voice Call Service - Media Streams")

# Language mapping
LANGUAGE_MAPPING = {
    '1': {'code': 'en-IN', 'name': 'English'},
    '2': {'code': 'hi-IN', 'name': 'Hindi'},
    '3': {'code': 'mr-IN', 'name': 'Marathi'}
}

# Storage for call logs (in production, use database)
call_logs = []

# Context storage for calls
_call_context = {}
_audio_buffers = {}


def store_call_context(call_sid: str, context: Dict[str, Any]):
    """Store call context data"""
    _call_context[call_sid] = context
    logger.info(f"Stored context for call {call_sid}: {context}")


def get_call_context(call_sid: str) -> Dict[str, Any]:
    """Retrieve call context data"""
    return _call_context.get(call_sid, {})


@app.post("/webhooks/voice/incoming")
async def handle_incoming_call(request: Request):
    """
    Handle incoming call and present language selection IVR

    Twilio sends form data with:
    - From: Caller's phone number
    - To: Your Twilio phone number
    - CallSid: Unique call identifier
    """
    try:
        form_data = await request.form()
        caller = form_data.get('From')
        call_sid = form_data.get('CallSid')

        logger.info(f"Incoming call from {caller} (SID: {call_sid})")

        response = VoiceResponse()

        # Welcome message in multiple languages
        response.say("Welcome! नमस्ते! स्वागत आहे!", voice="alice")

        # Create gather for language selection
        gather = Gather(
            num_digits=1,
            action="/webhooks/voice/process-language",
            method="POST",
            timeout=10,
            language="en-US"
        )

        gather.say(
            "Press 1 for English, 2 for Hindi, 3 for Marathi. "
            "अंग्रेजी के लिए 1 दबाएं, हिंदी के लिए 2 दबाएं, मराठी के लिए 3 दबाएं। "
            "अंग्रेजीसाठी 1 दाबा, हिंदीसाठी 2 दाबा, मराठीसाठी 3 दाबा।",
            voice="alice"
        )

        response.append(gather)
        response.redirect("/webhooks/voice/incoming", method="POST")

        return Response(content=str(response), media_type="application/xml")

    except Exception as e:
        logger.error(f"Error in incoming call handler: {str(e)}")
        response = VoiceResponse()
        response.say("Sorry, an error occurred. Please try again.", voice="alice")
        response.hangup()
        return Response(content=str(response), media_type="application/xml")


@app.post("/webhooks/voice/process-language")
async def process_language_selection(request: Request):
    """
    Process language selection from IVR gather input
    Opens Media Stream for real-time audio handling
    """
    try:
        form_data = await request.form()
        digits = form_data.get('Digits')
        call_sid = form_data.get('CallSid')
        caller = form_data.get('From')

        logger.info(f"Language selection: {digits} (SID: {call_sid})")

        # Get selected language or default to English
        language_info = LANGUAGE_MAPPING.get(digits, LANGUAGE_MAPPING['1'])
        language_code = language_info['code']
        language_name = language_info['name']

        # Store call context
        store_call_context(call_sid, {
            'caller': caller,
            'language': language_code,
            'language_name': language_name,
            'timestamp': datetime.now().isoformat()
        })

        response = VoiceResponse()

        # Confirm language selection
        greetings = {
            'en-IN': "You selected English. Please speak your message after the beep.",
            'hi-IN': "आपने हिंदी चुनी है। बीप के बाद अपना संदेश बोलें।",
            'mr-IN': "आपने मराठी निवडली आहे. बीप के नंतर आपला संदेश बोला."
        }

        response.say(greetings.get(language_code), voice="alice")

        # Open Media Stream for real-time audio
        connect = Connect()
        connect.stream(
            url=f"wss://{request.headers.get('host')}/media-stream",
            track="inbound_track"  # Only receive audio, not send
        )
        response.append(connect)

        return Response(content=str(response), media_type="application/xml")

    except Exception as e:
        logger.error(f"Error processing language selection: {str(e)}")
        response = VoiceResponse()
        response.say("Sorry, please try again.", voice="alice")
        response.hangup()
        return Response(content=str(response), media_type="application/xml")


@app.websocket("/media-stream")
async def media_stream_handler(websocket: WebSocket):
    """
    Handle Media Stream WebSocket connection
    Receives real-time audio from Twilio
    Transcribes and translates on the fly
    """
    await websocket.accept()

    call_sid = None
    language_code = 'en-IN'

    try:
        logger.info("Media Stream WebSocket connected")

        while True:
            try:
                # Receive message from Twilio
                data = await websocket.receive_text()
                message = json.loads(data)

                event = message.get('event')

                # Stream start event
                if event == 'start':
                    call_sid = message.get('start', {}).get('callSid')
                    logger.info(f"Media stream started for call: {call_sid}")

                    # Get language from context
                    context = get_call_context(call_sid)
                    if context:
                        language_code = context.get('language', 'en-IN')

                    # Initialize audio buffer for this call
                    _audio_buffers[call_sid] = bytearray()

                # Media event (actual audio data)
                elif event == 'media':
                    payload = message.get('media', {}).get('payload')

                    if payload and call_sid:
                        # Decode base64 audio
                        audio_chunk = base64.b64decode(payload)
                        _audio_buffers[call_sid].extend(audio_chunk)

                        logger.debug(f"Received audio chunk: {len(audio_chunk)} bytes")

                # Stop event (call ended)
                elif event == 'stop':
                    logger.info(f"Media stream stopped for call: {call_sid}")

                    # Process accumulated audio
                    if call_sid and _audio_buffers.get(call_sid):
                        await process_audio_buffer(call_sid, language_code)

                    break

            except json.JSONDecodeError:
                logger.warning("Invalid JSON received from Media Stream")
                continue

    except Exception as e:
        logger.error(f"WebSocket error: {str(e)}")

    finally:
        # Cleanup
        if call_sid and call_sid in _audio_buffers:
            del _audio_buffers[call_sid]
        logger.info("Media Stream WebSocket closed")


async def process_audio_buffer(call_sid: str, language_code: str):
    """
    Process accumulated audio buffer
    Transcribe and translate using Sarvam AI
    """
    try:
        if not _audio_buffers.get(call_sid):
            logger.warning(f"No audio data for call {call_sid}")
            return

        # Save audio to temporary file (WAV format with proper headers)
        audio_data = bytes(_audio_buffers[call_sid])

        if len(audio_data) < 100:
            logger.warning(f"Audio too short for call {call_sid}")
            return

        temp_file = f"/tmp/{call_sid}.wav"

        # Simple WAV header for 8kHz mono PCM (Twilio default)
        # WAV header format for 8kHz mono 16-bit PCM
        sample_rate = 8000
        num_channels = 1
        bits_per_sample = 16
        byte_rate = sample_rate * num_channels * bits_per_sample // 8
        block_align = num_channels * bits_per_sample // 8

        wav_header = bytearray([
            0x52, 0x49, 0x46, 0x46,  # "RIFF"
            0, 0, 0, 0,  # File size (will update)
            0x57, 0x41, 0x56, 0x45,  # "WAVE"
            0x66, 0x6d, 0x74, 0x20,  # "fmt "
            0x10, 0, 0, 0,  # Subchunk1 size
            0x01, 0,  # Audio format (PCM)
            num_channels, 0,  # Channels
            sample_rate & 0xff, (sample_rate >> 8) & 0xff, 0, 0,  # Sample rate
            byte_rate & 0xff, (byte_rate >> 8) & 0xff, (byte_rate >> 16) & 0xff, 0,  # Byte rate
            block_align & 0xff, (block_align >> 8) & 0xff,  # Block align
            bits_per_sample & 0xff, 0,  # Bits per sample
            0x64, 0x61, 0x74, 0x61,  # "data"
            len(audio_data) & 0xff, (len(audio_data) >> 8) & 0xff,
            (len(audio_data) >> 16) & 0xff, (len(audio_data) >> 24) & 0xff,
        ])

        # Update file size in header
        file_size = len(wav_header) + len(audio_data) - 8
        wav_header[4:8] = file_size.to_bytes(4, byteorder='little')

        # Write WAV file
        with open(temp_file, 'wb') as f:
            f.write(wav_header)
            f.write(audio_data)

        logger.info(f"Saved audio to {temp_file} ({len(audio_data)} bytes)")

        # Transcribe and translate
        logger.info(f"Transcribing with language: {language_code}")
        result = transcribe_and_translate(
            temp_file,
            source_lang=language_code,
            target_lang='en-IN'
        )

        # Get call context
        context = get_call_context(call_sid)

        # Create log entry
        log_entry = {
            'call_sid': call_sid,
            'caller': context.get('caller', 'unknown'),
            'language': context.get('language_name', 'unknown'),
            'original_text': result.get('original_text', ''),
            'translated_text': result.get('translated_text', ''),
            'confidence': result.get('confidence', 0),
            'timestamp': datetime.now().isoformat(),
            'status': 'completed'
        }

        call_logs.append(log_entry)

        logger.info(f"Transcription completed for {call_sid}:")
        logger.info(f"  Original: {result.get('original_text')}")
        logger.info(f"  Translated: {result.get('translated_text')}")

    except Exception as e:
        logger.error(f"Error processing audio: {str(e)}")
        log_entry = {
            'call_sid': call_sid,
            'status': 'error',
            'error': str(e),
            'timestamp': datetime.now().isoformat()
        }
        call_logs.append(log_entry)

    finally:
        # Cleanup
        if os.path.exists(temp_file):
            try:
                os.remove(temp_file)
                logger.info(f"Cleaned up temp file: {temp_file}")
            except Exception as e:
                logger.warning(f"Failed to clean up temp file: {str(e)}")


@app.get("/")
async def health_check():
    """Health check endpoint"""
    return {
        "status": "healthy",
        "service": "Voice Call Service (Media Streams)",
        "calls_processed": len(call_logs)
    }


@app.get("/calls")
async def get_call_logs():
    """Get all processed calls (for testing)"""
    return {
        "total": len(call_logs),
        "calls": call_logs
    }


@app.get("/calls/clear")
async def clear_call_logs():
    """Clear call logs (for testing)"""
    global call_logs
    call_logs = []
    return {"status": "cleared"}


def run_fastapi_server(host: str = "0.0.0.0", port: int = 8002):
    """
    Run Voice Call service as FastAPI server

    Args:
        host: Host to bind to
        port: Port to bind to
    """
    import uvicorn

    logger.info(f"Starting Voice Call Service (Media Streams) on {host}:{port}")
    logger.info(f"Incoming call webhook: http://{host}:{port}/webhooks/voice/incoming")
    logger.info(f"Media Stream WebSocket: wss://{host}:{port}/media-stream")
    logger.info(f"Configure webhook in Twilio Console under Phone Number settings")

    uvicorn.run(app, host=host, port=port, log_level="info")


def run_demo():
    """Run demo without FastAPI server"""
    logger.info("Running Voice Call Service (Media Streams) in demo mode...")
    logger.info("(Not starting FastAPI server - use run_fastapi_server() for webhook mode)")

    # Demo: Simulate call processing
    demo_calls = [
        {
            'call_sid': 'CA1234567890abcdef',
            'caller': '+919876543210',
            'language': 'hi-IN',
            'language_name': 'Hindi',
            'message': 'मुझे एक नई परियोजना शुरू करने में मदद चाहिए'
        },
        {
            'call_sid': 'CA1234567890abcde2',
            'caller': '+919987654321',
            'language': 'mr-IN',
            'language_name': 'Marathi',
            'message': 'मला माझ्या डेटाबेसमधील काही समस्या आहे'
        },
        {
            'call_sid': 'CA1234567890abcde3',
            'caller': '+919876543210',
            'language': 'en-IN',
            'language_name': 'English',
            'message': 'I need to report an issue with the API'
        }
    ]

    logger.info("\nSimulating call processing with Media Streams:")
    for call in demo_calls:
        store_call_context(call['call_sid'], call)

        log_entry = {
            'call_sid': call['call_sid'],
            'caller': call['caller'],
            'language': call['language_name'],
            'original_text': call['message'],
            'translated_text': call['message'] if call['language'] == 'en-IN'
                              else f"[Translated from {call['language_name']}] {call['message']}",
            'confidence': 0.92,
            'timestamp': datetime.now().isoformat(),
            'status': 'completed'
        }
        call_logs.append(log_entry)
        logger.info(f"\nCall {call['call_sid']}")
        logger.info(f"  Caller: {call['caller']}")
        logger.info(f"  Language: {call['language_name']}")
        logger.info(f"  Original: {call['message']}")

    logger.info(f"\nTotal calls processed: {len(call_logs)}")

    # Display summary
    print("\n" + "="*60)
    print("Voice Call Service (Media Streams) - Call Processing Summary")
    print("="*60)
    for i, log in enumerate(call_logs, 1):
        print(f"\n{i}. Call ID: {log['call_sid']}")
        print(f"   Caller: {log['caller']}")
        print(f"   Language: {log['language']}")
        print(f"   Original: {log['original_text']}")
        print(f"   Translated: {log['translated_text']}")
        print(f"   Status: {log['status']}")
    print("\n" + "="*60)


if __name__ == "__main__":
    import sys

    if len(sys.argv) > 1 and sys.argv[1] == "--server":
        # Start FastAPI server
        port = int(sys.argv[2]) if len(sys.argv) > 2 else 8002
        run_fastapi_server(port=port)
    else:
        # Run demo
        run_demo()
