from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from api.auth import router as auth_router
from api.documents import router as documents_router
from api.health import router as health_router
from api.tasks import router as tasks_router
from api.vscode import router as vscode_router
from api.llm import router as llm_router
from api.dictionary import router as dictionary_router
from api.notebook import router as notebook_router
from config import settings


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Auto-load data dictionary from shared dir at startup
    if settings.shared_dir:
        dict_path = Path(settings.shared_dir) / "data_dictionary.xlsx"
        if dict_path.exists():
            try:
                from services.dict_service import load_dictionary
                load_dictionary(str(dict_path))
                print(f"[startup] Data dictionary loaded: {dict_path}")
            except Exception as e:
                print(f"[startup] Failed to load data dictionary: {e}")
        else:
            print(f"[startup] data_dictionary.xlsx not found at {dict_path}")
    yield


app = FastAPI(title="AI-Camp", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_router)
app.include_router(documents_router)
app.include_router(health_router)
app.include_router(tasks_router)
app.include_router(vscode_router)
app.include_router(llm_router)
app.include_router(dictionary_router)
app.include_router(notebook_router)
