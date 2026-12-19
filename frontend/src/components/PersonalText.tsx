import { useMemo } from 'react';
import type { AnnotationDto, GlyphDto, PageDto } from '../api/types';
import { isPenData, isTextData } from '../api/types';
import { lineToY, PAGE_GEOMETRY } from '../config/brand';

type Point = [number, number];

/* ─────────────────────────── Glyph verisi ─────────────────────────── */

/**
 * Kalibrasyonda kazara yapılmış dokunuşları ayıklar: en uzun çizgiden çok uzaktaki çizgiler atılır.
 * Yakındaki ek çizgiler (i noktası, t/T çizgisi, ş çengeli) korunur.
 */
function dropStrays(lines: Point[][]): Point[][] {
  if (lines.length < 2) return lines;
  const box = (l: Point[]) => {
    const xs = l.map((p) => p[0]);
    const ys = l.map((p) => p[1]);
    return { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
  };
  const len = (l: Point[]) => l.reduce((s, p, i) => (i ? s + Math.hypot(p[0] - l[i - 1][0], p[1] - l[i - 1][1]) : 0), 0);
  const main = lines.reduce((a, b) => (len(b) > len(a) ? b : a));
  const m = box(main);
  const size = Math.max(m.x1 - m.x0, m.y1 - m.y0, 10);
  return lines.filter((l) => {
    if (l === main) return true;
    const b = box(l);
    const dx = Math.max(0, m.x0 - b.x1, b.x0 - m.x1);
    const dy = Math.max(0, m.y0 - b.y1, b.y0 - m.y1);
    return Math.hypot(dx, dy) <= size * 1.5;
  });
}

/** Glyph çizimini çizgi listesine çevirir: [[x,y], ...][] (kalibrasyon kutusu koordinatı). */
function shape(g: GlyphDto): Point[][] {
  return dropStrays(rawShape(g));
}

function rawShape(g: GlyphDto): Point[][] {
  const raw: unknown = (g.data as Record<string, unknown>).strokes ?? (g.data as Record<string, unknown>).points;
  if (!Array.isArray(raw) || !raw.length) return [];
  const lines = typeof (raw[0] as unknown[])?.[0] === 'number' ? [raw] : raw;
  return (lines as unknown[])
    .filter(Array.isArray)
    .map((line) =>
      (line as unknown[])
        .filter((p): p is number[] => Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1]))
        .map((p) => [Number(p[0]), Number(p[1])] as Point)
    )
    .filter((line) => line.length);
}

/** Küçük harf gövdesi kadar olan harfler (x-yüksekliği ölçmek için) ve aşağı sarkan harfler. */
const X_HEIGHT_CHARS = new Set(Array.from('acemnorsuvwxzıçöşüğ'));
const DESCENDER_CHARS = new Set(Array.from('gjpqyfç,;'));

function bbox(lines: Point[][]) {
  const pts = lines.flat();
  return {
    minX: Math.min(...pts.map((p) => p[0])),
    minY: Math.min(...pts.map((p) => p[1])),
    maxY: Math.max(...pts.map((p) => p[1])),
  };
}

/**
 * Kullanıcının küçük harf boyu (kalibrasyon birimi). Harfin kutudaki yerinden bağımsız:
 * her harfin kendi çerçeve yüksekliğinden ölçülür (kullanıcı çizgiye oturtmadan çizmiş olabilir).
 */
function xHeightOf(glyphs: GlyphDto[]): number {
  const own: number[] = [];
  const all: number[] = [];
  for (const g of glyphs) {
    const lines = shape(g);
    if (!lines.length) continue;
    const b = bbox(lines);
    const h = b.maxY - b.minY;
    if (h <= 2) continue;
    all.push(h);
    if (X_HEIGHT_CHARS.has(g.ch)) own.push(h);
  }
  const pick = own.length ? own : all.map((h) => h * 0.7);
  pick.sort((a, b) => a - b);
  const med = pick[Math.floor(pick.length / 2)];
  return med && med > 4 ? med : 60;
}

/**
 * Glyph'i kutudaki konumundan bağımsız hale getirir: x sol kenardan başlar,
 * y taban çizgisine göredir (yukarısı eksi). Normal harfin altı taban çizgisine oturur;
 * aşağı sarkan harfin (y, g, p...) üstü küçük harf boyu hizasına oturur, gövdesi aşağı sarkar.
 */
function normalize(g: GlyphDto, xh: number): Point[][] {
  const lines = shape(g);
  if (!lines.length) return [];
  const b = bbox(lines);
  const descender = DESCENDER_CHARS.has(g.ch);
  // Kalibrasyonda aşırı büyük çizilmiş harfler satıra taşmasın: boyu makul bir sınıra indirilir
  const limit = (X_HEIGHT_CHARS.has(g.ch) ? 1.4 : 1.9) * xh;
  const h = b.maxY - b.minY;
  const k = h > limit ? limit / h : 1;
  return lines.map((line) =>
    line.map(([x, y]) => {
      const nx = (x - b.minX) * k;
      // Normal harf: alt kenar taban çizgisine; sarkan harf: üst kenar küçük harf boyu hizasına
      const ny = descender ? -xh + (y - b.minY) * k : (y - b.maxY) * k;
      return [nx, ny] as Point;
    })
  );
}

