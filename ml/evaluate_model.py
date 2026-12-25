from backend.services.model_service import get_model_bundle


if __name__ == "__main__":
    bundle = get_model_bundle()
    for model in bundle.performance["models"]:
        print(model)
    print("Confusion matrix:", bundle.performance["confusion_matrix"])
