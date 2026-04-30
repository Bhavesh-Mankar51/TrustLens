import time
import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware

from app.schemas import FeatureVector, ScoreResponse, SHAPValue
from app.model_manager import model_manager

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    logger.info("ML service started | model version=%s", model_manager.version)
    yield
    logger.info("ML service shutting down")


app = FastAPI(
    title="TrustLens ML Service",
    description="XGBoost scoring + SHAP explainability for transaction risk",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health")
def health():
    return {"status": "ok", "model_version": model_manager.version}


@app.post("/score", response_model=ScoreResponse)
def score(body: FeatureVector):
    t0 = time.perf_counter()
    try:
        features = body.model_dump()
        prob, shap_list = model_manager.score(features)
    except Exception as e:
        logger.error("Scoring error: %s", e)
        raise HTTPException(status_code=500, detail=str(e))

    elapsed_ms = (time.perf_counter() - t0) * 1000

    risk_score = min(100, int(prob * 100))

    return ScoreResponse(
        risk_score=risk_score,
        raw_probability=round(prob, 4),
        shap_values=[SHAPValue(**s) for s in shap_list],
        model_version=model_manager.version,
        inference_time_ms=round(elapsed_ms, 2),
    )


@app.get("/model/info")
def model_info():
    return {
        "version": model_manager.version,
        "features": [
            "velocity_1h", "geo_distance_km", "amount_deviation_pct",
            "is_new_device", "is_new_merchant_category", "hour_of_day",
            "amount_log", "day_of_week",
        ],
        "model_loaded": model_manager.model is not None,
    }
