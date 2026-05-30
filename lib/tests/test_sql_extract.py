import sys
import os
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', 'v1.0'))

def test_date_filter_both():
    from sql_extract import date_filter
    expr = date_filter("txn_date", "2024-01-01", "2024-01-31")
    assert "txn_date >=" in expr
    assert "txn_date <" in expr

def test_date_filter_no_dates():
    from sql_extract import date_filter
    expr = date_filter("txn_date", None, None)
    assert expr == "1=1"

def test_status_filter_in():
    from sql_extract import status_filter
    expr = status_filter("status", ["active", "pending"])
    assert "IN" in expr
    assert "active" in expr

def test_status_filter_not_in():
    from sql_extract import status_filter
    expr = status_filter("status", ["deleted"], exclude=True)
    assert "NOT IN" in expr
