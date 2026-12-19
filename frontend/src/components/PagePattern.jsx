import React from "react";
import { LINE_H as STEP } from "../drawings"; // agent notlarının hizalandığı satırlar
import { colors } from "../theme";

// Sayfa deseni. Çizimden ayrı bir katman: silgi silmez, dışa aktarılan görsele girmez.
// Ölçüler defter birimidir, scale ile çizimlerle aynı oranda büyür.
// preview: küçük önizlemede desen küçülürken silikleşmesin diye çizgiler ekranda 1 px kalır.
export default function PagePattern({ id, type, width, height, scale, preview }) {
  if (type === "plain") return null;
  const line = preview ? 1 / scale : 1;
  return (
    <svg
      aria-hidden="true"
      width={width * scale}
      height={height * scale}
      viewBox={`0 0 ${width} ${height}`}
      className="pointer-events-none absolute left-0 top-0"
    >
      <defs>
        <pattern id={id} width={STEP} height={STEP} y={type === "dotted" ? STEP / 2 : 0} patternUnits="userSpaceOnUse">
          {type === "dotted" ? (
            <circle cx={STEP / 2} cy={STEP / 2} r={1.4 * line} fill={preview ? colors.ink.soft : colors.paper.dot} />
          ) : (
            <path
              d={type === "grid" ? `M0 ${line / 2}H${STEP}M${line / 2} 0V${STEP}` : `M0 ${line / 2}H${STEP}`}
              stroke={preview ? colors.ink.soft : colors.paper.rule}
              strokeOpacity={preview ? 0.6 : 1}
              strokeWidth={line}
            />
          )}
        </pattern>
      </defs>
      {/* Kâğıdın kenarına denk gelen ilk çizgi çizilmez */}
      <rect x={line} y={line} width={width - line} height={height - line} fill={`url(#${id})`} />
    </svg>
  );
}
