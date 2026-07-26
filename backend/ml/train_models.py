"""
Train Linear Regression, Random Forest, XGBoost on Nepal rental data.
Compare RMSE, MAE, R²; export best model + mobile artifacts.
Run: python backend/ml/train_models.py
"""
import json
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
from sklearn.compose import ColumnTransformer
from sklearn.ensemble import RandomForestRegressor
from sklearn.linear_model import LinearRegression
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler
from xgboost import XGBRegressor

DATA_PATH = Path(__file__).resolve().parent / "data" / "nepal_rentals.csv"
ARTIFACT_DIR = Path(__file__).resolve().parent / "artifacts"
MOBILE_ARTIFACT = Path(__file__).resolve().parents[2] / "ml" / "modelArtifacts.json"


def load_and_engineer():
    df = pd.read_csv(DATA_PATH)
    df["amenity_count"] = df["amenities"].str.split(",").str.len()
    df["furnishing_score"] = df["furnishing"].map({
        "Unfurnished": 0, "Semi-Furnished": 1, "Fully Furnished": 2,
    })
    df["condition_score"] = df["condition"].map({
        "Poor": 0, "Average": 1, "Good": 2, "Excellent": 3,
    })
    df["type_score"] = df["property_type"].map({
        "Shared Room": 0, "Private Room": 1, "Bedsit": 1.5,
        "Studio": 2, "Entire Flat": 3,
    })
    return df


def build_features(df):
    feature_cols = [
        "distance_from_center_km", "rooms", "area_sqft", "amenity_score",
        "nearby_facilities", "demand_index", "availability", "booking_frequency",
        "location_popularity", "furnishing_score", "condition_score", "type_score",
        "amenity_count",
    ]
    cat_cols = ["city", "property_type"]
    X = df[feature_cols + cat_cols]
    y = df["monthly_rent_npr"]
    return X, y, feature_cols, cat_cols


def make_preprocessor(cat_cols):
    return ColumnTransformer([
        ("num", StandardScaler(), [
            "distance_from_center_km", "rooms", "area_sqft", "amenity_score",
            "nearby_facilities", "demand_index", "availability", "booking_frequency",
            "location_popularity", "furnishing_score", "condition_score", "type_score",
            "amenity_count",
        ]),
        ("cat", OneHotEncoder(handle_unknown="ignore"), cat_cols),
    ])


def evaluate_model(name, y_true, y_pred):
    rmse = float(np.sqrt(mean_squared_error(y_true, y_pred)))
    mae = float(mean_absolute_error(y_true, y_pred))
    r2 = float(r2_score(y_true, y_pred))
    return {"model": name, "rmse": round(rmse, 2), "mae": round(mae, 2), "r2": round(r2, 4)}


def export_linear_mobile(pipe, feature_cols, cat_cols, metrics_all, best_name):
    lr_pipe = pipe.named_steps["model"]
    pre = pipe.named_steps["preprocess"]
    feature_names = pre.get_feature_names_out().tolist()
    coefs = lr_pipe.coef_.tolist()
    intercept = float(lr_pipe.intercept_)

    mobile = {
        "version": 2,
        "dataset_size": int(pd.read_csv(DATA_PATH).shape[0]),
        "best_model": best_name,
        "metrics": metrics_all,
        "feature_cols": feature_cols,
        "categorical_cols": cat_cols,
        "linear_regression": {
            "feature_names": feature_names,
            "coefficients": coefs,
            "intercept": intercept,
        },
        "city_centers": {
            "Kathmandu": [27.7172, 85.3240],
            "Lalitpur": [27.6588, 85.3247],
            "Bhaktapur": [27.6710, 85.4298],
            "Pokhara": [28.2096, 83.9856],
            "Biratnagar": [26.4525, 87.2718],
        },
        "haversine_note": "distance_from_center_km computed via Haversine in training data",
    }
    MOBILE_ARTIFACT.parent.mkdir(parents=True, exist_ok=True)
    with open(MOBILE_ARTIFACT, "w", encoding="utf-8") as f:
        json.dump(mobile, f, indent=2)
    print(f"Mobile artifacts -> {MOBILE_ARTIFACT}")


def main():
    if not DATA_PATH.exists():
        from generate_dataset import generate
        DATA_PATH.parent.mkdir(parents=True, exist_ok=True)
        generate(850).to_csv(DATA_PATH, index=False)

    df = load_and_engineer()
    X, y, feature_cols, cat_cols = build_features(df)
    X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.2, random_state=42)

    preprocessor = make_preprocessor(cat_cols)
    models = {
        "linear_regression": LinearRegression(),
        "random_forest": RandomForestRegressor(
            n_estimators=120, max_depth=14, min_samples_leaf=3, random_state=42, n_jobs=-1
        ),
        "xgboost": XGBRegressor(
            n_estimators=200, max_depth=8, learning_rate=0.08,
            subsample=0.9, colsample_bytree=0.9, random_state=42,
        ),
    }

    metrics_all = []
    fitted = {}
    for name, estimator in models.items():
        pipe = Pipeline([("preprocess", preprocessor), ("model", estimator)])
        pipe.fit(X_train, y_train)
        preds = pipe.predict(X_test)
        m = evaluate_model(name, y_test, preds)
        metrics_all.append(m)
        fitted[name] = pipe
        print(m)

    best = max(metrics_all, key=lambda x: x["r2"])
    best_name = best["model"]
    print(f"\nBest model by R²: {best_name}")

    ARTIFACT_DIR.mkdir(parents=True, exist_ok=True)
    joblib.dump(fitted[best_name], ARTIFACT_DIR / "best_model.joblib")
    joblib.dump(fitted, ARTIFACT_DIR / "all_models.joblib")
    with open(ARTIFACT_DIR / "metrics.json", "w") as f:
        json.dump({"models": metrics_all, "best": best_name}, f, indent=2)

    export_linear_mobile(fitted["linear_regression"], feature_cols, cat_cols, metrics_all, best_name)
    print("Training complete.")


if __name__ == "__main__":
    main()
