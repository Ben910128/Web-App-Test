import re
from pathlib import Path

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

from api.deps import get_current_employee_id
from config import settings
from services.llm_service import chat
from services.session_manager import append_chat, get_session, save_pseudocode, update_stage

router = APIRouter(prefix="/api/llm")


def _sessions_dir() -> Path:
    base = Path(settings.workspace_dir) if settings.workspace_dir else Path("data")
    return base / "sessions"


def _get_owned_session(session_id: str, employee_id: str) -> dict:
    """Fetch session and verify the caller owns it."""
    try:
        session = get_session(session_id, sessions_dir=_sessions_dir())
    except FileNotFoundError:
        raise HTTPException(status_code=404, detail="Session not found")
    if session.get("employee_id") != employee_id:
        raise HTTPException(status_code=403, detail="Access denied")
    return session


class PseudocodeRequest(BaseModel):
    content: str


class SuggestTablesRequest(BaseModel):
    confirmed_tables: list[str] = []


@router.get("/sessions/{session_id}/draft")
def get_session_draft(
    session_id: str,
    employee_id: str = Depends(get_current_employee_id),
):
    """Return the parsed fields draft for the analysis left panel."""
    session = _get_owned_session(session_id, employee_id)
    draft = session.get("draft", {})
    return {
        "fields": draft.get("fields", {}),
        "sections_summary": draft.get("sections_summary", {}),
        "filename": draft.get("filename", ""),
        "rich_text": draft.get("rich_text", {}),
    }


@router.post("/sessions/{session_id}/summarize")
def summarize_logic(
    session_id: str,
    employee_id: str = Depends(get_current_employee_id),
):
    session = _get_owned_session(session_id, employee_id)
    draft = session.get("draft", {})
    fields_summary = str(draft.get("fields", {}))[:2000]

    messages = [{"role": "user", "content": (
        f"Please summarize the business logic from these campaign fields:\n\n{fields_summary}\n\n"
        "Provide a concise summary of what this campaign does."
    )}]

    try:
        response = chat(
            messages=messages,
            api_url=settings.llm_api_url,
            api_key=settings.llm_api_key,
        )
    except Exception as e:
        response = f"[LLM unavailable: {str(e)[:100]}. Please review fields manually.]"

    append_chat(session_id, role="assistant", content=response, sessions_dir=_sessions_dir())
    return {"session_id": session_id, "summary": response}