export function usedGlyphs(text: string, glyphs: GlyphDto[]) {
  const chars = new Set(Array.from(text));
  return glyphs.filter((g) => chars.has(g.ch) && shape(g).length);
}

/* ─────────────────────── Tekrar üretilebilir rastgelelik ─────────────────────── */

function hashStr(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Aynı metin her çizildiğinde aynı görünsün (titreme olmasın) ama harfler birbirinin kopyası olmasın. */
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ─────────────────────── "Benzerini yaz" dönüşümleri ─────────────────────── */

/** Çizgiyi yay uzunluğuna göre n noktaya yeniden örnekler (iki örneği karıştırmak için). */
function resample(line: Point[], n: number): Point[] {
  if (line.length === 1) return Array.from({ length: n }, () => line[0]);
  const seg: number[] = [0];
  for (let i = 1; i < line.length; i++) {
    seg.push(seg[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]));
  }
  const total = seg[seg.length - 1] || 1;
  const out: Point[] = [];
  let j = 1;
  for (let k = 0; k < n; k++) {
    const d = (k / (n - 1)) * total;
    while (j < seg.length - 1 && seg[j] < d) j++;
    const span = seg[j] - seg[j - 1] || 1;
    const t = Math.min(1, Math.max(0, (d - seg[j - 1]) / span));
    out.push([
      line[j - 1][0] + (line[j][0] - line[j - 1][0]) * t,
      line[j - 1][1] + (line[j][1] - line[j - 1][1]) * t,
    ]);
  }
  return out;
}

/**
 * Kullanıcının iki örneği arasında rastgele bir oranda ara şekil üretir.
 * Çizgi sayıları farklıysa karıştırılamaz (null döner).
 */
function blend(a: Point[][], b: Point[][], t: number): Point[][] | null {
  if (a.length !== b.length) return null;
  const N = 28;
  return a.map((la, i) => {
    const ra = resample(la, N);
    let rb = resample(b[i], N);
    // Çizgi ters yönde çizildiyse ters çevir
    const same = Math.hypot(ra[0][0] - rb[0][0], ra[0][1] - rb[0][1]) + Math.hypot(ra[N - 1][0] - rb[N - 1][0], ra[N - 1][1] - rb[N - 1][1]);
    const rev = Math.hypot(ra[0][0] - rb[N - 1][0], ra[0][1] - rb[N - 1][1]) + Math.hypot(ra[N - 1][0] - rb[0][0], ra[N - 1][1] - rb[0][1]);
    if (rev < same) rb = [...rb].reverse();
    return ra.map(([x, y], k) => [x * (1 - t) + rb[k][0] * t, y * (1 - t) + rb[k][1] * t] as Point);
  });
}

/**
 * Harfin "benzerini" üretir: iki örnek arasında karışım (mümkünse), hafif eğim,
 * boyut farkı, taban çizgisi kayması ve çizgi boyunca yumuşak bir titreşim.
 * Sonuç her harf için farklı ama hep kullanıcının el yazısına benzer.
 */
function variant(samples: Point[][][], xh: number, rand: () => number): Point[][] {
  let base = samples[Math.floor(rand() * samples.length)];
  if (samples.length >= 2) {
    const mixed = blend(samples[0], samples[1], 0.2 + rand() * 0.6);
    if (mixed) base = mixed;
  }
  const rot = (rand() - 0.5) * 0.1; // ±~3°
  const slant = (rand() - 0.5) * 0.12;
  const sx = 1 + (rand() - 0.5) * 0.12;
  const sy = 1 + (rand() - 0.5) * 0.1;
  const dy = (rand() - 0.5) * 0.08 * xh;
  const amp = 0.025 * xh;
  const cos = Math.cos(rot);
  const sin = Math.sin(rot);
  return base.map((line) => {
    const p1 = rand() * Math.PI * 2;
    const p2 = rand() * Math.PI * 2;
    const f1 = 1.5 + rand() * 2;
    const f2 = 1.5 + rand() * 2;
    return line.map(([x, y], k) => {
      const u = line.length > 1 ? k / (line.length - 1) : 0;
      const nx = x * sx + amp * Math.sin(f1 * Math.PI * u + p1);
      const ny = y * sy + amp * Math.sin(f2 * Math.PI * u + p2);
      const shx = nx - ny * slant;
      return [shx * cos - ny * sin, shx * sin + ny * cos + dy] as Point;
    });
  });
}

/* ─────────────────────────── Yerleşim ─────────────────────────── */

const LEFT = 60;
const RIGHT_PAD = 16;

/** Metnin yaklaşık genişliği (mantıksal birim). */
export function estimateTextWidth(text: string, fontSize: number): number {
  return Array.from(text).length * fontSize * 0.55;
}

