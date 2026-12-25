from importlib.util import find_spec
from functools import lru_cache
from typing import Any

import numpy as np
import pandas as pd
from sklearn.compose import ColumnTransformer
from sklearn.base import BaseEstimator, ClassifierMixin
from sklearn.dummy import DummyClassifier
from sklearn.ensemble import RandomForestClassifier
from sklearn.impute import SimpleImputer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, balanced_accuracy_score, classification_report, confusion_matrix, f1_score, precision_score, recall_score
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler

from backend.services.data_service import get_dataset

CATEGORICAL = ["state", "city", "road_type", "weather", "visibility", "traffic_density", "cause", "festival"]
NUMERIC = ["hour", "lanes", "traffic_signal", "temperature", "is_peak_hour"]
FEATURES = CATEGORICAL + NUMERIC
TARGET = "accident_severity"


class EncodedXGBClassifier(ClassifierMixin, BaseEstimator):
    def __init__(self, n_estimators: int = 120, max_depth: int = 5, learning_rate: float = 0.08, random_state: int = 42) -> None:
        self.n_estimators = n_estimators
        self.max_depth = max_depth
        self.learning_rate = learning_rate
        self.random_state = random_state

    def fit(self, X: Any, y: Any) -> "EncodedXGBClassifier":
        from sklearn.preprocessing import LabelEncoder
        from xgboost import XGBClassifier

        self.label_encoder_ = LabelEncoder().fit(y)
        self.classes_ = self.label_encoder_.classes_
        self.estimator_ = XGBClassifier(
            n_estimators=self.n_estimators,
            max_depth=self.max_depth,
            learning_rate=self.learning_rate,
            objective="multi:softprob",
            eval_metric="mlogloss",
            random_state=self.random_state,
            n_jobs=4,
        )
        self.estimator_.fit(X, self.label_encoder_.transform(y))
        self.feature_importances_ = self.estimator_.feature_importances_
        return self

    def predict(self, X: Any) -> np.ndarray:
        return self.classes_[self.estimator_.predict(X).astype(int)]

    def predict_proba(self, X: Any) -> np.ndarray:
        return self.estimator_.predict_proba(X)


