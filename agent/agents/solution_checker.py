"""Solution Checker & Study Orchestration Agent (CHECK, CONTINUE, SOLVE).

Key architectural guarantees (matching TEAM_PLAN.md & DATA_MODEL.md):
- PersonalizationRouter builds a concise tailored prompt from UserProfileView (language, level,
  feedback_style, style_profile, top past mistakes).
- ToolPolicy strictly controls which tools and output fields Claude receives in each mode:
  * CHECK: NEVER exposes `steps` or `suggestion` (solution is withheld in code, not just prompt).
  * CONTINUE: ONLY exposes a single-step `suggestion`.
  * SOLVE: Exposes step-by-step `steps[]`.
- Real multi-step Anthropic tool-calling loop with live `TraceSink` emission on every tool call.
- Confidence guard in code: lines with low/uncertain reading confidence (< 0.55) are NEVER
  flagged as `ERROR` or `MISSING`.
"""

from __future__ import annotations

import json
import time
from typing import Any

from ..llm import HaikuClient, extract_json_object, extract_text_from_response
from ..memory_client import MemoryBridge
from ..schemas import (
    AgentMode,
    AgentResult,
    AgentRunRequest,
    FeedbackItem,
    FeedbackType,
    NoteReaderOutput,
    ReadingLine,
    SolutionStep,
    Suggestion,
    UserProfileView,
    line_of_y,
)
from ..tools.math_tools import VERIFY_MATH_TOOL_SCHEMA, run_verify_math
from ..tools.memory_tools import (
    LOG_MISTAKE_TOOL_SCHEMA,
    SAVE_CHEATSHEET_TOOL_SCHEMA,
    SEARCH_MEMORY_TOOL_SCHEMA,
    UPDATE_STYLE_PROFILE_TOOL_SCHEMA,
    execute_memory_tool,
)

# ---------------------------------------------------------------------------
# Terminal structured-output tools enforced by ToolPolicy
# ---------------------------------------------------------------------------

SUBMIT_CHECK_TOOL_SCHEMA: dict[str, Any] = {
    "name": "submit_check_result",
    "description": (
        "CHECK modu analizini sonlandir ve sayfa kenarina yazilacak geri bildirim notlarini gonder. "
        "DIKKAT: Tam cozumu verme; yalnizca hata/eksik/fazlalik/alternatif yol notlarini gonder."
    ),
    "input_schema": {
        "type": "object",
        "properties": {
            "items": {
                "type": "array",
                "description": "Sayfa kenari notlari (bos liste = hata yok).",
                "items": {
                    "type": "object",
                    "properties": {
                        "type": {
                            "type": "string",
                            "enum": ["ERROR", "MISSING", "EXTRA", "ALTERNATIVE"],
                        },
                        "line": {"type": "integer", "minimum": 1},
                        "text": {
                            "type": "string",
                            "description": (
                                "Kisa, anlasilir ogretmen notu. Hafizadan eslesen tekrar hatasiysa "
                                "'Bu eksigi/hatayi X. kez yapiyorsun.' gibi atif ekle."
                            ),
                        },
                        "latex": {"type": ["string", "null"]},
                        "mistakeId": {
                            "type": ["integer", "null"],
                            "description": "log_mistake aracindan donen mistakeId (ERROR/MISSING ise).",
                        },
                    },
                    "required": ["type", "line", "text"],
                },
            }
        },
        "required": ["items"],
    },
}

SUBMIT_CONTINUE_TOOL_SCHEMA: dict[str, Any] = {
    "name": "submit_continue_result",
    "description": "CONTINUE modu icin yalnizca TEK BIR sonraki adim onerisi gonder.",
    "input_schema": {
        "type": "object",
        "properties": {
            "line": {"type": "integer", "minimum": 1},
            "text": {
                "type": "string",
                "description": "Satir sonuna hayalet yazi olarak yazilacak tek adimlik kisa oneri.",
            },
            "latex": {"type": ["string", "null"]},
        },
        "required": ["line", "text"],
    },
}

