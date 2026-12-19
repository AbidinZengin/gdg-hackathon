import React, { useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState, forwardRef } from "react";
import { flushSync } from "react-dom";
import { Minus, Plus } from "lucide-react";
import { cutPoints, enclosedIds, isInk, LINE_H, lineOf, newId, PAGE_H, PAGE_W } from "../drawings";
import { DARK, drawStroke, isVisible, WHITE } from "../strokes";
import { colors } from "../theme";
import { ERASER_SIZES, HIGHLIGHTS } from "../toolPrefs";
import { GhostSuggestion, LineGlow, MarginNotes, NOTES_W } from "./Notes";
import NotebookToolbar from "./NotebookToolbar";
import PagePattern from "./PagePattern";
import TextBox, { TEXT_SIZE } from "./TextBox";

// Sayfa 1000 x 1414 birimlik sabit bir koordinat sistemidir; ekran boyutu değişince çizim,
// metin ve notlar aynı oranda ölçeklenir.
const MIN_SCALE = 0.5;
const MIN_SCALE_FIT = 0.3;
const ZOOM = { min: 0.5, max: 2, step: 0.25 };
const PAGE_GAP = { side: 20, top: 16 }; // kâğıdın çevresindeki zemin (px)
const PHONE_GAP = { side: 8, top: 8 };
const PHONE_W = 600;
const BOTTOM_SPACE = 84; // yüzen düğmeler sayfanın sonunu kapatmasın (px)
const MARGIN_MIN_W = 860; // notların sayfa kenarına sığdığı en dar defter alanı (px)
const STROKE_ERASER = 16; // çizgi silgisinin çapı
const ERASED_FADE = 0.25; // silinecek çizgi, parmak kalkana dek bu oranda görünür
const TRAIL_MS = 200;
const MIN_STEP = 0.7; // bundan yakın noktalar atlanır
const HIGHLIGHT_OPACITY = 0.35;
const EXPORT_SIDE = 44; // Check görselinde satır numaralarının şeridi

const clamp = (v, min, max) => Math.max(min, Math.min(max, v));

// Tarayıcının iki kare arasında biriktirdiği ara noktalar
const samplesOf = (e) => {
  const list = e.nativeEvent.getCoalescedEvents?.();
  return list?.length ? list : [e];
};

function trailPaint(ctx, trail, now) {
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineWidth = 4;
  ctx.strokeStyle = colors.ink.soft;
  for (let i = 1; i < trail.length; i++) {
    ctx.globalAlpha = 0.5 * Math.max(0, 1 - (now - trail[i].at) / TRAIL_MS);
    ctx.beginPath();
    ctx.moveTo(trail[i - 1].x, trail[i - 1].y);
    ctx.lineTo(trail[i].x, trail[i].y);
    ctx.stroke();
  }
  ctx.restore();
}

// Kement silgisinin çemberi; uçları arasındaki açıklık da kapalı görünür
function loopPaint(ctx, loop, color, scale) {
  ctx.save();
  ctx.beginPath();
  loop.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  ctx.globalAlpha = 0.14;
  ctx.fillStyle = color;
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.strokeStyle = color;
  ctx.lineWidth = 2 / scale;
  ctx.setLineDash([7 / scale, 5 / scale]);
  ctx.stroke();
  ctx.restore();
}

// Görsel, oranı bozulmadan sayfanın sol üstüne oturur (CSS: object-contain object-left-top)
function drawBackground(ctx, img) {
  const k = Math.min(PAGE_W / img.naturalWidth, PAGE_H / img.naturalHeight);
  ctx.drawImage(img, 0, 0, img.naturalWidth * k, img.naturalHeight * k);
}

async function loadImage(url) {
  const img = new Image();
  img.src = url;
  await new Promise((resolve, reject) => {
    img.onload = resolve;
    img.onerror = () => reject(new Error("The PDF page image could not be loaded."));
  });
  return img;
}

function ZoomButton({ label, icon: Icon, ...props }) {
  return (
    <button
      title={label}
      aria-label={label}
      className="w-10 h-10 flex items-center justify-center rounded-xl text-ink-soft hover:text-ink hover:bg-hover disabled:opacity-35 disabled:pointer-events-none transition"
      {...props}
    >
      <Icon className="w-4 h-4" strokeWidth={1.6} />
    </button>
  );
}

