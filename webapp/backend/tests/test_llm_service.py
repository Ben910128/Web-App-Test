import pytest
import responses as responses_lib


def test_parse_llm_json_direct():
    from services.llm_service import parse_llm_json
    result = parse_llm_json('{"key": "value"}')
    assert result == {"key": "value"}


def test_parse_llm_json_strips_markdown():
    from services.llm_service import parse_llm_json
    result = parse_llm_json('```json\n{"key": "value"}\n```')
    assert result == {"key": "value"}


def test_parse_llm_json_regex_fallback():
    from services.llm_service import parse_llm_json
    result = parse_llm_json('some text {"key": "value"} more text')
    assert result == {"key": "value"}


def test_parse_llm_json_raises_on_invalid():
    from services.llm_service import parse_llm_json
    with pytest.raises(ValueError):
        parse_llm_json("this is not json at all")


@responses_lib.activate
def test_chat_success():
    import responses as r
    r.add(r.POST, "http://fake-llm/chat",
          json={"choices": [{"message": {"content": "hello"}}]})
    from services.llm_service import chat
    result = chat(
        messages=[{"role": "user", "content": "hi"}],
        api_url="http://fake-llm/chat",
        api_key="testkey",
    )
    assert result == "hello"


@responses_lib.activate
def test_chat_retries_on_failure():
    import responses as r
    r.add(r.POST, "http://fake-llm/chat", status=500)
    r.add(r.POST, "http://fake-llm/chat", status=500)
    r.add(r.POST, "http://fake-llm/chat",
          json={"choices": [{"message": {"content": "ok after retry"}}]})
    from services.llm_service import chat
    result = chat(
        messages=[{"role": "user", "content": "hi"}],
        api_url="http://fake-llm/chat",
        api_key="testkey",
        max_attempts=3,
        backoff=(0, 0, 0),
    )
    assert result == "ok after retry"


@responses_lib.activate
def test_chat_raises_after_max_retries():
    import responses as r
    r.add(r.POST, "http://fake-llm/chat", status=500)
    r.add(r.POST, "http://fake-llm/chat", status=500)
    r.add(r.POST, "http://fake-llm/chat", status=500)
    from services.llm_service import chat
    with pytest.raises(Exception):
        chat(
            messages=[{"role": "user", "content": "hi"}],
            api_url="http://fake-llm/chat",
            api_key="testkey",
            max_attempts=3,
            backoff=(0, 0, 0),
        )