SUBMIT_SOLVE_TOOL_SCHEMA: dict[str, Any] = {
    "name": "submit_solve_result",
    "description": "SOLVE modu icin tiklandikca sirayla acilacak adim adim cozumu gonder.",
    "input_schema": {
        "type": "object",
        "properties": {
            "steps": {
                "type": "array",
                "minItems": 1,
                "items": {
                    "type": "object",
                    "properties": {
                        "index": {"type": "integer", "minimum": 1},
                        "line": {"type": "integer", "minimum": 1},
                        "latex": {"type": "string", "description": "Adimin matematiksel/sembolik ifadesi."},
                        "reason": {"type": "string", "description": "Bu adimin kisa pedagojik gerekcesi."},
                    },
                    "required": ["index", "line", "latex", "reason"],
                },
            }
        },
        "required": ["steps"],
    },
}

SUBMIT_TOOL_BY_MODE: dict[AgentMode, str] = {
    AgentMode.CHECK: "submit_check_result",
    AgentMode.CONTINUE: "submit_continue_result",
    AgentMode.SOLVE: "submit_solve_result",
}


class ToolPolicy:
    """Enforces in code which tools Claude is allowed to invoke in each AgentMode."""

    @staticmethod
    def tools_for_mode(mode: AgentMode) -> list[dict[str, Any]]:
        if mode == AgentMode.CHECK:
            # Notice: NO full-solution tool or steps schema is exposed in CHECK mode!
            return [
                SEARCH_MEMORY_TOOL_SCHEMA,
                VERIFY_MATH_TOOL_SCHEMA,
                LOG_MISTAKE_TOOL_SCHEMA,
                SAVE_CHEATSHEET_TOOL_SCHEMA,
                UPDATE_STYLE_PROFILE_TOOL_SCHEMA,
                SUBMIT_CHECK_TOOL_SCHEMA,
            ]
        if mode == AgentMode.CONTINUE:
            return [
                SEARCH_MEMORY_TOOL_SCHEMA,
                VERIFY_MATH_TOOL_SCHEMA,
                SUBMIT_CONTINUE_TOOL_SCHEMA,
            ]
        if mode == AgentMode.SOLVE:
            return [
                SEARCH_MEMORY_TOOL_SCHEMA,
                VERIFY_MATH_TOOL_SCHEMA,
                SAVE_CHEATSHEET_TOOL_SCHEMA,
                SUBMIT_SOLVE_TOOL_SCHEMA,
            ]
        raise ValueError(f"Desteklenmeyen mod: {mode}")


