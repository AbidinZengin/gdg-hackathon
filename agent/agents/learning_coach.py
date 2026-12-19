"""Learning Coach Agent (on-demand spaced-repetition review questions & personalized coaching).

Never auto-invoked on every checkpoint — called only when:
1. ReviewScheduler requests a personalized review question for a due mistake (`make_review_question`).
2. User explicitly asks for a personalized cheat sheet / practice / hint.
"""

from __future__ import annotations

import time

from ..llm import HaikuClient, extract_text_from_response
from ..memory_client import MemoryBridge
from ..schemas import MemoryHit, ReviewQuestionRequest, UserProfileView

REVIEW_QUESTION_SYSTEM_PROMPT = """\
Sen 'Akilli Calisma Defteri' uygulamasinin Ogrenme Kocu (Learning Coach) ajanisin.
Gorevin: Ogrencinin gecmiste yaptigi bir hatayi pekistirmek icin KISA, TEK BIR, yeni ve ozgun bir tekrar sorusu uretmek.

KURALLAR:
1. Sadece SORUYU yaz (cevabi veya cozumu ASLA yazma).
2. Hatadaki kavramla ayni mekanigi test eden ama farkli sayilar/fonksiyonlar iceren yeni bir soru uret.
3. Ogrencinin diline (varsayilan Turkce) ve seviyesine uygun, tek bakista anlasilir olsun (1-2 cumle).
4. Matematiksel ifadeleri okunakli yaz (or. 'd/dx e^(3x^2) turevini hesapla.').
"""


def generate_review_question(
    llm: HaikuClient,
    bridge: MemoryBridge,
    request: ReviewQuestionRequest,
) -> str:
    """Generate a targeted spaced-repetition question for a student's recurring mistake."""
    t0 = time.perf_counter()
    mistake: MemoryHit = request.mistake
    profile: UserProfileView | None = request.userProfile

    lang = profile.language if profile and profile.language else "tr"
    level = profile.level if profile and profile.level else "orta"
    prompt = (
        f"Dil: {lang} | Seviye: {level}\n"
        f"Hata turu: {mistake.kind}\n"
        f"Kavram: {mistake.title}\n"
        f"Kok neden: {mistake.content or 'Belirtilmedi'}\n"
        f"Tekrar sayisi: {mistake.count or 1}\n\n"
        "Bu hatayi test edecek tek bir yeni pratik/tekrar sorusu uret. Cevabi verme."
    )

    response = llm.create_message(
        system=REVIEW_QUESTION_SYSTEM_PROMPT,
        messages=[{"role": "user", "content": prompt}],
        max_tokens=llm.settings.max_tokens_coach,
        temperature=0.4,
    )
    question = extract_text_from_response(response).strip().strip('"').strip("'")
    duration_ms = int((time.perf_counter() - t0) * 1000)

    bridge.emit_trace(
        request.runId,
        "make_review_question",
        duration_ms,
        f"'{mistake.title}' icin tekrar sorusu uretildi",
        ok=bool(question),
    )
    if not question:
        raise RuntimeError("Tekrar sorusu uretilemedi.")
    return question
