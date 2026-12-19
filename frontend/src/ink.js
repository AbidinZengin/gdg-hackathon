import { colors } from "./theme";

// Çizgiler seçildikleri renkle kaydedilir. Koyu sayfada ve beyaz zeminli Check görselinde
// okunmayan tonlar yalnızca çizilirken açılır veya koyulaştırılır; renk özü (hue) aynı kalır.

const MIN_CONTRAST = 4.5;

function toRgb(hex) {
  const full = /^#[0-9a-f]{3}$/i.test(hex) ? hex.replace(/[0-9a-f]/gi, "$&$&") : hex;
  if (!/^#[0-9a-f]{6}$/i.test(full)) return null;
  return [1, 3, 5].map((i) => parseInt(full.slice(i, i + 2), 16) / 255);
}

const luminance = (rgb) => {
  const [r, g, b] = rgb.map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

const contrast = (a, b) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

function toHsl([r, g, b]) {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  const l = (max + min) / 2;
  if (!d) return [0, 0, l];
  const h = max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, d / (1 - Math.abs(2 * l - 1)), l];
}

const fromHsl = ([h, s, l]) =>
  [0, 8, 4].map((n) => {
    const k = (n + h / 30) % 12;
    return l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1));
  });

const toHex = (rgb) =>
  `#${rgb.map((v) => Math.round(v * 255).toString(16).padStart(2, "0")).join("")}`;

// Zeminle yeterince ayrışmayan rengi, hedef kontrasta ulaşana dek step yönünde kaydırır
function readableOn(background, step, targetFor) {
  const ground = toRgb(background);
  const cache = new Map();
  return (hex) => {
    if (cache.has(hex)) return cache.get(hex);
    const rgb = toRgb(hex);
    let out = hex;
    if (rgb && contrast(rgb, ground) < MIN_CONTRAST) {
      const [h, s, l] = toHsl(rgb);
      const target = targetFor(s, contrast(rgb, ground));
      let light = l;
      while (light > 0 && light < 1 && contrast(fromHsl([h, s, light]), ground) < target) light += step;
      if (light === 1 || light === 0) light += step; // tam beyaz veya siyahtan başlayabilsin
      while (light > 0 && light < 1 && contrast(fromHsl([h, s, light]), ground) < target) light += step;
      out = toHex(fromHsl([h, s, Math.max(0, Math.min(1, light))]));
    }
    cache.set(hex, out);
    return out;
  };
}

export const screenColor = readableOn(colors.paper.DEFAULT, 0.01, (s, now) => (now > 2.2 ? 6 : s > 0.4 ? 7.5 : 11));
export const exportColor = readableOn(colors.sheet.DEFAULT, -0.01, (s) => (s > 0.25 ? 6 : 12));
