import React, { useLayoutEffect, useRef, useState } from "react";
import { colors } from "../theme";

// Kumaşın kıvrımları bu payın dışına taşmaz; defter içeriği bu kadar içeriden başlar.
export const DRAPE_OVERHANG = 26;

const STEP = 8;
const CORNER = 34;
const FULL_WIDTH = 280; // kıvrımların tam genliğe ulaştığı panel genişliği

const headerEdge = (x, w, y0, phase) => {
  const t = x / w;
  return y0 + 7.5 * Math.sin(t * 6.4 + phase) + 2.5 * Math.sin(t * 12 + phase * 1.7);
};

// Dar şeritte kıvrım küçülür ki simgelerin üstüne binmesin
const sideEdge = (y, h, x0, phase, sidebar) => {
  const t = y / h;
  const swing = 7 + 6 * Math.min(1, sidebar / FULL_WIDTH);
  return x0 - 2 + swing * Math.sin(t * 6.6 + phase * 0.6 + 2.9) + 2 * Math.sin(t * 12 + phase);
};

const toPath = (points) => points.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join("");

// Üst barın alt kenarından gelip köşede kıvrılan ve aşağı inen tek kenar
function edgePoints({ w, h, sidebar, header }, offset, phase) {
  const top = (x) => headerEdge(x, w, header + offset, phase);
  const side = (y) => sideEdge(y, h, sidebar + offset, phase, sidebar);
  const points = [];
  const end = sidebar ? sidebar + offset + CORNER : 0;
  for (let x = w; x > end; x -= STEP) points.push([x, top(x)]);
  points.push([end, top(end)]);
  if (!sidebar) return points;

  const from = [end, top(end)];
  const toY = header + offset + CORNER;
  const to = [side(toY), toY];
  for (let i = 1; i <= 10; i++) {
    const t = i / 10;
    const bend = (a, c, b) => (1 - t) ** 2 * a + 2 * t * (1 - t) * c + t * t * b;
    points.push([bend(from[0], to[0], to[0]), bend(from[1], from[1], to[1])]);
  }
  for (let y = toY + STEP; y < h; y += STEP) points.push([side(y), y]);
  points.push([side(h), h]);
  return points;
}

// Üst bar ile sol paneli tek parça kumaş gibi çizen zemin. sidebar 0 ise yalnızca üst bar.
export default function Drape({ sidebar, header }) {
  const ref = useRef(null);
  const [size, setSize] = useState({ w: 0, h: 0 });

  useLayoutEffect(() => {
    const el = ref.current;
    const measure = () => setSize({ w: el.clientWidth, h: el.clientHeight });
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    measure();
    return () => observer.disconnect();
  }, []);

  const { w, h } = size;
  const box = { w, h, sidebar, header };
  const edge = (offset, phase) => toPath(edgePoints(box, offset, phase));
  const surface = (offset, phase) => `${edge(offset, phase)}${sidebar ? `L0 ${h}` : ""}L0 0L${w} 0Z`;

  // Perdenin içindeki ince kıvrım çizgileri: üst bardan iner, kenarı izler
  const fold = (offset, phase) => {
    const points = [];
    for (let y = header + 60; y <= h; y += STEP) points.push([sideEdge(y, h, sidebar + offset, phase, sidebar), y]);
    const [x, y] = points[0];
    const from = sidebar + 22 + offset * 0.6;
    return `M${from} 0C${from - 10} ${header * 0.5} ${x} ${header * 0.8} ${x} ${y}${toPath(points).replace("M", "L")}`;
  };

  const across = []; // üst bar dalgasının sol panel üzerindeki devamı
  for (let x = 0; x <= sidebar + CORNER; x += STEP) across.push([x, headerEdge(x, w, header, 0.5)]);
  const hem = []; // sol panelin altındaki kıvrım
  for (let x = 0; x <= sidebar + DRAPE_OVERHANG; x += STEP) hem.push([x, h - 112 + 9 * Math.sin(x / 48 + 2.4)]);
  const wide = Math.max(0, Math.min(1, (sidebar - 100) / (FULL_WIDTH - 100)));

  return (
    <div ref={ref} aria-hidden="true" className="pointer-events-none absolute inset-0 z-10">
      {w > 0 && h > header + 60 && (
        <svg width={w} height={h} className="absolute inset-0">
          <defs>
            <linearGradient id="kumas" x1="0" y1="0" x2="0.35" y2="1">
              <stop offset="0" stopColor={colors.cloth.light} />
              <stop offset="0.5" stopColor={colors.cloth.DEFAULT} />
              <stop offset="1" stopColor={colors.cloth.dark} />
            </linearGradient>
            <linearGradient id="golge" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#000" stopOpacity="0.38" />
              <stop offset="1" stopColor="#000" stopOpacity="0" />
            </linearGradient>
            <clipPath id="kumas-ici">
              <path d={surface(0, 0.5)} />
            </clipPath>
          </defs>

          <g className="drape-shadow" stroke={colors.wave}>
            <path d={surface(9, 2.1)} fill={colors.cloth.dark} strokeOpacity="0.3" />
            <path d={surface(5, 1.2)} fill={colors.cloth.DEFAULT} strokeOpacity="0.45" />
            <path d={surface(0, 0.5)} fill="url(#kumas)" strokeOpacity="0.8" strokeWidth="1.2" />
          </g>

          {sidebar > 0 && (
            <g clipPath="url(#kumas-ici)" fill="none" stroke={colors.wave}>
              <path
                d={`${toPath(across)}${toPath(across.map(([x, y]) => [x, y + 30]).reverse()).replace("M", "L")}Z`}
                fill="url(#golge)"
                stroke="none"
              />
              <path d={toPath(across)} strokeOpacity="0.55" />
              <path d={`${toPath(hem)}V${h}H0Z`} fill={colors.cloth.dark} fillOpacity="0.75" stroke="none" />
              <path d={toPath(hem)} strokeOpacity="0.4" />
              <path d={fold(-8, 0.9)} strokeOpacity="0.4" />
              <path d={fold(-14, 1.2)} strokeOpacity={0.22 * wide} />
              <path d={fold(-21, 1.5)} strokeOpacity={0.12 * wide} />
            </g>
          )}
        </svg>
      )}
    </div>
  );
}
