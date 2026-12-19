import { boundsOf } from "./drawings";
import { exportColor, screenColor } from "./ink";

// Aynı çizgiler iki yüzeye çizilir: koyu sayfa ve beyaz kâğıt (PDF sayfası, Check görseli).
// Fosforlu, koyu sayfada yazının arkasına; kâğıtta gerçek fosforlu gibi üstüne boyanır.
export const DARK = { ink: screenColor, highlightAlpha: 0.38, highlightBlend: "destination-over" };
export const WHITE = { ink: exportColor, highlightAlpha: 0.45, highlightBlend: "multiply" };

// Noktaların arasındaki orta noktalardan geçen yumuşak eğri
function smoothPath(points) {
  const path = new Path2D();
  const last = points.length - 1;
  const [x, y] = points[0];
  path.moveTo(x, y);
  if (last === 0) path.lineTo(x + 0.5, y + 0.5);
  for (let i = 1; i < last; i++) {
    const [cx, cy] = points[i];
    const [nx, ny] = points[i + 1];
    path.quadraticCurveTo(cx, cy, (cx + nx) / 2, (cy + ny) / 2);
  }
  if (last > 0) path.lineTo(points[last][0], points[last][1]);
  return path;
}

// Bitmiş çizginin noktaları değişmez; eğrisi bir kez hesaplanır
const paths = new WeakMap();
function cachedPath(points) {
  let path = paths.get(points);
  if (!path) paths.set(points, (path = smoothPath(points)));
  return path;
}

// live: nokta dizisi hâlâ büyüyor, eğrisi saklanmaz. fade: normal saydamlığın çarpanı.
export function drawStroke(ctx, type, data, surface, { points = data.points, fade = 1, live = false } = {}) {
  if (!points?.length) return;
  const highlighter = type === "HIGHLIGHTER";
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.lineWidth = data.width || 3;
  ctx.strokeStyle = highlighter ? data.color : surface.ink(data.color);
  if (highlighter) {
    // Tüm çizgi tek seferde boyanır: kendi üstünden geçince koyulaşmaz
    ctx.globalAlpha = surface.highlightAlpha * fade;
    ctx.globalCompositeOperation = surface.highlightBlend;
  } else {
    ctx.globalAlpha = (data.opacity ?? 1) * fade;
  }
  ctx.stroke(live ? smoothPath(points) : cachedPath(points));
  ctx.restore();
}

// area: sayfa biriminde görünen dikdörtgen
export function isVisible(points, width, area) {
  const { x0, y0, x1, y1 } = boundsOf(points);
  return x1 + width >= area.x0 && x0 - width <= area.x1 && y1 + width >= area.y0 && y0 - width <= area.y1;
}
