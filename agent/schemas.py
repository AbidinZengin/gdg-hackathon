"""Pydantic v2 schemas matching the Spring Boot backend contract (`com.gdg.notebook.agent`)."""

from __future__ import annotations

import math
from enum import Enum
from typing import Any

from pydantic import BaseModel, ConfigDict, Field


# Page geometry constants (must match com.gdg.notebook.config.PageGeometry)
PAGE_WIDTH = 1000.0
PAGE_HEIGHT = 1414.0
LINE_HEIGHT = 40.0
LINE_COUNT = math.ceil(PAGE_HEIGHT / LINE_HEIGHT)


def line_of_y(y: float) -> int:
    line = math.floor(y / LINE_HEIGHT) + 1
    return max(1, min(LINE_COUNT, line))


class AgentMode(str, Enum):
    CHECK = "CHECK"
    CONTINUE = "CONTINUE"
    SOLVE = "SOLVE"


class FeedbackType(str, Enum):
    ERROR = "ERROR"
    MISSING = "MISSING"
    EXTRA = "EXTRA"
    ALTERNATIVE = "ALTERNATIVE"


class MistakeKind(str, Enum):
    ERROR = "ERROR"
    MISSING = "MISSING"


class CheatSheetKind(str, Enum):
    FORMULA = "FORMULA"
    HIGHLIGHT = "HIGHLIGHT"
    CONCEPT = "CONCEPT"


class TextBlock(BaseModel):
    line: int
    text: str


class LineBox(BaseModel):
    x: float
    y: float
    width: float
    height: float


class MemoryHit(BaseModel):
    kind: str
    id: int
    title: str
    content: str | None = None
    count: int | None = None
    source: str | None = None


class UserProfileView(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    userId: int
    language: str | None = "tr"
    level: str | None = "orta"
    feedbackStyle: str | None = None
    styleProfile: dict[str, Any] = Field(default_factory=dict)
    calibrated: bool = False
    topMistakes: list[MemoryHit] = Field(default_factory=list)


class AgentRunRequest(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    runId: str
    userId: int
    notebookId: int
    pageId: int
    mode: AgentMode
    imageBase64: str | None = None
    textBlocks: list[TextBlock] = Field(default_factory=list)
    pdfText: str | None = None
    lastLineBox: LineBox | None = None
    userProfile: UserProfileView | None = None


class ReadingLine(BaseModel):
    line: int = Field(ge=1)
    text: str
    latex: str | None = None
    confidence: float = Field(ge=0.0, le=1.0)


class UncertainSpan(BaseModel):
    line: int = Field(ge=1)
    snippet: str
    reason: str


class NoteReaderOutput(BaseModel):
    """Structured output produced by the independent Note Reader Agent."""

    lines: list[ReadingLine] = Field(default_factory=list)
    subject_guess: str | None = None
    unreadable_spans: list[UncertainSpan] = Field(default_factory=list)
    overall_confidence: float = Field(default=0.0, ge=0.0, le=1.0)
    needs_clarification: bool = False
    clarification_prompt: str | None = None


class FeedbackItem(BaseModel):
    type: FeedbackType
    line: int = Field(ge=1)
    text: str
    latex: str | None = None
    mistakeId: int | None = None


class Suggestion(BaseModel):
    line: int = Field(ge=1)
    text: str
    latex: str | None = None


class SolutionStep(BaseModel):
    index: int = Field(ge=1)
    line: int = Field(ge=1)
    latex: str
    reason: str


class AgentResult(BaseModel):
    """Exact JSON contract expected by Java `com.gdg.notebook.agent.AgentResult`."""

    runId: str
    mode: AgentMode
    reading: list[ReadingLine] = Field(default_factory=list)
    items: list[FeedbackItem] = Field(default_factory=list)
    suggestion: Suggestion | None = None
    steps: list[SolutionStep] = Field(default_factory=list)


class ReviewQuestionRequest(BaseModel):
    runId: str
    userId: int
    mistake: MemoryHit
    userProfile: UserProfileView | None = None


class ReviewQuestionResponse(BaseModel):
    question: str


class NoteReadRequest(BaseModel):
    imageBase64: str
    textBlocks: list[TextBlock] = Field(default_factory=list)
    pdfText: str | None = None
    styleProfile: dict[str, Any] = Field(default_factory=dict)