class PersonalizationRouter:
    """Builds mode-specific system prompts personalized to the student's profile and past mistakes."""

    @staticmethod
    def build_system_prompt(mode: AgentMode, profile: UserProfileView | None) -> str:
        lang = (profile.language if profile and profile.language else "tr").lower()
        level = (profile.level if profile and profile.level else "orta").lower()
        style = (profile.feedbackStyle if profile and profile.feedbackStyle else "puf_nokta").lower()
        lang_label = "Turkce" if lang.startswith("tr") else lang

        style_notes = ""
        if profile and profile.styleProfile:
            style_notes = (
                "\nOgrencinin yazma tarzi profili (kendi ifadesine yakin ve kisa yaz): "
                + json.dumps(profile.styleProfile, ensure_ascii=False)
            )

        top_mistakes_text = ""
        if profile and profile.topMistakes:
            lines = [
                f"- [{m.kind}] {m.title} (tekrar={m.count or 1}): {m.content or ''}"
                for m in profile.topMistakes[:5]
            ]
            top_mistakes_text = "\nOgrencinin en sik yaptigi gecmis hatalar:\n" + "\n".join(lines)

        common = f"""\
Sen 'Akilli Calisma Defteri' uygulamasinin pedagojik yapay zeka ajanisin.
Dil: {lang_label} | Ogrenci seviyesi: {level} | Geri bildirim tarzi: {style}.{style_notes}{top_mistakes_text}

ARAC KULLANIM KURALLARI:
1. Gecmis hatalari ve kayitli formulleri kontrol etmek icin `search_memory` aracini cagir.
2. Sayfada matematik/fizik/sayisal islem veya turev/integral/denklem gecisi varsa `verify_math` aracini MUTLAKA cagir; sozel/Ingilizce/tarih notlarinda `verify_math` CAGIRMA.
3. Okuma guveni 0.55'in altinda olan satirlara ASLA ERROR veya MISSING deme ve `log_mistake` cagirma. Belirsizligi hata diye kaydetme; okunabilir diger satirlari analiz et.
4. Okuma guveni 0.65 ve uzerindeyse dogrudan analiz et. 0.35-0.65 arasinda once konu, cumle ve komsu satirlardan anlam cikar; teyit isteme. 0.35 altindaki, sonucu ciddi sekilde etkileyebilecek belirsizligi once sayfanin tamami, komsu satirlar, kullanici profili ve varsa PDF baglamiyla cozmeye calis. Ancak bu baglamla cozumlenemezse gerekli teyit sorusunu sor. Onemsiz belirsizligi atla, okunabilir satirlari analiz etmeye devam et. Sayfa basina teyit sayisi siniri yoktur; ayni soruyu tekrarlama. "World War II" gibi baglamda acik ifadeleri sorma. Belirsiz bir okuma uzerinden kesin hata iddia etme.
5. Notlar defter kenarina yazilacagi icin KISA, NET ve ogrencinin seviyesine uygun olsun (en fazla 1-2 cumle).
"""

        if mode == AgentMode.CHECK:
            return (
                common
                + """
MOD: CHECK (Kontrol Et)
- Ogrencinin cozumunu satir satir incele. TAM COZUMU VERME; yalnizca yonlendirici geri bildirim ver.
- Geri bildirim turleri:
  * ERROR: Kesin yanlis islem veya kavram.
  * MISSING: Eksik adim, ic turev, tanim kosulu veya birim.
  * EXTRA: Gereksiz uzun adim ve daha kisa yol onerisi.
  * ALTERNATIVE: Alternatif yol, tebrik/dogrulama notu veya okuma teyidi.
- Kesin dogrulanan her ERROR veya MISSING icin `log_mistake` cagir!
  * Eger hata ogrencinin gecmis hatasiyla ayni kavramsa (or. 'Zincir kuralı - iç türev'), `log_mistake` cagrisinda AYNI `concept` etiketini kullan ki sayac artsin.
  * `log_mistake` sonucundaki `mistakeId` degerini `submit_check_result` icindeki ilgili ogeye yaz ve `count >= 2` ise metinde "Bu eksigi/hatayi {count}. kez yapiyorsun." diye acikca atif yap.
- Ogrencinin cheat sheet'inde olmayan ama bu soruda kritik olan bir kural/formul varsa `save_cheatsheet` ile ekle.
- En sonunda MUTLAKA `submit_check_result` aracini cagirarak bitir.
"""
            )

        if mode == AgentMode.CONTINUE:
            return (
                common
                + """
MOD: CONTINUE (Devam Ettir)
- Ogrenci son satirda takildi. Yalnizca TEK BIR sonraki adimi oner; tum cozumu bitirme!
- Gerekirse `verify_math` ile sonraki adimin dogrulugunu kontrol et.
- En sonunda MUTLAKA `submit_continue_result` aracini cagir.
"""
            )

        return (
            common
            + """
MOD: SOLVE (Adim Adim Coz)
- Ogrenci belirli bir cozum yontemi istiyorsa (L'Hopital, substitution, vb.) matematiksel olarak gecerliyse o yontemi uygula.
- Soruyu kisa, net, pedagojik adimlara bol. Her adim bir oncekinin mantikli devamı olsun.
- Matematiksel adimlari `verify_math` ile dogrula. Arac bir islemi desteklemiyorsa (or. limit), uygun turev veya esdegerlik gecislerini dogrula ve mevcut matematiksel gerekceyle ilerle; desteklenmeyen arac sonucu yuzunden cozumu durdurma.
- Kritik bir kural/formul ortaya ciktiysa `save_cheatsheet` ile defterin cheat sheet'ine ekle.
- En sonunda MUTLAKA `submit_solve_result` aracini cagir.
"""
        )


