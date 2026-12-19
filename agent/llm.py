"""Shared Anthropic SDK wrapper for Claude Haiku 5.5.

Handles:
- Single shared model (`claude-haiku-5-5`) with conservative retry & token guardrails
- Safe image MIME detection and size validation for base64 inputs
- Structured JSON extraction and multi-step tool-use calls
"""

from __future__ import annotations

import base64
import json
import re
from typing import Any

from anthropic import Anthropic

from .config import AgentSettings, get_settings

SUPPORTED_IMAGE_TYPES = ("image/png", "image/jpeg", "image/webp", "image/gif")


class ImageValidationError(ValueError):
    """Raised when an incoming image payload is empty, invalid, or exceeds limits."""


def strip_data_url(raw: str) -> tuple[str, str | None]:
    """Strip an optional `data:<mime>;base64,` prefix and return (base64_str, declared_mime)."""
    text = raw.strip()
    if text.startswith("data:") and "," in text:
        header, payload = text.split(",", 1)
        mime = None
        match = re.match(r"^data:([^;]+);base64$", header, flags=re.IGNORECASE)
        if match:
            mime = match.group(1).lower().strip()
        return payload.strip(), mime
    return text, None


def detect_image_mime(image_bytes: bytes) -> str | None:
    """Detect real image MIME type from magic bytes."""
    if image_bytes.startswith(b"\x89PNG\r\n\x1a\n"):
        return "image/png"
    if image_bytes.startswith(b"\xff\xd8\xff"):
        return "image/jpeg"
    if image_bytes.startswith(b"GIF87a") or image_bytes.startswith(b"GIF89a"):
        return "image/gif"
    if len(image_bytes) >= 12 and image_bytes[:4] == b"RIFF" and image_bytes[8:12] == b"WEBP":
        return "image/webp"
    return None


def prepare_image_block(image_base64: str, max_bytes: int = 10 * 1024 * 1024) -> dict[str, Any]:
    """Validate base64 image payload and return an Anthropic vision image content block."""
    if not image_base64 or not image_base64.strip():
        raise ImageValidationError("Gorsel verisi bos.")

    b64_payload, declared_mime = strip_data_url(image_base64)
    try:
        raw_bytes = base64.b64decode(b64_payload, validate=False)
    except Exception as exc:
        raise ImageValidationError(f"Gecersiz base64 gorsel verisi: {exc}") from exc

    if not raw_bytes:
        raise ImageValidationError("Cozulen gorsel verisi bos.")
    if len(raw_bytes) > max_bytes:
        raise ImageValidationError(f"Gorsel boyutu siniri asiyor ({len(raw_bytes)} > {max_bytes} bayt).")

    detected_mime = detect_image_mime(raw_bytes)
    mime = detected_mime or (declared_mime if declared_mime in SUPPORTED_IMAGE_TYPES else None)
    if mime not in SUPPORTED_IMAGE_TYPES:
        raise ImageValidationError(
            "Desteklenmeyen gorsel formati (PNG, JPEG, WEBP veya GIF bekleniyor)."
        )

    clean_b64 = base64.b64encode(raw_bytes).decode("ascii")
    return {
        "type": "image",
        "source": {
            "type": "base64",
            "media_type": mime,
            "data": clean_b64,
        },
    }


def extract_text_from_response(response: Any) -> str:
    """Concatenate all text content blocks from an Anthropic Message response."""
    parts: list[str] = []
    for block in getattr(response, "content", []):
        if getattr(block, "type", None) == "text":
            parts.append(block.text)
    return "".join(parts).strip()


def extract_json_object(text: str) -> dict[str, Any]:
    """Extract and parse a JSON object from model text (supports fenced ```json blocks)."""
    cleaned = text.strip()
    fence = re.search(r"```(?:json)?\s*(\{.*?\})\s*```", cleaned, flags=re.DOTALL)
    if fence:
        cleaned = fence.group(1).strip()
    else:
        start = cleaned.find("{")
        end = cleaned.rfind("}")
        if start != -1 and end != -1 and end > start:
            cleaned = cleaned[start : end + 1]
    data = json.loads(cleaned)
    if not isinstance(data, dict):
        raise ValueError("Model JSON nesnesi dondurmedi.")
    return data


class HaikuClient:
    """Thin wrapper around the official Anthropic SDK locked to Haiku 5.5."""

    def __init__(self, settings: AgentSettings | None = None, client: Anthropic | None = None) -> None:
        self.settings = settings or get_settings()
        if client is not None:
            self._client = client
        else:
            api_key = self.settings.anthropic_api_key
            if not api_key:
                raise RuntimeError(
                    "ANTHROPIC_API_KEY bulunamadi. Proje kokundeki .env dosyasini kontrol edin."
                )
            # Conservative retry setting to protect shared hackathon API quota.
            self._client = Anthropic(api_key=api_key, max_retries=1)

    @property
    def model(self) -> str:
        return self.settings.model

    def create_message(
        self,
        *,
        system: str,
        messages: list[dict[str, Any]],
        max_tokens: int = 1536,
        tools: list[dict[str, Any]] | None = None,
        tool_choice: dict[str, Any] | None = None,
        temperature: float = 0.0,
    ) -> Any:
        kwargs: dict[str, Any] = {
            "model": self.model,
            "max_tokens": max_tokens,
            "system": system,
            "messages": messages,
            "temperature": temperature,
        }
        if tools:
            kwargs["tools"] = tools
        if tool_choice:
            kwargs["tool_choice"] = tool_choice
        return self._client.messages.create(**kwargs)
