"""FastAPI HTTP server exposing the Python Claude Haiku 5.5 Agent Service to Spring Boot."""

from __future__ import annotations

import logging
from typing import Any

from fastapi import FastAPI, Header, HTTPException

from .config import get_settings
from .orchestrator import NotebookAgentOrchestrator
from .schemas import (
    AgentResult,
    AgentRunRequest,
    NoteReadRequest,
    NoteReaderOutput,
    ReviewQuestionRequest,
    ReviewQuestionResponse,
)

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
logger = logging.getLogger("agent.server")

app = FastAPI(title="Akilli Calisma Defteri - Haiku 5.5 Agent Service", version="0.1.0")

_orchestrator: NotebookAgentOrchestrator | None = None


def _get_orchestrator() -> NotebookAgentOrchestrator:
    global _orchestrator
    if _orchestrator is None:
        _orchestrator = NotebookAgentOrchestrator(settings=get_settings())
    return _orchestrator


def _verify_internal_token(x_internal_token: str | None) -> None:
    expected = get_settings().internal_token
    if expected and x_internal_token != expected:
        raise HTTPException(status_code=403, detail="Gecersiz dahili erisim anahtari.")


@app.get("/health")
def health() -> dict[str, Any]:
    settings = get_settings()
    return {
        "status": "ok",
        "model": settings.model,
        "apiKeyConfigured": bool(settings.anthropic_api_key),
    }


@app.post("/agent/read-note", response_model=NoteReaderOutput)
def read_note_endpoint(
    body: NoteReadRequest,
    x_internal_token: str | None = Header(default=None),
) -> NoteReaderOutput:
    _verify_internal_token(x_internal_token)
    try:
        return _get_orchestrator().read_note(body)
    except Exception as exc:
        logger.exception("read-note failed")
        raise HTTPException(status_code=500, detail=str(exc)) from exc


@app.post("/agent/run", response_model=AgentResult)
def run_agent_endpoint(
    body: AgentRunRequest,
    x_internal_token: str | None = Header(default=None),
) -> AgentResult:
    _verify_internal_token(x_internal_token)
    try:
        return _get_orchestrator().run(body)
    except Exception as exc:
        logger.exception("agent run %s failed", body.runId)
        raise HTTPException(status_code=500, detail=str(exc)) from exc


@app.post("/agent/review-question", response_model=ReviewQuestionResponse)
def review_question_endpoint(
    body: ReviewQuestionRequest,
    x_internal_token: str | None = Header(default=None),
) -> ReviewQuestionResponse:
    _verify_internal_token(x_internal_token)
    try:
        question = _get_orchestrator().make_review_question(body)
        return ReviewQuestionResponse(question=question)
    except Exception as exc:
        logger.exception("review-question failed for user %s", body.userId)
        raise HTTPException(status_code=500, detail=str(exc)) from exc
