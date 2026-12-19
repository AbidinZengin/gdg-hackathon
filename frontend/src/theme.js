// Uygulamanın bütün renkleri burada. Tailwind sınıfları (tailwind.config.js), index.css,
// kumaş çizimi (Drape, Waves) ve defter tuvali (ink.js) aynı değerleri kullanır.
export const colors = {
  ground: "#101012", // panelin arkası
  cloth: { DEFAULT: "#222226", light: "#2c2c31", dark: "#19191c" }, // perde, üst bar, yan yüzeyler
  raised: "#2a2a2f", // yüzen kartlar, menüler, pencereler
  paper: { DEFAULT: "#1f1f23", dot: "#4a4a52", rule: "#2f2f35", ghost: "#96939d" }, // defter ve deseni
  hover: "#37373d",
  selected: "#434347", // seçili ama vurgusuz düğmeler
  line: "#494950",
  wave: "#c4c2c9", // ince dalga çizgileri
  ink: { DEFAULT: "#f2f0f3", soft: "#b9b6bf" }, // yazılar
  accent: "#bdb3cf", // lila, tek vurgu: seçili araç, açık defter, odak, panel tutamacı, Check
  danger: "#ee9ab1",
  success: "#86cfa5",
  warning: "#e5b76f",
  info: "#8fbaf2",
  extra: "#bda2ec",
  button: { light: "#ebebed", dark: "#b5b5ba", ink: "#1b1b1e" },
  sheet: { DEFAULT: "#ffffff", ink: "#1d1d20", number: "#8a8a92", ghost: "#66666e" }, // PDF sorusu ve Check görseli: beyaz kâğıt
  tag: {
    formula: { DEFAULT: "#3d3848", ink: "#dcd2ee" },
    concept: { DEFAULT: "#2d3d43", ink: "#c3e0e8" },
    mistake: { DEFAULT: "#46323a", ink: "#f2c6d2" },
    highlight: { DEFAULT: "#433b2b", ink: "#eddcb4" },
  },
};
