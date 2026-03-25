"""
ForTheMatPlot Backend - Main Application
Runs WhatsApp message service with language translation
"""

import os
import logging
from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse
import uvicorn
from dotenv import load_dotenv

from services.whatsapp_service import (
    process_whatsapp_message,
    handle_whatsapp_webhook,
    message_logs
)

load_dotenv()

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

# Create FastAPI app
app = FastAPI(
    title="ForTheMatPlot Backend",
    description="WhatsApp Message Service with Language Translation",
    version="1.0.0"
)


# ============================================================================
# HEALTH & STATUS ENDPOINTS
# ============================================================================

@app.get("/")
async def root():
    """Root endpoint - API status"""
    return {
        "service": "ForTheMatPlot Backend",
        "status": "running",
        "version": "1.0.0",
        "services": {
            "whatsapp": {
                "webhook": "/webhooks/whatsapp",
                "messages": "/whatsapp/messages",
                "docs": "/docs"
            }
        }
    }


@app.get("/health")
async def health_check():
    """Health check endpoint"""
    return {
        "status": "healthy",
        "service": "ForTheMatPlot Backend",
        "messages_processed": len(message_logs)
    }


# ============================================================================
# WHATSAPP SERVICE ENDPOINTS
# ============================================================================

@app.post("/webhooks/whatsapp")
async def whatsapp_webhook(request: Request):
    """
    WhatsApp webhook endpoint
    Receives messages from Twilio and translates them to English

    Twilio sends:
    - From: Sender's WhatsApp number
    - To: Your WhatsApp number
    - Body: Message text
    """
    return await handle_whatsapp_webhook(request)


@app.get("/whatsapp/messages")
async def get_whatsapp_messages():
    """Get all processed WhatsApp messages"""
    return {
        "total": len(message_logs),
        "messages": message_logs
    }


@app.post("/whatsapp/test")
async def test_whatsapp_message(request: Request):
    """
    Test endpoint to process a WhatsApp message without Twilio

    Request body:
    {
        "phone": "+919876543210",
        "message": "नमस्ते, मुझे मदद चाहिए"
    }
    """
    try:
        body = await request.json()
        phone = body.get("phone", "+919876543210")
        message = body.get("message", "")

        if not message:
            return JSONResponse(
                status_code=400,
                content={"error": "Message field required"}
            )

        result = process_whatsapp_message(phone, message)

        return {
            "status": "success",
            "result": result
        }

    except Exception as e:
        logger.error(f"Error in test endpoint: {str(e)}")
        return JSONResponse(
            status_code=400,
            content={"error": str(e)}
        )


@app.get("/whatsapp/messages/clear")
async def clear_whatsapp_messages():
    """Clear all message logs"""
    global message_logs
    count = len(message_logs)
    message_logs.clear()
    return {
        "status": "cleared",
        "messages_deleted": count
    }


# ============================================================================
# ERROR HANDLERS
# ============================================================================

@app.exception_handler(Exception)
async def general_exception_handler(_request: Request, exc: Exception):
    """Global exception handler"""
    logger.error(f"Unhandled exception: {str(exc)}")
    return JSONResponse(
        status_code=500,
        content={
            "error": "Internal server error",
            "detail": str(exc)
        }
    )


# ============================================================================
# STARTUP/SHUTDOWN
# ============================================================================

@app.on_event("startup")
async def startup_event():
    """Run on application startup"""
    logger.info("="*70)
    logger.info("ForTheMatPlot Backend Starting")
    logger.info("="*70)
    logger.info("WhatsApp Service Endpoints:")
    logger.info("  POST   /webhooks/whatsapp    - Twilio webhook")
    logger.info("  GET    /whatsapp/messages    - View all messages")
    logger.info("  POST   /whatsapp/test        - Test message translation")
    logger.info("  GET    /whatsapp/messages/clear - Clear logs")
    logger.info("="*70)


@app.on_event("shutdown")
async def shutdown_event():
    """Run on application shutdown"""
    logger.info("ForTheMatPlot Backend Shutting Down")


# ============================================================================
# MAIN ENTRY POINT
# ============================================================================

if __name__ == "__main__":
    # Get configuration from environment or use defaults
    host = os.getenv("HOST", "0.0.0.0")
    port = int(os.getenv("PORT", "8000"))
    reload = os.getenv("RELOAD", "False").lower() == "true"

    logger.info(f"Starting server on {host}:{port}")

    # Run the application
    uvicorn.run(
        "main:app",
        host=host,
        port=port,
        reload=reload,
        log_level="info"
    )
