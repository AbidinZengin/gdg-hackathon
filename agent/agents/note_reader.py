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
   - 0.80 - 1.00: net ve kesin okuma
   - 0.55 - 0.79: kismi belirsizlik (or. 2/z, x/y, us mu degil mi)
   - 0.00 - 0.54: okunamayan veya karalanmis kisim — tahmin uydurma, `unreadable_spans` icine ekle.
4. Sadece matematik/formul iceren satirlarda `latex` alanini doldur; duz metinde `latex` null olabilir.
5. SADECE asagidaki JSON semasina uygun, gecerli tek bir JSON nesnesi dondur; baska aciklama yazma:
{
  "lines": [
    {"line": 1, "text": "d/dx sin(x^2)", "latex": "\\\\frac{d}{dx}\\\\sin(x^2)", "confidence": 0.95}
  ],
  "subject_guess": "Matematik - Turev",
  "unreadable_spans": [
    {"line": 3, "snippet": "?", "reason": "Karalanmis veya okunaksiz"}
  ],
  "overall_confidence": 0.9,
  "needs_clarification": false,
  "clarification_prompt": null
}
"""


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
        "Bu defter sayfasindaki tum el yazisi satirlarini sirasiyla oku ve yalnizca istenen JSON nesnesini dondur."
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

    response = llm.create_message(
        system=NOTE_READER_SYSTEM_PROMPT,
        messages=[
            {
                "role": "user",
                "content": [
                    image_block,
                    {"type": "text", "text": "\n\n".join(context_parts)},
                ],
            }
        ],
        max_tokens=llm.settings.max_tokens_reader,
        temperature=0.0,
    )

    raw_text = extract_text_from_response(response)
    parsed_dict = extract_json_object(raw_text)
    output = NoteReaderOutput.model_validate(parsed_dict)
    output = _merge_text_blocks(output, blocks)

    # Enforce clarification flag if low-confidence lines or unreadable spans exist
    low_conf_lines = [line for line in output.lines if line.confidence < 0.55]
    if low_conf_lines and not output.unreadable_spans:
        spans = [
            UncertainSpan(line=l.line, snippet=l.text[:60], reason="Dusuk okuma guveni")
            for l in low_conf_lines
        ]
        output = output.model_copy(
            update={
                "unreadable_spans": spans,
                "needs_clarification": True,
                "clarification_prompt": output.clarification_prompt
                or "Bazi satirlar net okunamadi; kontrol icin ilgili satiri netlestirebilir misin?",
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
