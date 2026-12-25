import os
import sys

# Add the backend package directory to the path
backend_dir = os.path.dirname(os.path.abspath(__file__))
if backend_dir not in sys.path:
    sys.path.insert(0, backend_dir)

# Add the repo root so `backend` imports resolve and the dataset path works
repo_root = os.path.dirname(backend_dir)
if repo_root not in sys.path:
    sys.path.insert(0, repo_root)

from backend.main import app  # noqa: E402

from uvicorn.middleware.wsgi import WSGIMiddleware  # noqa: E402

application = WSGIMiddleware(app)
