import React from "react";
import { PATTERNS } from "../toolPrefs";
import PagePattern from "./PagePattern";

// Dört desenin önizlemeli seçimi. idPrefix: aynı anda açık seçicilerin SVG kimlikleri karışmasın.
export default function PatternPicker({ idPrefix, value, onPick }) {
  return (
    <div className="p-3 grid grid-cols-4 gap-2">
      {PATTERNS.map((p) => (
        <button
          key={p.id}
          onClick={() => onPick(p.id)}
          aria-pressed={value === p.id}
          className={`rounded-2xl p-1 text-[13px] transition ${
            value === p.id ? "bg-selected font-semibold" : "hover:bg-hover"
          }`}
        >
          <span className="relative block h-14 mb-1 rounded-xl bg-paper overflow-hidden">
            <PagePattern id={`${idPrefix}-${p.id}`} type={p.id} width={200} height={200} scale={0.4} preview />
          </span>
          {p.name}
        </button>
      ))}
    </div>
  );
}
