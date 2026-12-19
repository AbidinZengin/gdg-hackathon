import React, { useLayoutEffect, useRef, useState } from "react";
import { Check, ChevronDown, X } from "lucide-react";
import { boundsOf, isInk, LINE_H, PAGE_H, PAGE_W } from "../drawings";
import Formula from "./Formula";

export const NOTES_W = 300; // sayfa kenarındaki not sütunu (mantıksal birim)
const GAP = 18;

const TYPES = {
  ERROR: { name: "Mistake", text: "text-danger", glow: "bg-danger", card: "bg-danger/10 hover:bg-danger/[0.16] border-danger/30" },
  MISSING: { name: "Missing", text: "text-warning", glow: "bg-warning", card: "bg-warning/10 hover:bg-warning/[0.16] border-warning/30" },
  EXTRA: { name: "Extra", text: "text-extra", glow: "bg-extra", card: "bg-extra/10 hover:bg-extra/[0.16] border-extra/30" },
  ALTERNATIVE: { name: "Another way", text: "text-info", glow: "bg-info", card: "bg-info/10 hover:bg-info/[0.16] border-info/30" },
  SUGGESTION: { name: "Suggestion", text: "text-ink-soft", glow: "bg-ink-soft", card: "bg-ink-soft/10 hover:bg-ink-soft/[0.16] border-ink-soft/30" },
  STEP: { name: "Step", text: "text-info", glow: "bg-info", card: "bg-info/10 hover:bg-info/[0.16] border-info/30" },
};
const typeOf = (note) => TYPES[note.type] || TYPES.ALTERNATIVE;
const byLine = (a, b) => a.line - b.line || a.id - b.id;

// Çözüm adımları birer birer açılır; diğer notlar hep görünür
function useSteps(notes) {
  const [shown, setShown] = useState({}); // runId -> açık adım sayısı
  return [...notes].sort(byLine).flatMap((note) => {
    if (note.type !== "STEP") return [{ note }];
    const steps = notes.filter((n) => n.type === "STEP" && n.runId === note.runId).sort(byLine);
    const open = shown[note.runId] || 1;
    const index = steps.indexOf(note);
    if (index >= open) return [];
    const more =
      index === open - 1 && open < steps.length
        ? () => setShown((s) => ({ ...s, [note.runId]: open + 1 }))
        : null;
    return [{ note, step: index + 1, more }];
  });
}

// Yeni gelen notlar yukarıdan aşağı sırayla, aralıklı belirir. Eski notta null.
const NOTE_DELAY_MS = 120;
const delayOf = (note, visible, fresh) => {
  const order = visible.filter((v) => fresh.includes(v.note.id)).findIndex((v) => v.note.id === note.id);
  return order < 0 ? null : order * NOTE_DELAY_MS;
};

// Üstüne gelinen veya dokunulan notun satırı
export function LineGlow({ note, scale, strong }) {
  const top = Math.min(note.line - 1, Math.floor(PAGE_H / LINE_H)) * LINE_H;
  return (
    <div
      aria-hidden="true"
      data-line-glow={note.line}
      className={`panel-in absolute inset-x-0 ${typeOf(note).glow} ${strong ? "bg-opacity-40" : "bg-opacity-[0.16]"}`}
      style={{ top: top * scale, height: LINE_H * scale }}
    />
  );
}

function NoteCard({ note, step, more, actions, big, delay }) {
  const type = typeOf(note);
  const fresh = delay !== null;
  const wait = fresh ? { animationDelay: `${delay}ms` } : undefined;
  const small = big ? "text-[17px]" : "text-[13px]";
  const action = `mt-1.5 flex items-center gap-1.5 rounded-full bg-raised hover:bg-hover px-3 py-1.5 transition ${small}`;
  return (
    <div
      data-note
      onPointerEnter={(e) => e.pointerType !== "touch" && actions.focus(note.id)}
      onPointerLeave={(e) => e.pointerType !== "touch" && actions.focus(null)}
      onPointerUp={(e) => e.pointerType === "touch" && actions.focus(note.id)}
      onFocus={() => actions.focus(note.id)}
      onBlur={() => actions.focus(null)}
      className={`rounded-xl border pl-3 pr-1.5 pt-1 pb-2.5 transition-colors ${type.card} ${fresh ? "note-in" : ""}`}
      style={wait}
    >
      <div className="flex items-center gap-2">
        <p className={`flex-1 tabular-nums ${small} ${type.text}`}>
          {type.name}
          {step ? ` ${step}` : ""} <span className="text-ink-soft">· line {note.line}</span>
        </p>
        <button
          onClick={() => actions.dismiss(note)}
          title="Dismiss note"
          aria-label={`Dismiss note: ${note.text}`}
          className={`${big ? "p-2.5" : "p-2"} rounded-full text-ink-soft hover:text-ink hover:bg-hover transition`}
        >
          <X className={big ? "w-5 h-5" : "w-3.5 h-3.5"} strokeWidth={1.8} />
        </button>
      </div>
      <p
        className={`leading-snug break-words ${big ? "text-[22px]" : "text-[15px]"} ${type.text} ${
          fresh ? "note-write" : ""
        }`}
        style={wait}
      >
        {note.text}
      </p>
      {note.latex && note.type !== "SUGGESTION" && (
        <div className={`mt-1 ${big ? "text-[22px]" : "text-base"}`}>
          <Formula latex={note.latex} fallback="" />
        </div>
      )}
      {note.type === "SUGGESTION" && (
        <button onClick={() => actions.accept(note)} className={action}>
          <Check className="w-4 h-4" strokeWidth={1.8} />
          Accept <kbd className="font-sans text-ink-soft">Tab</kbd>
        </button>
      )}
      {more && (
        <button onClick={more} className={action}>
          Next step
        </button>
      )}
    </div>
  );
}

