"""Unit tests for schemas, ToolPolicy, confidence guard, image validation, and multi-step tool loop."""

from __future__ import annotations

import base64
import json
import unittest
from types import SimpleNamespace
from typing import Any

from agent.agents.solution_checker import ToolPolicy, _apply_confidence_guard
from agent.config import AgentSettings
from agent.llm import HaikuClient, ImageValidationError, detect_image_mime, prepare_image_block
from agent.memory_client import InMemoryBridge
from agent.orchestrator import NotebookAgentOrchestrator
from agent.schemas import (
    AgentMode,
    AgentRunRequest,
    FeedbackItem,
    FeedbackType,
    MemoryHit,
    ReadingLine,
    ReviewQuestionRequest,
    TextBlock,
    line_of_y,
)

# Valid 1x1 transparent PNG
PNG_1X1_B64 = (
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII="
)


class FakeAnthropicClient:
    """Deterministic fake Anthropic Messages client for testing multi-step tool loops."""

    def __init__(self, responses: list[list[Any]]) -> None:
        self._responses = list(responses)
        self.calls: list[dict[str, Any]] = []
        self.messages = self

    def create(self, **kwargs: Any) -> Any:
        self.calls.append(kwargs)
        content = self._responses.pop(0)
        return SimpleNamespace(content=content)


def _settings() -> AgentSettings:
    return AgentSettings(
        anthropic_api_key="test-key-not-real",
        model="claude-haiku-5-5",
        backend_internal_url="http://localhost:8080",
        internal_token="test-token",
        max_tool_steps=6,
        max_tokens_reader=1024,
        max_tokens_orchestrator=1536,
        max_tokens_coach=512,
        max_image_bytes=1024 * 1024,
        request_timeout_sec=5.0,
    )


class PolicyAndGuardTests(unittest.TestCase):
    def test_tool_policy_check_mode_never_exposes_solution_tool(self) -> None:
        names = {t["name"] for t in ToolPolicy.tools_for_mode(AgentMode.CHECK)}
        self.assertIn("search_memory", names)
        self.assertIn("verify_math", names)
        self.assertIn("log_mistake", names)
        self.assertIn("submit_check_result", names)
        self.assertNotIn("submit_solve_result", names)
        self.assertNotIn("submit_continue_result", names)

    def test_confidence_guard_blocks_error_on_low_confidence_line(self) -> None:
        reading = [
            ReadingLine(line=1, text="d/dx sin(x^2)", latex=None, confidence=0.95),
            ReadingLine(line=2, text="???", latex=None, confidence=0.30),
        ]
        items = [
            FeedbackItem(type=FeedbackType.ERROR, line=2, text="Yanlis islem", mistakeId=5),
        ]
        guarded = _apply_confidence_guard(items, reading)
        self.assertEqual(len(guarded), 1)
        self.assertEqual(guarded[0].type, FeedbackType.ALTERNATIVE)
        self.assertIsNone(guarded[0].mistakeId)

    def test_image_validation_and_geometry(self) -> None:
        block = prepare_image_block("data:image/png;base64," + PNG_1X1_B64)
        self.assertEqual(block["source"]["media_type"], "image/png")
        self.assertEqual(detect_image_mime(base64.b64decode(PNG_1X1_B64)), "image/png")
        with self.assertRaises(ImageValidationError):
            prepare_image_block("not-valid-image-data")
        self.assertEqual(line_of_y(0), 1)
        self.assertEqual(line_of_y(120), 4)


