import sys
import os
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', 'v1.0'))

def test_get_connection_returns_connection():
    from db import get_connection
    conn = get_connection()
    result = conn.execute("SELECT 1 AS val").fetchone()
    assert result[0] == 1
    conn.close()

def test_connection_timezone():
    from db import get_connection
    conn = get_connection()
    tz = conn.execute("SELECT current_setting('TimeZone')").fetchone()[0]
    assert tz == "Asia/Shanghai"
    conn.close()
