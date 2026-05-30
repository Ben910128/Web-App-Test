from pathlib import Path

import duckdb
import pandas as pd


def export_to_excel(
    conn: duckdb.DuckDBPyConnection,
    query: str,
    output_path: str,
    sheet_name: str = "Sheet1",
) -> int:
    """Execute query and export results to Excel. Returns row count."""
    df = conn.execute(query).df()
    Path(output_path).parent.mkdir(parents=True, exist_ok=True)
    df.to_excel(output_path, sheet_name=sheet_name, index=False)
    return len(df)


def export_to_csv(
    conn: duckdb.DuckDBPyConnection,
    query: str,
    output_path: str,
) -> int:
    """Execute query and export results to CSV. Returns row count."""
    df = conn.execute(query).df()
    Path(output_path).parent.mkdir(parents=True, exist_ok=True)
    df.to_csv(output_path, index=False, encoding="utf-8-sig")
    return len(df)