@router.post("/sessions/{session_id}/suggest-tables")
def suggest_tables(
    session_id: str,
    employee_id: str = Depends(get_current_employee_id),
):
    session = _get_owned_session(session_id, employee_id)

    from services.dict_service import search_tables
    try:
        all_tables = search_tables("")
        tables_context = "\n".join(
            f"- {t['table_name']}: {t.get('description', '')}" for t in all_tables[:20]
        )
    except Exception:
        tables_context = "Data dictionary not loaded."

    draft = session.get("draft", {})
    fields_summary = str(draft.get("fields", {}))[:1000]

    messages = session.get("chat_history", [])[-4:] + [{"role": "user", "content": (
        f"Based on the campaign fields:\n{fields_summary}\n\n"
        f"Available tables:\n{tables_context}\n\nWhich tables are needed? List them."
    )}]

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
def generate_pseudocode(
    session_id: str,
    req: SuggestTablesRequest,
    employee_id: str = Depends(get_current_employee_id),
):
    session = _get_owned_session(session_id, employee_id)

    from services.dict_service import get_columns_for_tables
    columns_context = ""
    if req.confirmed_tables:
        try:
            cols = get_columns_for_tables(req.confirmed_tables)
            columns_context = "\n".join(
                f"  {c['table_name']}.{c['column_name']}: {c.get('description', '')} [{c.get('data_type', '')}]"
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
    messages = chat_history + [{"role": "user", "content": (
        f"Campaign fields:\n{fields_summary}\n\n"
        f"Selected tables:\n{', '.join(req.confirmed_tables)}\n\n"
        f"Column details:\n{columns_context}\n\nGenerate pseudocode."
    )}]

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


class ChatRequest(BaseModel):
    message: str


@router.post("/sessions/{session_id}/chat")
def free_chat(
    session_id: str,
    req: ChatRequest,
    employee_id: str = Depends(get_current_employee_id),
):
    """Send a free-form user message and get an LLM reply within the session context."""
    session = _get_owned_session(session_id, employee_id)
    if not req.message.strip():
        raise HTTPException(status_code=400, detail="Message cannot be empty")

    append_chat(session_id, role="user", content=req.message.strip(), sessions_dir=_sessions_dir())

    # Build context: session draft fields + recent chat history
    draft = session.get("draft", {})
    fields_summary = str(draft.get("fields", {}))[:1000]
    history = session.get("chat_history", [])[-10:]

    messages = history + [{"role": "user", "content": req.message.strip()}]

    try:
        response = chat(
            messages=messages,
            api_url=settings.llm_api_url or "http://localhost:11434/v1/chat/completions",
            api_key=settings.llm_api_key,
            system_prompt=(
                f"你是一个数据开发助手，帮助分析活动需求文档。\n"
                f"当前活动字段摘要：\n{fields_summary}"
            ),
        )
    except Exception as e:
        response = f"[LLM 暂时不可用：{str(e)[:80]}]"

    append_chat(session_id, role="assistant", content=response, sessions_dir=_sessions_dir())
    return {"reply": response}


@router.post("/sessions/{session_id}/generate")
def generate_pseudocode_direct(
    session_id: str,
    employee_id: str = Depends(get_current_employee_id),
):
    """One-shot: summarize → use all available tables → generate pseudocode."""
    session = _get_owned_session(session_id, employee_id)
    draft = session.get("draft", {})
    fields_summary = str(draft.get("fields", {}))[:2000]
    rich_text = draft.get("rich_text", {})
    rich_text_summary = "\n\n".join(
        f"【{sec}】\n" + "\n".join(
            block.get("content", "") if block.get("type") == "paragraph"
            else " / ".join(item.get("text", "") for item in block.get("content", []))
            if block.get("type") == "list"
            else ""
            for block in blocks
        )
        for sec, blocks in rich_text.items()
    )[:2000]

    # Gather all available tables
    from services.dict_service import get_columns_for_tables, search_tables
    all_tables = []
    columns_context = ""
    try:
        all_tables_data = search_tables("")
        all_tables = [t["table_name"] for t in all_tables_data]
        if all_tables:
            cols = get_columns_for_tables(all_tables[:15])
            columns_context = "\n".join(
                f"  {c['table_name']}.{c['column_name']}: {c.get('description', '')} [{c.get('data_type', '')}]"
                for c in cols[:80]
            )
    except Exception:
        pass

    system_prompt = (
        "你是一个数据开发助手，请根据活动需求文档生成精确的伪代码。伪代码需要指定：\n"
        "- 输入/输出表名\n- 关联方式和条件\n- 过滤条件（含枚举值）\n"
        "- 聚合方式\n- NULL 处理\n- 输出字段列表\n请使用中文。"
    )
    user_msg = (
        f"活动结构化字段：\n{fields_summary}\n\n"
        f"业务规则：\n{rich_text_summary}\n\n"
        f"可用数据表：{', '.join(all_tables[:15])}\n\n"
        f"字段详情：\n{columns_context}\n\n"
        "请生成完整的伪代码。"
    )

    try:
        pseudocode = chat(
            messages=[{"role": "user", "content": user_msg}],
            api_url=settings.llm_api_url or "http://localhost:11434/v1/chat/completions",
            api_key=settings.llm_api_key,
            system_prompt=system_prompt,
        )
    except Exception as e:
        pseudocode = f"[LLM 暂时不可用：{str(e)[:80]}]"

    append_chat(session_id, role="assistant", content=f"伪代码已生成：\n\n{pseudocode[:200]}…", sessions_dir=_sessions_dir())
    return {"pseudocode": pseudocode, "tables_used": all_tables[:15]}


@router.post("/sessions/{session_id}/pseudocode")
def save_confirmed_pseudocode(
    session_id: str,
    req: PseudocodeRequest,
    employee_id: str = Depends(get_current_employee_id),
):
    _get_owned_session(session_id, employee_id)
    save_pseudocode(session_id, req.content, sessions_dir=_sessions_dir())
    update_stage(session_id, "structure", sessions_dir=_sessions_dir())
    return {"session_id": session_id, "saved": True}
