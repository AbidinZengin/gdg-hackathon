"""Bridge client connecting the Python agent service to Spring Boot's MemoryPort & TraceSink.

When running standalone (e.g. local CLI testing without Spring Boot), automatically supports
an in-memory fallback so Note Reader / Solution Checker / Learning Coach can be tested offline
from MySQL.
"""

from __future__ import annotations

import json
import logging
import urllib.error
import urllib.request
from typing import Any, Protocol

from .config import AgentSettings, get_settings
from .schemas import CheatSheetKind, MemoryHit, MistakeKind, UserProfileView

logger = logging.getLogger(__name__)


class MemoryBridge(Protocol):
    def search(self, user_id: int, notebook_id: int, query: str) -> list[MemoryHit]: ...

    def log_mistake(
        self, user_id: int, kind: MistakeKind, concept: str, root_cause: str, weight: int
    ) -> MemoryHit: ...

    def upsert_cheatsheet(
        self,
        user_id: int,
        notebook_id: int,
        kind: CheatSheetKind,
        title: str,
        content: str,
        latex: str | None,
        source_page_id: int | None,
    ) -> MemoryHit: ...

    def update_style_profile(self, user_id: int, style_profile: dict[str, Any]) -> None: ...

    def emit_trace(
        self, run_id: str, tool: str, duration_ms: int, summary: str, ok: bool = True
    ) -> None: ...


class HttpBackendBridge:
    """Calls Spring Boot's `/internal/agent/*` endpoints backed by `MemoryPort` and `TraceSink`."""

    def __init__(self, settings: AgentSettings | None = None) -> None:
        self.settings = settings or get_settings()

    def get_glyphs(self, user_id: int) -> list[dict[str, Any]]:
        try:
            url = f"{self.settings.backend_internal_url}/api/users/{int(user_id)}/glyphs"
            req = urllib.request.Request(url, headers={"X-Internal-Token": self.settings.internal_token})
            with urllib.request.urlopen(req, timeout=3) as resp:
                data = json.loads(resp.read(2_000_000))
            return data if isinstance(data, list) else []
        except (OSError, ValueError):
            logger.warning("Handwriting calibration unavailable; continuing without reference")
            return []

    def _post(self, path: str, payload: dict[str, Any]) -> Any:
        url = f"{self.settings.backend_internal_url}{path}"
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        req = urllib.request.Request(
            url,
            data=body,
            method="POST",
            headers={
                "Content-Type": "application/json; charset=utf-8",
                "X-Internal-Token": self.settings.internal_token,
            },
        )
        with urllib.request.urlopen(req, timeout=self.settings.request_timeout_sec) as resp:
            raw = resp.read().decode("utf-8").strip()
            return json.loads(raw) if raw else None

    def search(self, user_id: int, notebook_id: int, query: str) -> list[MemoryHit]:
        data = self._post(
            "/internal/agent/memory/search",
            {"userId": user_id, "notebookId": notebook_id, "query": query},
        )
        return [MemoryHit.model_validate(item) for item in (data or [])]

    def log_mistake(
        self, user_id: int, kind: MistakeKind, concept: str, root_cause: str, weight: int
    ) -> MemoryHit:
        clamped_weight = max(1, min(3, int(weight)))
        data = self._post(
            "/internal/agent/memory/mistake",
            {
                "userId": user_id,
                "kind": kind.value,
                "concept": concept,
                "rootCause": root_cause,
                "weight": clamped_weight,
            },
        )
        return MemoryHit.model_validate(data)

    def upsert_cheatsheet(
        self,
        user_id: int,
        notebook_id: int,
        kind: CheatSheetKind,
        title: str,
        content: str,
        latex: str | None,
        source_page_id: int | None,
    ) -> MemoryHit:
        data = self._post(
            "/internal/agent/memory/cheatsheet",
            {
                "userId": user_id,
                "notebookId": notebook_id,
                "kind": kind.value,
                "title": title,
                "content": content,
                "latex": latex,
                "sourcePageId": source_page_id,
            },
        )
        return MemoryHit.model_validate(data)

    def update_style_profile(self, user_id: int, style_profile: dict[str, Any]) -> None:
        self._post(
            "/internal/agent/memory/style-profile",
            {"userId": user_id, "styleProfile": style_profile},
        )

    def emit_trace(
        self, run_id: str, tool: str, duration_ms: int, summary: str, ok: bool = True
    ) -> None:
        try:
            self._post(
                "/internal/agent/trace",
                {
                    "runId": run_id,
                    "tool": tool,
                    "durationMs": int(max(0, duration_ms)),
                    "summary": summary[:1000],
                    "ok": ok,
                },
            )
        except (urllib.error.URLError, TimeoutError, OSError) as exc:
            # Trace delivery must never crash the agent run itself.
            logger.warning("Trace emit failed for %s (%s): %s", run_id, tool, exc)


