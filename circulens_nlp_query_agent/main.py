import os

from dotenv import load_dotenv
from fastapi import FastAPI

from circulens_nlp_query_agent.agents.graph import get_graph
from circulens_nlp_query_agent.routers.nlp import router as nlp_router

load_dotenv()

app = FastAPI(title="CIRCULENS NLP Agent API", version="1.0.0")
app.include_router(nlp_router)


@app.on_event("startup")
async def on_startup() -> None:
    # Compile the LangGraph once and reuse it across requests.
    get_graph()


@app.get("/health")
async def health() -> dict[str, str]:
    required = [
        "GOOGLE_APPLICATION_CREDENTIALS",
        "VERTEX_ENDPOINT_URL",
        "GCP_PROJECT_ID",
        "BQ_DATASET",
        "BQ_REGION",
    ]
    missing = [name for name in required if not os.getenv(name)]
    if missing:
        return {"status": f"degraded: missing env vars {missing}"}
    return {"status": "ok"}