def _format_user_turn(request: AgentRunRequest, reading: NoteReaderOutput) -> str:
    parts: list[str] = [f"Calisma modu: {request.mode.value}"]
    if reading.subject_guess:
        parts.append(f"Tahmini konu: {reading.subject_guess}")

    if reading.lines:
        lines_str = "\n".join(
            f"Satir {l.line} (guven={l.confidence:.2f}): {l.text}"
            + (f" | LaTeX: {l.latex}" if l.latex else "")
            for l in reading.lines
        )
        parts.append("Okunan defter satirlari (Note Reader ciktisi):\n" + lines_str)
    else:
        parts.append("Okunan defter satiri bulunamadi (sayfa bos veya okunamadi).")

    if reading.unreadable_spans:
        spans_str = "\n".join(
            f"- Satir {s.line}: '{s.snippet}' ({s.reason})" for s in reading.unreadable_spans
        )
        parts.append("Okunamayan / belirsiz bolgeler (bunlara hata yazma):\n" + spans_str)

    if request.pdfText and request.pdfText.strip():
        parts.append("PDF sayfa metni:\n" + request.pdfText.strip()[:1500])

    if request.mode == AgentMode.CONTINUE and request.lastLineBox is not None:
        target_line = line_of_y(request.lastLineBox.y)
        parts.append(
            f"CONTINUE hedef son satir: Satir {target_line} "
            f"(box x={request.lastLineBox.x}, y={request.lastLineBox.y}, "
            f"w={request.lastLineBox.width}, h={request.lastLineBox.height})"
        )

    parts.append(
        "Simdi gerekli araclari secip cagir (or. search_memory, matematik varsa verify_math, "
        f"gerekirse log_mistake/save_cheatsheet) ve en son `{SUBMIT_TOOL_BY_MODE[request.mode]}` ile sonucu teslim et."
    )
    return "\n\n".join(parts)


def _apply_confidence_guard(
    items: list[FeedbackItem], reading_lines: list[ReadingLine]
) -> list[FeedbackItem]:
    """Code-level guard: never emit ERROR or MISSING on low-confidence unreadable lines."""
    conf_by_line = {line.line: line.confidence for line in reading_lines}
    safe_items: list[FeedbackItem] = []
    for item in items:
        conf = conf_by_line.get(item.line)
        if conf is not None and conf < 0.55 and item.type in (FeedbackType.ERROR, FeedbackType.MISSING):
            if conf >= 0.35:
                # Do not interrupt the user for partially readable lines.
                continue
            safe_items.append(
                FeedbackItem(
                    type=FeedbackType.ALTERNATIVE,
                    line=item.line,
                    text="Bu satir net okunamadi; hata isaretlemedim.",
                    latex=None,
                    mistakeId=None,
                )
            )
            continue
        safe_items.append(item)
    return safe_items


