import React, { useEffect, useState } from "react";
import {
  ChevronDown,
  Eraser,
  Grid3x3,
  Highlighter,
  Pencil,
  PenTool,
  Plus,
  Redo2,
  Trash2,
  Type,
  Undo2,
} from "lucide-react";
import { screenColor } from "../ink";
import { customPalette, ERASER_SIZES, HIGHLIGHT_WIDTHS, HIGHLIGHTS, PEN_WIDTHS } from "../toolPrefs";
import PatternPicker from "./PatternPicker";

const TOOLS = [
  ["pen", "Pen", PenTool],
  ["highlighter", "Highlighter", Highlighter],
  ["eraser", "Eraser", Eraser],
  ["text", "Text", Type],
];

const WIDTH_NAMES = ["Thin", "Medium", "Thick"];

const quiet = "text-ink-soft hover:text-ink hover:bg-hover transition";

function IconButton({ label, icon: Icon, className = "", ...props }) {
  return (
    <button
      title={label}
      aria-label={label}
      className={`h-10 w-10 min-w-0 shrink flex items-center justify-center rounded-lg ${quiet} disabled:opacity-35 disabled:pointer-events-none ${className}`}
      {...props}
    >
      <Icon className="w-[18px] h-[18px] shrink-0" strokeWidth={1.6} />
    </button>
  );
}

function ColorDots({ colors, value, onChange }) {
  return colors.map((color, i) => (
    <button
      key={i}
      onClick={() => onChange(i)}
      title={color.name}
      aria-label={color.name}
      aria-pressed={value === i}
      className="h-10 w-8 sm:w-[34px] shrink-0 flex items-center justify-center"
    >
      <span
        className={`w-5 h-5 rounded-full ${value === i ? "ring-[1.5px] ring-ink ring-offset-2 ring-offset-raised" : ""}`}
        style={{ backgroundColor: screenColor(color.hex) }}
      />
    </button>
  ));
}

// Üç boy: noktaların büyüklüğü kalınlığı anlatır
const DOT_PX = [4, 8, 13];
function SizeDots({ values, value, onChange, label, ring }) {
  return (
    <div role="group" aria-label={label} className="flex shrink-0 ml-1">
      {values.map((v, i) => (
        <button
          key={v}
          onClick={() => onChange(v)}
          aria-pressed={value === v}
          aria-label={`${label}: ${WIDTH_NAMES[i]}`}
          title={WIDTH_NAMES[i]}
          className={`h-10 w-8 sm:w-9 flex items-center justify-center rounded-lg transition ${
            value === v ? "bg-selected text-ink" : "text-ink-soft hover:text-ink hover:bg-hover"
          }`}
        >
          <span
            className={`rounded-full ${ring ? "border-[1.5px] border-current" : "bg-current"}`}
            style={{ width: DOT_PX[i] + (ring ? 4 : 0), height: DOT_PX[i] + (ring ? 4 : 0) }}
          />
        </button>
      ))}
    </div>
  );
}

function PaletteEditor({ draft, onSave, onCancel }) {
  const [name, setName] = useState(draft.name);
  const [hexes, setHexes] = useState(draft.colors.map((x) => x.hex));
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSave(customPalette(draft.id, name.trim() || "My palette", hexes));
      }}
      className="p-3 space-y-3"
    >
      <label className="block">
        <span className="text-[13px] text-ink-soft">Palette name</span>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={24}
          placeholder="My palette"
          autoFocus
          className="w-full px-1 py-2 text-sm bg-transparent border-b border-ink-soft placeholder:text-ink-soft"
        />
      </label>
      <div className="flex justify-between">
        {hexes.map((hex, i) => (
          <input
            key={i}
            type="color"
            value={hex}
            onChange={(e) => setHexes(hexes.map((h, j) => (j === i ? e.target.value : h)))}
            aria-label={`Color ${i + 1}`}
            className="w-11 h-11 p-0.5 bg-transparent cursor-pointer"
          />
        ))}
      </div>
      <div className="flex justify-end gap-2">
        <button type="button" onClick={onCancel} className={`h-11 px-4 rounded-full text-[13px] ${quiet}`}>
          Cancel
        </button>
        <button type="submit" className="pebble h-11 px-5 rounded-full text-sm font-semibold">
          Save
        </button>
      </div>
    </form>
  );
}

