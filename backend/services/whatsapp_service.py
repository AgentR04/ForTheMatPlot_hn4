"""
WhatsApp Message Service
Receives WhatsApp messages, translates to English, and processes them

Can be run as:
1. FastAPI app with webhook handlers
2. Standalone service via __main__
"""

import os
from typing import Dict, Any
from dotenv import load_dotenv
from twilio.rest import Client
from twilio.twiml.messaging_response import MessagingResponse
from fastapi import FastAPI, Request
import logging

from utils import translate_text, detect_language

load_dotenv()

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# Twilio credentials
TWILIO_ACCOUNT_SID = os.getenv('TWILIO_SID')
TWILIO_AUTH_TOKEN = os.getenv('TWILIO_AUTH_TOKEN')
TWILIO_WHATSAPP_NUMBER = os.getenv('TWILIO_WHATSAPP_NUMBER')

# Initialize Twilio client
twilio_client = Client(TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN)

# Create FastAPI app
app = FastAPI(title="WhatsApp Service")

# Storage for messages (in production, use database)
message_logs = []


def process_whatsapp_message(sender: str, message_body: str) -> Dict[str, Any]:
    """
    Process incoming WhatsApp message and translate to English

    Args:
        sender: Sender's WhatsApp number
        message_body: Original message text

    Returns:
        Dict with original message, translated text, detected language
    """
    try:
        logger.info(f"Processing message from {sender}: {message_body}")

        # Detect language
        detected_lang = detect_language(message_body)
        logger.info(f"Detected language: {detected_lang}")

        # If already English, skip translation
        if detected_lang == 'en-IN' or detected_lang == 'unknown':
            return {
                'sender': sender,
                'original_text': message_body,
                'translated_text': message_body,
                'source_language': detected_lang,
                'status': 'processed'
            }

        # Translate to English
        translation_result = translate_text(
            text=message_body,
            source_lang=detected_lang,
            target_lang='en-IN',
            mode='formal'
        )

        translated_text = translation_result.get('translated_text', message_body)

        result = {
            'sender': sender,
            'original_text': message_body,
            'translated_text': translated_text,
            'source_language': detected_lang,
            'status': 'translated'
        }

        logger.info(f"Translation result: {result}")
        return result

    except Exception as e:
        logger.error(f"Error processing message: {str(e)}")
        return {
            'sender': sender,
            'original_text': message_body,
            'translated_text': message_body,
            'source_language': 'error',
            'error': str(e),
            'status': 'error'
        }


def send_whatsapp_reply(to_number: str, message_body: str) -> str:
    """
    Send WhatsApp reply message

    Args:
        to_number: Recipient WhatsApp number (with whatsapp: prefix if needed)
        message_body: Message text to send

    Returns:
        Message SID for tracking
    """
    try:
        # Ensure proper formatting
        if not to_number.startswith('whatsapp:'):
            to_number = f'whatsapp:{to_number}'

        message = twilio_client.messages.create(
            from_=f'whatsapp:{TWILIO_WHATSAPP_NUMBER}',
            to=to_number,
            body=message_body
        )

        logger.info(f"Message sent with SID: {message.sid}")
        return message.sid

    except Exception as e:
        logger.error(f"Error sending WhatsApp message: {str(e)}")
        raise


@app.post("/webhooks/whatsapp")
async def handle_whatsapp_webhook(request: Request):
    """
    Handle incoming WhatsApp messages from Twilio webhook

    Twilio sends form-encoded data with:
    - From: Sender's WhatsApp address (whatsapp:+1234567890)
    - To: Your WhatsApp sandbox number
    - Body: Message text
    - MediaUrl (optional): Media attachment URL
    """
    try:
        form_data = await request.form()
        sender = form_data.get('From')
        incoming_message = form_data.get('Body')
        media_url = form_data.get('MediaUrl')

        logger.info(f"Received message from {sender}: {incoming_message}")

        # Process message translation
        result = process_whatsapp_message(sender, incoming_message)
        message_logs.append(result)

        # Create TwiML response
        response = MessagingResponse()

        # Send acknowledgment with translation
        if result['status'] == 'error':
            reply_text = "Sorry, I encountered an error processing your message. Please try again."
        else:
            translated_text = result['translated_text']
            detected_lang = result['source_language']

            reply_text = (
                "Thank you for your message! 🙏\n\n"
                f"Language: {detected_lang}\n"
                f"English Translation: {translated_text}\n\n"
                "Your message has been recorded and forwarded for processing."
            )

        response.message(reply_text)

        return response.to_xml()

    except Exception as e:
        logger.error(f"Error handling WhatsApp webhook: {str(e)}")
        response = MessagingResponse()
        response.message("Sorry, an error occurred. Please try again.")
        return response.to_xml()


@app.get("/")
async def health_check():
    """Health check endpoint"""
    return {
        "status": "healthy",
        "service": "WhatsApp Message Service",
        "messages_processed": len(message_logs)
    }


@app.get("/messages")
async def get_processed_messages():
    """Get all processed messages (for testing)"""
    return {
        "total": len(message_logs),
        "messages": message_logs
    }


@app.get("/messages/clear")
async def clear_messages():
    """Clear message logs (for testing)"""
    global message_logs
    message_logs = []
    return {"status": "cleared"}


def run_fastapi_server(host: str = "0.0.0.0", port: int = 8001):
    """
    Run WhatsApp service as FastAPI server

    Args:
        host: Host to bind to
        port: Port to bind to
    """
    import uvicorn

    logger.info(f"Starting WhatsApp Service on {host}:{port}")
    logger.info(f"Webhook URL: http://{host}:{port}/webhooks/whatsapp")
    logger.info("Configure this URL in Twilio Console under WhatsApp settings")

    uvicorn.run(app, host=host, port=port, log_level="info")


def run_demo():
    """Run demo without FastAPI server"""
    logger.info("Running WhatsApp Service in demo mode...")
    logger.info("(Not starting FastAPI server - use run_fastapi_server() for webhook mode)")

    # Demo: Process sample messages
    test_messages = [
        ("+919876543210", "नमस्ते, मुझे मदद चाहिए"),
        ("+919876543210", "आपका नाम क्या है?"),
        ("+919987654321", "मला मराठीत बोलायचे आहे"),
        ("+919987654321", "तुम्हाला कसे आहे?"),
    ]

    logger.info("\nProcessing sample messages:")
    for sender, message in test_messages:
        logger.info(f"\nFrom {sender}: {message}")
        result = process_whatsapp_message(sender, message)
        logger.info(f"Translated: {result['translated_text']}")
        logger.info(f"Language: {result['source_language']}")
        message_logs.append(result)

    logger.info(f"\nTotal messages processed: {len(message_logs)}")

    # Display summary
    print("\n" + "="*60)
    print("WhatsApp Service - Message Processing Summary")
    print("="*60)
    for i, msg in enumerate(message_logs, 1):
        print(f"\n{i}. From: {msg['sender']}")
        print(f"   Original: {msg['original_text']}")
        print(f"   Translated: {msg['translated_text']}")
        print(f"   Language: {msg['source_language']}")
    print("\n" + "="*60)


if __name__ == "__main__":
    import sys

    if len(sys.argv) > 1 and sys.argv[1] == "--server":
        # Start FastAPI server
        port = int(sys.argv[2]) if len(sys.argv) > 2 else 8001
        run_fastapi_server(port=port)
    else:
        # Run demo
        run_demo()
