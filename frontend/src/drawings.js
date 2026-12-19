// Sayfadaki çizimler üzerinde saf işlemler. Ölçüler sözleşmedeki mantıksal birimdir.
export const PAGE_W = 1000;
export const PAGE_H = 1414;
export const LINE_H = 40;

export const lineOf = (y) => Math.floor(y / LINE_H) + 1;

// randomUUID yalnızca https ve localhost'ta var; tablet yerel ağ adresinden bağlanabilir
export function newId() {
  if (crypto.randomUUID) return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const hex = [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
  return hex.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, "$1-$2-$3-$4-$5");
}

function loadDeviceId() {
  const key = "notdefterim.device";
  try {
    const saved = localStorage.getItem(key);
    if (saved) return saved;
    const id = `web-${newId()}`;
    localStorage.setItem(key, id);
    return id;
  } catch {
    return `web-${newId()}`; // gizli pencere: kimlik yalnızca bu oturumda geçerli
  }
}
export const DEVICE_ID = loadDeviceId();

export const isInk = (item) => item.type !== "TEXT";

// Silinen öğe listede `deleted` olarak kalır; RESTORE yalnızca kimlik taşıdığı için gerekir.
export function applyDrawing(items, msg) {
  const known = items.some((d) => d.id === msg.id);
  if (msg.op === "ADD") {
    if (known) return items;
    const seq = (items[items.length - 1]?.seq ?? 0) + 1;
    return [...items, { id: msg.id, type: msg.type, data: msg.data, seq }];
  }
  if (!known) return items;
  const change = {
    UPDATE: { data: msg.data },
    DELETE: { deleted: true },
    RESTORE: { deleted: false },
  }[msg.op];
  return change ? items.map((d) => (d.id === msg.id ? { ...d, ...change } : d)) : items;
}

// Sunucunun gönderdiği tam sayfa; bu cihazın geri getirebileceği silinmişler korunur
export function mergeSnapshot(drawings, previous) {
  const ids = new Set(drawings.map((d) => d.id));
  const deleted = previous.filter((d) => d.deleted && !ids.has(d.id));
  return [...drawings.map(({ id, type, data, seq }) => ({ id, type, data, seq })), ...deleted].sort(
    (a, b) => a.seq - b.seq
  );
}

// Onayı gelmemiş işlemlerden sunucunun durumuna zaten yansımış olanları ayıklar
export function unsettled(pending, items) {
  const left = [];
  let state = items;
  for (const p of pending) {
    const { msg } = p;
    const item = state.find((d) => d.id === msg.id);
    const visible = Boolean(item) && !item.deleted;
    const settled = {
      ADD: Boolean(item),
      DELETE: !visible,
      RESTORE: visible,
      UPDATE: !visible || JSON.stringify(item.data) === JSON.stringify(msg.data),
    }[msg.op];
    if (settled) continue;
    left.push(p);
    state = applyDrawing(state, msg);
  }
  return left;
}

// Noktalar değişmez olduğu için sınır kutusu bir kez hesaplanır
const boxes = new WeakMap();
export function boundsOf(points) {
  let box = boxes.get(points);
  if (!box) {
    box = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
    for (const [x, y] of points) {
      box.x0 = Math.min(box.x0, x);
      box.x1 = Math.max(box.x1, x);
      box.y0 = Math.min(box.y0, y);
      box.y1 = Math.max(box.y1, y);
    }
    boxes.set(points, box);
  }
  return box;
}

