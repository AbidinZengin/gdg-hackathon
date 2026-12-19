import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { ChevronDown, ChevronRight, Minus, PenLine, Plus } from "lucide-react";
import { api } from "../api";
import { isInk, PAGE_H, PAGE_W } from "../drawings";
import { drawStroke, WHITE } from "../strokes";
import { colors } from "../theme";
import SidebarHandle from "./SidebarHandle";
import TextBox from "./TextBox";

const ZOOM = { min: 1, max: 2.5, step: 0.25 };
const SCROLLBAR = 42; // kaydırma çubuğu ve kenar boşlukları (px)
const NO_DRAWINGS = [];

function PanelButton({ label, icon: Icon, ...props }) {
  return (
    <button
      title={label}
      aria-label={label}
      className="w-10 h-10 shrink-0 flex items-center justify-center rounded-xl text-ink-soft hover:text-ink hover:bg-hover disabled:opacity-35 disabled:pointer-events-none transition"
      {...props}
    >
      <Icon className="w-4 h-4" strokeWidth={1.6} />
    </button>
  );
}

// PDF sayfası ve daha önce üstüne yazılanlar. Yalnızca okunur; ekrana yaklaşınca yüklenir.
function PdfPage({ page, width, onWrite }) {
  const boxRef = useRef(null);
  const canvasRef = useRef(null);
  const [near, setNear] = useState(false);
  const [drawings, setDrawings] = useState(NO_DRAWINGS);
  const scale = width / PAGE_W;
  const height = Math.round(PAGE_H * scale);

  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => entry.isIntersecting && setNear(true), {
      rootMargin: "600px",
    });
    observer.observe(boxRef.current);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!near) return;
    let gone = false;
    api.getPage(page.id).then(
      (p) => gone || setDrawings((p.drawings || NO_DRAWINGS).filter((d) => !d.deleted)),
      () => {} // sayfanın kendisi yine okunur
    );
    return () => {
      gone = true;
    };
  }, [near, page.id]);

  const strokes = drawings.filter(isInk);
  useLayoutEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    const ctx = canvas.getContext("2d");
    ctx.scale(dpr * scale, dpr * scale);
    for (const { type, data } of strokes) drawStroke(ctx, type, data, WHITE);
  }, [drawings, width]);

  return (
    <section data-pdf-page={page.id} aria-label={`PDF page ${page.pdfPageNo}`} className="pb-4" style={{ width }}>
      <div className="h-10 flex items-center justify-between">
        <span className="text-[13px] tabular-nums text-ink-soft">Page {page.pdfPageNo}</span>
        <button
          onClick={() => onWrite(page.id)}
          title="Open this PDF page large and write on it"
          className="h-9 px-3 flex items-center gap-1.5 rounded-full text-[13px] text-ink-soft hover:text-ink hover:bg-hover transition"
        >
          <PenLine className="w-3.5 h-3.5" strokeWidth={1.6} />
          Write on it
        </button>
      </div>
      <div ref={boxRef} className="relative overflow-hidden rounded-lg bg-sheet" style={{ width, height }}>
        {near && (
          <img
            src={`/api/pages/${page.id}/background`}
            alt={`PDF page ${page.pdfPageNo}`}
            draggable={false}
            className="absolute inset-0 w-full h-full object-contain object-left-top"
          />
        )}
        {strokes.length > 0 && <canvas ref={canvasRef} className="absolute inset-0 w-full h-full" />}
        <div
          className="pointer-events-none absolute left-0 top-0 origin-top-left"
          style={{ width: PAGE_W, height: PAGE_H, transform: `scale(${scale})` }}
        >
          {drawings
            .filter((d) => !isInk(d))
            .map((d) => (
              <TextBox key={d.id} data={d.data} color={WHITE.ink(d.data.color || colors.sheet.ink)} editable={false} />
            ))}
        </div>
      </div>
    </section>
  );
}

