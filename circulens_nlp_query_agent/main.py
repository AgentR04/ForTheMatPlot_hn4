import os
import sys
import logging
from contextlib import asynccontextmanager

LOG_DIR = os.path.join(os.path.dirname(__file__), "logs")
os.makedirs(LOG_DIR, exist_ok=True)
LOG_FILE = os.path.join(LOG_DIR, "circulens_logs.txt")

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s | %(levelname)-8s | %(name)s | %(message)s",
    datefmt="%Y-%m-%d %H:%M:%S",
    handlers=[
        logging.StreamHandler(),
        logging.FileHandler(LOG_FILE, encoding="utf-8"),
    ],
)
logger = logging.getLogger("circulens")

# Suppress verbose dependency logging to keep console output focused.
logging.getLogger("pymongo").setLevel(logging.ERROR)
logging.getLogger("sqlalchemy").setLevel(logging.ERROR)
logging.getLogger("sqlalchemy.engine").setLevel(logging.ERROR)
logging.getLogger("sqlalchemy.pool").setLevel(logging.ERROR)
logging.getLogger("psycopg2").setLevel(logging.ERROR)
logging.getLogger("httpx").setLevel(logging.WARNING)

if __package__ in (None, ""):
    sys.path.append(os.path.dirname(os.path.dirname(__file__)))

from dotenv import load_dotenv
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
import uvicorn

load_dotenv()

from circulens_nlp_query_agent.agents.graph import get_graph
from circulens_nlp_query_agent.routers.nlp import router as nlp_router
from circulens_nlp_query_agent.utils.mongo import close_mongo, init_mongo_indexes


@asynccontextmanager
async def lifespan(_: FastAPI):
    # Compile the LangGraph once and reuse it across requests.
    get_graph()
    init_mongo_indexes()
    yield
    close_mongo()


app = FastAPI(title="CIRCULENS NLP Agent API", version="1.0.0", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
app.include_router(nlp_router)


@app.get("/health")
async def health() -> dict[str, str]:
    # Check database
    required = ["DATABASE_URL"]
    missing = [name for name in required if not os.getenv(name)]
    if missing:
        return {"status": f"degraded: missing env vars {missing}"}
    
    # Check LLM provider and corresponding API key
    provider = os.getenv("LLM_PROVIDER", "gemini").lower()
    if provider == "gemini":
        if not os.getenv("GEMINI_API_KEY"):
            return {"status": "degraded: GEMINI_API_KEY not set"}
    elif provider == "groq":
        if not os.getenv("GROQ_API_KEY"):
            return {"status": "degraded: GROQ_API_KEY not set"}
    else:
        return {"status": f"degraded: invalid LLM_PROVIDER '{provider}' (must be 'gemini' or 'groq')"}
    
    return {"status": "ok", "provider": provider}


if __name__ == "__main__":
    uvicorn.run(
        "circulens_nlp_query_agent.main:app",
        host="0.0.0.0",
        port=8000,
        reload=True,
    )