const NotebookCanvas = forwardRef(function NotebookCanvas(
  {
    page,
    items, // silinmişler dahil bütün çizimler
    loading, // sayfa henüz gelmedi: çizilemez
    notes,
    freshNotes, // az önce gelen notların kimlikleri: yazılır gibi belirirler
    focusedNote, // satırı aydınlatılan not
    scanning, // ajan bu sayfayı inceliyor
    prefs, // araç tercihleri (useToolPrefs)
    pattern, // bu sayfanın deseni
    onPattern,
    overlapLeft, // kumaş kıvrımının defterin üstüne bindiği pay (px)
    overlapTop,
    fitWidth, // yanda PDF açık: dar kalsa da sayfanın tamamı sığsın
    onChange, // (eklenenler, silinen kimlikler)
    onWriteText,
    onClear,
    noteActions,
    onNarrow, // notlar sayfa kenarına sığmıyorsa true
    canUndo,
    canRedo,
    onUndo,
    onRedo,
  },
  ref
) {
  const scrollerRef = useRef(null);
  const canvasRef = useRef(null);
  const toolbarRef = useRef(null);
  const cursorRef = useRef(null);
  const cursorPosRef = useRef(null); // sıradaki karede yazılacak { px, py, shown }
  const baseRef = useRef(null); // bitmiş çizgilerin hazır görüntüsü
  const frameRef = useRef(0);
  const dirtyRef = useRef(null); // sıradaki karede boyanacak: "page" | "stroke"
  const anchorRef = useRef(null); // zoom sonrası yerinde kalacak nokta: sayfada x,y / ekranda px,py
  const zoomJobRef = useRef(null); // sıradaki karede uygulanacak { zoom, anchor }
  const pinchRef = useRef(null); // { distance, zoom, anchor }
  const activeStrokeRef = useRef(null);
  const eraseRef = useRef(null); // silgi sürüklenirken { mode, r, last, parts: kimlik -> kalan parçalar, loop }
  const trailRef = useRef([]);
  const touchesRef = useRef(new Map());
  const panningRef = useRef(false);
  const penSeenRef = useRef(false);

  const [tool, setTool] = useState("pen"); // pen | highlighter | eraser | text
  const [pen, setPen] = useState({ color: 0, width: 3 }); // color: paletteki sıra
  const [highlight, setHighlight] = useState({ color: 0, width: 22 });
  const [eraserMode, setEraserMode] = useState("area"); // area | stroke | lasso
  const [eraserSize, setEraserSize] = useState(ERASER_SIZES[1]);
  const [draft, setDraft] = useState(null); // henüz yazılmamış yeni metin kutusu
  const [view, setView] = useState({ w: PAGE_W, h: 520 });
  const [toolbarH, setToolbarH] = useState(56);
  const [zoom, setZoom] = useState(1);

  const isPdf = page.kind === "PDF";
  const surface = isPdf ? WHITE : DARK;
  const strokes = useMemo(() => items.filter((d) => !d.deleted && isInk(d)), [items]);
  const texts = useMemo(() => items.filter((d) => !d.deleted && !isInk(d)), [items]);

  // %100: sayfa (varsa kenar notlarıyla birlikte) defter alanının genişliğine oturur
  const roomW = view.w - overlapLeft;
  const narrow = roomW < MARGIN_MIN_W;
  const notesInMargin = notes.length > 0 && !narrow;
  const contentW = PAGE_W + (notesInMargin ? NOTES_W : 0);
  // Aşağı yuvarlanır ki sayfa, kesirli bir pikselle yatay kaydırma çubuğu açmasın
  const gap = view.w < PHONE_W ? PHONE_GAP : PAGE_GAP;
  const freeW = roomW - 2 * gap.side;
  const scale = Math.floor(Math.max(freeW / contentW, fitWidth ? MIN_SCALE_FIT : MIN_SCALE) * zoom * 1000) / 1000;
  // Sayfanın sol üst köşesi: kumaşın ve araç çubuğunun altında kalmaz, küçülünce ortalanır
  const originX = overlapLeft + gap.side + Math.max(0, Math.floor((freeW - contentW * scale) / 2));
  const originY = overlapTop + toolbarH + gap.top;

  useEffect(() => onNarrow(narrow), [narrow]);

  useEffect(() => {
    const el = scrollerRef.current;
    const measure = () => {
      setView({ w: Math.max(1, el.clientWidth), h: Math.max(1, el.clientHeight) });
      setToolbarH(toolbarRef.current.offsetHeight);
    };
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    observer.observe(toolbarRef.current);
    measure();
    return () => observer.disconnect();
  }, []);

  const applyView = (ctx) => {
    const dpr = window.devicePixelRatio || 1;
    const { scrollLeft, scrollTop } = scrollerRef.current;
    ctx.setTransform(dpr * scale, 0, 0, dpr * scale, (originX - scrollLeft) * dpr, (originY - scrollTop) * dpr);
  };

  // Boyut ataması tuvali sıfırladığı için yalnızca gerçekten değişince yapılır
  const fitCanvas = (canvas) => {
    const dpr = window.devicePixelRatio || 1;
    const w = Math.round(view.w * dpr);
    const h = Math.round(view.h * dpr);
    if (canvas.width === w && canvas.height === h) return false;
    canvas.width = w;
    canvas.height = h;
    return true;
  };

  const clear = (ctx) => {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  };

  const paintBase = () => {
    const ctx = baseRef.current.getContext("2d");
    clear(ctx);
    applyView(ctx);
    const { scrollLeft, scrollTop } = scrollerRef.current;
    const x0 = (scrollLeft - originX) / scale;
    const y0 = (scrollTop - originY) / scale;
    const area = { x0, y0, x1: x0 + view.w / scale, y1: y0 + view.h / scale };
    const erase = eraseRef.current;
    for (const { id, type, data } of strokes) {
      if (!isVisible(data.points, data.width || 3, area)) continue;
      const left = erase?.parts.get(id);
      if (!left) drawStroke(ctx, type, data, surface);
      else if (erase.mode !== "area") drawStroke(ctx, type, data, surface, { fade: ERASED_FADE });
      else for (const points of left) drawStroke(ctx, type, data, surface, { points });
    }
  };

  // Ekran = hazır görüntü + çizilmekte olan çizgi + silgi izi. Çizgi her karede baştan ve bitmiş
  // çizgiyle aynı yoldan boyanır; kalem kalkınca görünüm değişmez.
  const paint = (what) => {
    dirtyRef.current = null;
    if (!baseRef.current) baseRef.current = document.createElement("canvas");
    const canvas = canvasRef.current;
    fitCanvas(canvas);
    if (fitCanvas(baseRef.current) || what === "page") paintBase();
    const ctx = canvas.getContext("2d");
    clear(ctx);
    ctx.drawImage(baseRef.current, 0, 0);
    applyView(ctx);
    const active = activeStrokeRef.current;
    if (active) drawStroke(ctx, active.type, active.data, surface, { live: true });
    const loop = eraseRef.current?.loop;
    if (loop) loopPaint(ctx, loop, surface === WHITE ? colors.sheet.ghost : colors.accent, scale);
    if (trailRef.current.length) {
      const now = performance.now();
      trailRef.current = trailRef.current.filter((p) => now - p.at < TRAIL_MS);
      trailPaint(ctx, trailRef.current, now);
      schedule("stroke"); // iz sönene dek
    }
  };

  const schedule = (what) => {
    if (what && dirtyRef.current !== "page") dirtyRef.current = what;
    if (!frameRef.current) frameRef.current = requestAnimationFrame(() => runFrameRef.current());
  };

  const runFrameRef = useRef(null);
  runFrameRef.current = () => {
    frameRef.current = 0;
    const job = zoomJobRef.current;
    zoomJobRef.current = null;
    if (job) applyZoom(job);
    if (dirtyRef.current) paint(dirtyRef.current);
    if (cursorPosRef.current) paintCursor(cursorPosRef.current);
    cursorPosRef.current = null;
  };

  useEffect(
    () => () => {
      cancelAnimationFrame(frameRef.current);
      frameRef.current = 0;
    },
    []
  );

  const lastScaleRef = useRef(scale);
  useLayoutEffect(() => {
    const el = scrollerRef.current;
    const ratio = scale / lastScaleRef.current;
    lastScaleRef.current = scale;
    const anchor = anchorRef.current;
    anchorRef.current = null;
    if (anchor) {
      scrollToAnchor(anchor);
      return;
    }
    // Alan genişliği değişti (panel daraldı, ekran döndü): görünen yer aynı kalsın
    el.scrollLeft *= ratio;
    el.scrollTop *= ratio;
  }, [scale, zoom]);

  useLayoutEffect(() => paint("page"), [strokes, surface, view, scale, originX, originY]);

  // Ekrandaki noktanın sayfadaki yeri
  const anchorAt = (clientX, clientY) => {
    const rect = canvasRef.current.getBoundingClientRect();
    const { scrollLeft, scrollTop } = scrollerRef.current;
    const px = clientX - rect.left;
    const py = clientY - rect.top;
    return { x: (px + scrollLeft - originX) / scale, y: (py + scrollTop - originY) / scale, px, py };
  };

  const scrollToAnchor = ({ x, y, px, py }) => {
    scrollerRef.current.scrollLeft = originX + x * scale - px;
    scrollerRef.current.scrollTop = originY + y * scale - py;
  };

  const applyZoom = ({ zoom: value, anchor }) => {
    if (value === zoom) {
      scrollToAnchor(anchor);
      return;
    }
    anchorRef.current = anchor;
    flushSync(() => setZoom(value)); // sıradaki tekerlek olayı yeni ölçeği görsün
  };

  // Düğmeler: ekranın ortası sabit kalır, yüzde 25'in katlarına oturur
  const stepZoom = (direction) => {
    const steps = zoom / ZOOM.step;
    changeZoom((direction > 0 ? Math.floor(steps) + 1 : Math.ceil(steps) - 1) * ZOOM.step);
  };
  const changeZoom = (next) => {
    const rect = canvasRef.current.getBoundingClientRect();
    const anchor = anchorAt(rect.left + view.w / 2, rect.top + view.h / 2);
    applyZoom({ zoom: clamp(next, ZOOM.min, ZOOM.max), anchor });
  };

  // İki parmak: ortaları sayfada aynı noktayı tutar, araları açıldıkça sayfa büyür
  const startPinch = ([a, b]) => {
    pinchRef.current = {
      distance: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)),
      zoom,
      anchor: anchorAt((a.x + b.x) / 2, (a.y + b.y) / 2),
    };
  };
  const movePinch = ([a, b]) => {
    const { distance, zoom: from, anchor } = pinchRef.current;
    const rect = canvasRef.current.getBoundingClientRect();
    const ratio = Math.hypot(a.x - b.x, a.y - b.y) / distance;
    zoomJobRef.current = {
      zoom: clamp(from * ratio, ZOOM.min, ZOOM.max),
      anchor: { ...anchor, px: (a.x + b.x) / 2 - rect.left, py: (a.y + b.y) / 2 - rect.top },
    };
    schedule();
  };

  const gesturesRef = useRef(null);
  gesturesRef.current = {
    wheel: (e) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault(); // tarayıcının kendi zoom'u
      const delta = clamp(e.deltaY * (e.deltaMode ? 16 : 1), -40, 40);
      const from = zoomJobRef.current?.zoom ?? zoom;
      zoomJobRef.current = {
        zoom: clamp(from * Math.exp(-delta * 0.005), ZOOM.min, ZOOM.max),
        anchor: anchorAt(e.clientX, e.clientY),
      };
      schedule();
    },
    // Metin aracında dokunuşlar tuvale gelmez; kıstırma buradan yürür
    touch: (e) => {
      if (tool !== "text") return;
      if (e.touches.length !== 2) {
        pinchRef.current = null;
        return;
      }
      e.preventDefault();
      const points = [...e.touches].map((t) => ({ x: t.clientX, y: t.clientY }));
      if (e.type === "touchmove" && pinchRef.current) movePinch(points);
      else {
        setDraft(null);
        startPinch(points);
      }
    },
  };

  useEffect(() => {
    const el = scrollerRef.current.parentElement;
    const wheel = (e) => gesturesRef.current.wheel(e);
    const touch = (e) => gesturesRef.current.touch(e);
    const events = ["touchstart", "touchmove", "touchend", "touchcancel"];
    el.addEventListener("wheel", wheel, { passive: false });
    for (const name of events) el.addEventListener(name, touch, { passive: false });
    return () => {
      el.removeEventListener("wheel", wheel);
      for (const name of events) el.removeEventListener(name, touch);
    };
  }, []);

  // Sayfa değişirse yarım kalan çizim yeni sayfaya taşınmasın
  useLayoutEffect(() => {
    activeStrokeRef.current = null;
    eraseRef.current = null;
    trailRef.current = [];
    setDraft(null);
    scrollerRef.current.scrollTop = 0;
    paint("page");
  }, [page.id]);

  // Agent'a giden görsel: beyaz kâğıtta PDF zemini ve çizimler, sol şeritte satır numaraları.
  // Metin kutuları çizilmez; backend onları agent'a yazı olarak ayrıca veriyor.
  const exportPage = async () => {
    const background = isPdf && page.backgroundUrl ? await loadImage(page.backgroundUrl) : null;
    const canvas = document.createElement("canvas");
    canvas.width = PAGE_W;
    canvas.height = PAGE_H;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = colors.sheet.DEFAULT;
    ctx.fillRect(0, 0, PAGE_W, PAGE_H);
    if (background) drawBackground(ctx, background);
    for (const { type, data } of strokes) drawStroke(ctx, type, data, WHITE);
    ctx.font = "500 15px sans-serif";
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    ctx.fillStyle = colors.sheet.number;
    for (let line = 1; line <= lineOf(PAGE_H); line++) {
      ctx.fillText(String(line), EXPORT_SIDE - 14, Math.min((line - 0.5) * LINE_H, PAGE_H - 9));
    }
    return canvas.toDataURL("image/png");
  };

  useImperativeHandle(ref, () => ({ exportPage }));

  // Ekran konumunu sayfa noktasına çevirir; ölçüm bir olay için bir kez yapılır
  const pointMapper = () => {
    const origin = anchorAt(0, 0);
    const round = (v, max) => Math.round(clamp(v, 0, max) * 10) / 10;
    return (e) => [round(origin.x + e.clientX / scale, PAGE_W), round(origin.y + e.clientY / scale, PAGE_H)];
  };

  const pressureOf = (e) => Math.round((e.pressure || 0.5) * 100) / 100;

  const isOffPage = (e) => {
    const { x, y } = anchorAt(e.clientX, e.clientY);
    return x < 0 || y < 0 || x > PAGE_W || y > PAGE_H;
  };

  // İmleç yalnızca fare ve kalemde; konumu React'i beklemeden, karede bir kez yazılır
  const moveCursor = (e) => {
    const busy = activeStrokeRef.current || eraseRef.current;
    const { px, py } = anchorAt(e.clientX, e.clientY);
    cursorPosRef.current = { px, py, shown: e.pointerType !== "touch" && Boolean(busy || !isOffPage(e)) };
    schedule();
  };
  const paintCursor = ({ px, py, shown }) => {
    const el = cursorRef.current;
    if (!el) return;
    canvasRef.current.style.cursor = shown ? "none" : "default";
    el.style.visibility = shown ? "visible" : "hidden";
    el.style.transform = `translate(${px}px, ${py}px) translate(-50%, -50%)`;
  };
  const hideCursor = () => {
    cursorPosRef.current = null;
    if (cursorRef.current) cursorRef.current.style.visibility = "hidden";
  };

  const handlePointerDown = (e) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    if (e.pointerType === "pen") penSeenRef.current = true;
    if (e.pointerType === "touch") {
      touchesRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      // İki parmak sayfayı kaydırır ve yakınlaştırır; kalem kullanılıyorsa tek parmak da kaydırır
      if (touchesRef.current.size > 1 || penSeenRef.current) {
        panningRef.current = true;
        if ((activeStrokeRef.current || eraseRef.current) && !penSeenRef.current) {
          activeStrokeRef.current = null;
          eraseRef.current = null;
          trailRef.current = [];
          schedule("page");
        }
        if (touchesRef.current.size > 1) startPinch([...touchesRef.current.values()]);
        return;
      }
    }
    if (loading || isOffPage(e)) return;
    const pt = pointMapper()(e);
    if (tool === "eraser" && eraserMode === "lasso") {
      eraseRef.current = { mode: "lasso", last: pt, parts: new Map(), loop: [pt] };
      moveCursor(e);
      return;
    }
    if (tool === "eraser") {
      const area = eraserMode === "area";
      eraseRef.current = {
        mode: eraserMode,
        r: (area ? eraserSize : STROKE_ERASER) / 2,
        last: pt,
        parts: new Map(),
        trail: !area && !window.matchMedia("(prefers-reduced-motion: reduce)").matches,
      };
      eraseTo(pt);
      moveCursor(e);
      return;
    }
    const highlighter = tool === "highlighter";
    activeStrokeRef.current = {
      type: highlighter ? "HIGHLIGHTER" : "PEN",
      data: {
        color: highlighter ? HIGHLIGHTS[highlight.color].hex : prefs.palette.colors[pen.color].hex,
        width: highlighter ? highlight.width : pen.width,
        opacity: highlighter ? HIGHLIGHT_OPACITY : 1,
        points: [[...pt, pressureOf(e)]],
      },
    };
    schedule("stroke");
    moveCursor(e);
  };

  // Son noktadan pt'ye kadar değilen yerler; kalıcı silme parmak kalkınca
  const eraseTo = (pt) => {
    const erase = eraseRef.current;
    const { last, parts, mode } = erase;
    let changed = false;
    for (const { id, data } of strokes) {
      const r = erase.r + (data.width || 3) / 2;
      const cut = parts.get(id);
      if (!cut) {
        const left = cutPoints(data.points, last, pt, r);
        if (!left) continue;
        changed = true;
        parts.set(id, mode === "stroke" ? [] : left);
        continue;
      }
      let touched = false;
      const left = cut.flatMap((points) => {
        const rest = cutPoints(points, last, pt, r);
        if (!rest) return [points];
        touched = true;
        return rest;
      });
      if (!touched) continue;
      changed = true;
      parts.set(id, left);
    }
    erase.last = pt;
    if (erase.trail) trailRef.current.push({ x: pt[0], y: pt[1], at: performance.now() });
    if (changed) schedule("page");
    else if (erase.trail) schedule("stroke");
  };

  // Çember büyüdükçe içinde kalanlar silikleşir; silme parmak kalkınca
  const updateLoop = () => {
    const erase = eraseRef.current;
    const ids = enclosedIds([...strokes, ...texts], erase.loop);
    const same = ids.length === erase.parts.size && ids.every((id) => erase.parts.has(id));
    erase.parts = new Map(ids.map((id) => [id, []]));
    schedule(same ? "stroke" : "page");
  };

  const handlePointerMove = (e) => {
    moveCursor(e);
    const touch = touchesRef.current.get(e.pointerId);
    if (touch) {
      const now = { x: e.clientX, y: e.clientY };
      touchesRef.current.set(e.pointerId, now);
      if (panningRef.current) {
        // Avuç sayfaya değerken yazılan çizgi ölçek değiştirmesin
        if (touchesRef.current.size > 1) {
          if (!activeStrokeRef.current && !eraseRef.current) movePinch([...touchesRef.current.values()]);
        } else scrollerRef.current.scrollBy(touch.x - now.x, touch.y - now.y);
        return;
      }
    }
    const points = activeStrokeRef.current?.data.points;
    if (!points && !eraseRef.current) return;
    const toPage = pointMapper();
    for (const sample of samplesOf(e)) {
      const pt = toPage(sample);
      const before = points ? points[points.length - 1] : eraseRef.current.last;
      if (Math.hypot(pt[0] - before[0], pt[1] - before[1]) < MIN_STEP) continue;
      if (points) points.push([...pt, pressureOf(sample)]);
      else if (eraseRef.current.loop) {
        eraseRef.current.loop.push(pt);
        eraseRef.current.last = pt;
      } else eraseTo(pt);
    }
    if (points) schedule("stroke");
    else if (eraseRef.current.loop) updateLoop();
  };

  const handlePointerUp = (e) => {
    touchesRef.current.delete(e.pointerId);
    if (e.pointerType === "touch") {
      hideCursor();
      if (panningRef.current) {
        // Kalan parmak çizmez, kaydırmayı sürdürür
        if (touchesRef.current.size === 0) panningRef.current = false;
        else if (touchesRef.current.size > 1) startPinch([...touchesRef.current.values()]);
        return;
      }
    }
    if (eraseRef.current) {
      const { parts, loop } = eraseRef.current;
      eraseRef.current = null;
      if (loop && e.type === "pointercancel") parts.clear(); // yarım kalan çember bir şey silmesin
      // Alan silgisi: çizgi silinir, kalan parçaları yeni çizgi olarak eklenir
      const rest = strokes.flatMap(({ id, type, data }) =>
        (parts.get(id) || []).map((points) => ({ type, data: { ...data, points } }))
      );
      if (parts.size) onChange(rest, [...parts.keys()]);
      schedule("page");
      return;
    }
    const finished = activeStrokeRef.current;
    if (!finished) return;
    activeStrokeRef.current = null;
    onChange([finished]);
  };

  // Metin aracıyla boş yere dokununca o satırda yeni kutu açılır
  const handleTextLayerDown = (e) => {
    if (loading || !e.isPrimary || e.target !== e.currentTarget) return;
    e.preventDefault(); // odak yeni kutuda kalsın
    document.activeElement?.blur();
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.round(Math.min(PAGE_W - 220, Math.max(8, (e.clientX - rect.left) / scale - 8)));
    const y = Math.min(PAGE_H - LINE_H, (lineOf((e.clientY - rect.top) / scale) - 1) * LINE_H);
    const color = prefs.palette.colors[pen.color].hex;
    setDraft({ id: newId(), data: { x, y, width: PAGE_W - x - 16, text: "", fontSize: TEXT_SIZE, color } });
  };

  const textBoxes = draft && !items.some((d) => d.id === draft.id) ? [...texts, draft] : texts;
  const empty = !strokes.length && !textBoxes.length;

  const pageW = Math.floor(PAGE_W * scale);
  const pageH = Math.floor(PAGE_H * scale);
  const contentRight = originX + Math.floor(contentW * scale) + gap.side;

  const cursorLook = (() => {
    // Zemin renginde ince çerçeve: imleç, aynı renkli bir çizginin üstünde de seçilsin
    const halo = `0 0 0 1px ${surface === WHITE ? colors.sheet.DEFAULT : colors.paper.DEFAULT}`;
    if (tool === "eraser") {
      const d = eraserMode === "lasso" ? 8 : (eraserMode === "area" ? eraserSize : STROKE_ERASER) * scale;
      const line = surface === WHITE ? colors.sheet.number : colors.ink.soft;
      return { width: d, height: d, border: `1.5px solid ${line}`, boxShadow: halo };
    }
    if (tool === "highlighter") {
      const d = highlight.width * scale;
      return { width: d, height: d, backgroundColor: HIGHLIGHTS[highlight.color].hex, opacity: 0.6, boxShadow: halo };
    }
    const d = pen.width * scale;
    const color = surface.ink(prefs.palette.colors[pen.color].hex);
    return { width: d, height: d, backgroundColor: color, boxShadow: `${halo}, 0 0 0 2px ${color}66` };
  })();

  return (
    <div className="relative flex-1 min-w-0 min-h-0">
      <div
        ref={scrollerRef}
        onScroll={() => schedule("page")}
        className="absolute inset-0 overflow-auto bg-ground touch-pan-x touch-pan-y"
        // Sığan sayfada yatay kaydırma kapalı: Chromium geçişte çıkan çubuğu kendiliğinden kaldırmıyor
        style={{ scrollbarGutter: "stable", overflowX: contentRight > view.w ? "auto" : "hidden" }}
      >
        <div
          className="relative"
          style={{
            width: Math.max(view.w, contentRight),
            height: Math.max(view.h, originY + pageH + BOTTOM_SPACE),
          }}
        >
          {/* Çizim katmanı: görünen alan kadar, kaydırmada yerinde kalır */}
          <canvas
            ref={canvasRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            onPointerLeave={hideCursor}
            className={`drawing-surface sticky left-0 top-0 block z-10 ${
              tool === "text" ? "pointer-events-none" : ""
            }`}
            style={{ width: view.w, height: view.h }}
          />

          <div className="absolute" style={{ left: originX, top: originY, width: pageW, height: pageH }}>
            <div
              className={`page-sheet absolute inset-0 overflow-hidden ${isPdf ? "bg-sheet" : "bg-paper"}`}
            >
              {!isPdf && <div className="paper-grain absolute inset-0" />}
              {isPdf && page.backgroundUrl && (
                <img
                  key={page.id}
                  src={page.backgroundUrl}
                  alt={`PDF page ${page.pdfPageNo ?? ""}`}
                  draggable={false}
                  className="absolute inset-0 w-full h-full object-contain object-left-top"
                />
              )}
              {!isPdf && (
                <PagePattern
                  id="sayfa-deseni"
                  type={pattern}
                  width={PAGE_W}
                  height={PAGE_H}
                  scale={scale}
                />
              )}
              {focusedNote && <LineGlow key={focusedNote.id} note={focusedNote} scale={scale} strong={isPdf} />}
            </div>
            {scanning && (
              <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-20 overflow-hidden rounded-xl">
                <div className="scan-light" />
              </div>
            )}
            {empty && !loading && !isPdf && tool !== "text" && (
              <p
                className="absolute text-ink-soft"
                style={{ left: 60 * scale, top: 4 * scale, fontSize: TEXT_SIZE * scale }}
              >
                Draw with the pen or type with the Text tool...
              </p>
            )}

            {/* Metin kutuları mantıksal birimde dizilir, sonra ölçeklenir; satırlar değişmez */}
            <div
              data-text-layer
              onPointerDown={tool === "text" ? handleTextLayerDown : undefined}
              className={`absolute left-0 top-0 origin-top-left ${
                tool === "text" ? "z-20 cursor-text" : "pointer-events-none"
              }`}
              style={{ width: PAGE_W, height: PAGE_H, transform: `scale(${scale})` }}
            >
              {textBoxes.map((box) => (
                <TextBox
                  key={box.id}
                  data={box.data}
                  color={surface.ink(box.data.color || colors.sheet.ink)}
                  editable={tool === "text"}
                  autoFocus={box.id === draft?.id}
                  onWrite={(text) => onWriteText(box.id, { ...box.data, text })}
                  onLeave={() => setDraft((d) => (d?.id === box.id ? null : d))}
                />
              ))}
            </div>

            <div
              className="pointer-events-none absolute left-0 top-0 z-30 origin-top-left"
              style={{ width: PAGE_W, height: PAGE_H, transform: `scale(${scale})` }}
            >
              <GhostSuggestion
                notes={notes}
                fresh={freshNotes}
                items={items}
                color={isPdf ? colors.sheet.ghost : colors.paper.ghost}
              />
              {notesInMargin && <MarginNotes key={page.id} fresh={freshNotes} notes={notes} actions={noteActions} />}
            </div>
          </div>
        </div>
      </div>

      {tool !== "text" && (
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-20 overflow-hidden">
          <div
            ref={cursorRef}
            data-tool-cursor
            className="absolute left-0 top-0 rounded-full"
            style={{ visibility: "hidden", ...cursorLook }}
          />
        </div>
      )}

      <div
        ref={toolbarRef}
        className="absolute z-40 right-3"
        style={{ left: overlapLeft + (overlapLeft ? 4 : 8), top: overlapTop + 4 }}
      >
        <NotebookToolbar
          width={roomW}
          tool={tool}
          setTool={setTool}
          pen={pen}
          setPen={setPen}
          highlight={highlight}
          setHighlight={setHighlight}
          eraserMode={eraserMode}
          setEraserMode={setEraserMode}
          eraserSize={eraserSize}
          setEraserSize={setEraserSize}
          prefs={prefs}
          pattern={pattern}
          onPattern={onPattern}
          patternDisabled={isPdf}
          canUndo={canUndo}
          canRedo={canRedo}
          onUndo={onUndo}
          onRedo={onRedo}
          onClear={onClear}
        />
      </div>

      <div
        role="group"
        aria-label="Zoom"
        className="float-card absolute z-30 bottom-3 flex items-center rounded-xl text-[13px]"
        style={{ left: overlapLeft + (overlapLeft ? 4 : 8) }}
      >
        <button
          onClick={() => changeZoom(1)}
          title="Reset to 100%"
          className="h-10 w-16 rounded-xl hover:bg-hover transition text-[13px] tabular-nums"
        >
          {Math.round(zoom * 100)}%
        </button>
        <span className="w-px h-5 bg-line" />
        <ZoomButton label="Zoom out" icon={Minus} disabled={zoom <= ZOOM.min} onClick={() => stepZoom(-1)} />
        <ZoomButton label="Zoom in" icon={Plus} disabled={zoom >= ZOOM.max} onClick={() => stepZoom(1)} />
      </div>
    </div>
  );
});

export default NotebookCanvas;
