"""Note Reader Agent (independent MVP).

Responsibilities:
- Read handwritten notebook page images using Claude Haiku 5.5 vision.
- Preserve exact step order and virtual line numbers (1..36, matching left margin markers).
- NEVER correct student mistakes or fill in missing steps.
- Output structured JSON validated by `NoteReaderOutput` (lines, latex, confidence, unreadable spans).
- Merge typed `textBlocks` directly without re-OCR'ing them.
"""

from __future__ import annotations

import base64
import json
import time
from pathlib import Path
from typing import Any

from ..llm import (
    HaikuClient,
    ImageValidationError,
    extract_json_object,
    extract_text_from_response,
    prepare_image_block,
)
from ..schemas import NoteReaderOutput, ReadingLine, TextBlock, UncertainSpan

NOTE_READER_SYSTEM_PROMPT = """\
Sen bir El Yazisi Not Okuyucu (Note Reader) ajanisin.
Gorevin: Ogrencinin defter sayfasindaki el yazisini ve formulleri eksiksiz, oldugu gibi, satir sirasini koruyarak dijital metne ve LaTeX'e donusturmektir.

KESIN KURALLAR:
1. OGRENCININ COZUMUNU ASLA DUZELTME. Yanlis isaret, eksik turev, hatali aritmetik veya yarim satir varsa AYNEN yazildigi gibi aktar.
2. Sol kenarda sanal satir numaralari (1, 2, 3, ...) gorunuyorsa her satiri tam olarak denk geldigi satir numarasiyla eslestir. Gorunmuyorsa yukaridan asagiya 1'den baslayarak sirala.
3. Her satir icin `confidence` (0.0 ile 1.0 arasi) ver:
   - 0.65 - 1.00: yeterince net okuma; baglamla uyumluysa dogrudan devam et.
   - 0.35 - 0.64: kismi belirsizlik; once sayfanin tamami, konu ve komsu satirlardan anlamlandir.
   - 0.00 - 0.34: gercekten okunamayan veya karalanmis kisim; tahmin uydurma, `unreadable_spans` icine ekle.
   - Teyit istemek varsayilan davranis degildir. Once butun sayfayi, komsu satirlari, dersin konusunu ve varsa kullanici profilini kullanarak kritik belirsizlikleri cozmeye calis. 0.35 ve uzerinde teyit isteme. 0.35 altinda da yalnizca sonucu ciddi sekilde etkileyecek ve baglamla cozulmeyen belirsizlikte `needs_clarification=true` yap ve gerekli teyidi iste. Baglamdan anlasilan (ornegin tarih notunda "World War II") veya incelemeyi etkilemeyen belirsizliklerde `needs_clarification=false` kullan. Sayfa basina soru sayisi siniri yoktur; ayni soruyu tekrarlama.
4. Sadece matematik/formul iceren satirlarda `latex` alanini doldur; duz metinde `latex` null olabilir.
5. Okumayi `submit_note_reading` araciyla teslim et. Latex alaninda gercek LaTeX komutlarini kullan. JSON metnini elle yazma; arac parametrelerini doldur.
6. Ogrenci bir cozum yontemi istiyorsa (or. L'Hopital kullan), bu talebi aynen metin olarak aktar. Soruyu kendin cozme.
"""