class OrchestratorLoopTests(unittest.TestCase):
    def test_check_flow_multi_step_tool_loop(self) -> None:
        note_json = json.dumps(
            {
                "lines": [
                    {"line": 1, "text": "d/dx sin(x^2)", "latex": "\\frac{d}{dx}\\sin(x^2)", "confidence": 0.96},
                    {"line": 2, "text": "= cos(x^2)", "latex": "=\\cos(x^2)", "confidence": 0.92},
                ],
                "subject_guess": "Matematik - Turev",
                "unreadable_spans": [],
                "overall_confidence": 0.94,
                "needs_clarification": False,
                "clarification_prompt": None,
            }
        )
        fake = FakeAnthropicClient(
            [
                # 1) Note Reader response
                [SimpleNamespace(type="text", text=note_json)],
                # 2) Checker calls search_memory + verify_math
                [
                    SimpleNamespace(
                        type="tool_use",
                        id="tu_1",
                        name="search_memory",
                        input={"query": "zincir"},
                    ),
                    SimpleNamespace(
                        type="tool_use",
                        id="tu_2",
                        name="verify_math",
                        input={
                            "operation": "derivative",
                            "expression": "sin(x^2)",
                            "student_answer": "cos(x^2)",
                        },
                    ),
                ],
                # 3) Checker logs recurring mistake + saves cheatsheet
                [
                    SimpleNamespace(
                        type="tool_use",
                        id="tu_3",
                        name="log_mistake",
                        input={
                            "kind": "MISSING",
                            "concept": "Zincir kuralı - iç türev",
                            "root_cause": "Ic fonksiyonun turevi yazilmadi.",
                            "weight": 2,
                        },
                    ),
                    SimpleNamespace(
                        type="tool_use",
                        id="tu_4",
                        name="save_cheatsheet",
                        input={
                            "kind": "FORMULA",
                            "title": "Zincir kuralı",
                            "content": "Dis turev carpi ic turev.",
                            "latex": "\\frac{d}{dx}f(g(x)) = f'(g(x))\\cdot g'(x)",
                        },
                    ),
                ],
                # 4) Checker submits final CHECK feedback
                [
                    SimpleNamespace(
                        type="tool_use",
                        id="tu_5",
                        name="submit_check_result",
                        input={
                            "items": [
                                {
                                    "type": "MISSING",
                                    "line": 2,
                                    "text": "İç fonksiyonun türevi eksik. Bu eksiği 2. kez yapıyorsun.",
                                    "latex": None,
                                    "mistakeId": 1,
                                }
                            ]
                        },
                    )
                ],
            ]
        )
        bridge = InMemoryBridge(seed_demo=True)
        llm = HaikuClient(settings=_settings(), client=fake)  # type: ignore[arg-type]
        orchestrator = NotebookAgentOrchestrator(settings=_settings(), llm=llm, bridge=bridge)

        req = AgentRunRequest(
            runId="run-test-1",
            userId=1,
            notebookId=1,
            pageId=1,
            mode=AgentMode.CHECK,
            imageBase64=PNG_1X1_B64,
            textBlocks=[TextBlock(line=1, text="d/dx sin(x^2)")],
            userProfile=bridge.default_profile(1),
        )
        result = orchestrator.run(req)

        self.assertEqual(result.mode, AgentMode.CHECK)
        self.assertEqual(len(result.reading), 2)
        self.assertEqual(len(result.items), 1)
        self.assertEqual(result.items[0].type, FeedbackType.MISSING)
        self.assertEqual(result.items[0].mistakeId, 1)
        self.assertIsNone(result.suggestion)
        self.assertEqual(result.steps, [])

        # Demo mistake count incremented from 1 -> 2
        self.assertEqual(bridge.mistakes[0].count, 2)
        # Live traces recorded for every tool step
        trace_tools = [t["tool"] for t in bridge.traces]
        self.assertIn("read_handwriting", trace_tools)
        self.assertIn("search_memory", trace_tools)
        self.assertIn("verify_math", trace_tools)
        self.assertIn("log_mistake", trace_tools)
        self.assertIn("save_cheatsheet", trace_tools)
        self.assertIn("submit_check_result", trace_tools)

    def test_review_question_generation(self) -> None:
        fake = FakeAnthropicClient(
            [[SimpleNamespace(type="text", text="d/dx e^(3x^2) türevini adım adım hesapla.")]]
        )
        bridge = InMemoryBridge(seed_demo=True)
        llm = HaikuClient(settings=_settings(), client=fake)  # type: ignore[arg-type]
        orchestrator = NotebookAgentOrchestrator(settings=_settings(), llm=llm, bridge=bridge)

        q = orchestrator.make_review_question(
            ReviewQuestionRequest(
                runId="rev-1",
                userId=1,
                mistake=MemoryHit(
                    kind="MISTAKE_MISSING",
                    id=1,
                    title="Zincir kuralı - iç türev",
                    content="Ic turev unutuldu",
                    count=2,
                ),
                userProfile=bridge.default_profile(1),
            )
        )
        self.assertIn("e^(3x^2)", q)
        self.assertEqual(bridge.traces[-1]["tool"], "make_review_question")


if __name__ == "__main__":
    unittest.main()
