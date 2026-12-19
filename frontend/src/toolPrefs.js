import { useEffect, useState } from "react";

const c = (hex, name) => ({ hex, name });

// Koyu sayfada okunan tonlar
export const PALETTES = [
  {
    id: "murekkep",
    name: "Ink",
    colors: [
      c("#f5f3f6", "White"),
      c("#bab8c0", "Light gray"),
      c("#8fa8c8", "Gray blue"),
      c("#6ba6ff", "Blue"),
      c("#e0708f", "Burgundy"),
    ],
  },
  {
    id: "dalga",
    name: "Wave",
    colors: [
      c("#a98be0", "Purple"),
      c("#cfbcec", "Lilac"),
      c("#a5a1ae", "Gray"),
      c("#e88ba8", "Rose"),
      c("#8197de", "Midnight blue"),
    ],
  },
  {
    id: "pastel",
    name: "Pastel",
    colors: [
      c("#f08cae", "Pink"),
      c("#7fb2ea", "Blue"),
      c("#7fc79a", "Green"),
      c("#ecc34d", "Yellow"),
      c("#b195e0", "Purple"),
    ],
  },
  {
    id: "sinav",
    name: "Exam",
    colors: [
      c("#f5f3f6", "White"),
      c("#ff6f6f", "Red"),
      c("#6ba6ff", "Blue"),
      c("#4cc38a", "Green"),
      c("#ff9d4d", "Orange"),
    ],
  },
];

export const HIGHLIGHTS = [
  c("#ffd83d", "Yellow"),
  c("#7ee08a", "Green"),
  c("#ff9ccf", "Pink"),
  c("#8fd0ff", "Blue"),
];

export const PEN_WIDTHS = [2, 3, 5];
export const HIGHLIGHT_WIDTHS = [14, 22, 32];
export const ERASER_SIZES = [16, 28, 44]; // alan silgisinin çapı, sayfa birimi

export const PATTERNS = [
  { id: "plain", name: "Plain" },
  { id: "lined", name: "Lined" },
  { id: "grid", name: "Grid" },
  { id: "dotted", name: "Dotted" },
];

export const customPalette = (id, name, hexes) => ({
  id,
  name,
  custom: true,
  colors: hexes.map((hex, i) => c(hex, `Color ${i + 1}`)),
});

const STORAGE_KEY = "notdefterim.tools";

function load() {
  let saved = {};
  try {
    saved = JSON.parse(localStorage.getItem(STORAGE_KEY)) || {};
  } catch {
    // bozuk veya erişilemeyen kayıt: varsayılanlarla devam
  }
  const custom = (Array.isArray(saved.custom) ? saved.custom : [])
    .filter(
      (p) =>
        p?.id &&
        typeof p.name === "string" &&
        Array.isArray(p.colors) &&
        p.colors.length === 5 &&
        p.colors.every((hex) => /^#[0-9a-f]{6}$/i.test(hex))
    )
    .map((p) => customPalette(p.id, p.name, p.colors));
  // Sürümsüz eski kayıtlar, kullanıcı hiç desen seçmese de "plain" yazıyordu; seçim sayılmaz.
  const chosen = PATTERNS.some((p) => p.id === saved.pattern) && (saved.v === 2 || saved.pattern !== "plain");
  return { custom, paletteId: saved.paletteId, pattern: chosen ? saved.pattern : undefined };
}

// Bu cihaza özel araç tercihleri: kendi paletleri, seçili palet, sayfa deseni
export function useToolPrefs() {
  const [prefs, setPrefs] = useState(load);

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          v: 2,
          paletteId: prefs.paletteId,
          pattern: prefs.pattern,
          custom: prefs.custom.map((p) => ({ id: p.id, name: p.name, colors: p.colors.map((x) => x.hex) })),
        })
      );
    } catch {
      // gizli pencere veya dolu depolama: tercih yalnızca bu oturumda geçerli
    }
  }, [prefs]);

  const palettes = [...PALETTES, ...prefs.custom];
  return {
    palettes,
    palette: palettes.find((p) => p.id === prefs.paletteId) || PALETTES[0],
    pattern: prefs.pattern || "dotted",
    setPattern: (pattern) => setPrefs((p) => ({ ...p, pattern })),
    selectPalette: (paletteId) => setPrefs((p) => ({ ...p, paletteId })),
    savePalette: (palette) =>
      setPrefs((p) => ({
        ...p,
        paletteId: palette.id,
        custom: p.custom.some((x) => x.id === palette.id)
          ? p.custom.map((x) => (x.id === palette.id ? palette : x))
          : [...p.custom, palette],
      })),
    deletePalette: (id) => setPrefs((p) => ({ ...p, custom: p.custom.filter((x) => x.id !== id) })),
  };
}
