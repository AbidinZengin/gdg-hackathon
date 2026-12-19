"""Top-level Agent Orchestrator coordinating Note Reader, Solution Checker, and Learning Coach."""

from __future__ import annotations

from .agents.learning_coach import generate_review_question
from .agents.note_reader import read_note_image
from .agents.solution_checker import run_solution_checker
from .config import AgentSettings, get_settings
from .llm import HaikuClient
from .memory_client import HttpBackendBridge, MemoryBridge
from .schemas import (
    AgentResult,
    AgentRunRequest,
    NoteReadRequest,
    NoteReaderOutput,
    ReviewQuestionRequest,
)


class NotebookAgentOrchestrator:
    """Orchestrates the 3 Haiku 5.5 agents behind the backend's `AgentOrchestrator` contract."""

    def __init__(
        self,
        settings: AgentSettings | None = None,
        llm: HaikuClient | None = None,
        bridge: MemoryBridge | None = None,
    ) -> None:
        self.settings = settings or get_settings()
        self.llm = llm or HaikuClient(self.settings)
        self.bridge: MemoryBridge = bridge or HttpBackendBridge(self.settings)

    def read_note(self, request: NoteReadRequest) -> NoteReaderOutput:
        output, _, _ = read_note_image(
            self.llm,
            image_base64=request.imageBase64,
            text_blocks=request.textBlocks,
            pdf_text=request.pdfText,
            style_profile=request.styleProfile,
        )
        return output

    def run(self, request: AgentRunRequest) -> AgentResult:
        style_profile = request.userProfile.styleProfile if request.userProfile else None
        glyphs = []
        get_glyphs = getattr(self.bridge, "get_glyphs", None)
        if request.imageBase64 and get_glyphs:
            glyphs = get_glyphs(request.userId)
        reading, read_ms, read_summary = read_note_image(
            self.llm,
            image_base64=request.imageBase64,
            text_blocks=request.textBlocks,
            pdf_text=request.pdfText,
            style_profile=style_profile,
            glyphs=glyphs,
        )
        self.bridge.emit_trace(request.runId, "read_handwriting", read_ms, read_summary, ok=True)
        return run_solution_checker(self.llm, self.bridge, request, reading)

    def make_review_question(self, request: ReviewQuestionRequest) -> str:
        return generate_review_question(self.llm, self.bridge, request)
