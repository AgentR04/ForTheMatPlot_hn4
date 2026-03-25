from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from contextlib import asynccontextmanager
from services.database import PostgresClient
from services import collection, segregation, recycling, trace
import os
from dotenv import load_dotenv

load_dotenv()

# Global PostgreSQL client
postgres_client = None

@asynccontextmanager
async def lifespan(app: FastAPI):
    """Lifespan context manager for startup and shutdown"""
    global postgres_client
    
    # Startup
    database_url = os.getenv("DATABASE_URL")
    
    if not database_url:
        print("⚠️  DATABASE_URL not set, using demo mode (in-memory)")
        print("⚠️  Set DATABASE_URL in .env for production")
        # For demo, we'll skip DB connection
        yield
        return
    
    postgres_client = PostgresClient(database_url)
    await postgres_client.connect()
    
    # Initialize database schema
    try:
        await postgres_client.init_schema()
        print("✓ PostgreSQL connected and initialized")
    except Exception as e:
        print(f"⚠️  Schema initialization skipped: {e}")
        print("✓ PostgreSQL connected (schema may already exist)")
    
    yield
    
    # Shutdown
    await postgres_client.close()
    print("✓ PostgreSQL connection closed")

app = FastAPI(
    title="CIRCULENS API",
    description="End-to-end traceability system for recycled materials",
    version="1.0.0",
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

# Mount static files
os.makedirs("static/qr", exist_ok=True)
app.mount("/static", StaticFiles(directory="static"), name="static")

# Register routers
app.include_router(collection.router, prefix="/api/v1", tags=["Collection"])
app.include_router(segregation.router, prefix="/api/v1", tags=["Segregation"])
app.include_router(recycling.router, prefix="/api/v1", tags=["Recycling"])
app.include_router(trace.router, prefix="/api/v1", tags=["Trace"])
# TODO: Re-enable other routers after implementing them
# app.include_router(scan.router, prefix="/api/v1", tags=["Scan"])
# app.include_router(product.router, prefix="/api/v1", tags=["Product"])
# app.include_router(dispatch.router, prefix="/api/v1", tags=["Dispatch"])

@app.get("/")
async def root():
    return {
        "message": "CIRCULENS API - End-to-end traceability for recycled materials",
        "version": "1.0.0",
        "docs": "/docs"
    }

@app.get("/health")
async def health():
    global postgres_client
    db_status = "connected" if postgres_client and postgres_client.pool else "not_configured"
    return {
        "status": "healthy",
        "database": db_status,
        "version": "1.1.0-postgres"
    }