function insideLoop([x, y], loop) {
  let inside = false;
  for (let i = 0, j = loop.length - 1; i < loop.length; j = i++) {
    const [xi, yi] = loop[i];
    const [xj, yj] = loop[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

const LOOP_SAMPLES = 24;
const LOOP_SHARE = 0.6; // biraz taşan çizgi de çemberin içinde sayılır

// Çizimi temsil eden noktalar: çizgide eşit aralıklı, metinde satırların ortası boyunca
function samplePoints(item) {
  if (isInk(item)) {
    const { points } = item.data;
    const n = Math.min(LOOP_SAMPLES, points.length);
    return Array.from({ length: n }, (_, i) => points[n > 1 ? Math.round((i * (points.length - 1)) / (n - 1)) : 0]);
  }
  const { x, y, text, fontSize = 24 } = item.data;
  return text.split("\n").flatMap((line, i) => {
    const w = Math.min(item.data.width, line.trimEnd().length * fontSize * 0.5);
    return w ? [0, 0.25, 0.5, 0.75, 1].map((t) => [x + 8 + w * t, y + (i + 0.5) * LINE_H]) : [];
  });
}

// Çizilen çemberin (uçları düz çizgiyle kapanır) içinde kalan çizimlerin kimlikleri
export function enclosedIds(items, loop) {
  if (loop.length < 3) return [];
  const box = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
  for (const [x, y] of loop) {
    box.x0 = Math.min(box.x0, x);
    box.x1 = Math.max(box.x1, x);
    box.y0 = Math.min(box.y0, y);
    box.y1 = Math.max(box.y1, y);
  }
  const hit = (p) => p[0] >= box.x0 && p[0] <= box.x1 && p[1] >= box.y0 && p[1] <= box.y1 && insideLoop(p, loop);
  return items
    .filter((item) => {
      const points = samplePoints(item);
      return points.length > 0 && points.filter(hit).length >= points.length * LOOP_SHARE;
    })
    .map((item) => item.id);
}

// p noktasının [a, b] parçasına uzaklığı
function segmentDistance(p, a, b) {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const len = dx * dx + dy * dy;
  const t = len ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / len)) : 0;
  return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy);
}

const mix = (a, b, t) => a.map((v, i) => Math.round((v + ((b[i] ?? v) - v) * t) * 100) / 100);
const CUT_STEP = 1.5;

// Silgi a'dan b'ye giderken r yakınında kalan kısmı çıkarır. Değmediyse null, değdiyse
// kalan parçalar (tamamı silindiyse boş dizi).
export function cutPoints(points, a, b, r) {
  const { x0, y0, x1, y1 } = boundsOf(points);
  if (
    Math.max(a[0], b[0]) < x0 - r ||
    Math.min(a[0], b[0]) > x1 + r ||
    Math.max(a[1], b[1]) < y0 - r ||
    Math.min(a[1], b[1]) > y1 + r
  )
    return null;

  const hit = (p) => segmentDistance(p, a, b) <= r;
  const parts = [];
  let current = [];
  let touched = false;
  const visit = (p, isOriginal) => {
    if (hit(p)) {
      touched = true;
      if (current.length) parts.push(current);
      current = [];
    } else if (isOriginal || !current.length) {
      current.push(p);
    }
    return p;
  };

  let previous = visit(points[0], true);
  for (let i = 1; i < points.length; i++) {
    const from = points[i - 1];
    const to = points[i];
    const steps = Math.ceil(Math.hypot(to[0] - from[0], to[1] - from[1]) / CUT_STEP);
    for (let k = 1; k < steps; k++) {
      const p = mix(from, to, k / steps);
      // Silinen bölgeye girmeden hemen önceki nokta parçanın ucu olur
      if (hit(p) && current.length && current[current.length - 1] !== previous) current.push(previous);
      previous = visit(p, false);
    }
    if (hit(to) && current.length && current[current.length - 1] !== previous) current.push(previous);
    previous = visit(to, true);
  }
  if (current.length) parts.push(current);
  return touched ? parts.filter((p) => p.length > 1) : null;
}

// "Devam ettir" için son yazılan satırın kutusu; sayfa boşsa null
export function lastLineBox(items) {
  const rows = items
    .filter((d) => !d.deleted && d.type !== "HIGHLIGHTER")
    .map((d) => {
      if (isInk(d)) return boundsOf(d.data.points);
      const lines = d.data.text.trimEnd().split("\n").length;
      const bottom = d.data.y + lines * LINE_H;
      return { x0: d.data.x, x1: d.data.x + d.data.width, y0: bottom - LINE_H, y1: bottom };
    });
  if (!rows.length) return null;
  const bottom = Math.max(...rows.map((r) => r.y1));
  const last = rows.filter((r) => r.y1 > bottom - LINE_H);
  const x = Math.max(0, Math.min(...last.map((r) => r.x0)));
  const y = Math.max(0, Math.min(...last.map((r) => r.y0)));
  const round = (v) => Math.round(v * 10) / 10;
  return {
    x: round(x),
    y: round(y),
    width: round(Math.max(1, Math.min(PAGE_W, Math.max(...last.map((r) => r.x1))) - x)),
    height: round(Math.max(1, Math.min(PAGE_H, bottom) - y)),
  };
}