/** Bir satırda en sağdaki dolu noktanın x'i (boşsa LEFT). Çok satıra taşan metin kutuları da hesaba katılır. */
function lineRight(page: PageDto, line: number): number {
  let right = LEFT;
  for (const d of page.drawings) {
    if (isPenData(d.data)) {
      if (d.lineFrom > line || d.lineTo < line) continue;
      for (const pt of d.data.points) right = Math.max(right, pt[0]);
    } else if (isTextData(d.data)) {
      const t = d.data;
      const used = Math.min(t.width, estimateTextWidth(t.text, t.fontSize));
      const rows = Math.max(1, Math.ceil(estimateTextWidth(t.text, t.fontSize) / Math.max(40, t.width)));
      const first = d.lineFrom;
      if (line < first || line > first + rows - 1) continue;
      right = Math.max(right, t.x + (rows > 1 ? t.width : used));
    }
  }
  return right;
}

/**
 * Önerinin kağıtta yazılacağı yer: önerinin satırından başlayarak, metnin sığdığı ilk boş yer.
 * Satırın sonu doluysa aşağıdaki satırlara geçer; uzun metin için art arda boş satırlar arar.
 */
export function suggestionPosition(page: PageDto, ann: AnnotationDto, fontSize = 24) {
  const W = PAGE_GEOMETRY.WIDTH;
  const avail = (x: number) => W - RIGHT_PAD - x;
  const need = estimateTextWidth(ann.text, fontSize) + 12;
  const last = PAGE_GEOMETRY.LINE_COUNT;

  for (let line = ann.line; line <= Math.min(last, ann.line + 10); line++) {
    const right = lineRight(page, line);
    const x = right <= LEFT ? LEFT : right + 14;
    if (need <= avail(x)) {
      return { x, y: lineToY(line) + 4, width: Math.min(avail(x), Math.ceil(need * 1.15)) };
    }
    if (right <= LEFT) {
      const rows = Math.ceil(need / avail(LEFT));
      let free = true;
      for (let k = 1; k < rows; k++) {
        if (line + k > last || lineRight(page, line + k) > LEFT) {
          free = false;
          break;
        }
      }
      if (free) return { x: LEFT, y: lineToY(line) + 4, width: avail(LEFT) };
    }
  }
  return { x: LEFT, y: lineToY(Math.min(last, ann.line + 1)) + 4, width: avail(LEFT) };
}

/* ─────────────────────────── Çizim ─────────────────────────── */

/**
 * Metni kullanıcının kalibre ettiği el yazısına benzer şekilde yazar.
 * Kalibre edilmemiş karakterler Caveat el yazısı fontuyla yazılır.
 * Bütün harfler satır yüksekliğine sığacak şekilde ölçeklenir ve ortak taban çizgisine oturur.
 */
export function PersonalText({ text, glyphs, size = 24 }: { text: string; glyphs: GlyphDto[]; size?: number }) {
  const rendered = useMemo(() => {
    const xh = xHeightOf(glyphs);
    const byChar = new Map<string, Point[][][]>();
    for (const g of glyphs) {
      const n = normalize(g, xh);
      if (n.length) byChar.set(g.ch, [...(byChar.get(g.ch) ?? []), n]);
    }
    const targetXh = size * 0.46; // font x-yüksekliğine yakın
    const scale = targetXh / xh;
    const H = size * 1.3; // svg yüksekliği
    const B = size * 0.98; // taban çizgisinin svg içindeki yeri
    const stroke = Math.max(1, size / 15);
    const seed = hashStr(text);
    let idx = 0;

    return text.split(/(\s+)/).map((word, wi) => {
      if (/^\s+$/.test(word)) return word;
      return (
        <span key={wi} style={{ display: 'inline-block', whiteSpace: 'nowrap' }}>
          {Array.from(word).map((ch, i) => {
            idx++;
            const samples = byChar.get(ch);
            if (!samples?.length) {
              return (
                <span key={i} style={{ fontFamily: 'Caveat, cursive', fontSize: size * 1.05 }}>
                  {ch}
                </span>
              );
            }
            const rand = rng(seed ^ Math.imul(idx, 2654435761));
            const lines = variant(samples, xh, rand).map((line) => line.map(([x, y]) => [x * scale, y * scale] as Point));
            const pts = lines.flat();
            const minX = Math.min(...pts.map((p) => p[0]));
            const maxX = Math.max(...pts.map((p) => p[0]));
            const gap = size * 0.06;
            const w = Math.max(size * 0.18, maxX - minX) + gap * 2;
            return (
              <svg
                key={i}
                width={w}
                height={H}
                aria-hidden="true"
                style={{ display: 'inline-block', verticalAlign: `${-(H - B)}px`, overflow: 'visible' }}
              >
                {lines.map((line, j) => (
                  <polyline
                    key={j}
                    points={(line.length === 1 ? [line[0], [line[0][0] + 0.3, line[0][1] + 0.3]] : line)
                      .map(([x, y]) => `${(gap + x - minX).toFixed(1)},${(B + y).toFixed(1)}`)
                      .join(' ')}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={stroke}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                ))}
              </svg>
            );
          })}
        </span>
      );
    });
  }, [text, glyphs, size]);

  return (
    <span aria-label={text} style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', lineHeight: 1.35 }}>
      {rendered}
    </span>
  );
}
