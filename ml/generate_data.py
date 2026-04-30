import os
import json
import warnings
import numpy as np
import pandas as pd
from scipy import stats
from scipy.linalg import cholesky, LinAlgError

warnings.filterwarnings("ignore")
np.random.seed(42)

N_SEED_LEGIT  = 7_000
N_SEED_FRAUD  = 2_000
N_FINAL_LEGIT = 22_000
N_FINAL_FRAUD = 2_500

CTGAN_EPOCHS  = 300
CTGAN_BATCH   = 500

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
DISCRETE = ["is_new_device", "is_new_merchant_category", "hour_of_day", "day_of_week"]

CORR_LEGIT = np.array([
    [1.000,  0.050,  0.040, 0.010, 0.020,-0.070, 0.080, 0.030],
    [0.050,  1.000,  0.080, 0.040, 0.050,-0.020, 0.120, 0.010],
    [0.040,  0.080,  1.000, 0.020, 0.090,-0.040, 0.550, 0.070],
    [0.010,  0.040,  0.020, 1.000, 0.060, 0.020, 0.010, 0.010],
    [0.020,  0.050,  0.090, 0.060, 1.000, 0.020, 0.070, 0.030],
    [-0.070,-0.020, -0.040, 0.020, 0.020, 1.000, 0.060,-0.020],
    [0.080,  0.120,  0.550, 0.010, 0.070, 0.060, 1.000, 0.070],
    [0.030,  0.010,  0.070, 0.010, 0.030,-0.020, 0.070, 1.000],
])

CORR_FRAUD = np.array([
    [1.000,  0.300,  0.420, 0.380, 0.300, 0.220, 0.450, 0.050],
    [0.300,  1.000,  0.580, 0.650, 0.520, 0.250, 0.480, 0.030],
    [0.420,  0.580,  1.000, 0.420, 0.460, 0.180, 0.720, 0.080],
    [0.380,  0.650,  0.420, 1.000, 0.480, 0.200, 0.380, 0.040],
    [0.300,  0.520,  0.460, 0.480, 1.000, 0.150, 0.420, 0.060],
    [0.220,  0.250,  0.180, 0.200, 0.150, 1.000, 0.120,-0.040],
    [0.450,  0.480,  0.720, 0.380, 0.420, 0.120, 1.000, 0.050],
    [0.050,  0.030,  0.080, 0.040, 0.060,-0.040, 0.050, 1.000],
])

HOUR_PROBS_LEGIT = np.array([
    0.008, 0.005, 0.004, 0.003, 0.004, 0.008,
    0.018, 0.030, 0.050, 0.065, 0.068, 0.070,
    0.068, 0.065, 0.060, 0.058, 0.058, 0.062,
    0.060, 0.055, 0.050, 0.040, 0.025, 0.015,
])
HOUR_PROBS_LEGIT /= HOUR_PROBS_LEGIT.sum()

HOUR_PROBS_FRAUD = np.array([
    0.070, 0.095, 0.100, 0.095, 0.080, 0.035,
    0.020, 0.018, 0.018, 0.018, 0.018, 0.018,
    0.018, 0.018, 0.018, 0.020, 0.022, 0.025,
    0.030, 0.032, 0.038, 0.042, 0.058, 0.072,
])
HOUR_PROBS_FRAUD /= HOUR_PROBS_FRAUD.sum()

VEL_VALS_LEGIT  = [0, 1, 2, 3, 4, 5]
VEL_PROBS_LEGIT = [0.400, 0.350, 0.180, 0.050, 0.015, 0.005]

VEL_VALS_FRAUD  = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 15]
VEL_PROBS_FRAUD = [0.10, 0.08, 0.07, 0.06, 0.07, 0.08, 0.09,
                   0.10, 0.09, 0.07, 0.06, 0.05, 0.04]


def nearest_pd(A: np.ndarray) -> np.ndarray:
    B = (A + A.T) / 2
    _, s, Vt = np.linalg.svd(B)
    H = Vt.T @ np.diag(s) @ Vt
    A2 = (B + H) / 2
    A3 = (A2 + A2.T) / 2

    spacing = np.spacing(np.linalg.norm(A))
    I = np.eye(A3.shape[0])
    k = 1
    while True:
        try:
            np.linalg.cholesky(A3)
            return A3
        except LinAlgError:
            min_eig = np.min(np.real(np.linalg.eigvals(A3)))
            A3 += I * (-min_eig * k ** 2 + spacing)
            k += 1


