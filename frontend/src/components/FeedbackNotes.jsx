import React from "react";
import { AlertCircle, AlertTriangle, Scissors, Lightbulb, BookmarkCheck, PenLine } from "lucide-react";

function statusStyle(status) {
  if (status === "harika") return { label: "Harika!", cls: "bg-emerald-100 text-emerald-800 border-emerald-200" };
  if (status === "gelistirilmeli")
    return { label: "Geliştirilmeli", cls: "bg-rose-100 text-rose-800 border-rose-200" };
  return { label: "İyi Yoldasın", cls: "bg-amber-100 text-amber-800 border-amber-200" };
}

export default function FeedbackNotes({ result, loading, error }) {
  if (loading) {
    return (
      <div className="bg-[#fffef8] rounded-2xl border border-amber-200 p-5 shadow-sm space-y-3 animate-pulse">
        <div className="flex items-center gap-2 text-indigo-700 font-semibold text-sm">
          <PenLine className="w-4 h-4 animate-bounce" />
          <span>Öğretmen ajanı el yazını okuyor ve klasörlerine bakıyor...</span>
        </div>
        <div className="h-3.5 bg-amber-100 rounded w-3/4" />
        <div className="h-3.5 bg-amber-100 rounded w-1/2" />
        <div className="h-16 bg-slate-100 rounded-xl" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-rose-50 border border-rose-200 rounded-2xl p-4 text-sm text-rose-800 shadow-sm">
        <div className="flex items-center gap-2 font-bold mb-1">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>Kontrol çalıştırılamadı</span>
        </div>
        <p className="text-xs leading-relaxed">{error}</p>
      </div>
    );
  }

  if (!result) {
    return (
      <div className="bg-[#fffef8] rounded-2xl border border-dashed border-slate-300 p-5 text-center">
        <p className="hand-heading text-2xl text-slate-500">Öğretmen Notu Alanı</p>
        <p className="text-xs text-slate-500 mt-1 leading-relaxed">
          Deftere çözümünü yazıp üstteki <span className="font-semibold text-indigo-600">Check</span> butonuna
          bastığında; <strong>hata</strong>, <strong>eksik</strong>, <strong>fazlalık</strong> ve{" "}
          <strong>gelişim önerileri</strong> el yazısı stiliyle buraya düşer.
        </p>
      </div>
    );
  }

  const badge = statusStyle(result.overall_status);

  return (
    <div className="bg-[#fffef7] rounded-2xl border border-amber-200/90 shadow-sm overflow-hidden">
      {/* Header */}
      <div className="px-4 py-2.5 bg-amber-50/70 border-b border-amber-200/70 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <PenLine className="w-4 h-4 text-rose-600" />
          <span className="hand-heading text-xl font-bold text-slate-900">Öğretmen Dönütü</span>
        </div>
        <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full border ${badge.cls}`}>{badge.label}</span>
      </div>

      <div className="p-4 space-y-3">
        {/* Main handwritten summary */}
        {result.handwritten_summary && (
          <div className="relative pl-3 border-l-[3px] border-rose-500 bg-rose-50/40 rounded-r-lg py-2 pr-2.5">
            <p className="hand-note text-[19px] leading-snug text-rose-900">{result.handwritten_summary}</p>
          </div>
        )}

        {/* Transcription */}
        {result.transcription && (
          <p className="text-[11px] text-slate-500 bg-slate-50 rounded-lg px-2.5 py-1.5 border border-slate-100">
            <span className="font-semibold text-slate-700">Okunan içerik:</span> {result.transcription}
          </p>
        )}

        {/* 1. Errors */}
        {result.errors?.length > 0 && (
          <div className="space-y-1.5">
            <h4 className="flex items-center gap-1.5 text-xs font-bold text-rose-700">
              <AlertCircle className="w-3.5 h-3.5" /> Hata ({result.errors.length})
            </h4>
            {result.errors.map((err, i) => (
              <div key={i} className="bg-rose-50/70 border border-rose-200/80 rounded-xl p-2.5">
                <p className="text-[11px] font-bold text-rose-800">{err.step}</p>
                <p className="hand-note text-[17px] leading-tight text-rose-900 mt-0.5">{err.note}</p>
                {err.fix_hint && (
                  <p className="text-[11px] text-rose-700 mt-1 italic">İpucu: {err.fix_hint}</p>
                )}
              </div>
            ))}
          </div>
        )}

        {/* 2. Missing */}
        {result.missing?.length > 0 && (
          <div className="space-y-1.5">
            <h4 className="flex items-center gap-1.5 text-xs font-bold text-amber-700">
              <AlertTriangle className="w-3.5 h-3.5" /> Eksik / Atlanan ({result.missing.length})
            </h4>
            {result.missing.map((m, i) => (
              <div key={i} className="bg-amber-50/70 border border-amber-200/80 rounded-xl p-2.5">
                <p className="text-[11px] font-bold text-amber-800">{m.step}</p>
                <p className="hand-note text-[17px] leading-tight text-amber-900 mt-0.5">{m.note}</p>
              </div>
            ))}
          </div>
        )}

        {/* 3. Redundant */}
        {result.redundant?.length > 0 && (
          <div className="space-y-1.5">
            <h4 className="flex items-center gap-1.5 text-xs font-bold text-purple-700">
              <Scissors className="w-3.5 h-3.5" /> Fazlalık — Yapmasan da olurdu ({result.redundant.length})
            </h4>
            {result.redundant.map((r, i) => (
              <div key={i} className="bg-purple-50/70 border border-purple-200/80 rounded-xl p-2.5">
                <p className="text-[11px] font-bold text-purple-800">{r.step}</p>
                <p className="hand-note text-[17px] leading-tight text-purple-900 mt-0.5">{r.note}</p>
              </div>
            ))}
          </div>
        )}

        {/* 4. Improvements */}
        {result.improvements?.length > 0 && (
          <div className="space-y-1.5">
            <h4 className="flex items-center gap-1.5 text-xs font-bold text-blue-700">
              <Lightbulb className="w-3.5 h-3.5" /> Gelişim / Alternatif Yol ({result.improvements.length})
            </h4>
            {result.improvements.map((imp, i) => (
              <div key={i} className="bg-blue-50/70 border border-blue-200/80 rounded-xl p-2.5">
                <p className="text-[11px] font-bold text-blue-800">{imp.step}</p>
                <p className="hand-note text-[17px] leading-tight text-blue-900 mt-0.5">{imp.note}</p>
              </div>
            ))}
          </div>
        )}

        {/* Folder Memory Refs */}
        {result.memory_refs?.length > 0 && (
          <div className="pt-2 border-t border-amber-200/60 space-y-1.5">
            <h4 className="flex items-center gap-1.5 text-xs font-bold text-indigo-700">
              <BookmarkCheck className="w-3.5 h-3.5" /> Klasör Hafızandan Hatırlatma
            </h4>
            {result.memory_refs.map((ref, i) => (
              <div key={i} className="bg-indigo-50/80 border border-indigo-200 rounded-xl p-2.5 text-[11px]">
                <span className="font-bold text-indigo-800">[{ref.folder}] {ref.title}:</span>{" "}
                <span className="text-indigo-900">{ref.note}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
