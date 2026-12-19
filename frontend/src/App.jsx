import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronDown, FileUp, Link2, Menu, X } from "lucide-react";
import { api } from "./api";
import { lastLineBox, PAGE_W } from "./drawings";
import { countNotebooks } from "./library";
import { useLive, useTopic } from "./live";
import { useAgent } from "./useAgent";
import { usePage } from "./usePage";
import { backgroundOf, patternName, usePagePatterns } from "./pagePatterns";
import { useToolPrefs } from "./toolPrefs";
import ConfirmDialog from "./components/ConfirmDialog";
import FolderSidebar from "./components/FolderSidebar";
import NotebookCanvas from "./components/NotebookCanvas";
import { NotesPanel, suggestionPlace } from "./components/Notes";
import PageBar from "./components/PageBar";
import { ReviewBar, ReviewDialog } from "./components/Reviews";
import { TEXT_SIZE } from "./components/TextBox";
import PdfPanel, { PdfTab } from "./components/PdfPanel";
import SidebarHandle from "./components/SidebarHandle";
import Drape, { DRAPE_OVERHANG } from "./components/Drape";
import { FoldEdge, WaveLine, WaveMark } from "./components/Waves";
import { colors } from "./theme";

const MAX_PDF_MB = 20;
const PDF_POLL_MS = 2000;
const ADD_LOCK_MS = 600; // sunucu hızlı yanıt verse de çift tıklama iki sayfa açmasın
// Sol panel (px)
const SIDEBAR_W = 280;
const SIDEBAR_MIN = 200;
const SIDEBAR_MAX = 460;
const NOTEBOOK_MIN = 420; // deftere kalan en dar alan
const COLLAPSE_BELOW = 140;
const EXPAND_ABOVE = 115;
const SHELL_PAD = 20;
// Yandaki PDF paneli (px)
const PDF_W = 400;
const PDF_MIN = 260;
const PDF_KEY = "notdefterim.pdf";
const PDF_WIDTH_KEY = "notdefterim.pdfWidth";
const RAIL_W = 72;
const SLIDE_MS = 200;
const SIDEBAR_KEY = "notdefterim.sidebar";
const SIDEBAR_WIDTH_KEY = "notdefterim.sidebarWidth";
const LAST_KEY = "notdefterim.last"; // bu cihazda en son açılan defter
const HEADER_H = 60;
const EMPTY_LIBRARY = { folders: [], notebooks: [] };
const NO_ITEMS = [];
const DONE_TEXT = { CHECK: "Check complete.", CONTINUE: "Suggestion ready.", SOLVE: "Steps ready." };

// Adres çubuğu hangi defterin hangi sayfasının açık olduğunu taşır: ?notebook=1&page=3
function readAddress() {
  const params = new URLSearchParams(window.location.search);
  const id = (key) => Number(params.get(key)) || null;
  return { notebookId: id("notebook"), pageId: id("page") };
}

function writeAddress(notebookId, pageId) {
  const url = new URL(window.location.href);
  url.search = "";
  url.searchParams.set("notebook", notebookId);
  if (pageId) url.searchParams.set("page", pageId);
  window.history.replaceState({}, "", url);
}

function readStorage(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStorage(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // gizli pencere: tercih yalnızca bu oturumda geçerli
  }
}

function useMediaQuery(query) {
  const [matches, setMatches] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const list = window.matchMedia(query);
    const update = () => setMatches(list.matches);
    update();
    list.addEventListener("change", update);
    return () => list.removeEventListener("change", update);
  }, [query]);
  return matches;
}

function useWindowWidth() {
  const [width, setWidth] = useState(window.innerWidth);
  useEffect(() => {
    const update = () => setWidth(window.innerWidth);
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, []);
  return width;
}

// Hedefe kısa ve yumuşak geçen sayı; hareket azaltma açıksa doğrudan atlar.
// live: sürüklenen değer; varken animasyon yok, bırakınca geçiş oradan başlar.
function useSlide(target, live) {
  const [, setValue] = useState(target);
  const valueRef = useRef(target);
  const dragging = live !== null;
  if (dragging) valueRef.current = live;
  useEffect(() => {
    if (dragging) return;
    const from = valueRef.current;
    if (from === target) return;
    const set = (v) => {
      valueRef.current = v;
      setValue(v);
    };
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      set(target);
      return;
    }
    const start = performance.now();
    let frame = requestAnimationFrame(function tick(now) {
      const t = Math.max(0, Math.min(1, (now - start) / SLIDE_MS));
      set(Math.round(from + (target - from) * (1 - (1 - t) ** 3)));
      if (t < 1) frame = requestAnimationFrame(tick);
    });
    // Arka plandaki sekmede kare çizilmez; geçiş yarıda kalmasın
    const end = setTimeout(() => {
      cancelAnimationFrame(frame);
      set(target);
    }, SLIDE_MS + 80);
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(end);
    };
  }, [target, dragging]);
  return valueRef.current;
}

