import { useEffect, useState } from "react";
import { PATTERNS } from "./toolPrefs";

const STORAGE_KEY = "notdefterim.pagePatterns"; // { sayfa kimliği: desen }
const BACKGROUNDS = { plain: "PLAIN", lined: "LINED", grid: "GRID", dotted: "DOTTED" };

export const backgroundOf = (pattern) => BACKGROUNDS[pattern];
export const patternName = (pattern) => PATTERNS.find((p) => p.id === pattern).name;

function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    return saved && typeof saved === "object" ? saved : {};
  } catch {
    return {};
  }
}

// Sayfanın deseni: bu cihazdaki seçim > sunucudaki background > cihazın varsayılanı
export function usePagePatterns(fallback) {
  const [chosen, setChosen] = useState(load);

  // Aynı cihazın diğer sekmesinde yapılan seçim
  useEffect(() => {
    const onStorage = (e) => e.key === STORAGE_KEY && setChosen(load());
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const fromServer = (page) => PATTERNS.find((p) => BACKGROUNDS[p.id] === page.background)?.id;
  const fromDevice = (page) => PATTERNS.find((p) => p.id === chosen[page.id])?.id;

  // pattern null ise cihazdaki seçim silinir, sunucudaki desen geçerli olur
  const setPattern = (page, pattern) => {
    const change = (old) => {
      const next = { ...old };
      if (pattern) next[page.id] = pattern;
      else delete next[page.id];
      return next;
    };
    setChosen(change);
    try {
      // Diğer sekmenin kaydettikleri ezilmesin diye güncel kayıttan başlanır
      localStorage.setItem(STORAGE_KEY, JSON.stringify(change(load())));
    } catch {
      // gizli pencere veya dolu depolama: seçim yalnızca bu oturumda geçerli
    }
  };

  return { patternOf: (page) => fromDevice(page) || fromServer(page) || fallback, setPattern };
}
