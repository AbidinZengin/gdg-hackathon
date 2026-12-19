import { uuid } from '../utils/uuid';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronRight, X } from 'lucide-react';
import { lineToY, PAGE_GEOMETRY, yToLine } from '../config/brand';
import {
  isPenData,
  isTextData,
  type AnnotationDto,
  type AnnotationType,
  type DrawingDto,
  type GlyphDto,
  type DrawingMessage,
  type PageDto,
  type PaperDisplaySettings,
  type StrokePoint,
  type TextDrawingData,
  type ToolSettings,
} from '../api/types';
import { buildFreehandPoints, getSvgPathFromStroke } from '../utils/canvasExport';
import { PersonalText, suggestionPosition } from './PersonalText';
import { MathText } from './MathText';

interface NoteCanvasProps {
  page: PageDto;
  deviceId: string;
  toolSettings: ToolSettings;
  paperSettings: PaperDisplaySettings;
  zoom: number;
  /** İki parmakla yakınlaştırma (tablet/telefon). Sınırları çağıran taraf uygular. */
  onZoomChange?: (zoom: number) => void;
  useCaveatFont: boolean;
  glyphs: GlyphDto[];
  onEmitDrawing: (msg: DrawingMessage, recordUndo: boolean) => void;
  onAcceptAnnotation: (ann: AnnotationDto) => void;
  onDismissAnnotation: (ann: AnnotationDto) => void;
}

const ANNOTATION_STYLES: Record<
  AnnotationType,
  { border: string; bg: string; label: string; badge: string; text: string }
> = {
  ERROR: {
    border: 'border-red-300',
    bg: 'bg-red-50/95',
    label: 'Error',
    badge: 'bg-red-500/15 text-red-700',
    text: 'text-red-950',
  },
  MISSING: {
    border: 'border-amber-300',
    bg: 'bg-amber-50/95',
    label: 'Missing',
    badge: 'bg-amber-500/15 text-amber-800',
    text: 'text-amber-950',
  },
  EXTRA: {
    border: 'border-[#7C5CFF]/35',
    bg: 'bg-[#F5F2FF]/95',
    label: 'Note',
    badge: 'bg-[#7C5CFF]/15 text-[#5A3AD9]',
    text: 'text-zinc-900',
  },
  ALTERNATIVE: {
    border: 'border-sky-300',
    bg: 'bg-sky-50/95',
    label: 'Alternative',
    badge: 'bg-sky-500/15 text-sky-800',
    text: 'text-sky-950',
  },
  SUGGESTION: {
    border: 'border-zinc-300 border-dashed',
    bg: 'bg-zinc-50/95',
    label: 'Suggestion (Tab)',
    badge: 'bg-zinc-200 text-zinc-700',
    text: 'text-zinc-600',
  },
  STEP: {
    border: 'border-blue-300',
    bg: 'bg-blue-50/95',
    label: 'Step',
    badge: 'bg-blue-500/15 text-blue-800',
    text: 'text-blue-950',
  },
};

function pointToStrokeDist(px: number, py: number, points: StrokePoint[]): number {
  let min = Infinity;
  for (const [x, y] of points) {
    const d = Math.hypot(px - x, py - y);
    if (d < min) min = d;
  }
  return min;
}