function PaletteMenu({ prefs, onClose }) {
  const [draft, setDraft] = useState(null);

  if (draft) {
    return (
      <PaletteEditor
        draft={draft}
        onCancel={() => setDraft(null)}
        onSave={(palette) => {
          prefs.savePalette(palette);
          onClose();
        }}
      />
    );
  }
  return (
    <div className="p-2">
      {prefs.palettes.map((p) => (
        <div key={p.id} className="flex items-center">
          <button
            onClick={() => {
              prefs.selectPalette(p.id);
              onClose();
            }}
            aria-pressed={p.id === prefs.palette.id}
            className={`flex-1 min-w-0 h-11 px-3 flex items-center justify-between gap-3 rounded-2xl text-sm transition ${
              p.id === prefs.palette.id ? "bg-selected font-semibold" : "hover:bg-hover"
            }`}
          >
            <span className="truncate">{p.name}</span>
            <span className="flex gap-1 shrink-0">
              {p.colors.map((color, i) => (
                <span key={i} className="w-4 h-4 rounded-full" style={{ backgroundColor: screenColor(color.hex) }} />
              ))}
            </span>
          </button>
          {p.custom && (
            <>
              <IconButton label={`Edit ${p.name} palette`} icon={Pencil} onClick={() => setDraft(p)} />
              <IconButton label={`Delete ${p.name} palette`} icon={Trash2} onClick={() => prefs.deletePalette(p.id)} />
            </>
          )}
        </div>
      ))}
      <button
        onClick={() => setDraft({ ...prefs.palette, id: `ozel-${Date.now()}`, name: "" })}
        className="w-full h-11 px-3 flex items-center gap-2 rounded-2xl text-sm hover:bg-hover transition"
      >
        <Plus className="w-4 h-4" strokeWidth={1.6} />
        Create my palette
      </button>
    </div>
  );
}