def _pipeline(classifier: Any) -> Pipeline:
    preprocessing = ColumnTransformer(
        transformers=[
            ("categorical", Pipeline([
                ("imputer", SimpleImputer(strategy="most_frequent")),
                ("onehot", OneHotEncoder(handle_unknown="ignore")),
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
    def __init__(self) -> None:
        data = get_dataset()
        self.labels = sorted(data[TARGET].dropna().unique().tolist())
        X = data[FEATURES]
        y = data[TARGET]
        X_train, X_test, y_train, y_test = train_test_split(
            X, y, test_size=0.2, random_state=42, stratify=y
        )
        candidates: list[tuple[str, Any]] = [
            ("Logistic Regression", LogisticRegression(max_iter=1000, class_weight="balanced")),
            ("Random Forest", RandomForestClassifier(
                n_estimators=160, min_samples_leaf=2, class_weight="balanced_subsample",
                random_state=42, n_jobs=-1,
            )),
        ]
        if find_spec("xgboost") is not None:
            candidates.append(("XGBoost", EncodedXGBClassifier()))

        self.pipelines: dict[str, Pipeline] = {}
        metrics: list[dict[str, Any]] = []
        for name, classifier in candidates:
            model = _pipeline(classifier)
            model.fit(X_train, y_train)
            predicted = model.predict(X_test)
            metrics.append({"name": name, **_classification_metrics(y_test, predicted)})
            self.pipelines[name] = model

        baseline = DummyClassifier(strategy="most_frequent").fit(X_train, y_train)
        baseline_predictions = baseline.predict(X_test)
        baseline_metrics = {
            "name": "Majority baseline",
            **_classification_metrics(y_test, baseline_predictions),
        }
        best_metric = max(metrics, key=lambda row: row["f1"])
        self.name = best_metric["name"]
        self.pipeline = self.pipelines[self.name]
        classifier = self.pipeline.named_steps["classifier"]
        test_predictions = self.pipeline.predict(X_test)
        matrix = confusion_matrix(y_test, test_predictions, labels=self.labels)
        selected_metrics = _classification_metrics(y_test, test_predictions)
        beats_baseline = (
            selected_metrics["balanced_accuracy"] > baseline_metrics["balanced_accuracy"] + 0.02
        )
        self.background = self.pipeline.named_steps["preprocessor"].transform(X_train.iloc[:100])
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
                    if beats_baseline
                    else "The selected model does not outperform a majority-class baseline on balanced accuracy; its class output is not reliable."
                ),
            },
            "confusion_matrix": matrix.tolist(),
            "classification_report": classification_report(
                y_test, test_predictions, labels=self.labels, output_dict=True, zero_division=0
            ),
            "split": "stratified 80/20 holdout; random_state=42",
            "probabilities_calibrated": False,
            "synthetic_dataset": True,
        }
        importances = getattr(classifier, "feature_importances_", None)
        names = self.pipeline.named_steps["preprocessor"].get_feature_names_out()
        if importances is not None:
            grouped: dict[str, float] = {}
            for feature_name, importance in zip(names, importances):
                source_name = _source_feature(feature_name)
                grouped[source_name] = grouped.get(source_name, 0) + float(importance)
            self.performance["feature_importance"] = [
                {"feature": name, "importance": round(value, 5)}
                for name, value in sorted(grouped.items(), key=lambda item: item[1], reverse=True)
            ]
        else:
            self.performance["feature_importance"] = []
        self.feature_names = names

    def predict(self, payload: dict) -> dict:
        sample = pd.DataFrame([{feature: payload.get(feature) for feature in FEATURES}])
        probabilities = self.pipeline.predict_proba(sample)[0]
        classes = self.pipeline.named_steps["classifier"].classes_
        predicted_class = str(classes[int(np.argmax(probabilities))])
        return {
            "severity": predicted_class,
            "probabilities": {
                str(label): round(float(probability), 4)
                for label, probability in zip(classes, probabilities)
            },
            "probabilities_calibrated": False,
            "model": self.name,
            "validation": self.performance["validation"],
            "explanation": self._explain(self.pipeline.named_steps["preprocessor"].transform(sample), predicted_class),
            "limitations": "Educational estimate based on a synthetic dataset; not an accident-occurrence probability or safety guarantee.",
        }

    def _explain(self, transformed: Any, predicted_class: str) -> dict:
        try:
            import shap

            classifier = self.pipeline.named_steps["classifier"]
            if isinstance(classifier, LogisticRegression):
                explainer = shap.LinearExplainer(classifier, self.background)
            elif isinstance(classifier, EncodedXGBClassifier):
                explainer = shap.TreeExplainer(classifier.estimator_)
            else:
                explainer = shap.TreeExplainer(classifier)
            values = explainer.shap_values(transformed)
            class_index = list(classifier.classes_).index(predicted_class)
            if isinstance(values, list):
                sample_values = np.asarray(values[class_index])[0]
            else:
                array = np.asarray(values)
                sample_values = array[0, :, class_index] if array.ndim == 3 else array[0]
            aggregated: dict[str, float] = {}
            for feature, value in zip(self.feature_names, sample_values):
                key = _source_feature(feature)
                aggregated[key] = aggregated.get(key, 0.0) + float(value)
            contributions = [
                {"feature": key, "impact": round(value, 5)}
                for key, value in sorted(aggregated.items(), key=lambda item: abs(item[1]), reverse=True)[:6]
            ]
            return {"method": "SHAP", "available": True, "contributions": contributions}
        except ImportError:
            return {"method": "SHAP", "available": False, "contributions": []}


@lru_cache(maxsize=1)
def get_model_bundle() -> ModelBundle:
    return ModelBundle()


def _source_feature(transformed_name: str) -> str:
    name = transformed_name.split("__", 1)[-1]
    for feature in sorted(FEATURES, key=len, reverse=True):
        if name == feature or name.startswith(f"{feature}_"):
            return feature
    return name