export function NoteCanvas({
  page,
  deviceId,
  toolSettings,
  paperSettings,
  zoom,
  onZoomChange,
  useCaveatFont,
  glyphs,
  onEmitDrawing,
  onAcceptAnnotation,
  onDismissAnnotation,
}: NoteCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  // Ekrana değen parmaklar (sadece dokunma; kalem ve fare sayılmaz)
  const touchPointsRef = useRef(new Map<number, { x: number; y: number }>());
  // İki parmak hareketi sürerken: başlangıç mesafesi ve o anki zoom
  const pinchRef = useRef<{ startDist: number; startZoom: number } | null>(null);
  const [activePoints, setActivePoints] = useState<StrokePoint[] | null>(null);
  const activePointsRef = useRef<StrokePoint[] | null>(null);
  const [editingTextId, setEditingTextId] = useState<string | null>(null);
  const [draftText, setDraftText] = useState('');
  const [revealedStepCount, setRevealedStepCount] = useState<number>(1);
  const erasingRef = useRef(false);

  const visibleSteps = useMemo(
    () => page.annotations.filter((a) => a.type === 'STEP' && a.status !== 'DISMISSED'),
    [page.annotations]
  );

  // Reset revealed steps whenever page changes or a new step run arrives
  useEffect(() => {
    setRevealedStepCount(1);
    setEditingTextId(null);
  }, [page.id, visibleSteps.length]);

  // Tab key accepts latest SUGGESTION annotation
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key !== 'Tab') return;
      if (
        document.activeElement?.tagName === 'INPUT' ||
        document.activeElement?.tagName === 'TEXTAREA'
      ) {
        return;
      }
      // Kağıtta görünen öneriyle aynı: en son gelen görünür öneri
      const suggestion = [...page.annotations]
        .reverse()
        .find((a) => a.type === 'SUGGESTION' && a.status === 'VISIBLE');
      if (suggestion) {
        e.preventDefault();
        onAcceptAnnotation(suggestion);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [page.annotations, onAcceptAnnotation]);

  const toLogicalPoint = (clientX: number, clientY: number, pressure = 0.5): StrokePoint => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0 || rect.height === 0) return [0, 0, pressure];
    const x = ((clientX - rect.left) / rect.width) * PAGE_GEOMETRY.WIDTH;
    const y = ((clientY - rect.top) / rect.height) * PAGE_GEOMETRY.HEIGHT;
    return [
      Math.max(0, Math.min(PAGE_GEOMETRY.WIDTH, Math.round(x * 10) / 10)),
      Math.max(0, Math.min(PAGE_GEOMETRY.HEIGHT, Math.round(y * 10) / 10)),
      pressure > 0 ? Math.round(pressure * 100) / 100 : 0.5,
    ];
  };

  const eraseAt = (x: number, y: number) => {
    for (let i = page.drawings.length - 1; i >= 0; i--) {
      const d = page.drawings[i];
      if (isPenData(d.data)) {
        const hitRadius = d.type === 'HIGHLIGHTER' ? 24 : 16;
        if (pointToStrokeDist(x, y, d.data.points) <= hitRadius) {
          onEmitDrawing({ op: 'DELETE', id: d.id }, true);
          return;
        }
      } else if (isTextData(d.data)) {
        if (
          x >= d.data.x - 10 &&
          x <= d.data.x + d.data.width + 10 &&
          y >= d.data.y - 10 &&
          y <= d.data.y + d.data.fontSize * 2.2
        ) {
          onEmitDrawing({ op: 'DELETE', id: d.id }, true);
          return;
        }
      }
    }
  };

  const touchDistance = (): number => {
    const [a, b] = Array.from(touchPointsRef.current.values());
    return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
  };

  /** Parmak kalkınca: listeden çıkar; iki parmak hareketi bittiyse kapat. */
  const releaseTouch = (e: React.PointerEvent<HTMLDivElement>): boolean => {
    if (e.pointerType !== 'touch') return false;
    touchPointsRef.current.delete(e.pointerId);
    if (pinchRef.current) {
      if (touchPointsRef.current.size < 2) pinchRef.current = null;
      return true; // iki parmak hareketinin parçasıydı, çizim yok
    }
    return false;
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.target instanceof HTMLElement && e.target.closest('[data-canvas-ui="true"]')) {
      return;
    }

    if (e.pointerType === 'touch') {
      touchPointsRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (touchPointsRef.current.size >= 2) {
        // İkinci parmak geldi: başlamış çizgi/silgi iptal, yakınlaştırma başlar
        activePointsRef.current = null;
        setActivePoints(null);
        erasingRef.current = false;
        pinchRef.current = { startDist: touchDistance(), startZoom: zoom };
        return;
      }
    }
    if (pinchRef.current) return;

    const pt = toLogicalPoint(e.clientX, e.clientY, e.pressure);

    if (toolSettings.tool === 'TEXT') {
      // Tarayıcının tıklamayla odağı geri almasını engelle; yoksa yeni kutu boş sayılıp hemen silinir
      e.preventDefault();
      const newId = uuid();
      const data: TextDrawingData = {
        x: Math.min(PAGE_GEOMETRY.WIDTH - 340, Math.max(56, pt[0])),
        y: lineToY(yToLine(pt[1])) + 4,
        width: 380,
        text: 'New note...',
        fontSize: toolSettings.fontSize,
        color: toolSettings.color,
      };
      onEmitDrawing({ op: 'ADD', id: newId, type: 'TEXT', data, deviceId }, true);
      setEditingTextId(newId);
      setDraftText('');
      return;
    }

    if (toolSettings.tool === 'ERASER') {
      erasingRef.current = true;
      eraseAt(pt[0], pt[1]);
      return;
    }

    if (toolSettings.tool === 'PEN' || toolSettings.tool === 'HIGHLIGHTER') {
      e.currentTarget.setPointerCapture(e.pointerId);
      activePointsRef.current = [pt];
      setActivePoints([pt]);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'touch' && touchPointsRef.current.has(e.pointerId)) {
      touchPointsRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    }
    if (pinchRef.current) {
      const dist = touchDistance();
      if (dist > 0 && pinchRef.current.startDist > 0 && onZoomChange) {
        onZoomChange(pinchRef.current.startZoom * (dist / pinchRef.current.startDist));
      }
      return;
    }

    const pt = toLogicalPoint(e.clientX, e.clientY, e.pressure);

    if (toolSettings.tool === 'ERASER' && erasingRef.current) {
      eraseAt(pt[0], pt[1]);
      return;
    }

    if (!activePointsRef.current) return;
    activePointsRef.current.push(pt);
    setActivePoints([...activePointsRef.current]);
  };

  const finishStroke = () => {
    if (erasingRef.current) {
      erasingRef.current = false;
    }
    const pts = activePointsRef.current;
    activePointsRef.current = null;
    setActivePoints(null);

    if (!pts || pts.length === 0) return;

    const isHighlighter = toolSettings.tool === 'HIGHLIGHTER';
    onEmitDrawing(
      {
        op: 'ADD',
        id: uuid(),
        type: isHighlighter ? 'HIGHLIGHTER' : 'PEN',
        deviceId,
        data: {
          color: isHighlighter ? toolSettings.highlighterColor : toolSettings.color,
          width: isHighlighter ? toolSettings.highlighterWidth : toolSettings.width,
          opacity: isHighlighter ? 0.3 : 1,
          points: pts,
        },
      },
      true
    );
  };

  const commitTextEdit = (d: DrawingDto) => {
    if (!isTextData(d.data)) return;
    const trimmed = draftText.trim();
    setEditingTextId(null);
    if (!trimmed) {
      onEmitDrawing({ op: 'DELETE', id: d.id }, true);
      return;
    }
    if (trimmed !== d.data.text) {
      onEmitDrawing(
        {
          op: 'UPDATE',
          id: d.id,
          type: 'TEXT',
          data: { ...d.data, text: trimmed },
          deviceId,
        },
        false
      );
    }
  };

  const previewPath = useMemo(() => {
    if (!activePoints || activePoints.length === 0) return '';
    const isH = toolSettings.tool === 'HIGHLIGHTER';
    const w = isH ? toolSettings.highlighterWidth : toolSettings.width;
    return getSvgPathFromStroke(buildFreehandPoints(activePoints, w, isH));
  }, [activePoints, toolSettings]);

  const guideAlpha = paperSettings.guideOpacity;
  const cursorClass =
    toolSettings.tool === 'PEN' || toolSettings.tool === 'HIGHLIGHTER'
      ? 'cursor-crosshair'
      : toolSettings.tool === 'TEXT'
        ? 'cursor-text'
        : toolSettings.tool === 'ERASER'
          ? 'cursor-cell'
          : 'cursor-default';

  const scaledWidth = Math.round(780 * zoom);
  const scaledHeight = Math.round((780 * PAGE_GEOMETRY.HEIGHT * zoom) / PAGE_GEOMETRY.WIDTH);

  let stepIdx = 0;

  return (
    <div className="flex flex-col items-center gap-6 px-4 pb-32 pt-6 sm:px-8 lg:flex-row lg:items-start lg:justify-center">
      {/* Crisp White Tactile Sheet (1000×1414 logical ratio) */}
      <div
        ref={containerRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={(e) => {
          if (!releaseTouch(e)) finishStroke();
        }}
        onPointerCancel={(e) => {
          if (!releaseTouch(e)) finishStroke();
        }}
        className={`relative shrink-0 overflow-hidden rounded-2xl bg-white shadow-[0_24px_80px_rgba(0,0,0,0.65)] ring-1 ring-white/15 select-none touch-none ${cursorClass}`}
        style={{ width: `${scaledWidth}px`, height: `${scaledHeight}px` }}
      >
        {/* PDF Background Layer */}
        {page.kind === 'PDF' && page.backgroundUrl && (
          <img
            src={page.backgroundUrl}
            alt={`PDF sayfa ${page.pageNo}`}
            draggable={false}
            className="pointer-events-none absolute inset-0 h-full w-full object-contain"
            style={{
              opacity: paperSettings.pdfOpacity,
              filter: paperSettings.pdfInvert ? 'invert(0.92) hue-rotate(180deg)' : 'none',
            }}
          />
        )}

        {/* Paper Guides (LINED / GRID) */}
        <svg
          viewBox={`0 0 ${PAGE_GEOMETRY.WIDTH} ${PAGE_GEOMETRY.HEIGHT}`}
          className="pointer-events-none absolute inset-0 h-full w-full"
        >
          {page.kind === 'BLANK' && page.background === 'LINED' && (
            <g stroke={`rgba(24, 24, 27, ${guideAlpha})`} strokeWidth="1">
              {Array.from({ length: PAGE_GEOMETRY.LINE_COUNT }).map((_, i) => (
                <line
                  key={i}
                  x1="0"
                  y1={(i + 1) * PAGE_GEOMETRY.LINE_HEIGHT}
                  x2={PAGE_GEOMETRY.WIDTH}
                  y2={(i + 1) * PAGE_GEOMETRY.LINE_HEIGHT}
                />
              ))}
              <line
                x1="56"
                y1="0"
                x2="56"
                y2={PAGE_GEOMETRY.HEIGHT}
                stroke={`rgba(124, 92, 255, ${Math.min(0.28, guideAlpha * 1.1)})`}
                strokeWidth="1"
              />
            </g>
          )}

          {page.kind === 'BLANK' && page.background === 'GRID' && (
            <g stroke={`rgba(24, 24, 27, ${guideAlpha})`} strokeWidth="1">
              {Array.from({ length: PAGE_GEOMETRY.LINE_COUNT }).map((_, i) => (
                <line
                  key={`h-${i}`}
                  x1="0"
                  y1={(i + 1) * PAGE_GEOMETRY.LINE_HEIGHT}
                  x2={PAGE_GEOMETRY.WIDTH}
                  y2={(i + 1) * PAGE_GEOMETRY.LINE_HEIGHT}
                />
              ))}
              {Array.from({ length: 24 }).map((_, i) => (
                <line
                  key={`v-${i}`}
                  x1={(i + 1) * PAGE_GEOMETRY.LINE_HEIGHT}
                  y1="0"
                  x2={(i + 1) * PAGE_GEOMETRY.LINE_HEIGHT}
                  y2={PAGE_GEOMETRY.HEIGHT}
                />
              ))}
            </g>
          )}

          {/* Sanal Satır Numaraları (1–36) */}
          {paperSettings.showLineNumbers && (
            <g>
              {Array.from({ length: PAGE_GEOMETRY.LINE_COUNT }).map((_, i) => {
                const y = i * PAGE_GEOMETRY.LINE_HEIGHT + 25;
                if (y > PAGE_GEOMETRY.HEIGHT - 6) return null;
                return (
                  <text
                    key={`ln-${i}`}
                    x="14"
                    y={y}
                    fill="rgba(113, 113, 122, 0.55)"
                    fontSize="12"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {String(i + 1).padStart(2, '0')}
                  </text>
                );
              })}
            </g>
          )}

          {/* Committed Strokes */}
          {page.drawings.map((d) => {
            if ((d.type === 'PEN' || d.type === 'HIGHLIGHTER') && isPenData(d.data)) {
              const pathStr = getSvgPathFromStroke(
                buildFreehandPoints(d.data.points, d.data.width, d.type === 'HIGHLIGHTER')
              );
              if (!pathStr) return null;
              return (
                <path
                  key={d.id}
                  d={pathStr}
                  fill={d.data.color}
                  fillOpacity={d.data.opacity ?? (d.type === 'HIGHLIGHTER' ? 0.3 : 1)}
                />
              );
            }
            return null;
          })}

          {/* In-progress Stroke Preview */}
          {previewPath && (
            <path
              d={previewPath}
              fill={
                toolSettings.tool === 'HIGHLIGHTER'
                  ? toolSettings.highlighterColor
                  : toolSettings.color
              }
              fillOpacity={toolSettings.tool === 'HIGHLIGHTER' ? 0.3 : 1}
            />
          )}
        </svg>

        {/* Live suggestion preview on paper */}
        {/* Aynı anda tek öneri çizilir (en sonuncusu); eskiler sağ sütunda kalır. Üst üste binmeyi önler. */}
        {[...page.annotations].reverse().filter(a=>a.type==='SUGGESTION'&&a.status==='VISIBLE').slice(0,1).map(a=>{
          const pos=suggestionPosition(page,a);
          const size=24*scaledWidth/PAGE_GEOMETRY.WIDTH;
          return <div key={a.id} className="pointer-events-none absolute text-zinc-500 opacity-60" style={{left:`${pos.x/PAGE_GEOMETRY.WIDTH*100}%`,top:`${pos.y/PAGE_GEOMETRY.HEIGHT*100}%`,width:`${pos.width/PAGE_GEOMETRY.WIDTH*100}%`,fontSize:size}}><PersonalText text={a.text} glyphs={glyphs} size={size}/></div>;
        })}
        {/* Text Blocks Layer */}
        {page.drawings.map((d) => {
          if (d.type !== 'TEXT' || !isTextData(d.data)) return null;
          const textData = d.data;
          const isEditing = editingTextId === d.id;
          const leftPct = (textData.x / PAGE_GEOMETRY.WIDTH) * 100;
          const topPct = (textData.y / PAGE_GEOMETRY.HEIGHT) * 100;
          const widthPct = (textData.width / PAGE_GEOMETRY.WIDTH) * 100;
          const fontPx = Math.max(11, Math.round((textData.fontSize * scaledWidth) / PAGE_GEOMETRY.WIDTH));

          return (
            <div
              key={d.id}
              data-canvas-ui="true"
              style={{ left: `${leftPct}%`, top: `${topPct}%`, width: `${widthPct}%` }}
              className="absolute"
              onDoubleClick={() => {
                setEditingTextId(d.id);
                setDraftText(textData.text);
              }}
            >
              {isEditing ? (
                <textarea
                  autoFocus
                  rows={2}
                  value={draftText}
                  placeholder="Type text..."
                  onChange={(e) => setDraftText(e.target.value)}
                  onBlur={() => commitTextEdit(d)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      commitTextEdit(d);
                    } else if (e.key === 'Escape') {
                      setEditingTextId(null);
                    }
                  }}
                  style={{ fontSize: `${fontPx}px`, color: textData.color }}
                  className="w-full resize-none rounded-lg border border-[#7C5CFF]/50 bg-white/95 px-1.5 py-0.5 leading-snug outline-none"
                />
              ) : (
                <div
                  style={{ fontSize: `${fontPx}px`, color: textData.color }}
                  className="cursor-text whitespace-pre-wrap rounded px-1 py-0.5 leading-snug transition hover:bg-zinc-900/4"
                >
                  {textData.handwriting?.length ? <PersonalText text={textData.text} glyphs={textData.handwriting} size={fontPx}/> : textData.text}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Right Margin Agent Annotations Column */}
      <div className="w-full shrink-0 space-y-2.5 lg:w-[270px]">
        <div className="flex items-center justify-between px-1">
          <span className="text-[11px] font-medium uppercase tracking-wider text-zinc-500">
            Margin Notes ({page.annotations.length})
          </span>
          {visibleSteps.length > revealedStepCount && (
            <button
              onClick={() => setRevealedStepCount((c) => c + 1)}
              className="inline-flex items-center gap-1 rounded-full border border-[#A78BFA]/40 bg-[#F5F3FF] px-2.5 py-0.5 text-[10px] font-medium text-[#6D28D9] transition hover:bg-[#EDE9FE]"
            >
              Next step
              <ChevronRight className="h-3 w-3" />
            </button>
          )}
        </div>

        {page.annotations.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-black/12 bg-white/80 p-4 text-xs leading-relaxed text-zinc-500">
            Write your notes and run <span className="font-semibold text-[#111111]">Check</span>,{' '}
            <span className="font-semibold text-[#111111]">Continue</span>, or{' '}
            <span className="font-semibold text-[#111111]">Solve</span> from the top toolbar.
          </div>
        ) : (
          page.annotations.map((ann) => {
            if (ann.type === 'STEP') {
              stepIdx += 1;
              if (stepIdx > revealedStepCount) return null;
            }
            const style = ANNOTATION_STYLES[ann.type] ?? ANNOTATION_STYLES.EXTRA;
            const accepted = ann.status === 'ACCEPTED';

            return (
              <div
                key={ann.id}
                className={`rounded-2xl border p-3.5 shadow-sm transition ${style.border} ${style.bg} ${
                  accepted ? 'opacity-65' : ''
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${style.badge}`}>
                      {style.label}
                    </span>
                    <span className="font-mono text-[10px] text-zinc-500">
                      L{String(ann.line).padStart(2, '0')}
                    </span>
                  </div>
                  <div className="flex items-center gap-0.5">
                    {ann.type === 'SUGGESTION' && !accepted && (
                      <button
                        onClick={() => onAcceptAnnotation(ann)}
                        className="rounded-md p-1 text-emerald-700 transition hover:bg-emerald-500/15"
                        title="Accept (Tab)"
                      >
                        <Check className="h-3.5 w-3.5" strokeWidth={2} />
                      </button>
                    )}
                    <button
                      onClick={() => onDismissAnnotation(ann)}
                      className="rounded-md p-1 text-zinc-500 transition hover:bg-black/8 hover:text-zinc-800"
                      title="Dismiss"
                    >
                      <X className="h-3.5 w-3.5" strokeWidth={1.8} />
                    </button>
                  </div>
                </div>

                <p
                  className={`mt-2 leading-snug ${style.text} ${
                    useCaveatFont ? "font-['Caveat'] text-[19px]" : 'text-xs'
                  }`}
                >
                  {glyphs.length ? <PersonalText text={ann.text} glyphs={glyphs} size={useCaveatFont?19:12}/> : ann.text}
                </p>

                {ann.latex && (
                  <div className="mt-2 overflow-x-auto rounded-lg bg-white/80 px-2.5 py-1.5 text-xs text-zinc-900 ring-1 ring-black/6">
                    <MathText latex={ann.latex} />
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
