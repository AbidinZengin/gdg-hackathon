import React, { useEffect } from "react";
import { X } from "lucide-react";

const questionOf = (m) => m.reviewQuestion || `${m.concept}: solve a short example on this topic.`;

// "Bugün tekrar et": zamanı gelen hatalar
export function ReviewDialog({ reviews, busy, onAnswer, onClose }) {
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="panel-in fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Review today"
        className="pop-in panel max-w-md w-full max-h-full overflow-y-auto rounded-[28px] p-6"
      >
        <div className="flex items-start justify-between mb-4">
          <h3 className="font-medium text-2xl leading-tight">Review today</h3>
          <button
            onClick={onClose}
            autoFocus
            aria-label="Close"
            className="p-2 -mr-2 -mt-1 rounded-full text-ink-soft hover:text-ink hover:bg-hover"
          >
            <X className="w-4 h-4" strokeWidth={1.6} />
          </button>
        </div>
        {reviews.length === 0 && <p className="text-sm text-ink-soft">Nothing left to review today.</p>}
        <ul className="space-y-5">
          {reviews.map((m) => (
            <li key={m.id} className="border-l-2 border-ink-soft pl-4">
              <p className="text-xs text-ink-soft">
                {m.concept}
                {m.count > 1 && <span className="text-danger"> · repeated {m.count} times</span>}
              </p>
              <p className="mt-1 text-[15px] leading-relaxed">{questionOf(m)}</p>
              <button
                onClick={() => onAnswer(m)}
                disabled={busy}
                className="pebble mt-2 px-5 py-2 text-sm font-semibold rounded-full disabled:opacity-60"
              >
                Answer on a new page
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

// Cevap yazılırken defterin altında duran soru
export function ReviewBar({ mistake, busy, onCheck, onCancel }) {
  return (
    <section
      aria-label="Review question"
      className="relative z-20 shrink-0 bg-cloth border-t border-line px-5 py-3 flex flex-wrap items-center gap-x-4 gap-y-2"
    >
      <p className="flex-1 basis-64 min-w-0 text-sm leading-snug">
        <span className="font-semibold">Review: </span>
        {questionOf(mistake)}
      </p>
      <div className="flex gap-1 ml-auto">
        <button
          onClick={onCancel}
          disabled={busy}
          className="h-10 px-3 rounded-full text-[13px] text-ink-soft hover:text-ink hover:bg-hover transition"
        >
          Cancel
        </button>
        <button
          onClick={onCheck}
          disabled={busy}
          className="pebble h-10 px-5 text-sm font-semibold rounded-full disabled:opacity-60"
        >
          {busy ? "Checking..." : "Check answer"}
        </button>
      </div>
    </section>
  );
}
