# api/llm.py
from pathlib import Path
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from config import settings
from services.llm_service import chat
from services.session_manager import get_session, append_chat, save_pseudocode, update_stage

router = APIRouter(prefix="/api/llm")

def _sessions_dir():
    base = Path(settings.workspace_dir) if settings.workspace_dir else Path("data")
    return base / "sessions"

class ConfirmRequest(BaseModel):
    confirmed: bool = True

class PseudocodeRequest(BaseModel):
    content: str

class SuggestTablesRequest(BaseModel):
    confirmed_tables: list[str] = []

@router.post("/sessions/{session_id}/summarize")
def summarize_logic(session_id: str):
    try:
        session = get_session(session_id, sessions_dir=_sessions_dir())
    except FileNotFoundError:
        raise HTTPException(status_code=404, detail="Session not found")

    draft = session.get("draft", {})
    fields_summary = str(draft.get("fields", {}))[:2000]

    messages = [
        {"role": "user", "content": f"Please summarize the business logic from these campaign fields:\n\n{fields_summary}\n\nProvide a concise summary of what this campaign does."}
    ]

    try:
        response = chat(
            messages=messages,
            api_url=settings.llm_api_url or "http://localhost:11434/v1/chat/completions",
            api_key=settings.llm_api_key,
        )
    except Exception as e:
        response = f"[LLM unavailable: {str(e)[:100]}. Please review fields manually.]"

    append_chat(session_id, role="assistant", content=response, sessions_dir=_sessions_dir())
    return {"session_id": session_id, "summary": response}


@router.post("/sessions/{session_id}/suggest-tables")
def suggest_tables(session_id: str):
    try:
        session = get_session(session_id, sessions_dir=_sessions_dir())
    except FileNotFoundError:
        raise HTTPException(status_code=404, detail="Session not found")

    from services.dict_service import search_tables
    try:
        all_tables = search_tables("")
        tables_context = "\n".join(f"- {t['table_name']}: {t.get('description','')}" for t in all_tables[:20])
    except Exception:
        tables_context = "Data dictionary not loaded."

    draft = session.get("draft", {})
    fields_summary = str(draft.get("fields", {}))[:1000]

    messages = session.get("chat_history", [])[-4:] + [
        {"role": "user", "content": f"Based on the campaign fields:\n{fields_summary}\n\nAvailable tables:\n{tables_context}\n\nWhich tables are needed? List them."}
    ]

    try:
        response = chat(
            messages=messages,
            api_url=settings.llm_api_url or "http://localhost:11434/v1/chat/completions",
            api_key=settings.llm_api_key,
        )
    except Exception as e:
        response = f"[LLM unavailable: {str(e)[:100]}]"

    append_chat(session_id, role="assistant", content=response, sessions_dir=_sessions_dir())
    return {"session_id": session_id, "suggestion": response}


@router.post("/sessions/{session_id}/generate-pseudocode")
def generate_pseudocode(session_id: str, req: SuggestTablesRequest):
    try:
        session = get_session(session_id, sessions_dir=_sessions_dir())
    except FileNotFoundError:
        raise HTTPException(status_code=404, detail="Session not found")

    from services.dict_service import get_columns_for_tables
    columns_context = ""
    if req.confirmed_tables:
        try:
            cols = get_columns_for_tables(req.confirmed_tables)
            columns_context = "\n".join(
                f"  {c['table_name']}.{c['column_name']}: {c.get('description','')} [{c.get('data_type','')}]"
                for c in cols[:50]
            )
        except Exception:
            pass

    draft = session.get("draft", {})
    fields_summary = str(draft.get("fields", {}))[:1000]
    chat_history = session.get("chat_history", [])[-6:]

    system_prompt = (
        "You are a SQL pseudocode generator. Generate precise pseudocode that specifies:\n"
        "- Exact input/output tables\n- Join types and conditions\n"
        "- Filter conditions with enum values\n- Aggregations\n- NULL handling\n"
        "- Output field names\nBe field-level precise."
    )

    messages = chat_history + [
        {"role": "user", "content": f"Campaign fields:\n{fields_summary}\n\nSelected tables:\n{', '.join(req.confirmed_tables)}\n\nColumn details:\n{columns_context}\n\nGenerate pseudocode."}
    ]

    try:
        response = chat(
            messages=messages,
            api_url=settings.llm_api_url or "http://localhost:11434/v1/chat/completions",
            api_key=settings.llm_api_key,
            system_prompt=system_prompt,
        )
    except Exception as e:
        response = f"[LLM unavailable: {str(e)[:100]}]"

    append_chat(session_id, role="assistant", content=response, sessions_dir=_sessions_dir())
    return {"session_id": session_id, "pseudocode": response}


@router.post("/sessions/{session_id}/pseudocode")
def save_confirmed_pseudocode(session_id: str, req: PseudocodeRequest):
    try:
        get_session(session_id, sessions_dir=_sessions_dir())
    except FileNotFoundError:
        raise HTTPException(status_code=404, detail="Session not found")

    save_pseudocode(session_id, req.content, sessions_dir=_sessions_dir())
    update_stage(session_id, "structure", sessions_dir=_sessions_dir())
    return {"session_id": session_id, "saved": True}
