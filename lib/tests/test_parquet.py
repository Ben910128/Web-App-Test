import sys
import os
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', 'v1.0'))

import pandas as pd
import pytest
from pathlib import Path

def test_sync_parquet_single_file(tmp_path):
    src = tmp_path / "src"
    src.mkdir()
    df = pd.DataFrame({"id": [1, 2], "val": ["a", "b"]})
    df.to_parquet(str(src / "data.parquet"), index=False)
    dst = tmp_path / "dst"
    from parquet import sync_parquet
    count = sync_parquet(str(src), str(dst), "test_table")
    assert count == 1
    assert (dst / "data.parquet").exists()

def test_register_parquet_view(tmp_path):
    from db import get_connection
    from parquet import register_parquet_views, sync_parquet
    src = tmp_path / "src"
    src.mkdir()
    df = pd.DataFrame({"id": [1, 2], "name": ["Alice", "Bob"]})
    df.to_parquet(str(src / "data.parquet"), index=False)
    conn = get_connection()
    register_parquet_views(conn, str(src), "people")
    count = conn.execute("SELECT COUNT(*) FROM people").fetchone()[0]
    assert count == 2
    conn.close()
