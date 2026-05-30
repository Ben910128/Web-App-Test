import ast
import re
from pathlib import Path

import pandas as pd


class DictService:
    """In-memory data dictionary loaded from data_dictionary.xlsx."""

    def __init__(self):
        self._tables: pd.DataFrame = None
        self._columns: pd.DataFrame = None

    def load(self, path: str) -> None:
        self._tables = pd.read_excel(path, sheet_name="tables")
        self._columns = pd.read_excel(path, sheet_name="columns")

    def is_loaded(self) -> bool:
        return self._tables is not None

    def _check_loaded(self) -> None:
        if not self.is_loaded():
            raise RuntimeError("Data dictionary not loaded. Call load() first.")

    def search_tables(self, query: str) -> list:
        self._check_loaded()
        df = self._tables
        if "is_active" in df.columns:
            df = df[df["is_active"] == True]
        if not query.strip():
            return df.to_dict(orient="records")
        mask = (
            df["table_name"].str.contains(query, case=False, na=False) |
            df["description"].str.contains(query, case=False, na=False)
        )
        return df[mask].to_dict(orient="records")

    def get_columns_for_tables(self, table_names: list) -> list:
        """Return column metadata for selected tables only (for LLM context injection)."""
        self._check_loaded()
        mask = self._columns["table_name"].isin(table_names)
        return self._columns[mask].to_dict(orient="records")

    def get_lib_signatures(self, lib_dir: str) -> str:
        """Extract function signatures and docstrings from lib Python files."""
        signatures = []
        for py_file in Path(lib_dir).glob("*.py"):
            try:
                tree = ast.parse(py_file.read_text())
                for node in ast.walk(tree):
                    if isinstance(node, ast.FunctionDef):
                        doc = ast.get_docstring(node) or ""
                        sig = f"def {node.name}(...)"
                        signatures.append(f"# {py_file.name}\n{sig}\n  {doc}")
            except Exception:
                continue
        return "\n\n".join(signatures)


# Module-level singleton loaded at app startup
_instance = DictService()


def load_dictionary(path: str) -> None:
    _instance.load(path)


def search_tables(query: str) -> list:
    return _instance.search_tables(query)


def get_columns_for_tables(table_names: list) -> list:
    return _instance.get_columns_for_tables(table_names)


def get_lib_signatures(lib_dir: str) -> str:
    return _instance.get_lib_signatures(lib_dir)
