import duckdb


def get_connection(db_path: str = ":memory:") -> duckdb.DuckDBPyConnection:
    """Returns a configured DuckDB connection.

    Memory: 4GB, Threads: 4, TimeZone: Asia/Shanghai.
    """
    conn = duckdb.connect(db_path)
    conn.execute("SET memory_limit='4GB'")
    conn.execute("SET threads=4")
    conn.execute("SET TimeZone='Asia/Shanghai'")
    return conn
