import pytest
import pandas as pd
from pathlib import Path


@pytest.fixture
def sample_excel(tmp_path) -> Path:
    tables = pd.DataFrame([
        {"table_name": "customer_base", "description": "客户基础表", "partition_type": "hive", "partition_col": "month", "is_active": True},
        {"table_name": "order_detail", "description": "订单明细", "partition_type": "single", "partition_col": "", "is_active": True},
        {"table_name": "inactive_table", "description": "废弃表", "partition_type": "single", "partition_col": "", "is_active": False},
    ])
    columns = pd.DataFrame([
        {"table_name": "customer_base", "column_name": "customer_id", "description": "客户ID", "data_type": "VARCHAR", "nullable": False, "enum_values": "", "notes": ""},
        {"table_name": "customer_base", "column_name": "vip_level", "description": "VIP等级", "data_type": "INT", "nullable": True, "enum_values": "1,2,3", "notes": ""},
        {"table_name": "order_detail", "column_name": "order_id", "description": "订单ID", "data_type": "VARCHAR", "nullable": False, "enum_values": "", "notes": ""},
    ])
    path = tmp_path / "data_dictionary.xlsx"
    with pd.ExcelWriter(str(path)) as writer:
        tables.to_excel(writer, sheet_name="tables", index=False)
        columns.to_excel(writer, sheet_name="columns", index=False)
    return path


def test_load_dictionary(sample_excel):
    from services.dict_service import DictService
    svc = DictService()
    svc.load(str(sample_excel))
    assert svc.is_loaded()


def test_search_tables_by_name(sample_excel):
    from services.dict_service import DictService
    svc = DictService()
    svc.load(str(sample_excel))
    results = svc.search_tables("customer")
    assert len(results) == 1
    assert results[0]["table_name"] == "customer_base"


def test_search_tables_by_description(sample_excel):
    from services.dict_service import DictService
    svc = DictService()
    svc.load(str(sample_excel))
    results = svc.search_tables("订单")
    assert any(r["table_name"] == "order_detail" for r in results)


def test_search_tables_empty_query_returns_active(sample_excel):
    from services.dict_service import DictService
    svc = DictService()
    svc.load(str(sample_excel))
    results = svc.search_tables("")
    names = [r["table_name"] for r in results]
    assert "inactive_table" not in names
    assert "customer_base" in names


def test_get_columns_for_tables(sample_excel):
    from services.dict_service import DictService
    svc = DictService()
    svc.load(str(sample_excel))
    cols = svc.get_columns_for_tables(["customer_base"])
    assert len(cols) == 2
    assert all(c["table_name"] == "customer_base" for c in cols)


def test_get_lib_signatures_returns_docstrings(sample_excel, tmp_path):
    from services.dict_service import DictService
    # create a dummy lib file
    lib_dir = tmp_path / "v1.0"
    lib_dir.mkdir()
    (lib_dir / "db.py").write_text('def get_connection(db_path: str):\n    """Returns DuckDB connection."""\n    pass\n')
    svc = DictService()
    svc.load(str(sample_excel))
    sigs = svc.get_lib_signatures(str(lib_dir))
    assert "get_connection" in sigs


def test_raises_if_not_loaded():
    from services.dict_service import DictService
    svc = DictService()
    with pytest.raises(RuntimeError):
        svc.search_tables("test")
