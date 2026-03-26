"""
ForTheMatPlot Backend - Main Application
Combines WhatsApp message service with CIRCULENS traceability system
"""

import os
import logging
from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from contextlib import asynccontextmanager
import uvicorn
from dotenv import load_dotenv

# Import CIRCULENS services
from services.database import PostgresClient
from services import collection, segregation, recycling, trace

# Import WhatsApp service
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

# Global PostgreSQL client for CIRCULENS
postgres_client = None

@asynccontextmanager
async def lifespan(app: FastAPI):
    """Lifespan context manager for startup and shutdown"""
    global postgres_client
    
    # Startup
    logger.info("="*70)
    logger.info("ForTheMatPlot Backend Starting")
    logger.info("="*70)
    
    # Initialize CIRCULENS database
    database_url = os.getenv("DATABASE_URL")
    
    if database_url:
        postgres_client = PostgresClient(database_url)
        await postgres_client.connect()
        
        try:
            await postgres_client.init_schema()
            logger.info("✓ CIRCULENS PostgreSQL connected and initialized")
        except Exception as e:
            logger.warning(f"⚠️  Schema initialization skipped: {e}")
            logger.info("✓ CIRCULENS PostgreSQL connected (schema may already exist)")
    else:
        logger.warning("⚠️  DATABASE_URL not set, CIRCULENS running in demo mode")
    
    # Log available endpoints
    logger.info("WhatsApp Service Endpoints:")
    logger.info("  POST   /webhooks/whatsapp    - Twilio webhook")
    logger.info("  GET    /whatsapp/messages    - View all messages")
    logger.info("  POST   /whatsapp/test        - Test message translation")
    logger.info("")
    logger.info("CIRCULENS Traceability Endpoints:")
    logger.info("  POST   /api/v1/collection    - Log collection events")
    logger.info("  POST   /api/v1/segregation/* - Segregation operations")
    logger.info("  POST   /api/v1/recycling/*   - Recycling operations")
    logger.info("  POST   /api/v1/trace/*       - Trace & sale operations")
    logger.info("="*70)
    
    yield
    
    # Shutdown
    if postgres_client:
        await postgres_client.close()
        logger.info("✓ PostgreSQL connection closed")
    logger.info("ForTheMatPlot Backend Shutting Down")

# Create FastAPI app
app = FastAPI(
    title="ForTheMatPlot Backend",
    description="WhatsApp Message Service + CIRCULENS Traceability System",
    version="2.0.0",
    lifespan=lifespan
)

# CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Configure appropriately for production
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Mount static files for QR codes
os.makedirs("static/qr", exist_ok=True)
app.mount("/static", StaticFiles(directory="static"), name="static")

# ============================================================================
# CIRCULENS TRACEABILITY ROUTERS
# ============================================================================

app.include_router(collection.router, prefix="/api/v1", tags=["CIRCULENS - Collection"])
app.include_router(segregation.router, prefix="/api/v1", tags=["CIRCULENS - Segregation"])
app.include_router(recycling.router, prefix="/api/v1", tags=["CIRCULENS - Recycling"])
app.include_router(trace.router, prefix="/api/v1", tags=["CIRCULENS - Trace"])

# ============================================================================
# HEALTH & STATUS ENDPOINTS
# ============================================================================

@app.get("/")
async def root():
    """Root endpoint - API status"""
    return {
        "service": "ForTheMatPlot Backend",
        "status": "running",
        "version": "2.0.0",
        "services": {
            "whatsapp": {
                "webhook": "/webhooks/whatsapp",
                "messages": "/whatsapp/messages",
                "test": "/whatsapp/test"
            },
            "circulens": {
                "collection": "/api/v1/collection",
                "segregation": "/api/v1/segregation/*",
                "recycling": "/api/v1/recycling/*",
                "trace": "/api/v1/trace/*",
                "docs": "/docs"
            }
        }
    }


@app.get("/health")
async def health_check():
    """Health check endpoint"""
    global postgres_client
    db_status = "connected" if postgres_client and postgres_client.pool else "not_configured"
    
    return {
        "status": "healthy",
        "service": "ForTheMatPlot Backend",
        "version": "2.0.0",
        "whatsapp_messages_processed": len(message_logs),
        "circulens_database": db_status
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