export default function App() {
  const canvasRef = useRef(null);
  const fileInputRef = useRef(null);
  const prefs = useToolPrefs();
  const { patternOf, setPattern } = usePagePatterns(prefs.pattern);
  const addingRef = useRef(false);

  const [user, setUser] = useState(null); // { userId, name }
  const [loginBusy, setLoginBusy] = useState(false);
  const [library, setLibrary] = useState(null);
  const [notebookId, setNotebookId] = useState(null);
  const [pages, setPages] = useState(null); // açık defterin sayfaları
  const [pageId, setPageId] = useState(null);
  const [cheatsheet, setCheatsheet] = useState([]);
  const [mistakes, setMistakes] = useState([]);
  const [reviews, setReviews] = useState([]);

  const { live, session } = useLive(Boolean(user));
  const connected = session > 0;
  const pageData = usePage(pageId, live, session);
  const { page, items, notes } = pageData;

  const [busy, setBusy] = useState(false); // sayfa ekleme gibi kısa istekler
  const [pdfBusy, setPdfBusy] = useState(false);
  const [modeMenu, setModeMenu] = useState(false);
  const [reviewsOpen, setReviewsOpen] = useState(false);
  const [answering, setAnswering] = useState(null); // { mistake, pageId }
  const [narrow, setNarrow] = useState(false);
  const [documents, setDocuments] = useState([]); // açık defterin PDF'leri
  const [confirm, setConfirm] = useState(null); // silme onayı { title, text, onConfirm }

  const [sidebarOpen, setSidebarOpen] = useState(false); // telefondaki klasör çekmecesi
  const [sidebarPref, setSidebarPref] = useState(() => readStorage(SIDEBAR_KEY)); // "open" | "collapsed"
  // Dar bilgisayar penceresinde de panel yerinde durur: en dar panel (200) + defter (420) sığıyor
  const sidebarDocked = useMediaQuery("(min-width: 640px)");
  const isWide = useMediaQuery("(min-width: 1024px)");
  const windowW = useWindowWidth();
  const [storedWidth, setStoredWidth] = useState(() => Number(readStorage(SIDEBAR_WIDTH_KEY)) || SIDEBAR_W);
  const [drag, setDrag] = useState(null); // panel sürüklenirken { width, collapsed }
  // Kullanıcı seçmediyse: yer varsa açık, deftere dar kalıyorsa şerit
  const sidebarCollapsed = drag ? drag.collapsed : sidebarPref ? sidebarPref === "collapsed" : !isWide;
  // Saklanan genişlik değişmez; pencere dar ise panel o an için daralır
  const maxSidebarW = Math.max(SIDEBAR_MIN, Math.min(SIDEBAR_MAX, windowW - SHELL_PAD - NOTEBOOK_MIN));
  const fitSidebar = (w) => Math.round(Math.max(SIDEBAR_MIN, Math.min(maxSidebarW, w)));
  const openWidth = fitSidebar(storedWidth);
  // Üst bar daralınca yazılar yerine simgeler; bağlantı durumu sıkışmasın
  const slide = useSlide(sidebarCollapsed ? RAIL_W : openWidth, drag && drag.width);
  const sidebarW = sidebarDocked ? Math.min(slide, maxSidebarW) : 0;
  const compactHeader = windowW - (drag ? drag.width : sidebarCollapsed ? RAIL_W : openWidth) < 950;

  // PDF, yazı sayfasının yanında durur; ikisine birden yer yoksa üstünde
  const writingPages = useMemo(() => (pages || NO_ITEMS).filter((p) => p.kind !== "PDF"), [pages]);
  const pdfPages = useMemo(() => (pages || NO_ITEMS).filter((p) => p.kind === "PDF"), [pages]);
  const onPdf = pdfPages.some((p) => p.id === pageId); // PDF sayfası büyük açılmış, üstüne yazılıyor
  const [pdfPref, setPdfPref] = useState(() => readStorage(PDF_KEY)); // "open" | "hidden"
  const [storedPdfW, setStoredPdfW] = useState(() => Number(readStorage(PDF_WIDTH_KEY)) || PDF_W);
  const [pdfDrag, setPdfDrag] = useState(null); // sürüklenirken genişlik
  const [pdfTarget, setPdfTarget] = useState(null); // panelde gösterilecek sayfa { id }
  const pdfPlaceRef = useRef(null);
  const lastWritingRef = useRef(null);
  if (pageId && !onPdf) lastWritingRef.current = pageId;
  const mainW = windowW - SHELL_PAD - sidebarW;
  const pdfStacked = mainW < NOTEBOOK_MIN + PDF_MIN;
  const maxPdfW = Math.max(PDF_MIN, mainW - NOTEBOOK_MIN);
  const fitPdf = (w) => Math.round(Math.max(PDF_MIN, Math.min(maxPdfW, w)));
  const pdfW = fitPdf(pdfDrag ?? storedPdfW);
  // Kullanıcı seçmediyse: yanda yer varsa açık, telefonda kapalı
  const pdfOpen = pdfPref ? pdfPref === "open" : !pdfStacked;
  const pdfShown = pdfOpen && !onPdf && pdfPages.length > 0;

  const togglePdf = (open) => {
    const pref = open ? "open" : "hidden";
    setPdfPref(pref);
    writeStorage(PDF_KEY, pref);
  };
  const resizePdf = (width) => {
    setPdfDrag(null);
    setStoredPdfW(width);
    writeStorage(PDF_WIDTH_KEY, width);
  };
  const showPdf = (id) => {
    setPdfTarget({ id });
    togglePdf(true);
  };

  const handleToggleSidebar = (collapse) => {
    const pref = collapse ? "collapsed" : "open";
    setSidebarPref(pref);
    writeStorage(SIDEBAR_KEY, pref);
  };

  const openSidebarAt = (width) => {
    setStoredWidth(width);
    writeStorage(SIDEBAR_WIDTH_KEY, width);
    handleToggleSidebar(false);
  };

  // Şeritten çekerken EXPAND_ABOVE'u geçince, açıkken COLLAPSE_BELOW'un altına inince hal değişir
  const isCollapsedAt = (width, from) => (from <= RAIL_W ? width <= EXPAND_ABOVE : width < COLLAPSE_BELOW);
  const dragSidebar = (width, from) =>
    setDrag({ width: Math.max(RAIL_W, Math.min(maxSidebarW, width)), collapsed: isCollapsedAt(width, from) });
  const dropSidebar = (width, from) => {
    setDrag(null);
    if (isCollapsedAt(width, from)) handleToggleSidebar(true);
    else openSidebarAt(fitSidebar(width));
  };
  const stepSidebar = (delta) => {
    if (!sidebarCollapsed) openSidebarAt(fitSidebar(openWidth + delta));
    else if (delta > 0) handleToggleSidebar(false);
  };

  const [toast, setToast] = useState("");
  const [copied, setCopied] = useState(false);

  const toastTimer = useRef(null);
  const showToast = (msg) => {
    clearTimeout(toastTimer.current);
    setToast(msg);
    toastTimer.current = setTimeout(() => setToast(""), 3200);
  };
  const showError = (err) => showToast(err.message || "Something went wrong.");

  // Hızlı geçişlerde geç gelen cevap, sonradan açılan defteri ezmesin
  const notebookRef = useRef(notebookId);
  notebookRef.current = notebookId;

  const refreshLibrary = async () => {
    const lib = await api.getLibrary(user.userId);
    setLibrary(lib);
    return lib;
  };

  const refreshPages = async (id) => {
    const list = await api.getPages(id);
    if (notebookRef.current !== id) return null;
    list.sort((a, b) => a.pageNo - b.pageNo);
    setPages(list);
    return list;
  };

  const refreshMemory = async (id) => {
    const [sheet, errors, due] = await Promise.all([
      id ? api.getCheatsheet(id) : [],
      api.getMistakes(user.userId),
      api.getReviews(user.userId),
    ]);
    if (notebookRef.current === id) setCheatsheet(sheet);
    setMistakes(errors);
    setReviews(due);
  };

  const openPage = (id) => {
    setPageId(id);
    writeAddress(notebookRef.current, id);
  };

  const openNotebook = async (id, wantedPage) => {
    setSidebarOpen(false);
    if (id === notebookRef.current) return;
    notebookRef.current = id;
    setNotebookId(id);
    setPages(null);
    setPageId(null);
    setCheatsheet([]);
    setAnswering(null);
    writeStorage(LAST_KEY, id);
    writeAddress(id, null);
    refreshMemory(id).catch(() => {});
    try {
      const list = await refreshPages(id);
      const first = list?.find((p) => p.id === wantedPage) || list?.find((p) => p.kind !== "PDF") || list?.[0];
      if (first) openPage(first.id);
    } catch (err) {
      showError(err);
    }
  };

  const handleDemoLogin = async () => {
    setLoginBusy(true);
    try {
      const account = await api.demoLogin();
      const lib = await api.getLibrary(account.userId);
      setUser(account);
      setLibrary(lib);
      const wanted = readAddress();
      const has = (id) => lib.notebooks.some((n) => n.id === id);
      const latest = [...lib.notebooks].sort((a, b) => (b.updatedAt || "").localeCompare(a.updatedAt || ""))[0];
      const last = Number(readStorage(LAST_KEY));
      const id = [wanted.notebookId, last, latest?.id].find(has);
      if (id) openRef.current = { id, pageId: wanted.pageId };
    } catch (err) {
      showError(err);
    } finally {
      setLoginBusy(false);
    }
  };

  // Giriş tamamlanınca (user hazırken) ilk defteri aç
  const openRef = useRef(null);
  useEffect(() => {
    if (!user) return;
    if (openRef.current) openNotebook(openRef.current.id, openRef.current.pageId);
    else refreshMemory(null).catch(() => {});
  }, [user]);

  // Bağlantı kopukken ağaç, sayfalar ve hafıza değişmiş olabilir
  useEffect(() => {
    if (session < 2) return;
    refreshLibrary().catch(() => {});
    refreshMemory(notebookId).catch(() => {});
    if (notebookId) refreshPages(notebookId).catch(() => {});
  }, [session]);

  useTopic(live, user && `/topic/user/${user.userId}/memory`, (msg) => {
    refreshLibrary().catch(() => {});
    refreshMemory(notebookRef.current).catch(() => {});
    if (msg.notebookId === notebookRef.current) refreshPages(msg.notebookId).catch(() => {});
  });

  useTopic(live, user && `/topic/user/${user.userId}/reviews`, (mistake) => {
    setReviews((list) => [...list.filter((m) => m.id !== mistake.id), mistake]);
    showToast(`Time to review: ${mistake.concept}`);
  });

  // Az önce gelen notlar bir kez yazılır gibi belirir; sayfa yeniden açılınca tekrarlanmaz
  const [freshNotes, setFreshNotes] = useState(NO_ITEMS);
  useEffect(() => {
    if (!freshNotes.length) return;
    const timer = setTimeout(() => setFreshNotes(NO_ITEMS), 1000 + freshNotes.length * 120);
    return () => clearTimeout(timer);
  }, [freshNotes]);
  useEffect(() => setFreshNotes(NO_ITEMS), [pageId]);

  // Satırı aydınlatılan not; dokunmatikte başka yere dokununca söner
  const [focusedId, setFocusedId] = useState(null);
  useEffect(() => {
    if (!focusedId) return;
    const onDown = (e) => e.target.closest?.("[data-note]") || setFocusedId(null);
    window.addEventListener("pointerdown", onDown, true);
    return () => window.removeEventListener("pointerdown", onDown, true);
  }, [focusedId]);

  const { busy: agentMode, run: runAgent } = useAgent(pageId, live, session, (id, result) => {
    pageData.setNotes(id, (old) => {
      const known = new Set(old.map((n) => n.id));
      const added = result.annotations.filter((n) => !known.has(n.id) && n.status === "VISIBLE");
      if (added.length && id === pageId) setFreshNotes(added.map((n) => n.id));
      return [...old, ...added];
    });
  });

  const visibleNotes = useMemo(() => (notes || []).filter((n) => n.status === "VISIBLE"), [notes]);
  const hasWork = Boolean(items?.some((d) => !d.deleted));

  const askAgent = async (mode) => {
    const image = await canvasRef.current.exportPage();
    await pageData.settle(pageId);
    const result = await runAgent({
      userId: user.userId,
      pageId,
      mode,
      imageBase64: image,
      ...(mode === "CONTINUE" ? { lastLineBox: lastLineBox(items) } : {}),
    });
    return result.annotations;
  };

  const handleAgent = async (mode) => {
    setModeMenu(false);
    if (!hasWork && (mode === "CONTINUE" || page.kind !== "PDF")) {
      showToast("Write something on the page first.");
      return;
    }
    try {
      const found = await askAgent(mode);
      showToast(found.length || mode !== "CHECK" ? DONE_TEXT[mode] : "Check complete, no mistakes found.");
    } catch (err) {
      showError(err);
    }
  };

  const dismissNote = async (note) => {
    const id = pageId;
    pageData.setNotes(id, (old) => old.filter((n) => n.id !== note.id));
    try {
      await api.dismissNote(note.id);
    } catch (err) {
      pageData.setNotes(id, (old) => [...old, note]);
      showError(err);
    }
  };

  // Kabul edilen öneri sayfaya yazılır
  const acceptNote = async (note) => {
    const id = pageId;
    const { x, y } = suggestionPlace(note, items);
    pageData.setNotes(id, (old) => old.filter((n) => n.id !== note.id));
    try {
      await api.acceptNote(note.id);
      pageData.change([
        {
          type: "TEXT",
          data: { x, y, width: PAGE_W - x - 16, text: note.text, fontSize: TEXT_SIZE, color: prefs.palette.colors[0].hex },
        },
      ]);
    } catch (err) {
      pageData.setNotes(id, (old) => [...old, note]);
      showError(err);
    }
  };

  const handleClear = () => items && pageData.change([], items.filter((d) => !d.deleted).map((d) => d.id));

  const choosePattern = (pattern) => {
    setPattern(page || pages.find((p) => p.id === pageId), pattern);
    prefs.setPattern(pattern);
  };

  // Sözleşmede DOTTED yok: 400 gelirse sayfa hiç oluşmamıştır, PLAIN ile yinelemek güvenli.
  // Ağ hatasında ve 5xx'te sayfa oluşmuş olabilir, yinelenmez.
  const createPage = async (pattern) => {
    try {
      return await api.addPage(notebookId, backgroundOf(pattern));
    } catch (err) {
      if (pattern !== "dotted" || err.status !== 400) throw err;
      return api.addPage(notebookId, "PLAIN");
    }
  };

  // Sayfayı sona ekleyip açar; kimliğini, eklenemezse null döndürür
  const addPage = async (pattern = prefs.pattern) => {
    if (addingRef.current) return null;
    addingRef.current = true;
    const startedAt = Date.now();
    setBusy(true);
    try {
      const added = await createPage(pattern);
      setPattern(added, added.background === backgroundOf(pattern) ? null : pattern);
      prefs.setPattern(pattern);
      if (notebookRef.current !== notebookId) return added.id; // bu arada başka defter açıldı
      // Sayfa oluştu; liste yenilenemese de eklenmemiş gibi görünmesin
      const list = await refreshPages(notebookId).catch(() => setPages((old) => [...(old || []), added]));
      if (notebookRef.current !== notebookId) return added.id;
      openPage(added.id);
      const number = list?.filter((p) => p.kind !== "PDF").findIndex((p) => p.id === added.id) + 1;
      showToast(`${patternName(pattern)} page added${number ? ` (Page ${number})` : ""}.`);
      return added.id;
    } catch (err) {
      showError(err);
      return null;
    } finally {
      setTimeout(() => {
        addingRef.current = false;
        setBusy(false);
      }, ADD_LOCK_MS - (Date.now() - startedAt));
    }
  };

  // Tekrar: cevap boş bir sayfaya yazılır, CHECK sonucu doğru/yanlış sayılır
  const startReview = async (mistake) => {
    if (!notebookId) {
      showToast("Open a notebook first to answer.");
      return;
    }
    const id = await addPage();
    if (!id) return;
    setReviewsOpen(false);
    setAnswering({ mistake, pageId: id });
  };

  const checkReview = async () => {
    if (!hasWork) {
      showToast("Write your answer on the page first.");
      return;
    }
    const { mistake } = answering;
    try {
      const found = await askAgent("CHECK");
      const correct = !found.some((n) => n.type === "ERROR" || n.type === "MISSING");
      const updated = await api.saveReview(mistake.id, correct);
      setAnswering(null);
      await refreshMemory(notebookId);
      const next = updated.nextReviewAt && new Date(updated.nextReviewAt).toLocaleDateString("en-GB", { day: "numeric", month: "long" });
      if (updated.learnedAt) showToast("Correct! You have learned this topic.");
      else showToast(`${correct ? "Correct!" : "Not quite yet."}${next ? ` Next review: ${next}.` : ""}`);
    } catch (err) {
      showError(err);
    }
  };

  const handleCreate = async ({ kind, name, parentId }) => {
    try {
      if (kind === "folder") {
        await api.createFolder({ userId: user.userId, parentId, name });
        await refreshLibrary();
      } else {
        const created = await api.createNotebook({ userId: user.userId, folderId: parentId, title: name });
        await refreshLibrary();
        openNotebook(created.id);
      }
      showToast(`"${name}" created.`);
      return true;
    } catch (err) {
      showError(err);
      return false;
    }
  };

  const handleEdit = async (kind, id, before, after) => {
    const folder = kind === "folder";
    const body = {};
    if (after.name !== before.name) body[folder ? "name" : "title"] = after.name;
    if (after.parentId !== before.parentId) {
      if (after.parentId === null) body.moveToRoot = true;
      else body[folder ? "parentId" : "folderId"] = after.parentId;
    }
    if (!Object.keys(body).length) return true;
    try {
      await (folder ? api.updateFolder(id, body) : api.updateNotebook(id, body));
      await refreshLibrary();
      return true;
    } catch (err) {
      showError(err);
      return false;
    }
  };

  const closeNotebook = () => {
    notebookRef.current = null;
    setNotebookId(null);
    setPages(null);
    setPageId(null);
    setCheatsheet([]);
    setAnswering(null);
    window.history.replaceState({}, "", window.location.pathname);
  };

  const askDelete = (title, text, onConfirm) =>
    setConfirm({
      title,
      text: `${text} This cannot be undone.`,
      onConfirm: () => onConfirm().catch(showError),
    });

  const handleDelete = (kind, id, name) => {
    const folder = kind === "folder";
    const count = folder ? countNotebooks(library, id) : 0;
    askDelete(
      folder ? "Delete folder?" : "Delete notebook?",
      folder
        ? `The folder "${name}", its subfolders and ${count} ${count === 1 ? "notebook" : "notebooks"} inside will be deleted with all their pages. Your mistake log is kept.`
        : `The notebook "${name}" will be deleted with all its pages, drawings and PDFs. Your mistake log is kept.`,
      async () => {
        await (folder ? api.deleteFolder(id) : api.deleteNotebook(id));
        const lib = await refreshLibrary();
        showToast(`"${name}" deleted.`);
        if (!notebookRef.current || lib.notebooks.some((n) => n.id === notebookRef.current)) return;
        closeNotebook();
        if (lib.notebooks[0]) openNotebook(lib.notebooks[0].id);
      }
    );
  };

  // Açık sayfa silindiyse aynı sıradaki sayfaya geçilir
  const reloadAfterDelete = async () => {
    const flow = onPdf ? pdfPages : writingPages;
    const index = flow.findIndex((p) => p.id === pageId);
    const list = await refreshPages(notebookId);
    if (!list || list.some((p) => p.id === pageId)) return;
    setAnswering(null);
    const same = list.filter((p) => (p.kind === "PDF") === onPdf);
    const next = same[Math.min(index, same.length - 1)] || list[0];
    openPage(next ? next.id : null);
  };

  const handleDeletePage = () => {
    const current = pages.find((p) => p.id === pageId);
    const name = onPdf ? `PDF page ${current.pdfPageNo}` : `Page ${writingPages.indexOf(current) + 1}`;
    askDelete(
      `Delete ${name}?`,
      `Its drawings and agent notes will be deleted too${onPdf ? "." : ", and the following pages will be renumbered."}`,
      async () => {
        await api.deletePage(current.id);
        setPattern(current, null);
        await reloadAfterDelete();
        showToast(`${name} deleted.`);
      }
    );
  };

  const loadDocuments = () => {
    setDocuments([]);
    api.getDocuments(notebookId).then(
      (list) => notebookRef.current === notebookId && setDocuments(list),
      () => {} // liste yalnızca silme içindir, sayfalar yine açılır
    );
  };

  const handleDeleteDocument = (doc) =>
    askDelete(
      "Delete PDF?",
      `"${doc.filename}" and its pages will be deleted, including everything written on them.`,
      async () => {
        await api.deleteDocument(doc.id);
        await reloadAfterDelete();
        showToast(`"${doc.filename}" deleted.`);
      }
    );

  const backToWriting = () => {
    showPdf(pageId);
    const last = writingPages.find((p) => p.id === lastWritingRef.current) || writingPages[0];
    if (last) openPage(last.id);
    else addPage();
  };

  // PDF arka planda işlenir; bitince sayfaları defterin sonuna eklenmiş olur
  const waitForPdf = async (id, documentId) => {
    for (;;) {
      const doc = (await api.getDocuments(id)).find((d) => d.id === documentId);
      if (doc?.status === "READY") return;
      if (!doc || doc.status === "FAILED") throw new Error("The PDF could not be processed. Try another file.");
      await new Promise((resolve) => setTimeout(resolve, PDF_POLL_MS));
    }
  };

  const handleFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = ""; // aynı dosya tekrar seçilebilsin
    if (!file) return;
    if (file.size > MAX_PDF_MB * 1024 * 1024) {
      showToast(`PDFs can be up to ${MAX_PDF_MB} MB.`);
      return;
    }
    const head = await file.slice(0, 1024).text();
    if (!head.includes("%PDF-")) {
      showToast("This file is not a PDF. Please choose a .pdf file.");
      return;
    }
    const id = notebookId;
    const known = new Set(pages.map((p) => p.id));
    setPdfBusy(true);
    try {
      const doc = await api.uploadPdf(id, user.userId, file);
      await waitForPdf(id, doc.id);
      const list = await refreshPages(id);
      const added = list?.filter((p) => p.kind === "PDF" && !known.has(p.id));
      if (!added?.length) return; // bu arada başka defter açıldı
      // Yazı sayfası yerinde kalır, PDF yanında açılır
      showPdf(added[0].id);
      if (!list.some((p) => p.kind !== "PDF")) await addPage();
      showToast(`PDF added: ${added.length} ${added.length === 1 ? "page" : "pages"}.`);
    } catch (err) {
      showError(err);
    } finally {
      setPdfBusy(false);
    }
  };

  useEffect(() => {
    if (!modeMenu) return;
    const close = (e) => {
      if (e.type === "keydown" ? e.key === "Escape" : !e.target.closest?.("[data-mode-menu]")) setModeMenu(false);
    };
    document.addEventListener("pointerdown", close, true);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("pointerdown", close, true);
      document.removeEventListener("keydown", close);
    };
  }, [modeMenu]);

  // Ctrl+Z / Ctrl+Y geri-ileri alma, sağ/sol ok sayfa geçişi, Tab öneriyi kabul
  useEffect(() => {
    if (!items || reviewsOpen || sidebarOpen || confirm) return;
    const onKey = (e) => {
      if (e.defaultPrevented || e.altKey) return;
      const typing = e.target.closest?.("input, textarea, select, [contenteditable]");
      const key = e.key.toLowerCase();
      if (e.ctrlKey || e.metaKey) {
        if (typing || (key !== "z" && key !== "y")) return;
        e.preventDefault();
        if (key === "y" || e.shiftKey) pageData.redo();
        else pageData.undo();
      } else if (key === "tab" && !e.shiftKey) {
        const suggestion = visibleNotes.find((n) => n.type === "SUGGESTION");
        const onPage = e.target === document.body || e.target.closest?.("[data-text-layer]");
        if (!suggestion || !onPage) return;
        e.preventDefault();
        acceptNote(suggestion);
      } else if ((key === "arrowleft" || key === "arrowright") && !typing && !e.shiftKey) {
        const flow = onPdf ? pdfPages : writingPages;
        const index = flow.findIndex((p) => p.id === pageId);
        const next = index >= 0 && flow[index + (key === "arrowright" ? 1 : -1)];
        if (!next) return;
        e.preventDefault();
        openPage(next.id);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const handleCopyLink = async () => {
    const link = window.location.href;
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      showToast("Tablet link copied!");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      showToast(link);
    }
  };

  const memory = useMemo(
    () => [
      ...cheatsheet.map((c) => ({
        key: `c${c.id}`,
        type: c.kind,
        title: c.title,
        content: c.content,
        latex: c.latex,
      })),
      ...mistakes.map((m) => ({
        key: `m${m.id}`,
        type: "MISTAKE",
        title: m.concept,
        content: m.rootCause,
        count: m.count,
        learned: Boolean(m.learnedAt),
      })),
    ],
    [cheatsheet, mistakes]
  );

  const closeConfirm = useCallback(() => setConfirm(null), []);
  const closeReviews = useCallback(() => setReviewsOpen(false), []);

  const toastBox = toast && (
    <div
      role="status"
      className="pop-in fixed bottom-20 left-1/2 -translate-x-1/2 z-50 max-w-[90vw] px-5 py-3 rounded-3xl bg-raised border border-line text-ink text-sm break-words shadow-lg"
    >
      {toast}
    </div>
  );

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <div className="panel max-w-md w-full rounded-[32px] overflow-hidden text-center">
          <div className="px-8 pt-14 pb-16">
            <h1 className="font-medium text-5xl sm:text-6xl tracking-tight leading-none">Jelly</h1>
            <p className="text-sm text-ink-soft mt-4">write • mark • remember</p>
          </div>

          <div className="relative bg-cloth px-8 pt-4 pb-14 text-left">
            <FoldEdge color={colors.cloth.DEFAULT} variant={0} />
            <p className="font-medium text-2xl leading-tight">Live Smart Study Notebook</p>
            <p className="text-[15px] leading-relaxed mt-2">
              Solve by hand on your tablet and watch it live on your computer. The agent points out mistakes and
              missing steps using your folders.
            </p>
            <WaveLine className="w-44 ml-auto mt-2 text-wave" />
          </div>

          <div className="relative bg-cloth-dark px-8 pt-3 pb-8">
            <FoldEdge color={colors.cloth.dark} variant={1} />
            <button
              onClick={handleDemoLogin}
              disabled={loginBusy}
              className="pebble w-full py-4 px-6 rounded-full font-semibold text-base transition disabled:opacity-60"
            >
              {loginBusy ? "Opening..." : "Start with Demo Account"}
            </button>
          </div>
        </div>
        {toastBox}
      </div>
    );
  }

  const quietBtn =
    "min-h-10 min-w-10 px-2 lg:px-3 rounded-full text-[13px] text-ink-soft hover:text-ink hover:bg-hover transition whitespace-nowrap";

  const renderSidebar = (props) => (
    <FolderSidebar
      {...props}
      library={library || EMPTY_LIBRARY}
      memory={memory}
      notebookId={notebookId}
      reviewCount={reviews.length}
      onOpenNotebook={(id) => openNotebook(id)}
      onCreate={handleCreate}
      onEdit={handleEdit}
      onDelete={handleDelete}
      onOpenReviews={() => {
        setSidebarOpen(false);
        setReviewsOpen(true);
      }}
    />
  );

  const notebook = library?.notebooks.find((n) => n.id === notebookId);
  // Sayfa yüklenirken defter yerinde kalır; seçili araç ve yakınlaştırma sıfırlanmaz
  const shownPage = page || (pageData.failed ? null : pages?.find((p) => p.id === pageId));
  const agentReady = Boolean(items) && connected && !agentMode;
  const noteActions = { dismiss: dismissNote, accept: acceptNote, focus: setFocusedId };

  return (
    <div className="h-screen p-2 lg:p-2.5 overflow-hidden">
      <div className="shell relative h-full flex flex-col rounded-[24px] overflow-hidden">
        <Drape sidebar={sidebarW} header={HEADER_H} />

        <header className="relative z-20 shrink-0 flex items-center pr-3 lg:pr-5" style={{ height: HEADER_H }}>
          <div
            className={`flex items-center shrink-0 ${sidebarDocked ? "pl-5" : "pl-1"}`}
            style={{ minWidth: sidebarDocked ? sidebarW + DRAPE_OVERHANG : 0 }}
          >
            {!sidebarDocked && (
              <button
                onClick={() => setSidebarOpen(true)}
                className="w-10 h-10 flex items-center justify-center rounded-full text-ink-soft hover:text-ink hover:bg-hover"
                title="Open folders"
                aria-label="Open folders"
              >
                <Menu className="w-5 h-5" strokeWidth={1.6} />
              </button>
            )}
            <WaveMark className="hidden sm:block w-8 shrink-0 text-accent" />
            {/* Panel daralınca ad, perdenin sağına geçer */}
            <h1
              className="hidden sm:block font-medium text-xl lg:text-[22px] leading-none whitespace-nowrap"
              style={{ marginLeft: 8 + (sidebarDocked ? (46 * Math.max(0, SIDEBAR_MIN - sidebarW)) / (SIDEBAR_MIN - RAIL_W) : 0) }}
            >
              Jelly
            </h1>
          </div>

          <p className="flex flex-1 items-center gap-1.5 min-w-0 pl-3 text-[13px] tabular-nums text-ink-soft" role="status">
            <span className={`w-2 h-2 shrink-0 rounded-full ${connected ? "bg-success" : "bg-warning"}`} />
            <span className={`truncate ${connected ? "" : "hidden lg:inline"}`} title={notebook?.title}>
              {notebook?.title || "No notebook"}
            </span>
            {connected ? (
              <span className="hidden md:inline whitespace-nowrap text-success">• Live Sync</span>
            ) : (
              <span className="leading-tight">Waiting for connection</span>
            )}
          </p>

          <div className="flex items-center shrink-0">
            <button
              onClick={handleCopyLink}
              disabled={!pageId}
              className={`hidden md:block ${quietBtn}`}
              title="Copy the link to open this page on your tablet"
              aria-label={copied ? "Tablet link copied" : "Copy tablet link"}
            >
              {!compactHeader && (copied ? "Copied" : "Tablet Link")}
              {compactHeader &&
                (copied ? (
                  <Check className="w-4 h-4 mx-auto text-success" strokeWidth={1.8} />
                ) : (
                  <Link2 className="w-4 h-4 mx-auto" strokeWidth={1.6} />
                ))}
            </button>
            <input ref={fileInputRef} type="file" accept="application/pdf,.pdf" onChange={handleFile} hidden />
            <button
              onClick={() => fileInputRef.current.click()}
              disabled={pdfBusy || !pages}
              className={`${quietBtn} disabled:opacity-50`}
              title="Upload PDF"
              aria-label="Upload PDF"
            >
              {compactHeader && (
                <FileUp className={`w-4 h-4 mx-auto ${pdfBusy ? "animate-pulse" : ""}`} strokeWidth={1.6} />
              )}
              <span className={compactHeader ? "hidden" : ""}>{pdfBusy ? "Processing PDF..." : "Upload PDF"}</span>
            </button>
            <div data-mode-menu className="relative flex ml-1 lg:ml-2">
              <button
                onClick={() => handleAgent("CHECK")}
                disabled={!agentReady}
                className="pebble pebble-accent pl-5 pr-3 lg:pl-6 py-2 rounded-l-full text-sm font-semibold disabled:opacity-75 transition"
              >
                {agentMode ? "Checking..." : "Check"}
              </button>
              <button
                onClick={() => setModeMenu((v) => !v)}
                disabled={!agentReady}
                aria-expanded={modeMenu}
                aria-label="More agent actions"
                title="Continue, solve step by step"
                className="pebble pebble-accent w-9 flex items-center justify-center rounded-r-full border-l border-button-ink/25 disabled:opacity-75 transition"
              >
                <ChevronDown className="w-4 h-4" strokeWidth={1.8} />
              </button>
              {modeMenu && (
                <div className="pop-in absolute right-0 top-full mt-2 z-50 w-60 p-2 rounded-2xl bg-raised border border-line shadow-lg shadow-black/50">
                  {[
                    ["CONTINUE", "Continue", "Suggests what comes after the last line"],
                    ["SOLVE", "Solve step by step", "Reveals the solution one step at a time"],
                  ].map(([mode, label, hint]) => (
                    <button
                      key={mode}
                      onClick={() => handleAgent(mode)}
                      className="w-full px-3 py-2 rounded-xl text-left hover:bg-hover transition"
                    >
                      <span className="block text-sm font-semibold">{label}</span>
                      <span className="block text-xs text-ink-soft">{hint}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </header>

        <div className="relative flex-1 min-h-0 flex">
          {sidebarDocked && (
            <aside
              className="relative z-20 shrink-0 pt-7 overflow-hidden"
              style={{ width: sidebarW }}
              aria-label="Folders"
            >
              {renderSidebar({
                collapsed: sidebarCollapsed,
                onToggle: handleToggleSidebar,
                // Açılıp kapanırken içerik yeniden dizilmez, kenardan kırpılır
                width: drag ? Math.max(SIDEBAR_MIN, sidebarW) : openWidth,
              })}
            </aside>
          )}
          {sidebarDocked && (
            <SidebarHandle
              label="Folder panel width"
              width={sidebarW}
              min={RAIL_W}
              max={maxSidebarW}
              onDrag={dragSidebar}
              onDrop={dropSidebar}
              onStep={stepSidebar}
              onReset={() => openSidebarAt(SIDEBAR_W)}
            />
          )}

          <main className="relative z-0 flex-1 min-w-0 min-h-0 flex flex-col">
            {shownPage ? (
              <div className={`flex-1 min-h-0 flex ${pdfStacked ? "flex-col-reverse" : ""}`}>
                <div className="relative flex-1 min-w-0 min-h-0 flex">
                  <NotebookCanvas
                    ref={canvasRef}
                    page={shownPage}
                    items={items || NO_ITEMS}
                    loading={!items}
                    notes={visibleNotes}
                    freshNotes={freshNotes}
                    focusedNote={visibleNotes.find((n) => n.id === focusedId)}
                    scanning={agentMode?.pageId === shownPage.id}
                    prefs={prefs}
                    pattern={patternOf(shownPage)}
                    onPattern={choosePattern}
                    overlapLeft={sidebarDocked ? DRAPE_OVERHANG : 0}
                    fitWidth={pdfShown && !pdfStacked}
                    overlapTop={pdfShown && pdfStacked ? 0 : DRAPE_OVERHANG}
                    onChange={pageData.change}
                    onWriteText={pageData.writeText}
                    onClear={handleClear}
                    noteActions={noteActions}
                    onNarrow={setNarrow}
                    canUndo={pageData.canUndo}
                    canRedo={pageData.canRedo}
                    onUndo={pageData.undo}
                    onRedo={pageData.redo}
                  />
                  {pages && (
                    <PageBar
                      wide={mainW - (pdfShown && !pdfStacked ? pdfW : 0) >= 480}
                      pages={writingPages}
                      pdfPages={pdfPages}
                      pageId={pageId}
                      patternOf={patternOf}
                      nextPattern={prefs.pattern}
                      onSelect={openPage}
                      onShowPdf={showPdf}
                      onBack={backToWriting}
                      onAdd={addPage}
                      documents={documents}
                      onListOpen={loadDocuments}
                      onDeletePage={handleDeletePage}
                      onDeleteDocument={handleDeleteDocument}
                      busy={busy}
                    />
                  )}
                  {!pdfShown && !onPdf && pdfPages.length > 0 && <PdfTab onShow={() => togglePdf(true)} />}
                </div>
                {pdfShown && (
                  <PdfPanel
                    pages={pdfPages}
                    stacked={pdfStacked}
                    width={pdfStacked ? mainW - (sidebarDocked ? DRAPE_OVERHANG : 0) : pdfW}
                    min={PDF_MIN}
                    max={maxPdfW}
                    topSpace={DRAPE_OVERHANG}
                    leftSpace={pdfStacked && sidebarDocked ? DRAPE_OVERHANG : 0}
                    place={pdfPlaceRef}
                    placeKey={notebookId}
                    target={pdfTarget}
                    onDrag={(w) => setPdfDrag(fitPdf(w))}
                    onDrop={(w) => resizePdf(fitPdf(w))}
                    onStep={(delta) => resizePdf(fitPdf(pdfW + delta))}
                    onReset={() => resizePdf(PDF_W)}
                    onHide={() => togglePdf(false)}
                    onWrite={openPage}
                  />
                )}
              </div>
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center gap-4 p-8 text-center">
                {pageData.failed ? (
                  <>
                    <p className="text-sm text-ink-soft">The page could not be opened.</p>
                    <button onClick={pageData.retry} className="pebble px-6 py-2.5 text-sm font-semibold rounded-full">
                      Try again
                    </button>
                  </>
                ) : !notebookId ? (
                  <p className="text-sm text-ink-soft">No notebooks yet. Add your first one from the left panel.</p>
                ) : pages?.length === 0 ? (
                  <>
                    <p className="text-sm text-ink-soft">This notebook has no pages yet.</p>
                    <button
                      onClick={() => addPage()}
                      disabled={busy}
                      className="pebble px-6 py-2.5 text-sm font-semibold rounded-full disabled:opacity-60"
                    >
                      Add the first page
                    </button>
                  </>
                ) : (
                  <p className="text-sm text-ink-soft" role="status">
                    Opening...
                  </p>
                )}
              </div>
            )}
            {narrow && visibleNotes.length > 0 && (
              <NotesPanel key={pageId} fresh={freshNotes} notes={visibleNotes} actions={noteActions} />
            )}
            {answering?.pageId === pageId && (
              <ReviewBar
                mistake={answering.mistake}
                busy={Boolean(agentMode)}
                onCheck={checkReview}
                onCancel={() => setAnswering(null)}
              />
            )}
          </main>
        </div>
      </div>

      {sidebarOpen && !sidebarDocked && (
        <div className="panel-in fixed inset-0 z-50 flex bg-black/60 p-2">
          <div className="drawer-in relative w-80 max-w-[85vw] h-full pt-5 rounded-[24px] overflow-hidden bg-gradient-to-br from-cloth-light to-cloth-dark border border-line">
            <button
              onClick={() => setSidebarOpen(false)}
              className="absolute right-3 top-4 w-10 h-10 flex items-center justify-center rounded-full text-ink-soft hover:text-ink hover:bg-hover"
              title="Close"
              aria-label="Close folders"
            >
              <X className="w-4 h-4" strokeWidth={1.6} />
            </button>
            {renderSidebar()}
          </div>
          <div className="flex-1" onClick={() => setSidebarOpen(false)} />
        </div>
      )}

      {confirm && <ConfirmDialog {...confirm} onClose={closeConfirm} />}
      {reviewsOpen && (
        <ReviewDialog reviews={reviews} busy={busy} onAnswer={startReview} onClose={closeReviews} />
      )}
      {toastBox}
    </div>
  );
}
