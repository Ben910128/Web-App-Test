# api/dictionary.py
from fastapi import APIRouter, Query
from services.dict_service import search_tables, get_columns_for_tables

router = APIRouter(prefix="/api/dictionary")

@router.get("/tables")
def list_tables(q: str = Query(default="")):
    try:
        return search_tables(q)
    except RuntimeError:
        return []

@router.get("/columns")
def list_columns(tables: str = Query(..., description="Comma-separated table names")):
    table_names = [t.strip() for t in tables.split(",") if t.strip()]
    try:
        return get_columns_for_tables(table_names)
    except RuntimeError:
        return []
