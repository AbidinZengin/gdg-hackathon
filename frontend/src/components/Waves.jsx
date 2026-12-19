import React from "react";
import { colors } from "../theme";

const FOLDS = [
  "M0 30 C60 4 120 2 180 16 S300 34 400 8 V41 H0 Z",
  "M0 12 C70 34 140 34 210 18 S330 2 400 22 V41 H0 Z",
  "M0 24 C50 34 110 6 190 8 S320 36 400 16 V41 H0 Z",
];

// Katman kenarı: bir alttaki yüzeyin rengini dalga biçiminde yukarı taşır.
export function FoldEdge({ color, variant = 0, className = "" }) {
  const d = FOLDS[variant % FOLDS.length];
  return (
    <svg
      viewBox="0 0 400 40"
      preserveAspectRatio="none"
      aria-hidden="true"
      className={`pointer-events-none absolute inset-x-0 bottom-full -mb-px h-8 w-full ${className}`}
    >
      <path d={d} fill={color} />
      <path
        d={d.split(" V41")[0]}
        fill="none"
        stroke={colors.wave}
        strokeOpacity="0.55"
        strokeWidth="1.2"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

// Tek çizgiyle çizilmiş kıvrılan dalga
export function WaveLine({ className = "" }) {
  return (
    <svg
      viewBox="0 0 400 80"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      aria-hidden="true"
      className={`pointer-events-none ${className}`}
    >
      <path
        strokeWidth="1.6"
        d="M2 60 C40 66 72 58 108 40 C140 24 162 10 190 10 C214 10 228 24 222 35 C217 43 204 39 206 29 C194 38 194 58 222 63 C268 70 318 36 398 42"
      />
      <path strokeWidth="0.8" opacity="0.6" d="M60 62 C104 58 138 34 176 24 C184 46 196 66 228 70 C276 74 330 52 384 52" />
      <path strokeWidth="0.6" opacity="0.45" d="M150 40 C164 60 190 76 236 77" />
    </svg>
  );
}

// Logodaki ikili dalga
export function WaveMark({ className = "" }) {
  return (
    <svg
      viewBox="0 0 40 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      aria-hidden="true"
      className={className}
    >
      <path d="M2 8C9 1 14 3 20 7s11 5 18-2" />
      <path d="M2 12.5C9 5.5 14 7.5 20 11.5s11 5 18-2" opacity=".7" />
      <path d="M2 17C9 10 14 12 20 16s11 5 18-2" opacity=".4" />
    </svg>
  );
}
