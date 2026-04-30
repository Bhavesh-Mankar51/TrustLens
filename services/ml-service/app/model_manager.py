import os
import json
import logging
import numpy as np
import joblib
import shap

logger = logging.getLogger(__name__)

FEATURES = [
    "velocity_1h",
    "geo_distance_km",
    "amount_deviation_pct",
    "is_new_device",
    "is_new_merchant_category",
    "hour_of_day",
    "amount_log",
    "day_of_week",
]


class ModelManager:
    def __init__(self):
        self.model = None
        self.scaler = None
        self.explainer = None
        self.version = "unknown"
        self._load()

    def _load(self):
        model_path = os.getenv("MODEL_PATH", "/app/models/xgboost_model.pkl")
        scaler_path = os.getenv("SCALER_PATH", "/app/models/scaler.pkl")
        meta_path = os.path.join(os.path.dirname(model_path), "metadata.json")

        if os.path.exists(model_path) and os.path.exists(scaler_path):
            logger.info("Loading trained XGBoost model from %s", model_path)
            self.model = joblib.load(model_path)
            self.scaler = joblib.load(scaler_path)
            base = getattr(self.model, "estimator", self.model)
            self.explainer = shap.TreeExplainer(base)
            if os.path.exists(meta_path):
                with open(meta_path) as f:
                    meta = json.load(f)
                    self.version = meta.get("version", "1.0.0")
            logger.info("Model loaded successfully (version=%s)", self.version)
        else:
            logger.warning(
                "No trained model found at %s. Using fallback rule-based scoring. "
                "Run ml/generate_data.py and ml/train.py to train a real model.",
                model_path,
            )
            self.model = None
            self.version = "fallback"

    def score(self, features: dict) -> tuple[float, list[dict]]:
        x = np.array([[features[f] for f in FEATURES]], dtype=np.float32)

        if self.model is None:
            return self._fallback_score(features)

        x_scaled = self.scaler.transform(x)
        prob = float(self.model.predict_proba(x_scaled)[0][1])

        raw_shap = self.explainer.shap_values(x_scaled)
        shap_vals = raw_shap[0] if raw_shap.ndim == 2 else raw_shap[0]

        total_abs = sum(abs(v) for v in shap_vals) or 1.0
        shap_list = [
            {
                "feature": FEATURES[i],
                "value": float(x[0][i]),
                "shap_value": float(shap_vals[i]),
                "contribution_pct": round(abs(float(shap_vals[i])) / total_abs * 100, 1),
            }
            for i in range(len(FEATURES))
        ]
        shap_list.sort(key=lambda s: abs(s["shap_value"]), reverse=True)
        return prob, shap_list

    def _fallback_score(self, features: dict) -> tuple[float, list[dict]]:
        score = 0.0
        shap_approx = {}

        if features["geo_distance_km"] > 2000:
            contrib = min(0.35, features["geo_distance_km"] / 15000)
            score += contrib
            shap_approx["geo_distance_km"] = contrib
        if features["amount_deviation_pct"] > 200:
            contrib = min(0.25, features["amount_deviation_pct"] / 1500)
            score += contrib
            shap_approx["amount_deviation_pct"] = contrib
        if features["velocity_1h"] > 4:
            contrib = min(0.2, features["velocity_1h"] / 20)
            score += contrib
            shap_approx["velocity_1h"] = contrib
        if features["is_new_device"]:
            score += 0.15
            shap_approx["is_new_device"] = 0.15
        if features["is_new_merchant_category"]:
            score += 0.1
            shap_approx["is_new_merchant_category"] = 0.1
        if features["hour_of_day"] in (0, 1, 2, 3, 4, 23):
            score += 0.08
            shap_approx["hour_of_day"] = 0.08

        prob = min(score, 0.99)
        total_abs = sum(shap_approx.values()) or 1.0
        shap_list = [
            {
                "feature": f,
                "value": float(features[f]),
                "shap_value": float(v),
                "contribution_pct": round(v / total_abs * 100, 1),
            }
            for f, v in sorted(shap_approx.items(), key=lambda x: -x[1])
        ]
        seen = {s["feature"] for s in shap_list}
        for feat in FEATURES:
            if feat not in seen:
                shap_list.append({"feature": feat, "value": float(features[feat]), "shap_value": 0.0, "contribution_pct": 0.0})
        return prob, shap_list


model_manager = ModelManager()
