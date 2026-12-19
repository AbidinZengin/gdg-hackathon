"""Anthropic tool schemas and executors for student memory (CheatSheet, Mistakes, StyleProfile)."""

from __future__ import annotations

from typing import Any

from ..memory_client import MemoryBridge
from ..schemas import CheatSheetKind, MistakeKind

SEARCH_MEMORY_TOOL_SCHEMA: dict[str, Any] = {
    "name": "search_memory",
    "description": (
        "Ogrencinin mevcut defterindeki ve diger defterlerindeki cheat sheet kayitlarini "
        "(formuller, kavramlar, vurgular) ve gecmis hata gunlugunu arar. "
        "Ayni hatanin daha once yapilip yapilmadigini ve kayitli formulleri kontrol etmek icin kullan."
    ),
    "input_schema": {
        "type": "object",
        "properties": {
            "query": {
                "type": "string",
                "description": "Kisa arama kelimesi (or. 'zincir', 'turev', 'sinus') veya tum ozet icin bos string.",
            }
        },
        "required": ["query"],
    },
}

LOG_MISTAKE_TOOL_SCHEMA: dict[str, Any] = {
    "name": "log_mistake",
    "description": (
        "Kesin olarak dogrulanan bir ERROR veya MISSING hatasini ogrencinin hata gunlugune kaydeder. "
        "Ayni kavram daha once yapildiysa sayac (count) otomatik artar ve guncel mistakeId ile count doner. "
        "DIKKAT: Okuma guveni dusuk/belirsiz satirlarda ASLA cagirma."
    ),
    "input_schema": {
        "type": "object",
        "properties": {
            "kind": {
                "type": "string",
                "enum": ["ERROR", "MISSING"],
                "description": "ERROR = yanlis islem/kavram, MISSING = eksik adim/kosul/birim.",
            },
            "concept": {
                "type": "string",
                "description": (
                    "Kisa, tutarli kavram etiketi. Gecmis hatayla eslesiyorsa AYNI etiketi kullan "
                    "(or. 'Zincir kuralı - iç türev')."
                ),
            },
            "root_cause": {
                "type": "string",
                "description": "Hatanin kisa kok nedeni.",
            },
            "weight": {
                "type": "integer",
                "minimum": 1,
                "maximum": 3,
                "description": "Onem derecesi: 1=dikkatsizlik, 2=orta/kural eksigi, 3=temel kavram hatasi.",
            },
        },
        "required": ["kind", "concept", "root_cause", "weight"],
    },
}

SAVE_CHEATSHEET_TOOL_SCHEMA: dict[str, Any] = {
    "name": "save_cheatsheet",
    "description": (
        "Defterin cheat sheet bolumune ogrencinin isine yarayacak temel bir formul, kavram veya "
        "puf noktasi ekler/gunceller."
    ),
    "input_schema": {
        "type": "object",
        "properties": {
            "kind": {
                "type": "string",
                "enum": ["FORMULA", "CONCEPT", "HIGHLIGHT"],
                "description": "Kayit turu.",
            },
            "title": {
                "type": "string",
                "description": "Kisa baslik (or. 'Zincir kuralı').",
            },
            "content": {
                "type": "string",
                "description": "Ogrencinin diline uygun kisa, anlasilir aciklama veya puf noktasi.",
            },
            "latex": {
                "type": "string",
                "description": "Varsa LaTeX formulu (or. '\\\\frac{d}{dx}f(g(x)) = f\\'(g(x))\\\\cdot g\\'(x)').",
            },
        },
        "required": ["kind", "title", "content"],
    },
}

UPDATE_STYLE_PROFILE_TOOL_SCHEMA: dict[str, Any] = {
    "name": "update_style_profile",
    "description": (
        "Ogrencinin yazma tarzinda belirgin bir tercih veya el yazisi okuma karisikligi "
        "(or. '2 <-> z') fark edildiginde profili gunceller."
    ),
    "input_schema": {
        "type": "object",
        "properties": {
            "style_profile": {
                "type": "object",
                "description": "Guncel yazma tarzi profili JSON nesnesi.",
            }
        },
        "required": ["style_profile"],
    },
}


def execute_memory_tool(
    tool_name: str,
    args: dict[str, Any],
    *,
    bridge: MemoryBridge,
    user_id: int,
    notebook_id: int,
    page_id: int,
) -> tuple[dict[str, Any], str]:
    """Execute a memory tool against `MemoryBridge` and return `(result_payload, trace_summary)`."""
    if tool_name == "search_memory":
        query = str(args.get("query", "")).strip()
        hits = bridge.search(user_id, notebook_id, query)
        payload = {"hits": [h.model_dump() for h in hits], "count": len(hits)}
        summary = f"'{query or '*'}' icin {len(hits)} hafiza kaydi bulundu"
        return payload, summary

    if tool_name == "log_mistake":
        kind = MistakeKind(str(args["kind"]).upper())
        concept = str(args["concept"]).strip()
        root_cause = str(args["root_cause"]).strip()
        weight = max(1, min(3, int(args.get("weight", 2))))
        hit = bridge.log_mistake(user_id, kind, concept, root_cause, weight)
        payload = {
            "mistakeId": hit.id,
            "kind": hit.kind,
            "concept": hit.title,
            "count": hit.count or 1,
        }
        summary = f"Hata kaydedildi: {hit.title} (count={hit.count or 1}, id={hit.id})"
        return payload, summary

    if tool_name == "save_cheatsheet":
        kind = CheatSheetKind(str(args["kind"]).upper())
        title = str(args["title"]).strip()
        content = str(args["content"]).strip()
        latex = args.get("latex")
        latex_str = str(latex).strip() if latex else None
        hit = bridge.upsert_cheatsheet(user_id, notebook_id, kind, title, content, latex_str, page_id)
        payload = {"id": hit.id, "kind": hit.kind, "title": hit.title}
        summary = f"Cheat sheet guncellendi: {hit.title}"
        return payload, summary

    if tool_name == "update_style_profile":
        profile = args.get("style_profile")
        if not isinstance(profile, dict):
            return {"ok": False, "error": "style_profile JSON nesnesi olmali"}, "Gecersiz style_profile"
        bridge.update_style_profile(user_id, profile)
        return {"ok": True}, "Yazma tarzi profili guncellendi"

    return {"ok": False, "error": f"Bilinmeyen hafiza araci: {tool_name}"}, f"Bilinmeyen arac: {tool_name}"
