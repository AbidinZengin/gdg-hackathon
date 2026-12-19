import React, { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, ChevronUp, FilePlus2, PenLine, Trash2 } from "lucide-react";
import { patternName } from "../pagePatterns";
import PagePattern from "./PagePattern";
import PatternPicker from "./PatternPicker";

const popup =
  "pop-in absolute bottom-full right-0 mb-1.5 max-w-[calc(100vw-3rem)] rounded-2xl bg-raised border border-line shadow-lg shadow-black/50";

function BarButton({ label, icon: Icon, ...props }) {
  return (
    <button
      title={label}
      aria-label={label}
      className="w-9 group-data-[wide=true]:w-11 h-11 flex items-center justify-center rounded-xl text-ink-soft hover:text-ink hover:bg-hover disabled:opacity-35 disabled:pointer-events-none transition"
      {...props}
    >
      <Icon className="w-4 h-4" strokeWidth={1.6} />
    </button>
  );
}

function DeleteRow({ label, title = label, ...props }) {
  return (
    <button
      title={title}
      aria-label={title}
      className="w-full h-11 px-2 flex items-center gap-2.5 rounded-xl text-left text-[13px] text-ink-soft hover:text-danger hover:bg-hover disabled:opacity-40"
      {...props}
    >
      <Trash2 className="w-4 h-4 shrink-0" strokeWidth={1.6} />
      <span className="min-w-0 truncate">{label}</span>
    </button>
  );
}

function PageTile({ label, current, className, children, ...props }) {
  return (
    <button
      aria-current={current ? "page" : undefined}
      aria-label={label}
      className={`relative overflow-hidden h-12 rounded-lg tabular-nums text-[13px] leading-tight transition ${className} ${
        current ? "ring-2 ring-ink-soft font-medium" : ""
      }`}
      {...props}
    >
      {children}
    </button>
  );
}

// Defterin yazı sayfaları: önceki/sonraki, sayfa seçici ve yeni sayfa. PDF sayfaları araya
// girmez; biri büyük açılmışsa oklar PDF'in içinde gezer ve yazı sayfasına dönüş düğmesi çıkar.
// nextPattern: + düğmesinin ekleyeceği sayfanın deseni
export default function PageBar({
  wide, // dar defterde yakınlaştırma düğmelerine yer kalsın
  pages, // yazı sayfaları
  pdfPages,
  pageId,
  patternOf,
  nextPattern,
  onSelect,
  onShowPdf, // PDF sayfasını yan panelde göster
  onBack,
  onAdd,
  busy,
  documents,
  onListOpen,
  onDeletePage,
  onDeleteDocument,
}) {
  const [open, setOpen] = useState(null); // list | add
  const onPdf = pdfPages.some((p) => p.id === pageId);
  const flow = onPdf ? pdfPages : pages;
  const index = flow.findIndex((p) => p.id === pageId);

  useEffect(() => {
    if (!open) return;
    const close = (e) => {
      if (e.type === "keydown" ? e.key === "Escape" : !e.target.closest?.("[data-page-bar]")) setOpen(null);
    };
    document.addEventListener("pointerdown", close, true);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("pointerdown", close, true);
      document.removeEventListener("keydown", close);
    };
  }, [open]);

  const toggle = (name) => setOpen((o) => (o === name ? null : name));

  return (
    <nav
      data-page-bar
      data-wide={wide}
      aria-label="Pages"
      className="group float-card absolute z-40 bottom-3 right-4 flex items-center rounded-xl"
    >
      {open === "add" && (
        <div className={`${popup} w-80`} role="group" aria-label="Pattern of the new page">
          <PatternPicker
            idPrefix="ekle"
            value={nextPattern}
            onPick={(pattern) => {
              setOpen(null);
              onAdd(pattern);
            }}
          />
        </div>
      )}
      {open === "list" && (
        <div className={`${popup} w-72 max-h-[45vh] overflow-y-auto p-3`}>
          <div className="grid grid-cols-5 gap-2">
            {pages.map((p, i) => (
              <PageTile
                key={p.id}
                label={`Page ${i + 1}, ${patternName(patternOf(p))}`}
                current={p.id === pageId}
                className="bg-paper text-ink-soft hover:text-ink"
                onClick={() => {
                  onSelect(p.id);
                  setOpen(null);
                }}
              >
                <PagePattern id={`liste-${p.id}`} type={patternOf(p)} width={200} height={200} scale={0.3} preview />
                <span className="relative px-1 rounded bg-paper text-ink">{i + 1}</span>
              </PageTile>
            ))}
          </div>
          {pdfPages.length > 0 && (
            <>
              <p className="mt-3 mb-2 text-[13px] text-ink-soft">PDF</p>
              <div className="grid grid-cols-5 gap-2">
                {pdfPages.map((p) => (
                  <PageTile
                    key={p.id}
                    label={`PDF page ${p.pdfPageNo}`}
                    current={p.id === pageId}
                    className="bg-sheet text-sheet-ink"
                    onClick={() => {
                      if (onPdf) onSelect(p.id);
                      else onShowPdf(p.id);
                      setOpen(null);
                    }}
                  >
                    {p.pdfPageNo}
                  </PageTile>
                ))}
              </div>
            </>
          )}
          <div className="mt-3 pt-2 border-t border-line">
            <DeleteRow
              label={onPdf ? "Delete this PDF page" : "Delete this page"}
              disabled={index < 0}
              onClick={() => {
                setOpen(null);
                onDeletePage();
              }}
            />
            {documents.map((doc) => (
              <DeleteRow
                key={doc.id}
                label={`Delete PDF: ${doc.filename}`}
                title={`${doc.filename}: delete the PDF and its pages`}
                onClick={() => {
                  setOpen(null);
                  onDeleteDocument(doc);
                }}
              />
            ))}
          </div>
        </div>
      )}
      {onPdf && (
        <button
          onClick={onBack}
          title="Back to your writing page, keep the PDF beside it"
          className="h-11 px-3 flex items-center gap-1.5 rounded-xl text-[13px] whitespace-nowrap hover:bg-hover transition"
        >
          <PenLine className="w-4 h-4" strokeWidth={1.6} />
          {wide ? "My page" : "Back"}
        </button>
      )}
      <BarButton
        label="Previous page"
        icon={ChevronLeft}
        disabled={index <= 0}
        onClick={() => onSelect(flow[index - 1].id)}
      />
      <button
        onClick={() => {
          if (open !== "list") onListOpen();
          toggle("list");
        }}
        aria-expanded={open === "list"}
        title="Show pages"
        className="h-11 px-2 rounded-xl text-[13px] tabular-nums whitespace-nowrap hover:bg-hover transition"
      >
        {(wide || onPdf) && <span>{onPdf ? "PDF" : "Page"} </span>}
        {index + 1}/{flow.length}
      </button>
      <BarButton
        label="Next page"
        icon={ChevronRight}
        disabled={index >= flow.length - 1}
        onClick={() => onSelect(flow[index + 1].id)}
      />
      <span className="w-px h-5 bg-line" />
      <BarButton
        label={`Add a new ${patternName(nextPattern).toLowerCase()} page`}
        icon={FilePlus2}
        disabled={busy}
        onClick={() => {
          setOpen(null);
          onAdd();
        }}
      />
      <BarButton
        label="Choose a pattern and add a page"
        icon={ChevronUp}
        disabled={busy}
        aria-expanded={open === "add"}
        onClick={() => toggle("add")}
      />
    </nav>
  );
}
