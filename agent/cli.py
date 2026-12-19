"""Standalone CLI to test Note Reader MVP, full agent modes, and SymPy tools locally.

Examples:
  python -m agent.cli read-note path/to/handwriting.png
  python -m agent.cli run --mode CHECK --image path/to/handwriting.png
  python -m agent.cli run --mode CHECK --text "1: d/dx sin(x^2)" --text "2: = cos(x^2)"
  python -m agent.cli verify-math derivative "sin(x^2)" "cos(x^2)"
"""

from __future__ import annotations

import argparse
import base64
import json
import uuid
from pathlib import Path

from .agents.note_reader import read_note_file
from .llm import HaikuClient
from .memory_client import InMemoryBridge
from .orchestrator import NotebookAgentOrchestrator
from .schemas import AgentMode, AgentRunRequest, TextBlock
from .tools.math_tools import run_verify_math


def _parse_text_block(raw: str, default_line: int) -> TextBlock:
    if ":" in raw:
        head, body = raw.split(":", 1)
        if head.strip().isdigit():
            return TextBlock(line=int(head.strip()), text=body.strip())
    return TextBlock(line=default_line, text=raw.strip())


def main() -> None:
    parser = argparse.ArgumentParser(description="Akilli Calisma Defteri Agent CLI")
    sub = parser.add_subparsers(dest="command", required=True)

    p_read = sub.add_parser("read-note", help="El yazisi gorselini Note Reader MVP ile oku")
    p_read.add_argument("image", type=Path, help="PNG/JPEG/WEBP gorsel dosya yolu")

    p_run = sub.add_parser("run", help="CHECK / CONTINUE / SOLVE akisini yerel hafiza ile test et")
    p_run.add_argument("--mode", choices=["CHECK", "CONTINUE", "SOLVE"], default="CHECK")
    p_run.add_argument("--image", type=Path, default=None, help="Opsiyonel gorsel dosya yolu")
    p_run.add_argument(
        "--text",
        action="append",
        default=[],
        help="Opsiyonel metin satiri ('1: d/dx sin(x^2)' gibi; birden fazla kez verilebilir)",
    )

    p_math = sub.add_parser("verify-math", help="SymPy matematik dogrulama aracini test et")
    p_math.add_argument(
        "operation", choices=["derivative", "integral", "equivalence", "equation", "arithmetic"]
    )
    p_math.add_argument("expression")
    p_math.add_argument("student_answer", nargs="?", default="")
    p_math.add_argument("--var", default="x")

    args = parser.parse_args()

    if args.command == "verify-math":
        res = run_verify_math(
            {
                "operation": args.operation,
                "expression": args.expression,
                "student_answer": args.student_answer,
                "variable": args.var,
            }
        )
        print(json.dumps(res, ensure_ascii=False, indent=2))
        return

    if args.command == "read-note":
        llm = HaikuClient()
        output, duration_ms, summary = read_note_file(llm, args.image)
        print(
            json.dumps(
                {
                    "summary": summary,
                    "durationMs": duration_ms,
                    "output": output.model_dump(),
                },
                ensure_ascii=False,
                indent=2,
            )
        )
        return

    if args.command == "run":
        image_b64 = None
        if args.image is not None:
            image_b64 = base64.b64encode(args.image.read_bytes()).decode("ascii")
        text_blocks = [_parse_text_block(t, i + 1) for i, t in enumerate(args.text)]
        if not image_b64 and not text_blocks:
            parser.error("--image veya en az bir --text belirtmelisiniz.")

        bridge = InMemoryBridge(seed_demo=True)
        orchestrator = NotebookAgentOrchestrator(bridge=bridge)
        req = AgentRunRequest(
            runId=str(uuid.uuid4()),
            userId=1,
            notebookId=1,
            pageId=1,
            mode=AgentMode(args.mode),
            imageBase64=image_b64,
            textBlocks=text_blocks,
            userProfile=bridge.default_profile(1),
        )
        result = orchestrator.run(req)
        print(
            json.dumps(
                {
                    "result": result.model_dump(),
                    "traces": bridge.traces,
                },
                ensure_ascii=False,
                indent=2,
            )
        )


if __name__ == "__main__":
    main()
