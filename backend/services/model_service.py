from threading import Lock
from typing import Any

import numpy as np
import pandas as pd
from sklearn.compose import ColumnTransformer
from sklearn.dummy import DummyClassifier
from sklearn.ensemble import RandomForestClassifier
from sklearn.impute import SimpleImputer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (
    accuracy_score, balanced_accuracy_score, classification_report,
    confusion_matrix, f1_score, precision_score, recall_score,
)
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler

from backend.services.data_service import get_dataset

CATEGORICAL = ["state", "city", "road_type", "weather", "visibility", "traffic_density", "cause", "festival"]
NUMERIC = ["hour", "lanes", "traffic_signal", "temperature", "is_peak_hour", "vehicles_involved", "casualties"]
FEATURES = CATEGORICAL + NUMERIC
TARGET = "accident_severity"
_MODEL_LOCK = Lock()
_MODEL_BUNDLE: "ModelBundle | None" = None


def _pipeline(classifier: Any) -> Pipeline:
    preprocessing = ColumnTransformer(
        transformers=[
            ("categorical", Pipeline([
                ("imputer", SimpleImputer(strategy="most_frequent")),
                ("onehot", OneHotEncoder(handle_unknown="ignore", min_frequency=10, dtype=np.float32)),
            ]), CATEGORICAL),
            ("numeric", Pipeline([
                ("imputer", SimpleImputer(strategy="median")),
                ("scale", StandardScaler()),
            ]), NUMERIC),
        ]
    )
    return Pipeline([("preprocessor", preprocessing), ("classifier", classifier)])


def _classification_metrics(actual: Any, predicted: Any) -> dict[str, float]:
    return {
        "accuracy": round(float(accuracy_score(actual, predicted)), 4),
        "precision": round(float(precision_score(actual, predicted, average="macro", zero_division=0)), 4),
        "recall": round(float(recall_score(actual, predicted, average="macro", zero_division=0)), 4),
        "f1": round(float(f1_score(actual, predicted, average="macro", zero_division=0)), 4),
        "balanced_accuracy": round(float(balanced_accuracy_score(actual, predicted)), 4),
    }


class ModelBundle:
    """Train a small, deterministic model set once per process and reuse it."""

    def __init__(self) -> None:
        data = get_dataset()
        data = data.dropna(subset=[TARGET]).copy()
        self.labels = sorted(data[TARGET].astype(str).unique().tolist())
        X = data[FEATURES].copy()
        X[NUMERIC] = X[NUMERIC].astype("float32")
        y = data[TARGET].astype(str)
        X_train, X_test, y_train, y_test = train_test_split(
            X, y, test_size=0.2, random_state=42, stratify=y
        )

        # A single compact forest is more reliable on Render's 512 MB / low-CPU instance
        # than fitting several competing estimators on every cold start.
        candidates = [
            ("Random Forest", RandomForestClassifier(
                n_estimators=40, max_depth=12, min_samples_leaf=4,
                max_features="sqrt", class_weight="balanced_subsample",
                random_state=42, n_jobs=1,
            )),
        ]
        self.pipelines: dict[str, Pipeline] = {}
        metrics: list[dict[str, Any]] = []
        # Keep CPU use predictable on Render's small single-instance plan.
        try:
            from threadpoolctl import threadpool_limits
            thread_context = threadpool_limits(limits=1)
        except ImportError:
            thread_context = None

        try:
            for name, classifier in candidates:
                fitted = _pipeline(classifier)
                fitted.fit(X_train, y_train)
                predicted = fitted.predict(X_test)
                metrics.append({"name": name, **_classification_metrics(y_test, predicted)})
                self.pipelines[name] = fitted
        finally:
            if thread_context is not None:
                thread_context.restore_original_limits()

        baseline = DummyClassifier(strategy="most_frequent").fit(X_train, y_train)
        baseline_metrics = {
            "name": "Majority baseline",
            **_classification_metrics(y_test, baseline.predict(X_test)),
        }
        best = max(metrics, key=lambda row: row["f1"])
        self.name = best["name"]
        self.pipeline = self.pipelines[self.name]
        classifier = self.pipeline.named_steps["classifier"]
        predictions = self.pipeline.predict(X_test)
        selected_metrics = _classification_metrics(y_test, predictions)
        beats_baseline = selected_metrics["balanced_accuracy"] > baseline_metrics["balanced_accuracy"] + 0.02
        matrix = confusion_matrix(y_test, predictions, labels=self.labels)

        self.performance = {
            "selected_model": self.name,
            "evaluated_model": self.name,
            "dataset_records": int(len(data)),
            "train_records": int(len(X_train)),
            "test_records": int(len(X_test)),
            "target": TARGET,
            "labels": self.labels,
            "models": [*metrics, baseline_metrics],
            "majority_baseline": baseline_metrics,
            "selected_metrics": selected_metrics,
            "validation": {
                "beats_majority_baseline": beats_baseline,
                "balanced_accuracy": selected_metrics["balanced_accuracy"],
                "baseline_balanced_accuracy": baseline_metrics["balanced_accuracy"],
                "message": (
                    "The selected model clears the majority-baseline check on balanced accuracy."
                    if beats_baseline else
                    "The selected model does not outperform a majority-class baseline on balanced accuracy; its class output is not reliable."
                ),
            },
            "confusion_matrix": matrix.tolist(),
            "classification_report": classification_report(
                y_test, predictions, labels=self.labels, output_dict=True, zero_division=0
            ),
            "split": "stratified 80/20 holdout; random_state=42",
            "probabilities_calibrated": False,
            "synthetic_dataset": True,
        }
        names = self.pipeline.named_steps["preprocessor"].get_feature_names_out()
        importances = getattr(classifier, "feature_importances_", None)
        grouped: dict[str, float] = {}
        if importances is not None:
            for feature_name, importance in zip(names, importances):
                key = _source_feature(feature_name)
                grouped[key] = grouped.get(key, 0.0) + float(importance)
        self.performance["feature_importance"] = [
            {"feature": key, "importance": round(value, 5)}
            for key, value in sorted(grouped.items(), key=lambda item: item[1], reverse=True)
        ]
        self.feature_names = names

    def predict(self, payload: dict) -> dict:
        sample = pd.DataFrame([{feature: payload.get(feature) for feature in FEATURES}])
        probabilities = self.pipeline.predict_proba(sample)[0]
        classifier = self.pipeline.named_steps["classifier"]
        classes = classifier.classes_
        predicted = str(classes[int(np.argmax(probabilities))])
        return {
            "severity": predicted,
            "probabilities": {
                str(label): round(float(probability), 4)
                for label, probability in zip(classes, probabilities)
            },
            "probabilities_calibrated": False,
            "model": self.name,
            "validation": self.performance["validation"],
            # Avoid constructing a heavyweight SHAP explainer on every request.
            # Global model importance remains available on the model-performance page.
            "explanation": {
                "method": "Not computed (fast inference)",
                "available": False,
                "contributions": [],
            },
            "limitations": "Educational estimate based on a synthetic dataset; not an accident-occurrence probability or safety guarantee.",
        }


def get_model_bundle() -> ModelBundle:
    global _MODEL_BUNDLE
    if _MODEL_BUNDLE is None:
        with _MODEL_LOCK:
            if _MODEL_BUNDLE is None:
                _MODEL_BUNDLE = ModelBundle()
    return _MODEL_BUNDLE


def _source_feature(transformed_name: str) -> str:
    name = transformed_name.split("__", 1)[-1]
    for feature in sorted(FEATURES, key=len, reverse=True):
        if name == feature or name.startswith(f"{feature}_"):
            return feature
    return name