// Defterin PDF'i, yazı sayfasının yanında. Yer yoksa (telefon) üstünde durur.
export default function PdfPanel({
  pages,
  stacked,
  width,
  min,
  max,
  topSpace, // üst barın ve sol panelin kıvrımı için boşluk (px)
  leftSpace,
  place, // ref: kaldığı yer { key, ratio }; panel gizlenip açılınca korunur
  placeKey,
  target, // { id }: gösterilmesi istenen sayfa
  onDrag,
  onDrop,
  onStep,
  onReset,
  onHide,
  onWrite,
}) {
  const scrollerRef = useRef(null);
  const [zoom, setZoom] = useState(1);
  const [current, setCurrent] = useState(0);
  const pageW = Math.max(160, Math.floor((width - SCROLLBAR) * zoom));

  const pageEls = () => [...scrollerRef.current.querySelectorAll("[data-pdf-page]")];

  const handleScroll = () => {
    const el = scrollerRef.current;
    place.current = { key: placeKey, ratio: el.scrollTop / el.scrollHeight };
    const eye = el.scrollTop + el.clientHeight / 3;
    setCurrent(Math.max(0, pageEls().filter((p) => p.offsetTop <= eye).length - 1));
  };

  // Genişlik veya yakınlaştırma değişince okunan yer kaybolmasın
  useLayoutEffect(() => {
    const el = scrollerRef.current;
    el.scrollTop = place.current?.key === placeKey ? place.current.ratio * el.scrollHeight : 0;
    handleScroll();
  }, [pageW, placeKey]);

  useLayoutEffect(() => {
    if (!target || target.shown) return;
    const el = pageEls().find((p) => Number(p.dataset.pdfPage) === target.id);
    if (!el) return;
    target.shown = true; // liste yenilenince okunan yerden geri atlamasın
    scrollerRef.current.scrollTop = el.offsetTop;
    handleScroll();
  }, [target, pages]);

  return (
    <aside
      aria-label="PDF"
      className={`panel-in relative shrink-0 flex flex-col bg-cloth-dark ${
        stacked ? "h-[42%] border-b border-line" : "border-l border-line"
      }`}
      style={{ width: stacked ? "100%" : width, paddingTop: topSpace, paddingLeft: leftSpace }}
    >
      {!stacked && (
        <SidebarHandle
          label="PDF panel width"
          edge="left"
          width={width}
          min={min}
          max={max}
          onDrag={onDrag}
          onDrop={onDrop}
          onStep={onStep}
          onReset={onReset}
        />
      )}
      <div className="shrink-0 h-12 pl-4 pr-2 flex items-center">
        <p className="flex-1 min-w-0 truncate font-medium text-xl leading-tight">
          PDF{" "}
          <span className="ml-1 font-sans text-[13px] tabular-nums text-ink-soft">
            {current + 1}/{pages.length}
          </span>
        </p>
        <PanelButton
          label="Zoom PDF out"
          icon={Minus}
          disabled={zoom <= ZOOM.min}
          onClick={() => setZoom((z) => z - ZOOM.step)}
        />
        <PanelButton
          label="Zoom PDF in"
          icon={Plus}
          disabled={zoom >= ZOOM.max}
          onClick={() => setZoom((z) => z + ZOOM.step)}
        />
        <button
          onClick={onHide}
          title="Hide PDF"
          className="h-10 px-3 flex items-center gap-1 rounded-xl text-[13px] text-ink-soft hover:text-ink hover:bg-hover transition"
        >
          Hide
          {stacked ? (
            <ChevronDown className="w-4 h-4 rotate-180" strokeWidth={1.6} />
          ) : (
            <ChevronRight className="w-4 h-4" strokeWidth={1.6} />
          )}
        </button>
      </div>
      <div ref={scrollerRef} onScroll={handleScroll} className="relative flex-1 min-h-0 overflow-auto px-3">
        {pages.map((p) => (
          <PdfPage key={p.id} page={p} width={pageW} onWrite={onWrite} />
        ))}
      </div>
    </aside>
  );
}

// Panel gizliyken defterin sağ kenarında duran düğme
export function PdfTab({ onShow }) {
  return (
    <button
      onClick={onShow}
      title="Show PDF"
      aria-label="Show PDF"
      className="float-card absolute right-3 top-1/2 -translate-y-1/2 z-30 w-9 h-20 flex items-center justify-center rounded-xl text-[13px] tabular-nums text-ink-soft hover:text-ink hover:bg-hover transition"
    >
      <span className="-rotate-90">PDF</span>
    </button>
  );
}