def discrete_ppf(u: np.ndarray, values: list, probs: list) -> np.ndarray:
    cdf = np.cumsum(probs)
    idx = np.searchsorted(cdf, u, side="right")
    idx = np.clip(idx, 0, len(values) - 1)
    return np.array(values, dtype=float)[idx]


def hour_ppf(u: np.ndarray, probs: np.ndarray) -> np.ndarray:
    return discrete_ppf(u, list(range(24)), probs)


def build_marginals_legit():
    return [
        lambda u: discrete_ppf(u, VEL_VALS_LEGIT, VEL_PROBS_LEGIT),
        lambda u: stats.gamma.ppf(np.clip(u, 1e-6, 1-1e-6), a=1.0, scale=35.0),
        lambda u: stats.norm.ppf(np.clip(u, 1e-6, 1-1e-6), loc=3.0, scale=22.0),
        lambda u: (u > 0.94).astype(float),
        lambda u: (u > 0.88).astype(float),
        lambda u: hour_ppf(u, HOUR_PROBS_LEGIT),
        lambda u: stats.norm.ppf(np.clip(u, 1e-6, 1-1e-6), loc=7.8, scale=1.1),
        lambda u: discrete_ppf(u, list(range(7)),
                               [0.16, 0.16, 0.16, 0.16, 0.16, 0.10, 0.10]),
    ]


def build_marginals_fraud():
    def geo_fraud_ppf(u):
        mask = u < 0.38
        out = np.empty_like(u)
        out[mask]  = stats.gamma.ppf(np.clip(u[mask] / 0.38, 1e-6, 1-1e-6),
                                     a=1.5, scale=120.0)
        out[~mask] = stats.gamma.ppf(np.clip((u[~mask] - 0.38) / 0.62, 1e-6, 1-1e-6),
                                     a=2.0, scale=2500.0)
        return out

    def amt_dev_fraud_ppf(u):
        mask = u < 0.25
        out = np.empty_like(u)
        out[mask]  = stats.norm.ppf(np.clip(u[mask] / 0.25, 1e-6, 1-1e-6),
                                    loc=120.0, scale=60.0)
        out[~mask] = stats.gamma.ppf(np.clip((u[~mask] - 0.25) / 0.75, 1e-6, 1-1e-6),
                                     a=2.0, scale=350.0) + 80.0
        return out

    def vel_fraud_ppf(u):
        mask = u < 0.45
        out = np.empty_like(u)
        out[mask]  = discrete_ppf(u[mask] / 0.45,
                                  [0,1,2,3], [0.35,0.30,0.22,0.13])
        out[~mask] = discrete_ppf((u[~mask]-0.45) / 0.55,
                                  [4,5,6,7,8,9,10,12,15],
                                  [0.08,0.10,0.13,0.15,0.14,0.12,0.10,0.10,0.08])
        return out

    return [
        vel_fraud_ppf,
        geo_fraud_ppf,
        amt_dev_fraud_ppf,
        lambda u: (u > 0.28).astype(float),
        lambda u: (u > 0.32).astype(float),
        lambda u: hour_ppf(u, HOUR_PROBS_FRAUD),
        lambda u: stats.norm.ppf(np.clip(u, 1e-6, 1-1e-6), loc=9.8, scale=1.0),
        lambda u: np.floor(u * 7).astype(float),
    ]


def gaussian_copula_sample(n: int, corr_matrix: np.ndarray, ppf_funcs: list) -> np.ndarray:
    R = nearest_pd(corr_matrix)
    L = np.linalg.cholesky(R)

    Z = np.random.standard_normal((n, len(ppf_funcs)))
    Z_corr = Z @ L.T
    U = stats.norm.cdf(Z_corr)
    U = np.clip(U, 1e-6, 1 - 1e-6)

    X = np.column_stack([f(U[:, i]) for i, f in enumerate(ppf_funcs)])
    return X


