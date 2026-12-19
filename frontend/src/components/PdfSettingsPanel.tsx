import { useRef, useState } from 'react';
import {
  CheckCircle2,
  Download,
  FileText,
  Loader2,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { PDF_LIMITS } from '../config/brand';
import type { DocumentDto, PageBackground, PaperDisplaySettings } from '../api/types';
import { formatBytes } from '../utils/device';

interface PdfSettingsPanelProps {
  open: boolean;
  notebookTitle: string;
  documents: DocumentDto[];
  paperSettings: PaperDisplaySettings;
  isPdfPage: boolean;
  onClose: () => void;
  onUpdatePaperSettings: (next: PaperDisplaySettings) => void;
  onUploadPdf: (file: File) => Promise<void>;
  onDeleteDocument: (doc: DocumentDto) => void;
  onExportPng: () => void;
}

const STATUS_META: Record<
  DocumentDto['status'],
  { label: string; className: string; spinning?: boolean }
> = {
  UPLOADED: { label: 'Uploaded', className: 'border-black/10 bg-zinc-100 text-zinc-700' },
  EXTRACTING: {
    label: 'Extracting',
    className: 'border-[#A78BFA]/40 bg-[#F5F3FF] text-[#6D28D9]',
    spinning: true,
  },
  READY: { label: 'Ready', className: 'border-emerald-200 bg-emerald-50 text-emerald-700' },
  FAILED: { label: 'Failed', className: 'border-red-200 bg-red-50 text-red-700' },
};

export function PdfSettingsPanel({
  open,
  notebookTitle,
  documents,
  paperSettings,
  isPdfPage,
  onClose,
  onUpdatePaperSettings,
  onUploadPdf,
  onDeleteDocument,
  onExportPng,
}: PdfSettingsPanelProps) {
  const [dragOver, setDragOver] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  if (!open) return null;

  const handleFile = async (file: File | null | undefined) => {
    if (!file) return;
    setError(null);
    if (!file.name.toLowerCase().endsWith('.pdf') && file.type !== 'application/pdf') {
      setError('Only .pdf files are supported.');
      return;
    }
    if (file.size > PDF_LIMITS.MAX_SIZE_BYTES) {
      setError(`File size cannot exceed ${PDF_LIMITS.MAX_SIZE_LABEL}.`);
      return;
    }
    setUploading(true);
    try {
      await onUploadPdf(file);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'PDF upload failed.');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="mb-3">
      <div className="rounded-[24px] border border-black/[0.06] bg-white p-5 shadow-[0_6px_24px_rgba(0,0,0,0.05)]">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold tracking-tight text-[#111111]">
              PDF & Page Settings
            </h3>
            <p className="text-xs text-zinc-500">
              Document management, paper guides, and display for{' '}
              <span className="font-medium text-[#111111]">{notebookTitle}</span>
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={onExportPng}
              className="inline-flex items-center gap-1.5 rounded-full border border-black/10 bg-white px-3.5 py-1.5 text-xs font-medium text-[#111111] transition hover:border-[#A78BFA]/60 hover:bg-[#FAF8FF]"
            >
              <Download className="h-3.5 w-3.5" strokeWidth={1.7} />
              Export PNG
            </button>
            <button
              onClick={onClose}
              className="rounded-full p-1.5 text-zinc-400 transition hover:bg-zinc-100 hover:text-[#111111]"
            >
              <X className="h-4 w-4" strokeWidth={1.7} />
            </button>
          </div>
        </div>

        <div className="mt-4 grid gap-5 lg:grid-cols-12">
          {/* Left: Paper & PDF Display Settings */}
          <div className="space-y-4 lg:col-span-5">
            <div>
              <label className="text-[11px] font-medium uppercase tracking-wider text-zinc-400">
                Default Page Background
              </label>
              <div className="mt-2 grid grid-cols-3 gap-1.5">
                {(
                  [
                    { id: 'LINED', label: 'Lined' },
                    { id: 'GRID', label: 'Grid' },
                    { id: 'PLAIN', label: 'Plain' },
                  ] as Array<{ id: PageBackground; label: string }>
                ).map((bg) => (
                  <button
                    key={bg.id}
                    onClick={() =>
                      onUpdatePaperSettings({ ...paperSettings, defaultBackground: bg.id })
                    }
                    className={`rounded-full border py-2 text-xs font-medium transition ${
                      paperSettings.defaultBackground === bg.id
                        ? 'border-[#111111] bg-[#111111] text-white'
                        : 'border-black/10 bg-[#FAFAFB] text-zinc-600 hover:border-[#A78BFA]/60 hover:text-[#111111]'
                    }`}
                  >
                    {bg.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-3 rounded-2xl border border-black/[0.06] bg-[#FAFAFB] p-3.5">
              <div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-zinc-500">PDF Layer Opacity</span>
                  <span className="font-mono font-medium text-[#111111] tabular-nums">
                    {Math.round(paperSettings.pdfOpacity * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0.25}
                  max={1}
                  step={0.05}
                  value={paperSettings.pdfOpacity}
                  onChange={(e) =>
                    onUpdatePaperSettings({
                      ...paperSettings,
                      pdfOpacity: Number(e.target.value),
                    })
                  }
                  className="studio-slider mt-2"
                />
              </div>

              <div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-zinc-500">Line / Grid Opacity</span>
                  <span className="font-mono font-medium text-[#111111] tabular-nums">
                    {Math.round(paperSettings.guideOpacity * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0.04}
                  max={0.4}
                  step={0.02}
                  value={paperSettings.guideOpacity}
                  onChange={(e) =>
                    onUpdatePaperSettings({
                      ...paperSettings,
                      guideOpacity: Number(e.target.value),
                    })
                  }
                  className="studio-slider mt-2"
                />
              </div>

              <div className="flex items-center justify-between pt-1">
                <label className="flex cursor-pointer items-center gap-2 text-xs text-zinc-700">
                  <input
                    type="checkbox"
                    checked={paperSettings.showLineNumbers}
                    onChange={(e) =>
                      onUpdatePaperSettings({
                        ...paperSettings,
                        showLineNumbers: e.target.checked,
                      })
                    }
                    className="accent-[#7C5CFF]"
                  />
                  Line Ruler (1–36)
                </label>

                <label
                  className={`flex cursor-pointer items-center gap-2 text-xs ${
                    isPdfPage ? 'text-zinc-700' : 'text-zinc-400'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={paperSettings.pdfInvert}
                    onChange={(e) =>
                      onUpdatePaperSettings({
                        ...paperSettings,
                        pdfInvert: e.target.checked,
                      })
                    }
                    className="accent-[#7C5CFF]"
                  />
                  Invert PDF
                </label>
              </div>
            </div>
          </div>

          {/* Right: PDF Upload & Attached Documents */}
          <div className="flex flex-col space-y-3 lg:col-span-7">
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragOver(true);
              }}
              onDragLeave={() => setDragOver(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragOver(false);
                void handleFile(e.dataTransfer.files?.[0]);
              }}
              onClick={() => fileRef.current?.click()}
              className={`flex cursor-pointer items-center justify-between gap-4 rounded-2xl border border-dashed px-4 py-3.5 transition ${
                dragOver
                  ? 'border-[#8B5CF6] bg-[#F5F3FF]'
                  : 'border-black/14 bg-[#FAFAFB] hover:border-[#A78BFA] hover:bg-[#FAF8FF]'
              }`}
            >
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#A78BFA]/30 bg-white text-[#7C3AED]">
                  {uploading ? (
                    <Loader2 className="h-4 w-4 animate-spin text-[#7C5CFF]" />
                  ) : (
                    <Upload className="h-4 w-4" strokeWidth={1.7} />
                  )}
                </div>
                <div>
                  <div className="text-xs font-medium text-[#111111]">
                    {uploading ? 'Uploading document...' : 'Upload PDF or drop file here'}
                  </div>
                  <div className="text-[11px] text-zinc-500">
                    Up to {PDF_LIMITS.MAX_SIZE_LABEL} · {PDF_LIMITS.MAX_PAGES} pages
                  </div>
                </div>
              </div>
              <span className="shrink-0 rounded-full border border-black/10 bg-white px-3.5 py-1.5 text-xs font-medium text-[#111111]">
                Choose File
              </span>
              <input
                ref={fileRef}
                type="file"
                accept="application/pdf,.pdf"
                className="hidden"
                onChange={(e) => {
                  void handleFile(e.target.files?.[0]);
                  e.target.value = '';
                }}
              />
            </div>

            {error && (
              <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                {error}
              </div>
            )}

            <div className="max-h-[156px] space-y-2 overflow-y-auto pr-1">
              {documents.length > 0 ? (
                documents.map((doc) => {
                  const meta = STATUS_META[doc.status];
                  return (
                    <div
                      key={doc.id}
                      className="flex items-center justify-between gap-3 rounded-2xl border border-black/[0.06] bg-[#FAFAFB] px-3.5 py-2.5"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <FileText className="h-4 w-4 shrink-0 text-[#7C3AED]" strokeWidth={1.7} />
                        <div className="min-w-0">
                          <div className="truncate text-xs font-medium text-[#111111]">
                            {doc.filename}
                          </div>
                          <div className="font-mono text-[10px] text-zinc-500 tabular-nums">
                            {formatBytes(doc.sizeBytes)} · {doc.pageCount || '—'} pages
                          </div>
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium ${meta.className}`}
                        >
                          {meta.spinning && <Loader2 className="h-2.5 w-2.5 animate-spin" />}
                          {doc.status === 'READY' && <CheckCircle2 className="h-2.5 w-2.5" />}
                          {meta.label}
                        </span>
                        <button
                          onClick={() => onDeleteDocument(doc)}
                          className="rounded-xl p-1.5 text-zinc-400 transition hover:bg-red-50 hover:text-red-600"
                          title="Delete PDF and linked pages"
                        >
                          <Trash2 className="h-3.5 w-3.5" strokeWidth={1.7} />
                        </button>
                      </div>
                    </div>
                  );
                })
              ) : (
                <div className="rounded-2xl border border-black/[0.05] bg-[#FAFAFB] px-4 py-5 text-center text-xs text-zinc-400">
                  No PDFs attached to this notebook yet.
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