# An explicit tool schema prevents raw JSON/LaTeX escaping errors in vision responses.
SUBMIT_NOTE_READING = {
    "name": "submit_note_reading",
    "description": "Submit the exact notebook transcription, including formulas and requests.",
    "input_schema": {
        "type": "object",
        "properties": {
            "lines": {
                "type": "array",
                "items": {
                    "type": "object",
                    "properties": {
                        "line": {"type": "integer", "minimum": 1},
                        "text": {"type": "string"},
                        "latex": {"type": ["string", "null"]},
                        "confidence": {"type": "number", "minimum": 0, "maximum": 1},
                    },
                    "required": ["line", "text", "confidence"],
                },
            },
            "subject_guess": {"type": ["string", "null"]},
            "unreadable_spans": {
                "type": "array",
                "items": {
                    "type": "object",
                    "properties": {
                        "line": {"type": "integer", "minimum": 1},
                        "snippet": {"type": "string"},
                        "reason": {"type": "string"},
                    },
                    "required": ["line", "snippet", "reason"],
                },
            },
            "overall_confidence": {"type": "number", "minimum": 0, "maximum": 1},
            "needs_clarification": {"type": "boolean"},
            "clarification_prompt": {"type": ["string", "null"]},
        },
        "required": ["lines", "overall_confidence", "needs_clarification"],
    },
}


def _parse_reading_response(response: Any) -> NoteReaderOutput:
    for block in response.content:
        if getattr(block, "type", None) == "tool_use" and getattr(block, "name", None) == "submit_note_reading":
            return NoteReaderOutput.model_validate(block.input)
    # Compatibility with providers or test doubles that return a JSON text block.
    return NoteReaderOutput.model_validate(extract_json_object(extract_text_from_response(response)))


def _merge_text_blocks(output: NoteReaderOutput, text_blocks: list[TextBlock]) -> NoteReaderOutput:
    """Ensure typed TEXT blocks from the canvas are always included verbatim with confidence 1.0."""
    if not text_blocks:
        return output

    by_line: dict[int, ReadingLine] = {item.line: item for item in output.lines}
    for tb in text_blocks:
        clean = tb.text.strip()
        if not clean:
            continue
        existing = by_line.get(tb.line)
        if existing is None:
            by_line[tb.line] = ReadingLine(line=tb.line, text=clean, latex=None, confidence=1.0)
        elif clean.lower() not in existing.text.lower():
            merged_text = f"{existing.text} | {clean}" if existing.text else clean
            by_line[tb.line] = ReadingLine(
                line=tb.line,
                text=merged_text,
                latex=existing.latex,
                confidence=max(existing.confidence, 0.95),
            )

    sorted_lines = [by_line[k] for k in sorted(by_line.keys())]
    if sorted_lines and output.overall_confidence == 0.0:
        avg = sum(l.confidence for l in sorted_lines) / len(sorted_lines)
        return output.model_copy(update={"lines": sorted_lines, "overall_confidence": round(avg, 2)})
    return output.model_copy(update={"lines": sorted_lines})


