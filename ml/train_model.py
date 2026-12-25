from backend.services.model_service import get_model_bundle


if __name__ == "__main__":
    bundle = get_model_bundle()
    print(f"Selected {bundle.name}; test metrics: {bundle.performance['selected_metrics']}")