export default function NotebookToolbar({
  width,
  tool,
  setTool,
  pen,
  setPen,
  highlight,
  setHighlight,
  eraserMode,
  setEraserMode,
  eraserSize,
  setEraserSize,
  prefs,
  pattern,
  onPattern,
  patternDisabled, // PDF sayfasında desen yok
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  onClear,
}) {
  const [menu, setMenu] = useState(null); // palette | pattern
  const inline = width >= 700; // dar defterde araç seçenekleri ikinci satıra iner

  useEffect(() => {
    if (!menu) return;
    const onPointer = (e) => {
      if (!e.target.closest?.("[data-toolbar-menu]")) setMenu(null);
    };
    const onKey = (e) => e.key === "Escape" && setMenu(null);
    document.addEventListener("pointerdown", onPointer, true);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer, true);
      document.removeEventListener("keydown", onKey);
    };
  }, [menu]);

  useEffect(() => {
    if (patternDisabled) setMenu((m) => (m === "pattern" ? null : m));
  }, [patternDisabled]);

  const toggleMenu = (name) => setMenu((m) => (m === name ? null : name));

  return (
    <div className={`float-card relative px-1.5 py-1 flex items-center rounded-2xl ${inline ? "" : "flex-wrap"}`}>
      <div className={`flex items-center min-w-0 ${inline ? "" : "w-1/2"}`} role="group" aria-label="Tools">
        {TOOLS.map(([id, label, Icon]) => (
          <IconButton
            key={id}
            label={label}
            icon={Icon}
            aria-pressed={tool === id}
            onClick={() => {
              setTool(id);
              setMenu(null);
            }}
            className={tool === id ? "bg-accent !text-button-ink hover:!bg-accent" : ""}
          />
        ))}
      </div>

      <div
        className={`flex items-center min-w-0 min-h-10 ${
          inline ? "flex-1 ml-2 pl-2 border-l border-line" : "order-last basis-full"
        }`}
      >
        {tool === "pen" && (
          <>
            <ColorDots
              colors={prefs.palette.colors}
              value={pen.color}
              onChange={(color) => setPen({ ...pen, color })}
            />
            <button
              data-toolbar-menu
              onClick={() => toggleMenu("palette")}
              aria-expanded={menu === "palette"}
              title="Color palette"
              className={`h-10 px-2 min-w-0 flex items-center gap-1 rounded-full text-[13px] ${quiet}`}
            >
              <span className="truncate max-w-28">{prefs.palette.name}</span>
              <ChevronDown className="w-3.5 h-3.5 shrink-0" strokeWidth={1.6} />
            </button>
            <SizeDots
              values={PEN_WIDTHS}
              value={pen.width}
              onChange={(w) => setPen({ ...pen, width: w })}
              label="Pen width"
            />
          </>
        )}
        {tool === "highlighter" && (
          <>
            <ColorDots
              colors={HIGHLIGHTS}
              value={highlight.color}
              onChange={(color) => setHighlight({ ...highlight, color })}
            />
            <SizeDots
              values={HIGHLIGHT_WIDTHS}
              value={highlight.width}
              onChange={(w) => setHighlight({ ...highlight, width: w })}
              label="Highlighter width"
            />
          </>
        )}
        {tool === "eraser" && (
          <>
            <div className="flex rounded-lg bg-cloth" role="group" aria-label="Eraser type">
              {[
                ["area", "Area", "Erases where you drag"],
                ["stroke", "Stroke", "Erases the whole stroke you touch"],
                ["lasso", "Lasso", "Circle anything to erase it"],
              ].map(([id, label, hint]) => (
                <button
                  key={id}
                  onClick={() => setEraserMode(id)}
                  aria-pressed={eraserMode === id}
                  title={hint}
                  className={`h-9 px-3 sm:px-5 rounded-lg text-[13px] transition ${
                    eraserMode === id ? "bg-selected font-semibold" : "text-ink-soft hover:text-ink"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            {eraserMode === "area" && (
              <SizeDots ring values={ERASER_SIZES} value={eraserSize} onChange={setEraserSize} label="Eraser size" />
            )}
          </>
        )}
        {tool === "text" && <p className="px-2 text-[13px] text-ink-soft">Tap where you want to type.</p>}
      </div>

      <div className={`flex items-center min-w-0 ${inline ? "pl-2 border-l border-line" : "w-1/2 justify-end"}`}>
        <IconButton
          data-toolbar-menu
          label="Page pattern"
          icon={Grid3x3}
          aria-expanded={menu === "pattern"}
          disabled={patternDisabled}
          onClick={() => toggleMenu("pattern")}
        />
        <IconButton label="Undo" icon={Undo2} onClick={onUndo} disabled={!canUndo} />
        <IconButton label="Redo" icon={Redo2} onClick={onRedo} disabled={!canRedo} />
        <IconButton label="Clear page" icon={Trash2} onClick={onClear} className="hover:!text-danger" />
      </div>

      {menu && (
        <div
          data-toolbar-menu
          className={`pop-in absolute top-full w-80 max-w-[calc(100%-1rem)] max-h-[45vh] overflow-y-auto mt-1.5 rounded-2xl bg-raised border border-line shadow-lg shadow-black/50 ${
            menu === "pattern" ? "right-2" : inline ? "left-56" : "left-2"
          }`}
        >
          {menu === "palette" ? (
            <PaletteMenu prefs={prefs} onClose={() => setMenu(null)} />
          ) : (
            <PatternPicker
              idPrefix="onizleme"
              value={pattern}
              onPick={(id) => {
                onPattern(id);
                setMenu(null);
              }}
            />
          )}
        </div>
      )}
    </div>
  );
}