def generate_seed() -> tuple[pd.DataFrame, pd.DataFrame]:
    print("Phase 1 — Gaussian Copula seed generation")
    print(f"  Sampling {N_SEED_LEGIT:,} legit + {N_SEED_FRAUD:,} fraud...")

    raw_legit = gaussian_copula_sample(
        N_SEED_LEGIT, CORR_LEGIT, build_marginals_legit()
    )
    raw_fraud = gaussian_copula_sample(
        N_SEED_FRAUD, CORR_FRAUD, build_marginals_fraud()
    )

    def to_df(raw, label):
        df = pd.DataFrame(raw, columns=FEATURES)
        df["velocity_1h"]              = df["velocity_1h"].clip(0, 20).round().astype(int)
        df["geo_distance_km"]          = df["geo_distance_km"].clip(0, 14000).round(1)
        df["amount_deviation_pct"]     = df["amount_deviation_pct"].clip(-95, 2500).round(1)
        df["is_new_device"]            = df["is_new_device"].clip(0, 1).round().astype(int)
        df["is_new_merchant_category"] = df["is_new_merchant_category"].clip(0,1).round().astype(int)
        df["hour_of_day"]              = df["hour_of_day"].clip(0, 23).round().astype(int)
        df["amount_log"]               = df["amount_log"].clip(2, 14).round(4)
        df["day_of_week"]              = df["day_of_week"].clip(0, 6).round().astype(int)
        df["label"] = label
        return df

    seed_legit = to_df(raw_legit, 0)
    seed_fraud = to_df(raw_fraud, 1)

    print(f"  Legit seed: {len(seed_legit):,} rows | "
          f"geo mean={seed_legit.geo_distance_km.mean():.0f}km | "
          f"new_device rate={seed_legit.is_new_device.mean()*100:.1f}%")
    print(f"  Fraud seed: {len(seed_fraud):,} rows | "
          f"geo mean={seed_fraud.geo_distance_km.mean():.0f}km | "
          f"new_device rate={seed_fraud.is_new_device.mean()*100:.1f}%")
    return seed_legit, seed_fraud


def train_ctgan(seed_df: pd.DataFrame, label_name: str) -> object:
    from ctgan import CTGAN

    model = CTGAN(
        epochs=CTGAN_EPOCHS,
        batch_size=CTGAN_BATCH,
        generator_dim=(256, 256, 256),
        discriminator_dim=(256, 256, 256),
        generator_lr=2e-4,
        discriminator_lr=2e-4,
        discriminator_steps=1,
        log_frequency=True,
        verbose=True,
        pac=10,
    )

    disc_cols = [c for c in DISCRETE if c in seed_df.columns]
    print(f"\n  Training CTGAN [{label_name}] | "
          f"epochs={CTGAN_EPOCHS} batch={CTGAN_BATCH} "
          f"samples={len(seed_df):,}")

    model.fit(seed_df.drop(columns=["label"]), discrete_columns=disc_cols)
    return model


def generate_from_ctgan(model, n: int, label: int) -> pd.DataFrame:
    raw = model.sample(n)
    raw["velocity_1h"]              = raw["velocity_1h"].clip(0, 20).round().astype(int)
    raw["geo_distance_km"]          = raw["geo_distance_km"].clip(0, 14000).round(1)
    raw["amount_deviation_pct"]     = raw["amount_deviation_pct"].clip(-95, 2500).round(1)
    raw["is_new_device"]            = raw["is_new_device"].clip(0, 1).round().astype(int)
    raw["is_new_merchant_category"] = raw["is_new_merchant_category"].clip(0, 1).round().astype(int)
    raw["hour_of_day"]              = raw["hour_of_day"].clip(0, 23).round().astype(int)
    raw["amount_log"]               = raw["amount_log"].clip(2, 14).round(4)
    raw["day_of_week"]              = raw["day_of_week"].clip(0, 6).round().astype(int)
    raw["label"] = label
    return raw[FEATURES + ["label"]]