def _build_agent_result_from_submit(
    request: AgentRunRequest,
    reading: NoteReaderOutput,
    tool_name: str,
    tool_input: dict[str, Any],
) -> AgentResult:
    if request.mode == AgentMode.CHECK and tool_name == "submit_check_result":
        raw_items = tool_input.get("items") or []
        parsed_items = [FeedbackItem.model_validate(item) for item in raw_items]
        guarded_items = _apply_confidence_guard(parsed_items, reading.lines)
        return AgentResult(
            runId=request.runId,
            mode=request.mode,
            reading=reading.lines,
            items=guarded_items,
            suggestion=None,
            steps=[],
        )

    if request.mode == AgentMode.CONTINUE and tool_name == "submit_continue_result":
        default_line = (
            line_of_y(request.lastLineBox.y)
            if request.lastLineBox is not None
            else (reading.lines[-1].line if reading.lines else 1)
        )
        suggestion = Suggestion(
            line=int(tool_input.get("line") or default_line),
            text=str(tool_input.get("text") or "").strip(),
            latex=tool_input.get("latex"),
        )
        return AgentResult(
            runId=request.runId,
            mode=request.mode,
            reading=reading.lines,
            items=[],
            suggestion=suggestion,
            steps=[],
        )

    if request.mode == AgentMode.SOLVE and tool_name == "submit_solve_result":
        raw_steps = tool_input.get("steps") or []
        parsed_steps = sorted((SolutionStep.model_validate(step) for step in raw_steps), key=lambda step: step.index)
        if not parsed_steps:
            raise ValueError("SOLVE en az bir gercek cozum adimi gerektirir.")
        return AgentResult(
            runId=request.runId,
            mode=request.mode,
            reading=reading.lines,
            items=[],
            suggestion=None,
            steps=parsed_steps,
        )

    raise ValueError(f"Mod {request.mode.value} ile uyumsuz teslim araci: {tool_name}")


