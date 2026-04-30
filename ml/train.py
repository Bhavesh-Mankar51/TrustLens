import numpy as np
import pandas as pd
import joblib
import os
import json

from sklearn.model_selection import train_test_split
from sklearn.preprocessing import StandardScaler
try:
    from sklearn.calibration import CalibratedClassifierCV, FrozenEstimator
    def _make_calibrated(model):
        return CalibratedClassifierCV(FrozenEstimator(model), method="sigmoid")
except ImportError:
    from sklearn.calibration import CalibratedClassifierCV
    def _make_calibrated(model):
        return CalibratedClassifierCV(model, cv="prefit", method="sigmoid")
from sklearn.metrics import (
    classification_report, roc_auc_score,
    confusion_matrix, average_precision_score,
    brier_score_loss,
)
from xgboost import XGBClassifier
from imblearn.over_sampling import ADASYN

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


def load_data(path="data/transactions.csv"):
    print(f"Loading data from: {path}")
    df = pd.read_csv(path)
    df["geo_distance_km"]      = df["geo_distance_km"].clip(0, 15000)
    df["amount_deviation_pct"] = df["amount_deviation_pct"].clip(-100, 1500)
    df["velocity_1h"]          = df["velocity_1h"].clip(0, 20)
    return df[FEATURES], df["label"]


def _add_noise(X_scaled, noise_std=0.04, rng=None):
    rng = rng or np.random.default_rng(42)
    return X_scaled + rng.normal(0, noise_std, X_scaled.shape)


def train():
    print("=" * 50)
    print("TrustLens XGBoost Training")
    print("=" * 50)

    X, y = load_data()
    print(f"\nLoaded {len(X)} samples | Fraud rate: {y.mean()*100:.1f}%")

    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.2, random_state=42, stratify=y
    )

    adasyn = ADASYN(random_state=42, n_neighbors=5, sampling_strategy=0.3)
    X_res, y_res = adasyn.fit_resample(X_train, y_train)
    print(f"After ADASYN: {len(X_res)} training samples | "
          f"fraud rate={y_res.mean()*100:.1f}%")

    scaler = StandardScaler()
    X_res_scaled  = scaler.fit_transform(X_res)
    X_test_scaled = scaler.transform(X_test)

    rng = np.random.default_rng(42)
    X_res_noisy = _add_noise(X_res_scaled, noise_std=0.04, rng=rng)

    X_tr, X_val, y_tr, y_val = train_test_split(
        X_res_noisy, y_res, test_size=0.15, random_state=42, stratify=y_res
    )

    model = XGBClassifier(
        n_estimators=600,
        max_depth=4,
        learning_rate=0.03,
        subsample=0.7,
        colsample_bytree=0.7,
        colsample_bylevel=0.8,
        min_child_weight=8,
        reg_alpha=0.1,
        reg_lambda=2.0,
        scale_pos_weight=1,
        eval_metric="auc",
        early_stopping_rounds=30,
        random_state=42,
        n_jobs=-1,
        tree_method="hist",
    )

    print("\nTraining XGBoost (with early stopping on held-out val set)...")
    model.fit(
        X_tr, y_tr,
        eval_set=[(X_val, y_val)],
        verbose=50,
    )
    print(f"Best iteration: {model.best_iteration} / {model.n_estimators}")

    print("\nCalibrating model probabilities (Platt scaling)...")
    calibrated = _make_calibrated(model)
    calibrated.fit(X_test_scaled, y_test)

    y_pred  = calibrated.predict(X_test_scaled)
    y_proba = calibrated.predict_proba(X_test_scaled)[:, 1]
    auc     = roc_auc_score(y_test, y_proba)
    ap      = average_precision_score(y_test, y_proba)
    brier   = brier_score_loss(y_test, y_proba)

    print("\n" + "=" * 50)
    print("Evaluation Results")
    print("=" * 50)
    print(classification_report(y_test, y_pred, target_names=["Legit", "Fraud"]))
    print(f"AUC-ROC:          {auc:.4f}")
    print(f"Avg Precision:    {ap:.4f}")
    print(f"Brier Score:      {brier:.4f}  (lower=better, 0=perfect calibration)")
    print(f"\nConfusion Matrix:\n{confusion_matrix(y_test, y_pred)}")

    if auc > 0.99:
        print("\n⚠  AUC > 0.99 — synthetic data may still be too clean.")
        print("   Consider increasing noise_std in _add_noise() or")
        print("   reducing CTGAN epochs in generate_data.py.")

    importances = dict(zip(FEATURES, model.feature_importances_))
    print("\nFeature Importances:")
    for feat, imp in sorted(importances.items(), key=lambda x: -x[1]):
        bar = "█" * int(imp * 40)
        print(f"  {feat:<30} {bar} {imp:.4f}")

    os.makedirs("models", exist_ok=True)
    joblib.dump(calibrated, "models/xgboost_model.pkl")
    joblib.dump(scaler,     "models/scaler.pkl")

    metadata = {
        "features":         FEATURES,
        "auc_roc":          round(auc, 4),
        "avg_precision":    round(ap, 4),
        "training_samples": len(X_res),
        "best_iteration":   int(model.best_iteration),
        "version":          "1.0.0",
    }
    with open("models/metadata.json", "w") as f:
        json.dump(metadata, f, indent=2)

    print("\nArtifacts saved:")
    print("  models/xgboost_model.pkl")
    print("  models/scaler.pkl")
    print("  models/metadata.json")
    print("\nCopy models/ to services/ml-service/models/ or mount via Docker volume.")


if __name__ == "__main__":
    train()
