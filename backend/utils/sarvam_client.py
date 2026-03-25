"""
Sarvam AI Client for Speech-to-Text and Translation
Handles transcription and language translation for Indian languages
"""

import requests
import os
from typing import Optional, Dict, Any
from dotenv import load_dotenv

load_dotenv()

SARVAM_API_KEY = os.getenv('SARVAM_API_KEY')
SARVAM_BASE_URL = "https://api.sarvam.ai"

LANGUAGE_CODES = {
    'english': 'en-IN',
    'hindi': 'hi-IN',
    'marathi': 'mr-IN',
    'tamil': 'ta-IN',
    'telugu': 'te-IN',
    'kannada': 'kn-IN',
    'malayalam': 'ml-IN',
    'bengali': 'bn-IN',
    'gujarati': 'gu-IN',
    'punjabi': 'pa-IN',
    'odia': 'or-IN',
}


class SarvamClient:
    """Client for interacting with Sarvam AI APIs"""

    def __init__(self, api_key: str = SARVAM_API_KEY):
        if not api_key:
            raise ValueError("SARVAM_API_KEY environment variable not set")

        self.api_key = api_key
        self.base_url = SARVAM_BASE_URL
        self.headers = {
            'api-subscription-key': api_key,
            'Content-Type': 'application/json'
        }

    def transcribe_audio(
        self,
        audio_file_path: str,
        language: str = "auto",
        mode: str = "transcribe"
    ) -> Dict[str, Any]:
        """
        Transcribe audio file using Sarvam STT API

        Args:
            audio_file_path: Path to audio file (WAV, MP3, AAC, OGG, OPUS, FLAC, MP4, AMR, WMA, WebM, PCM)
            language: Language code ('en-IN', 'hi-IN', 'mr-IN', etc) or 'auto' for detection
            mode: 'transcribe', 'translate', 'transliterate', 'verbatim', or 'codemix'

        Returns:
            Dict with transcript, language_code, confidence, and request_id

        Raises:
            FileNotFoundError: If audio file doesn't exist
            Exception: On API errors
        """
        if not os.path.exists(audio_file_path):
            raise FileNotFoundError(f"Audio file not found: {audio_file_path}")

        try:
            with open(audio_file_path, 'rb') as f:
                files = {'file': f}
                data = {
                    'model': 'saaras:v3',
                    'language_code': language,
                    'mode': mode
                }

                response = requests.post(
                    f"{self.base_url}/speech-to-text",
                    headers=self.headers,
                    files=files,
                    data=data,
                    timeout=60
                )

                if response.status_code == 200:
                    return response.json()
                else:
                    raise Exception(f"STT Error {response.status_code}: {response.text}")
        except requests.exceptions.RequestException as e:
            raise Exception(f"Failed to transcribe audio: {str(e)}")

    def translate_text(
        self,
        text: str,
        source_lang: str,
        target_lang: str = 'en-IN',
        mode: str = "formal"
    ) -> Dict[str, Any]:
        """
        Translate text between languages

        Args:
            text: Text to translate (max 1000-2000 characters)
            source_lang: Source language code ('en-IN', 'hi-IN', 'mr-IN', etc) or 'auto'
            target_lang: Target language code (default: 'en-IN' for English)
            mode: 'formal', 'modern-colloquial', 'classic-colloquial', or 'code-mixed'

        Returns:
            Dict with translated_text, source_language_code, target_language_code, and request_id

        Raises:
            ValueError: If text is too long
            Exception: On API errors
        """
        if len(text) > 2000:
            raise ValueError("Text exceeds maximum length of 2000 characters")

        try:
            payload = {
                'input': text,
                'source_language_code': source_lang,
                'target_language_code': target_lang,
                'model': 'mayura:v1',
                'mode': mode
            }

            response = requests.post(
                f"{self.base_url}/translate",
                headers=self.headers,
                json=payload,
                timeout=30
            )

            if response.status_code == 200:
                return response.json()
            else:
                raise Exception(f"Translation Error {response.status_code}: {response.text}")
        except requests.exceptions.RequestException as e:
            raise Exception(f"Failed to translate text: {str(e)}")

    def transcribe_and_translate(
        self,
        audio_file_path: str,
        source_language: str = "auto",
        target_language: str = "en-IN"
    ) -> Dict[str, Any]:
        """
        Transcribe audio and translate to target language

        Args:
            audio_file_path: Path to audio file
            source_language: Source language code or 'auto' for detection
            target_language: Target language (default: 'en-IN')

        Returns:
            Dict with:
            - original_text: Transcribed text in original language
            - translated_text: Translated text in target language
            - source_language: Detected language code
            - target_language: Target language code
            - confidence: Confidence score
        """
        # Transcribe with translation mode
        transcription = self.transcribe_audio(
            audio_file_path,
            language=source_language,
            mode='translate'
        )

        return {
            'original_text': transcription.get('transcript'),
            'translated_text': transcription.get('translated_text'),
            'source_language': transcription.get('language_code'),
            'target_language': target_language,
            'confidence': transcription.get('confidence'),
            'request_id': transcription.get('request_id')
        }

    def detect_language(self, text: str) -> str:
        """
        Detect language of given text by attempting translation with 'auto' source
        Note: This is a workaround - Sarvam's translate API auto-detects when source is 'auto'

        Args:
            text: Text to detect language for

        Returns:
            Language code detected
        """
        try:
            result = self.translate_text(text, source_lang='auto', target_lang='en-IN')
            return result.get('source_language_code', 'unknown')
        except Exception as e:
            print(f"Language detection failed: {str(e)}")
            return 'unknown'


# Global client instance
_client = None


def get_sarvam_client() -> SarvamClient:
    """Get or create global Sarvam client instance"""
    global _client
    if _client is None:
        _client = SarvamClient()
    return _client


# Convenience functions
def transcribe_audio(audio_file: str, language: str = "auto", mode: str = "transcribe") -> Dict:
    """Transcribe audio file"""
    return get_sarvam_client().transcribe_audio(audio_file, language, mode)


def translate_text(text: str, source_lang: str, target_lang: str = "en-IN", mode: str = "formal") -> Dict:
    """Translate text between languages"""
    return get_sarvam_client().translate_text(text, source_lang, target_lang, mode)


def transcribe_and_translate(audio_file: str, source_lang: str = "auto", target_lang: str = "en-IN") -> Dict:
    """Transcribe audio and translate to target language"""
    return get_sarvam_client().transcribe_and_translate(audio_file, source_lang, target_lang)


def detect_language(text: str) -> str:
    """Detect language of text"""
    return get_sarvam_client().detect_language(text)