def run_solution_checker(
    llm: HaikuClient,
    bridge: MemoryBridge,
    request: AgentRunRequest,
    reading: NoteReaderOutput,
) -> AgentResult:
    """Execute the multi-step Claude Haiku 5.5 tool-calling loop for CHECK / CONTINUE / SOLVE."""
    system_prompt = PersonalizationRouter.build_system_prompt(request.mode, request.userProfile)
    tools = ToolPolicy.tools_for_mode(request.mode)
    submit_tool_name = SUBMIT_TOOL_BY_MODE[request.mode]

    # Guardrail: if the page has zero readable lines and only unreadable spans in CHECK mode,
    # ask for clarification without wasting extra tool calls or logging fake errors.
    if (
        request.mode == AgentMode.CHECK
        and not reading.lines
        and not (request.pdfText and request.pdfText.strip())
    ):
        bridge.emit_trace(
            request.runId,
            "check_readability",
            0,
            "Sayfada okunabilir icerik bulunamadi; hata isaretlenmedi",
            ok=True,
        )
        return AgentResult(
            runId=request.runId,
            mode=request.mode,
            reading=[],
            items=[
                FeedbackItem(
                    type=FeedbackType.ALTERNATIVE,
                    line=1,
                    text=reading.clarification_prompt
                    or "Sayfada okunabilir bir yazi bulunamadi; biraz daha belirgin yazip tekrar dene.",
                    latex=None,
                    mistakeId=None,
                )
            ],
            suggestion=None,
            steps=[],
        )

    messages: list[dict[str, Any]] = [
        {"role": "user", "content": _format_user_turn(request, reading)}
    ]
    max_steps = max(2, llm.settings.max_tool_steps)

    for step_idx in range(max_steps):
        # On the final allowed iteration, force Claude to call the mode's terminal submit tool.
        tool_choice = (
            {"type": "tool", "name": submit_tool_name}
            if step_idx == max_steps - 1
            else {"type": "auto"}
        )

        response = llm.create_message(
            system=system_prompt,
            messages=messages,
            max_tokens=llm.settings.max_tokens_orchestrator,
            tools=tools,
            tool_choice=tool_choice,
        )

        assistant_blocks: list[dict[str, Any]] = []
        tool_uses: list[Any] = []
        for block in response.content:
            btype = getattr(block, "type", None)
            if btype == "text":
                assistant_blocks.append({"type": "text", "text": block.text})
            elif btype == "tool_use":
                assistant_blocks.append(
                    {
                        "type": "tool_use",
                        "id": block.id,
                        "name": block.name,
                        "input": block.input,
                    }
                )
                tool_uses.append(block)

        messages.append({"role": "assistant", "content": assistant_blocks})

        if not tool_uses:
            # Model replied in plain text instead of calling submit tool -> attempt fallback parse or prompt once.
            text = extract_text_from_response(response)
            try:
                parsed = extract_json_object(text)
                return _build_agent_result_from_submit(request, reading, submit_tool_name, parsed)
            except Exception:
                if step_idx < max_steps - 1:
                    messages.append(
                        {
                            "role": "user",
                            "content": f"Lutfen sonucu `{submit_tool_name}` aracini cagirarak teslim et.",
                        }
                    )
                    continue
                fallback_line = reading.lines[-1].line if reading.lines else 1
                if request.mode == AgentMode.CONTINUE:
                    return AgentResult(
                        runId=request.runId,
                        mode=request.mode,
                        reading=reading.lines,
                        suggestion=Suggestion(line=fallback_line, text=text or "Sonraki adimi incele."),
                    )
                if request.mode == AgentMode.SOLVE:
                    return AgentResult(
                        runId=request.runId,
                        mode=request.mode,
                        reading=reading.lines,
                        steps=[SolutionStep(index=1, line=fallback_line, latex="", reason=text or "Cozum olusturulamadi.")],
                    )
                return AgentResult(
                    runId=request.runId,
                    mode=request.mode,
                    reading=reading.lines,
                    items=[
                        FeedbackItem(
                            type=FeedbackType.ALTERNATIVE,
                            line=fallback_line,
                            text=text or "Kontrol tamamlandi.",
                        )
                    ],
                )

        tool_results_content: list[dict[str, Any]] = []
        submitted_result: AgentResult | None = None

        for tu in tool_uses:
            name = tu.name
            tool_input = tu.input if isinstance(tu.input, dict) else {}

            if name == submit_tool_name:
                t_sub = time.perf_counter()
                try:
                    submitted_result = _build_agent_result_from_submit(
                        request, reading, name, tool_input
                    )
                    bridge.emit_trace(
                        request.runId,
                        name,
                        int((time.perf_counter() - t_sub) * 1000),
                        f"{request.mode.value} sonucu hazirlandi",
                        ok=True,
                    )
                except Exception as exc:
                    bridge.emit_trace(
                        request.runId,
                        name,
                        int((time.perf_counter() - t_sub) * 1000),
                        f"Gecersiz cikti semasi: {exc}",
                        ok=False,
                    )
                    tool_results_content.append(
                        {
                            "type": "tool_result",
                            "tool_use_id": tu.id,
                            "is_error": True,
                            "content": json.dumps({"error": str(exc)}, ensure_ascii=False),
                        }
                    )
                continue

            t_tool = time.perf_counter()
            ok = True
            try:
                if name == "verify_math":
                    result_payload = run_verify_math(tool_input)
                    op = tool_input.get("operation", "math")
                    if result_payload.get("verified"):
                        verdict = "dogru" if result_payload.get("is_correct") else "uyusmuyor"
                        summary = f"SymPy ({op}): {verdict}"
                    else:
                        summary = f"SymPy ({op}): desteklenmiyor ({result_payload.get('reason', '')})"
                elif name in ("search_memory", "log_mistake", "save_cheatsheet", "update_style_profile"):
                    result_payload, summary = execute_memory_tool(
                        name,
                        tool_input,
                        bridge=bridge,
                        user_id=request.userId,
                        notebook_id=request.notebookId,
                        page_id=request.pageId,
                    )
                else:
                    ok = False
                    result_payload = {"error": f"Izin verilmeyen arac: {name}"}
                    summary = f"Reddedilen arac: {name}"
            except Exception as exc:
                ok = False
                result_payload = {"error": str(exc)}
                summary = f"{name} hatasi: {exc}"

            duration_ms = int((time.perf_counter() - t_tool) * 1000)
            bridge.emit_trace(request.runId, name, duration_ms, summary, ok=ok)
            tool_results_content.append(
                {
                    "type": "tool_result",
                    "tool_use_id": tu.id,
                    "is_error": not ok,
                    "content": json.dumps(result_payload, ensure_ascii=False),
                }
            )

        if submitted_result is not None:
            return submitted_result

        if tool_results_content:
            messages.append({"role": "user", "content": tool_results_content})

    raise RuntimeError("Agent maksimum arac adimi sinirina ulasti ve sonuc uretemedi.")
