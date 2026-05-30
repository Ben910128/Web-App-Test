import sys
import os
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', 'v1.0'))

def test_logger_returns_logger():
    import logging
    from logger import get_logger
    log = get_logger("test_logger")
    assert isinstance(log, logging.Logger)
    log.info("test message")  # should not raise

def test_logger_file_output(tmp_path):
    from logger import get_logger
    log_file = str(tmp_path / "test.log")
    log = get_logger("test_file_logger", log_file=log_file)
    log.warning("file log test")
    with open(log_file) as f:
        content = f.read()
    assert "file log test" in content
