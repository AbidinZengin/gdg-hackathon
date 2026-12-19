import { useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Eraser,
  FastForward,
  FileText,
  Highlighter,
  ListChecks,
  Menu,
  Minus,
  MousePointer2,
  PanelRight,
  PenLine,
  Plus,
  Redo2,
  Sparkles,
  Trash2,
  Type,
  Undo2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type {
  AgentMode,
  AnnotationDto,
  DocumentDto,
  DrawingMessage,
  GlyphDto,
  NotebookDto,
  PageBackground,
  PageDto,
  PageSummaryDto,
  PaperDisplaySettings,
  ToolKind,
  ToolSettings,
} from '../api/types';
import { NoteCanvas } from './NoteCanvas';
import { PdfSettingsPanel } from './PdfSettingsPanel';

interface NotebookWorkspaceProps {
  notebook: NotebookDto;
  folderName: string;
  pages: PageSummaryDto[];
  activePage: PageDto | null;
  documents: DocumentDto[];
  deviceId: string;
  toolSettings: ToolSettings;
  paperSettings: PaperDisplaySettings;
  useCaveatFont: boolean;
  glyphs: GlyphDto[];
  canUndo: boolean;
  canRedo: boolean;
  agentRunning: AgentMode | null;
  inspectorOpen: boolean;
  onOpenMobileSidebar: () => void;
  onSelectPage: (pageId: number) => void;
  onCreatePage: (bg: PageBackground) => Promise<void>;
  onDeletePage: (page: PageSummaryDto) => void;
  onRenameNotebook: (title: string) => Promise<void>;
  onUpdateToolSettings: (next: ToolSettings) => void;
  onUpdatePaperSettings: (next: PaperDisplaySettings) => void;
  onEmitDrawing: (msg: DrawingMessage, recordUndo: boolean) => void;
  onUndo: () => void;
  onRedo: () => void;
  onRunAgent: (mode: AgentMode) => Promise<void>;
  onAcceptAnnotation: (ann: AnnotationDto) => void;
  onDismissAnnotation: (ann: AnnotationDto) => void;
  onUploadPdf: (file: File) => Promise<void>;
  onDeleteDocument: (doc: DocumentDto) => void;
  onExportPng: () => void;
  onToggleInspector: () => void;
}

const PEN_COLORS = ['#111111', '#52525B', '#7C5CFF', '#2563EB', '#DC2626'];
const HIGHLIGHT_COLORS = ['#A78BFA', '#FACC15', '#38BDF8', '#34D399'];

export function NotebookWorkspace({
  notebook,
  folderName,
  pages,
  activePage,
  documents,
  deviceId,
  toolSettings,
  paperSettings,
  useCaveatFont,
  glyphs,
  canUndo,
  canRedo,
  agentRunning,
  inspectorOpen,
  onOpenMobileSidebar,
  onSelectPage,
  onCreatePage,
  onDeletePage,
  onRenameNotebook,
  onUpdateToolSettings,
  onUpdatePaperSettings,
  onEmitDrawing,
  onUndo,
  onRedo,
  onRunAgent,
  onAcceptAnnotation,
  onDismissAnnotation,
  onUploadPdf,
  onDeleteDocument,
  onExportPng,
  onToggleInspector,
}: NotebookWorkspaceProps) {
  const [pdfPanelOpen, setPdfPanelOpen] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [editingTitle, setEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState(notebook.title);

  const activeSummary = pages.find((p) => p.id === activePage?.id) ?? null;
  const currentIdx = pages.findIndex((p) => p.id === activePage?.id);

  const commitTitle = async () => {
    setEditingTitle(false);
    const trimmed = titleDraft.trim();
    if (trimmed && trimmed !== notebook.title) {
      await onRenameNotebook(trimmed);
    } else {
      setTitleDraft(notebook.title);
    }
  };

  const tools: Array<{ id: ToolKind; label: string; icon: typeof PenLine }> = [
    { id: 'SELECT', label: 'Select', icon: MousePointer2 },
    { id: 'PEN', label: 'Pen', icon: PenLine },
    { id: 'HIGHLIGHTER', label: 'Highlighter', icon: Highlighter },
    { id: 'TEXT', label: 'Text', icon: Type },
    { id: 'ERASER', label: 'Eraser', icon: Eraser },
  ];

  return (
    <div className="relative flex h-full min-w-0 flex-1 flex-col px-3 pb-3 pt-1 sm:px-5">
      {/* Floating Rounded Studio Toolbar (Apple/Pastis Light Style) */}
      <header className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-[22px] border border-black/[0.05] bg-white px-4 py-2.5 shadow-[0_4px_20px_rgba(0,0,0,0.04)]">
        <div className="flex min-w-0 items-center gap-2.5">
          <button
            onClick={onOpenMobileSidebar}
            className="rounded-xl p-1.5 text-zinc-500 hover:bg-black/5 hover:text-[#111111] lg:hidden"
          >
            <Menu className="h-4 w-4" />
          </button>

          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-[11px] text-zinc-400">
              <span className="truncate">{folderName}</span>
              <span>/</span>
              {activeSummary?.kind === 'PDF' && (
                <span className="rounded-full bg-[#F5F3FF] px-1.5 py-0.2 font-mono text-[10px] font-medium text-[#7C3AED]">
                  PDF
                </span>
              )}
            </div>
            {editingTitle ? (
              <input
                autoFocus
                value={titleDraft}
                onChange={(e) => setTitleDraft(e.target.value)}
                onBlur={() => void commitTitle()}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') void commitTitle();
                  if (e.key === 'Escape') {
                    setTitleDraft(notebook.title);
                    setEditingTitle(false);
                  }
                }}
                className="w-48 rounded-lg border border-[#8B5CF6] bg-[#FAF8FF] px-2 py-0.5 text-sm font-semibold text-[#111111] outline-none"
              />
            ) : (
              <button
                onClick={() => {
                  setTitleDraft(notebook.title);
                  setEditingTitle(true);
                }}
                className="truncate text-left text-sm font-semibold tracking-tight text-[#111111] hover:text-[#7C3AED]"
                title="Click to rename notebook"
              >
                {notebook.title}
              </button>
            )}
          </div>
        </div>

        {/* Center Page Switcher + PDF Settings Trigger */}
        <div className="flex items-center gap-2">
          <div className="flex items-center rounded-full border border-black/[0.07] bg-[#F7F8FA] p-0.5">
            <button
              disabled={currentIdx <= 0}
              onClick={() => currentIdx > 0 && onSelectPage(pages[currentIdx - 1].id)}
              className="rounded-full p-1.5 text-zinc-500 transition hover:bg-white hover:text-[#111111] disabled:opacity-30"
              title="Previous page"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
            <span className="px-2 font-mono text-xs font-medium text-[#111111] tabular-nums">
              {pages.length > 0 && activePage ? `${activePage.pageNo} / ${pages.length}` : '0 / 0'}
            </span>
            <button
              disabled={currentIdx < 0 || currentIdx >= pages.length - 1}
              onClick={() =>
                currentIdx >= 0 &&
                currentIdx < pages.length - 1 &&
                onSelectPage(pages[currentIdx + 1].id)
              }
              className="rounded-full p-1.5 text-zinc-500 transition hover:bg-white hover:text-[#111111] disabled:opacity-30"
              title="Next page"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
            <div className="mx-0.5 h-4 w-px bg-black/10" />
            <button
              onClick={() => void onCreatePage(paperSettings.defaultBackground)}
              className="rounded-full p-1.5 text-zinc-500 transition hover:bg-white hover:text-[#111111]"
              title="Add blank page"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
            {activeSummary && pages.length > 1 && (
              <button
                onClick={() => onDeletePage(activeSummary)}
                className="rounded-full p-1.5 text-zinc-400 transition hover:bg-red-50 hover:text-red-600"
                title="Delete this page"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <button
            onClick={() => setPdfPanelOpen((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-medium transition ${
              pdfPanelOpen
                ? 'border-[#111111] bg-[#111111] text-white'
                : 'border-black/10 bg-white text-[#111111] hover:border-[#A78BFA]/60 hover:bg-[#FAF8FF]'
            }`}
          >
            <FileText className="h-3.5 w-3.5" strokeWidth={1.7} />
            <span className="hidden sm:inline">PDF & Page</span>
            {documents.length > 0 && (
              <span
                className={`rounded-full px-1.5 font-mono text-[10px] ${
                  pdfPanelOpen ? 'bg-white/20 text-white' : 'bg-[#F5F3FF] text-[#7C3AED]'
                }`}
              >
                {documents.length}
              </span>
            )}
          </button>
        </div>

        {/* Agent Actions & Inspector Toggle */}
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => void onRunAgent('CHECK')}
            disabled={!activePage || agentRunning !== null}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#111111] px-4 py-1.5 text-xs font-medium text-white shadow-xs transition hover:bg-zinc-800 disabled:opacity-50"
          >
            <Sparkles className="h-3.5 w-3.5 text-[#C4B5FD]" strokeWidth={1.8} />
            {agentRunning === 'CHECK' ? 'Checking...' : 'Check'}
          </button>
          <button
            onClick={() => void onRunAgent('CONTINUE')}
            disabled={!activePage || agentRunning !== null}
            className="hidden items-center gap-1.5 rounded-full border border-black/10 bg-white px-3 py-1.5 text-xs font-medium text-[#111111] transition hover:border-[#A78BFA]/60 hover:bg-[#FAF8FF] disabled:opacity-40 md:inline-flex"
            title="Continue from last line"
          >
            <FastForward className="h-3.5 w-3.5" strokeWidth={1.7} />
            {agentRunning === 'CONTINUE' ? '...' : 'Continue'}
          </button>
          <button
            onClick={() => void onRunAgent('SOLVE')}
            disabled={!activePage || agentRunning !== null}
            className="hidden items-center gap-1.5 rounded-full border border-black/10 bg-white px-3 py-1.5 text-xs font-medium text-[#111111] transition hover:border-[#A78BFA]/60 hover:bg-[#FAF8FF] disabled:opacity-40 md:inline-flex"
            title="Solve step by step"
          >
            <ListChecks className="h-3.5 w-3.5" strokeWidth={1.7} />
            {agentRunning === 'SOLVE' ? '...' : 'Solve'}
          </button>
          <button
            onClick={onToggleInspector}
            className={`rounded-full border p-1.5 transition ${
              inspectorOpen
                ? 'border-[#111111] bg-[#111111] text-white'
                : 'border-black/10 bg-white text-zinc-600 hover:border-[#A78BFA]/60 hover:text-[#111111]'
            }`}
            title="Toggle Inspector panel"
          >
            <PanelRight className="h-4 w-4" strokeWidth={1.7} />
          </button>
        </div>
      </header>

      {/* Expandable PDF & Paper Settings Panel */}
      <PdfSettingsPanel
        open={pdfPanelOpen}
        notebookTitle={notebook.title}
        documents={documents}
        paperSettings={paperSettings}
        isPdfPage={activePage?.kind === 'PDF'}
        onClose={() => setPdfPanelOpen(false)}
        onUpdatePaperSettings={onUpdatePaperSettings}
        onUploadPdf={onUploadPdf}
        onDeleteDocument={onDeleteDocument}
        onExportPng={onExportPng}
      />

      {/* Scrollable Canvas Desk */}
      <div className="desk-pattern min-h-0 flex-1 overflow-auto rounded-[24px] border border-black/[0.04]">
        {activePage ? (
          <NoteCanvas
            page={activePage}
            deviceId={deviceId}
            toolSettings={toolSettings}
            paperSettings={paperSettings}
            zoom={zoom}
            onZoomChange={(z) =>
              setZoom(Math.min(1.5, Math.max(0.65, Math.round(z * 100) / 100)))
            }
            useCaveatFont={useCaveatFont}
            glyphs={glyphs}
            onEmitDrawing={onEmitDrawing}
            onAcceptAnnotation={onAcceptAnnotation}
            onDismissAnnotation={onDismissAnnotation}
          />
        ) : (
          <div className="flex h-full items-center justify-center p-8">
            <div className="rounded-[26px] border border-black/[0.05] bg-white p-8 text-center shadow-[0_4px_20px_rgba(0,0,0,0.04)]">
              <p className="text-sm font-medium text-zinc-600">No pages in this notebook yet.</p>
              <button
                onClick={() => void onCreatePage(paperSettings.defaultBackground)}
                className="mt-4 rounded-full bg-[#111111] px-5 py-2 text-xs font-medium text-white hover:bg-zinc-800"
              >
                Create first page
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Floating Apple-Style White Pill Tool Dock */}
      <div className="pointer-events-none fixed bottom-6 left-1/2 z-30 -translate-x-1/2 lg:left-[calc(50%+144px)]">
        <div className="pointer-events-auto flex items-center gap-1 rounded-full border border-black/[0.08] bg-white/95 p-1.5 shadow-[0_12px_36px_rgba(0,0,0,0.12)] backdrop-blur-xl">
          {tools.map((t) => {
            const Icon = t.icon;
            const active = toolSettings.tool === t.id;
            return (
              <button
                key={t.id}
                onClick={() => onUpdateToolSettings({ ...toolSettings, tool: t.id })}
                className={`rounded-full p-2 transition ${
                  active
                    ? 'bg-[#111111] text-white shadow-xs'
                    : 'text-zinc-500 hover:bg-[#F5F3FF] hover:text-[#111111]'
                }`}
                title={t.label}
              >
                <Icon className="h-4 w-4" strokeWidth={1.8} />
              </button>
            );
          })}

          {(toolSettings.tool === 'PEN' || toolSettings.tool === 'HIGHLIGHTER') && (
            <>
              <div className="mx-1 h-5 w-px bg-black/10" />
              <div className="flex items-center gap-1.5 px-1">
                {(toolSettings.tool === 'PEN' ? PEN_COLORS : HIGHLIGHT_COLORS).map((hex) => {
                  const selected =
                    toolSettings.tool === 'PEN'
                      ? toolSettings.color === hex
                      : toolSettings.highlighterColor === hex;
                  return (
                    <button
                      key={hex}
                      onClick={() =>
                        onUpdateToolSettings(
                          toolSettings.tool === 'PEN'
                            ? { ...toolSettings, color: hex }
                            : { ...toolSettings, highlighterColor: hex }
                        )
                      }
                      className={`h-5 w-5 rounded-full border transition ${
                        selected
                          ? 'scale-110 border-[#111111] ring-2 ring-[#A78BFA]/60'
                          : 'border-black/15'
                      }`}
                      style={{ backgroundColor: hex }}
                      title={hex}
                    />
                  );
                })}
              </div>
              <div className="mx-1 hidden h-5 w-px bg-black/10 sm:block" />
              <div className="hidden items-center gap-1 sm:flex">
                <button
                  onClick={() =>
                    onUpdateToolSettings({
                      ...toolSettings,
                      width: Math.max(1, toolSettings.width - 1),
                    })
                  }
                  className="rounded-full p-1 text-zinc-500 hover:bg-zinc-100 hover:text-[#111111]"
                  title="Thinner"
                >
                  <Minus className="h-3.5 w-3.5" />
                </button>
                <span className="w-5 text-center font-mono text-[10px] font-medium text-zinc-600 tabular-nums">
                  {toolSettings.width}
                </span>
                <button
                  onClick={() =>
                    onUpdateToolSettings({
                      ...toolSettings,
                      width: Math.min(10, toolSettings.width + 1),
                    })
                  }
                  className="rounded-full p-1 text-zinc-500 hover:bg-zinc-100 hover:text-[#111111]"
                  title="Thicker"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>
            </>
          )}

          <div className="mx-1 h-5 w-px bg-black/10" />
          <button
            disabled={!canUndo}
            onClick={onUndo}
            className="rounded-full p-2 text-zinc-500 transition hover:bg-zinc-100 hover:text-[#111111] disabled:opacity-30"
            title="Undo"
          >
            <Undo2 className="h-4 w-4" strokeWidth={1.7} />
          </button>
          <button
            disabled={!canRedo}
            onClick={onRedo}
            className="rounded-full p-2 text-zinc-500 transition hover:bg-zinc-100 hover:text-[#111111] disabled:opacity-30"
            title="Redo"
          >
            <Redo2 className="h-4 w-4" strokeWidth={1.7} />
          </button>

          <div className="mx-1 hidden h-5 w-px bg-black/10 sm:block" />
          <div className="hidden items-center gap-0.5 pr-1 sm:flex">
            <button
              onClick={() => setZoom((z) => Math.max(0.65, Math.round((z - 0.1) * 10) / 10))}
              className="rounded-full p-1.5 text-zinc-500 hover:bg-zinc-100 hover:text-[#111111]"
              title="Zoom out"
            >
              <ZoomOut className="h-3.5 w-3.5" />
            </button>
            <span className="w-10 text-center font-mono text-[10px] font-medium text-zinc-600 tabular-nums">
              {Math.round(zoom * 100)}%
            </span>
            <button
              onClick={() => setZoom((z) => Math.min(1.5, Math.round((z + 0.1) * 10) / 10))}
              className="rounded-full p-1.5 text-zinc-500 hover:bg-zinc-100 hover:text-[#111111]"
              title="Zoom in"
            >
              <ZoomIn className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