def validate(seed_df: pd.DataFrame, synth_df: pd.DataFrame, class_name: str):
    continuous = ["geo_distance_km", "amount_deviation_pct", "amount_log", "velocity_1h"]

    print(f"\n  [{class_name}] KS-test (synthetic vs seed):")
    all_pass = True
    for col in continuous:
        ks_stat, p_val = stats.ks_2samp(seed_df[col].values, synth_df[col].values)
        status = "PASS" if p_val > 0.01 else "WARN"
        if status == "WARN":
            all_pass = False
        print(f"    {col:<30} KS={ks_stat:.3f}  p={p_val:.4f}  {status}")

    corr_seed  = seed_df[FEATURES].corr().values
    corr_synth = synth_df[FEATURES].corr().values
    frob = np.linalg.norm(corr_seed - corr_synth, 'fro')
    print(f"  Correlation matrix Frobenius distance: {frob:.4f}  "
          f"({'good' if frob < 1.5 else 'high — check CTGAN convergence'})")

    if not all_pass:
        print("  NOTE: Some KS tests failed. "
              "Consider increasing CTGAN_EPOCHS or checking seed data quality.")


def main():
    print("=" * 60)
    print("TrustLens — GAN-Based Data Generator")
    print("  Phase 1: Gaussian Copula  →  Phase 2: CTGAN  →  Phase 3: Validate")
    print("=" * 60)

    seed_legit, seed_fraud = generate_seed()

    print("\nPhase 2 — CTGAN training")
    ctgan_legit = train_ctgan(seed_legit, "legit")
    ctgan_fraud = train_ctgan(seed_fraud, "fraud")

    import joblib
    os.makedirs("models", exist_ok=True)
    joblib.dump(ctgan_legit, "models/ctgan_legit.pkl")
    joblib.dump(ctgan_fraud, "models/ctgan_fraud.pkl")
    print("\n  CTGAN models saved to models/")

    print(f"\nPhase 3 — Generating final dataset "
          f"({N_FINAL_LEGIT:,} legit + {N_FINAL_FRAUD:,} fraud)")
    final_legit = generate_from_ctgan(ctgan_legit, N_FINAL_LEGIT, label=0)
    final_fraud = generate_from_ctgan(ctgan_fraud, N_FINAL_FRAUD, label=1)

    print("\nPhase 4 — Quality validation")
    validate(seed_legit.drop(columns=["label"]), final_legit.drop(columns=["label"]), "Legit")
    validate(seed_fraud.drop(columns=["label"]), final_fraud.drop(columns=["label"]), "Fraud")

    df = pd.concat([final_legit, final_fraud], ignore_index=True)
    df = df.sample(frac=1, random_state=42).reset_index(drop=True)

    os.makedirs("data", exist_ok=True)
    df.to_csv("data/transactions.csv", index=False)

    total   = len(df)
    n_legit = (df.label == 0).sum()
    n_fraud = (df.label == 1).sum()

    print("\n" + "=" * 60)
    print("Dataset Summary")
    print("=" * 60)
    print(f"  Total rows:  {total:,}")
    print(f"  Legit:       {n_legit:,} ({n_legit/total*100:.1f}%)")
    print(f"  Fraud:       {n_fraud:,} ({n_fraud/total*100:.1f}%)")

    print("\nFeature means (fraud vs legit):")
    cont = ["velocity_1h","geo_distance_km","amount_deviation_pct","amount_log"]
    for col in cont:
        lm = df[df.label==0][col].mean()
        fm = df[df.label==1][col].mean()
        sep = abs(fm - lm) / (df[col].std() + 1e-8)
        print(f"  {col:<30} legit={lm:8.2f}  fraud={fm:8.2f}  sep={sep:.2f}σ")

    print("\nCorrelation highlights (fraud data):")
    corr = df[df.label==1][FEATURES].corr()
    pairs = [("geo_distance_km","is_new_device"),
             ("amount_deviation_pct","amount_log"),
             ("velocity_1h","amount_deviation_pct")]
    for a, b in pairs:
        print(f"  {a} ↔ {b}: r={corr.loc[a,b]:.3f}")

    meta = {
        "total": int(total),
        "n_legit": int(n_legit),
        "n_fraud": int(n_fraud),
        "fraud_rate": round(n_fraud / total, 4),
        "ctgan_epochs": CTGAN_EPOCHS,
        "features": FEATURES,
    }
    with open("data/generation_meta.json", "w") as f:
        json.dump(meta, f, indent=2)

    print("\nFiles saved:")
    print("  data/transactions.csv")
    print("  data/generation_meta.json")
    print("  models/ctgan_legit.pkl")
    print("  models/ctgan_fraud.pkl")
    print("\nNext: python train.py")


if __name__ == "__main__":
    main()
