import json
import re
import time

import requests


def parse_llm_json(text: str) -> dict:
    """Multi-strategy JSON extraction: direct → strip markdown → regex."""
    try:
        return json.loads(text)
    except json.JSONDecodeError:
        pass
    try:
        cleaned = re.sub(r"^```(?:json)?\n?|```$", "", text.strip(), flags=re.M)
        return json.loads(cleaned)
    except json.JSONDecodeError:
        pass
    match = re.search(r'\{.*\}', text, re.DOTALL)
    if match:
        try:
            return json.loads(match.group())
        except json.JSONDecodeError:
            pass
    raise ValueError(f"Cannot parse LLM response as JSON: {text[:200]}")


def chat(
    messages: list,
    api_url: str,
    api_key: str = "",
    model: str = "deepseek-chat",
    max_attempts: int = 3,
    backoff: tuple = (2, 4, 8),
    system_prompt: str = "",
) -> str:
    """Call LLM API (OpenAI-compatible) with retry and exponential backoff."""
    payload_messages = []
    if system_prompt:
        payload_messages.append({"role": "system", "content": system_prompt})
    payload_messages.extend(messages)

    headers = {"Content-Type": "application/json"}
    if api_key:
        headers["Authorization"] = f"Bearer {api_key}"

    last_exc = None
    for attempt in range(max_attempts):
        try:
            resp = requests.post(
                api_url,
                json={"model": model, "messages": payload_messages},
                headers=headers,
                timeout=60.0,
            )
            resp.raise_for_status()
            data = resp.json()
            return data["choices"][0]["message"]["content"]
        except Exception as e:
            last_exc = e
            if attempt < max_attempts - 1:
                time.sleep(backoff[attempt] if attempt < len(backoff) else backoff[-1])

    raise last_exc
