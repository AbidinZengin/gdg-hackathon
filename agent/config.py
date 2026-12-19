"""Environment and runtime configuration for the Python agent service.

Loads `.env` safely without requiring third-party packages if unavailable.
Never logs or exposes secret keys.
"""

from __future__ import annotations

import os
from dataclasses import dataclass
from pathlib import Path

DEFAULT_MODEL = "claude-haiku-5-5"
DEFAULT_BACKEND_URL = "http://localhost:8080"
DEFAULT_INTERNAL_TOKEN = "gdg-internal-agent-bridge"


def load_dotenv_safe(search_dirs: list[Path] | None = None) -> Path | None:
    """Load key=value pairs from the nearest `.env` file into `os.environ` (without overwriting)."""
    if search_dirs is None:
        here = Path(__file__).resolve()
        search_dirs = [Path.cwd(), here.parent.parent, here.parent]

    seen: set[Path] = set()
    for directory in search_dirs:
        env_path = (directory / ".env").resolve()
        if env_path in seen or not env_path.is_file():
            continue
        seen.add(env_path)
        for raw_line in env_path.read_text(encoding="utf-8", errors="ignore").splitlines():
            line = raw_line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            key, value = line.split("=", 1)
            key = key.strip()
            value = value.strip()
            if len(value) >= 2 and value[0] == value[-1] and value[0] in ("'", '"'):
                value = value[1:-1]
            if key and key not in os.environ:
                os.environ[key] = value
        return env_path
    return None


@dataclass(frozen=True)
class AgentSettings:
    anthropic_api_key: str
    model: str
    backend_internal_url: str
    internal_token: str
    max_tool_steps: int
    max_tokens_reader: int
    max_tokens_orchestrator: int
    max_tokens_coach: int
    max_image_bytes: int
    request_timeout_sec: float


def get_settings() -> AgentSettings:
    load_dotenv_safe()
    return AgentSettings(
        anthropic_api_key=os.getenv("ANTHROPIC_API_KEY", "").strip(),
        model=os.getenv("LLM_MODEL", DEFAULT_MODEL).strip() or DEFAULT_MODEL,
        backend_internal_url=os.getenv("BACKEND_INTERNAL_URL", DEFAULT_BACKEND_URL).rstrip("/"),
        internal_token=os.getenv("APP_AGENT_INTERNAL_TOKEN", DEFAULT_INTERNAL_TOKEN).strip()
        or DEFAULT_INTERNAL_TOKEN,
        max_tool_steps=int(os.getenv("AGENT_MAX_TOOL_STEPS", "8")),
        max_tokens_reader=int(os.getenv("AGENT_MAX_TOKENS_READER", "1536")),
        max_tokens_orchestrator=int(os.getenv("AGENT_MAX_TOKENS_ORCHESTRATOR", "2048")),
        max_tokens_coach=int(os.getenv("AGENT_MAX_TOKENS_COACH", "1024")),
        max_image_bytes=int(os.getenv("AGENT_MAX_IMAGE_BYTES", str(10 * 1024 * 1024))),
        request_timeout_sec=float(os.getenv("AGENT_HTTP_TIMEOUT_SEC", "20")),
    )