// Geniş ekranda notlar ait oldukları satırın hizasında, sayfanın sağında durur
export function MarginNotes({ notes, fresh, actions }) {
  const ref = useRef(null);
  const visible = useSteps(notes);
  const [tops, setTops] = useState([]);
  const [bottom, setBottom] = useState(0); // notlar sayfadan uzunsa bittikleri yer

  useLayoutEffect(() => {
    const cards = [...ref.current.children];
    const place = () => {
      const heights = cards.map((el) => el.offsetHeight);
      let bottom = 0;
      const next = heights.map((height, i) => {
        const top = Math.max((visible[i].note.line - 1) * LINE_H, bottom);
        bottom = top + height + GAP;
        return top;
      });
      // Sayfanın altına taşan notlar yukarı toplanır
      const total = heights.reduce((sum, height) => sum + height + GAP, -GAP);
      let limit = Math.max(PAGE_H, total); // sığmayan notlar binişmez, sayfanın altına sürer
      setBottom(total > PAGE_H ? total : 0);
      for (let i = next.length - 1; i >= 0; i--) {
        next[i] = Math.min(next[i], limit - heights[i]);
        limit = next[i] - GAP;
      }
      setTops((old) => (old.join() === next.join() ? old : next));
    };
    const observer = new ResizeObserver(place); // formül yüklenince boy değişir
    cards.forEach((el) => observer.observe(el));
    place();
    return () => observer.disconnect();
  }, [visible.map((v) => v.note.id).join()]);

  return (
    <>
      <div ref={ref} role="region" aria-label="Agent notes">
        {visible.map(({ note, step, more }, i) => (
          <div
            key={note.id}
            className="pointer-events-auto absolute"
            style={{ left: PAGE_W + GAP, width: NOTES_W - 2 * GAP, top: tops[i] ?? (note.line - 1) * LINE_H }}
          >
            <NoteCard note={note} step={step} more={more} actions={actions} big delay={delayOf(note, visible, fresh)} />
          </div>
        ))}
      </div>
      {/* Alttaki yüzen düğmeler son notu kapatmasın */}
      {bottom > 0 && <div className="absolute w-px" style={{ left: PAGE_W, top: bottom, height: 130 }} />}
    </>
  );
}

// Dar ekranda kenar payı sığmaz; notlar defterin altında liste olur
export function NotesPanel({ notes, fresh, actions }) {
  const [open, setOpen] = useState(true);
  const visible = useSteps(notes);
  return (
    <section aria-label="Agent notes" className="relative z-20 shrink-0 bg-cloth border-t border-line">
      <button
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="w-full h-11 px-5 flex items-center justify-between text-sm font-semibold"
      >
        <span>
          Notes <span className="ml-1 text-[13px] tabular-nums text-ink-soft">{notes.length}</span>
        </span>
        <ChevronDown
          className={`w-4 h-4 text-ink-soft transition-transform ${open ? "" : "rotate-180"}`}
          strokeWidth={1.6}
        />
      </button>
      {open && (
        <div className="max-h-[30vh] overflow-y-auto px-3 pb-3 space-y-2">
          {visible.map(({ note, step, more }) => (
            <NoteCard key={note.id} note={note} step={step} more={more} actions={actions} delay={delayOf(note, visible, fresh)} />
          ))}
        </div>
      )}
    </section>
  );
}

// Önerinin yazılacağı yer: satırdaki yazının hemen sağı, sığmıyorsa satır başı
export function suggestionPlace(note, items) {
  const top = (note.line - 1) * LINE_H;
  let right = 60;
  for (const d of items) {
    if (d.deleted) continue;
    if (isInk(d)) {
      const b = boundsOf(d.data.points);
      if (b.y1 > top + 4 && b.y0 < top + LINE_H - 4) right = Math.max(right, b.x1 + 16);
    } else {
      const line = d.data.text.split("\n")[Math.round((top - d.data.y) / LINE_H)];
      if (line) right = Math.max(right, d.data.x + 24 + line.length * d.data.fontSize * 0.55);
    }
  }
  return { x: right > PAGE_W - 220 ? 60 : Math.round(right), y: Math.min(top, PAGE_H - LINE_H) };
}

// "Devam ettir" önerisi sayfada silik yazı olarak durur
export function GhostSuggestion({ notes, fresh, items, color }) {
  return notes
    .filter((n) => n.type === "SUGGESTION")
    .map((n) => {
      const { x, y } = suggestionPlace(n, items);
      return (
        <p
          key={n.id}
          aria-hidden="true"
          className={`absolute text-[24px] leading-[40px] ${fresh.includes(n.id) ? "note-write" : ""}`}
          style={{ left: x + 8, top: y, maxWidth: PAGE_W - x - 16, color }}
        >
          {n.text}
        </p>
      );
    });
}