class InMemoryBridge:
    """Local in-memory MemoryBridge with Ayse demo seed data for standalone tests and CLI runs."""

    def __init__(self, seed_demo: bool = True) -> None:
        self._next_id = 100
        self.traces: list[dict[str, Any]] = []
        self.cheatsheet: list[MemoryHit] = []
        self.mistakes: list[MemoryHit] = []
        self.style_profiles: dict[int, dict[str, Any]] = {}

        if seed_demo:
            self.cheatsheet.extend(
                [
                    MemoryHit(
                        kind="CHEATSHEET_FORMULA",
                        id=1,
                        title="Kuvvet kuralı",
                        content="\\frac{d}{dx}x^n = n x^{n-1} | Üs başa iner, üs bir azalır.",
                        source="Türev çalışması",
                    ),
                    MemoryHit(
                        kind="CHEATSHEET_FORMULA",
                        id=2,
                        title="Sinüsün türevi",
                        content="\\frac{d}{dx}\\sin x = \\cos x | sin'in türevi cos'tur.",
                        source="Türev çalışması",
                    ),
                ]
            )
            self.mistakes.append(
                MemoryHit(
                    kind="MISTAKE_MISSING",
                    id=1,
                    title="Zincir kuralı - iç türev",
                    content="Bileşke fonksiyonda iç fonksiyonun türevi ile çarpılmadı.",
                    count=1,
                )
            )

    def default_profile(self, user_id: int = 1) -> UserProfileView:
        return UserProfileView(
            userId=user_id,
            language="tr",
            level="orta",
            feedbackStyle="puf_nokta",
            styleProfile=self.style_profiles.get(user_id, {}),
            calibrated=False,
            topMistakes=list(self.mistakes[:5]),
        )

    def search(self, user_id: int, notebook_id: int, query: str) -> list[MemoryHit]:
        q = (query or "").strip().lower()
        if not q:
            return list(self.cheatsheet[:8]) + list(self.mistakes[:8])
        results: list[MemoryHit] = []
        for item in self.cheatsheet + self.mistakes:
            haystack = f"{item.title} {item.content or ''}".lower()
            if q in haystack:
                results.append(item)
        return results[:12]

    def log_mistake(
        self, user_id: int, kind: MistakeKind, concept: str, root_cause: str, weight: int
    ) -> MemoryHit:
        target_kind = f"MISTAKE_{kind.value}"
        for idx, existing in enumerate(self.mistakes):
            if existing.kind == target_kind and existing.title.lower() == concept.strip().lower():
                updated = existing.model_copy(
                    update={"count": (existing.count or 1) + 1, "content": root_cause}
                )
                self.mistakes[idx] = updated
                return updated
        self._next_id += 1
        created = MemoryHit(
            kind=target_kind,
            id=self._next_id,
            title=concept.strip(),
            content=root_cause.strip(),
            count=1,
        )
        self.mistakes.append(created)
        return created

    def upsert_cheatsheet(
        self,
        user_id: int,
        notebook_id: int,
        kind: CheatSheetKind,
        title: str,
        content: str,
        latex: str | None,
        source_page_id: int | None,
    ) -> MemoryHit:
        target_kind = f"CHEATSHEET_{kind.value}"
        full_content = f"{latex} | {content}" if latex else content
        for idx, existing in enumerate(self.cheatsheet):
            if existing.kind == target_kind and existing.title.lower() == title.strip().lower():
                updated = existing.model_copy(update={"content": full_content})
                self.cheatsheet[idx] = updated
                return updated
        self._next_id += 1
        created = MemoryHit(
            kind=target_kind,
            id=self._next_id,
            title=title.strip(),
            content=full_content,
            source="Türev çalışması",
        )
        self.cheatsheet.append(created)
        return created

    def update_style_profile(self, user_id: int, style_profile: dict[str, Any]) -> None:
        self.style_profiles[user_id] = dict(style_profile)

    def emit_trace(
        self, run_id: str, tool: str, duration_ms: int, summary: str, ok: bool = True
    ) -> None:
        self.traces.append(
            {
                "runId": run_id,
                "tool": tool,
                "durationMs": int(max(0, duration_ms)),
                "summary": summary,
                "status": "OK" if ok else "ERROR",
            }
        )