def read_note_image(
    llm: HaikuClient,
    *,
    image_base64: str | None = None,
    text_blocks: list[TextBlock] | None = None,
    pdf_text: str | None = None,
    style_profile: dict[str, Any] | None = None,
    glyphs: list[dict[str, Any]] | None = None,
) -> tuple[NoteReaderOutput, int, str]:
    """Run the Note Reader Agent on a page image + optional text blocks.

    Returns `(output, duration_ms, trace_summary)`.
    """
    t0 = time.perf_counter()
    blocks = text_blocks or []

    # Fast path: no image (or only typed text blocks / PDF text)
    if not image_base64 or not image_base64.strip():
        lines = [
            ReadingLine(line=max(1, tb.line), text=tb.text.strip(), latex=None, confidence=1.0)
            for tb in blocks
            if tb.text.strip()
        ]
        duration_ms = int((time.perf_counter() - t0) * 1000)
        out = NoteReaderOutput(
            lines=lines,
            overall_confidence=1.0 if lines else 0.0,
            needs_clarification=False,
        )
        return out, duration_ms, f"{len(lines)} metin satiri alindi (gorsel yok)"

    try:
        image_block = prepare_image_block(image_base64, max_bytes=llm.settings.max_image_bytes)
    except ImageValidationError as exc:
        # If there are typed text blocks, degrade gracefully instead of failing completely.
        if blocks:
            lines = [
                ReadingLine(line=max(1, tb.line), text=tb.text.strip(), latex=None, confidence=1.0)
                for tb in blocks
                if tb.text.strip()
            ]
            duration_ms = int((time.perf_counter() - t0) * 1000)
            out = NoteReaderOutput(
                lines=lines,
                overall_confidence=0.95,
                needs_clarification=False,
            )
            return out, duration_ms, f"Gorsel atlandi ({exc}); {len(lines)} metin satiri kullanildi"
        raise

    context_parts: list[str] = [
        "Bu defter sayfasindaki tum el yazisi satirlarini sirasiyla oku ve submit_note_reading aracini cagir."
    ]
    if blocks:
        formatted = "\n".join(f"- Satir {tb.line}: {tb.text}" for tb in blocks if tb.text.strip())
        if formatted:
            context_parts.append(
                "Sayfada zaten klavyeyle yazilmis TEXT ogeleri (bunlari oldugu gibi koru):\n" + formatted
            )
    if pdf_text and pdf_text.strip():
        snippet = pdf_text.strip()[:1200]
        context_parts.append(f"PDF arka plan metni (baglam icin, el yazisiyla karistirma):\n{snippet}")
    if style_profile:
        confusions = style_profile.get("ocr_confusions") or style_profile.get("confusions")
        if confusions:
            context_parts.append(
                f"Ogrencinin bilinen el yazisi karisikliklari (ipucu): {json.dumps(confusions, ensure_ascii=False)}"
            )

    reference_blocks = []
    if glyphs:
        from ..glyph_reference import glyph_reference
        reference = glyph_reference(glyphs)
        if reference:
            png, labels = reference
            try:
                reference_blocks = [
                    {"type": "text", "text": "Personal handwriting examples only (not notebook content). Cells are listed left to right, one row per line. Use them to disambiguate glyph shapes, not to infer missing words:\n" + labels},
                    prepare_image_block(png, max_bytes=llm.settings.max_image_bytes),
                ]
            except ImageValidationError:
                pass

    messages = [
        {
            "role": "user",
            "content": [
                image_block,
                *reference_blocks,
                {"type": "text", "text": "\n\n".join(context_parts)},
            ],
        }
    ]
    for attempt in range(2):
        response = llm.create_message(
            system=NOTE_READER_SYSTEM_PROMPT,
            messages=messages,
            max_tokens=llm.settings.max_tokens_reader,
            tools=[SUBMIT_NOTE_READING],
            tool_choice={"type": "tool", "name": "submit_note_reading"},
        )
        try:
            output = _parse_reading_response(response)
            break
        except (ValueError, TypeError):
            if attempt == 1:
                raise
            # Retry only malformed output, not transport or authentication errors.
            messages[0]["content"].append({
                "type": "text",
                "text": "Onceki cikti gecersizdi. Tum satirlari gecerli arac parametreleri ile tekrar teslim et.",
            })
    output = _merge_text_blocks(output, blocks)

    # Track genuinely unreadable lines without interrupting an otherwise readable page.
    low_conf_lines = [line for line in output.lines if line.confidence < 0.35]
    if low_conf_lines and not output.unreadable_spans:
        spans = [
            UncertainSpan(line=l.line, snippet=l.text[:60], reason="Dusuk okuma guveni")
            for l in low_conf_lines
        ]
        output = output.model_copy(
            update={
                "unreadable_spans": spans,
            }
        )

    duration_ms = int((time.perf_counter() - t0) * 1000)
    low_count = len(low_conf_lines)
    summary = f"{len(output.lines)} satir okundu"
    if low_count:
        summary += f" ({low_count} dusuk guven)"
    return output, duration_ms, summary


def read_note_file(llm: HaikuClient, image_path: str | Path) -> tuple[NoteReaderOutput, int, str]:
    """Convenience helper for testing the Note Reader MVP directly on a local image file."""
    path = Path(image_path)
    raw = path.read_bytes()
    b64 = base64.b64encode(raw).decode("ascii")
    return read_note_image(llm, image_base64=b64)
