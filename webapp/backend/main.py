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

app = FastAPI(title="AI-Camp")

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
