import sys
import os
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', 'v1.0'))

def test_join_tables():
    from sql_transform import join_tables
    sql = join_tables("customers", "orders", "l.customer_id = r.customer_id")
    assert "LEFT JOIN" in sql
    assert "customers" in sql
    assert "orders" in sql

def test_aggregate_by():
    from sql_transform import aggregate_by
    sql = aggregate_by("orders", ["customer_id"], ["COUNT(*) AS order_count"])
    assert "GROUP BY customer_id" in sql
    assert "COUNT(*) AS order_count" in sql
    assert "SELECT" in sql
