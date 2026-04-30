from pydantic import BaseModel, Field
from typing import Optional


class FeatureVector(BaseModel):
    velocity_1h: float = Field(..., description="Number of transactions in last 1 hour")
    geo_distance_km: float = Field(..., description="Distance from last transaction in km")
    amount_deviation_pct: float = Field(..., description="% deviation from 90-day average amount")
    is_new_device: int = Field(..., description="1 if device not seen before, 0 otherwise")
    is_new_merchant_category: int = Field(..., description="1 if merchant category is new in 90 days")
    hour_of_day: int = Field(..., description="Hour of transaction (0-23)")
    amount_log: float = Field(..., description="Natural log of transaction amount")
    day_of_week: int = Field(..., description="Day of week (0=Mon, 6=Sun)")


class SHAPValue(BaseModel):
    feature: str
    value: float
    shap_value: float
    contribution_pct: float


class ScoreResponse(BaseModel):
    model_config = {"protected_namespaces": ()}

    risk_score: int = Field(..., description="Risk score 0-100")
    raw_probability: float = Field(..., description="Raw XGBoost probability")
    shap_values: list[SHAPValue]
    model_version: str
    inference_time_ms: float
