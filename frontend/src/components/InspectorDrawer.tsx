import { useRef, useState } from 'react';
import {
  Activity,
  AlertCircle,
  BookMarked,
  CheckCircle2,
  FileText,
  Loader2,
  Trash2,
  Upload,
  X,
  XCircle,
} from 'lucide-react';
import { PDF_LIMITS } from '../config/brand';
import type {
  CheatSheetItemDto,
  DocumentDto,
  MistakeDto,
  TraceDto,
} from '../api/types';
import { formatBytes } from '../utils/device';
import { MathText } from './MathText';

interface InspectorDrawerProps {
  open: boolean;
  traceRows: TraceDto[];
  cheatSheet: CheatSheetItemDto[];
  documents: DocumentDto[];
  mistakes: MistakeDto[];
  onClose: () => void;
  onUploadPdf: (file: File) => Promise<void>;
  onDeleteDocument: (doc: DocumentDto) => void;
  onAnswerReview: (mistakeId: number, correct: boolean) => Promise<void>;
}

type InspectorTab = 'trace' | 'cheatsheet' | 'pdf' | 'mistakes';

export function InspectorDrawer({
  open,
  traceRows,
  cheatSheet,
  documents,
  mistakes,
  onClose,
  onUploadPdf,
  onDeleteDocument,
  onAnswerReview,
}: InspectorDrawerProps) {
  const [tab, setTab] = useState<InspectorTab>('trace');
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);

  if (!open) return null;

  const handleUpload = async (file: File | undefined | null) => {
    if (!file) return;
    setUploading(true);
    try {
      await onUploadPdf(file);
    } finally {
      setUploading(false);
    }
  };

  return (
    <aside className="my-1 mr-4 flex h-[calc(100%-16px)] w-[308px] shrink-0 flex-col rounded-[26px] border border-black/[0.05] bg-white shadow-[0_4px_24px_rgba(0,0,0,0.04)]">
      <div className="flex items-center justify-between border-b border-black/[0.06] px-4 py-3.5">
        <span className="text-xs font-semibold tracking-tight text-[#111111]">Inspector</span>
        <button
          onClick={onClose}
          className="rounded-full p-1 text-zinc-400 transition hover:bg-zinc-100 hover:text-[#111111]"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Tabs */}
      <div className="grid grid-cols-4 gap-1 border-b border-black/[0.06] p-2">
        {[
          { id: 'trace' as const, label: 'Trace', icon: Activity },
          { id: 'cheatsheet' as const, label: 'Summary', icon: BookMarked },
          { id: 'pdf' as const, label: 'PDF', icon: FileText },
          { id: 'mistakes' as const, label: 'Mistakes', icon: AlertCircle },
        ].map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setTab(item.id)}
              className={`flex flex-col items-center gap-1 rounded-2xl py-1.5 text-[10px] font-medium transition ${
                active
                  ? 'bg-[#111111] text-white'
                  : 'text-zinc-500 hover:bg-[#F5F3FF] hover:text-[#111111]'
              }`}
            >
              <Icon className="h-3.5 w-3.5" strokeWidth={1.7} />
              {item.label}
            </button>
          );
        })}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto p-3.5">
        {tab === 'trace' && (
          <div className="space-y-2">
            {traceRows.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-black/10 bg-[#FAFAFB] p-5 text-center text-xs text-zinc-500">
                Live agent tool steps will appear here when you run Check, Continue, or Solve.
              </div>
            ) : (
              traceRows.map((row, idx) => (
                <div
                  key={`${row.runId ?? 'r'}-${row.seq}-${idx}`}
                  className="rounded-2xl border border-black/[0.06] bg-[#FAFAFB] p-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-medium text-[#111111]">
                      {row.status === 'OK' ? (
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" strokeWidth={1.8} />
                      ) : (
                        <XCircle className="h-3.5 w-3.5 text-red-600" strokeWidth={1.8} />
                      )}
                      {row.tool}
                    </span>
                    <span className="font-mono text-[10px] text-zinc-400 tabular-nums">
                      {row.durationMs}ms
                    </span>
                  </div>
                  <p className="mt-1.5 text-[11px] leading-relaxed text-zinc-500">{row.summary}</p>
                </div>
              ))
            )}
          </div>
        )}

        {tab === 'cheatsheet' && (
          <div className="space-y-2.5">
            {cheatSheet.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-black/10 bg-[#FAFAFB] p-5 text-center text-xs text-zinc-500">
                No formulas or concepts yet. They are added automatically after running Check.
              </div>
            ) : (
              cheatSheet.map((item) => (
                <div
                  key={item.id}
                  className="rounded-2xl border border-black/[0.06] bg-[#FAFAFB] p-3.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#111111]">{item.title}</span>
                    <span className="rounded-full border border-[#A78BFA]/30 bg-[#F5F3FF] px-2 py-0.5 font-mono text-[9px] font-medium text-[#6D28D9]">
                      {item.kind}
                    </span>
                  </div>
                  <p className="mt-1.5 text-[11px] leading-relaxed text-zinc-500">
                    {item.content}
                  </p>
                  {item.latex && (
                    <div className="mt-2.5 overflow-x-auto rounded-xl border border-black/[0.06] bg-white px-3 py-2 text-xs text-[#111111]">
                      <MathText latex={item.latex} />
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        )}

        {tab === 'pdf' && (
          <div className="space-y-3">
            <button
              onClick={() => fileRef.current?.click()}
              disabled={uploading}
              className="flex w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-black/15 bg-[#FAFAFB] py-3 text-xs font-medium text-[#111111] transition hover:border-[#A78BFA] hover:bg-[#FAF8FF]"
            >
              {uploading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin text-[#7C5CFF]" />
              ) : (
                <Upload className="h-3.5 w-3.5 text-[#7C3AED]" strokeWidth={1.7} />
              )}
              Upload PDF (max {PDF_LIMITS.MAX_SIZE_LABEL})
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="application/pdf,.pdf"
              className="hidden"
              onChange={(e) => {
                void handleUpload(e.target.files?.[0]);
                e.target.value = '';
              }}
            />

            {documents.length === 0 ? (
              <p className="py-4 text-center text-xs text-zinc-400">No attached documents.</p>
            ) : (
              documents.map((doc) => (
                <div
                  key={doc.id}
                  className="flex items-center justify-between gap-2 rounded-2xl border border-black/[0.06] bg-[#FAFAFB] p-3"
                >
                  <div className="min-w-0">
                    <div className="truncate text-xs font-medium text-[#111111]">
                      {doc.filename}
                    </div>
                    <div className="mt-0.5 font-mono text-[10px] text-zinc-500">
                      {formatBytes(doc.sizeBytes)} · {doc.status}
                    </div>
                  </div>
                  <button
                    onClick={() => onDeleteDocument(doc)}
                    className="rounded-xl p-1.5 text-zinc-400 hover:bg-red-50 hover:text-red-600"
                    title="Delete"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>
        )}

        {tab === 'mistakes' && (
          <div className="space-y-2.5">
            {mistakes.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-black/10 bg-[#FAFAFB] p-5 text-center text-xs text-zinc-500">
                No mistakes recorded yet.
              </div>
            ) : (
              mistakes.map((m) => (
                <div
                  key={m.id}
                  className="rounded-2xl border border-black/[0.06] bg-[#FAFAFB] p-3.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-full border border-[#A78BFA]/30 bg-[#F5F3FF] px-2 py-0.5 font-mono text-[9px] font-medium text-[#6D28D9]">
                      {m.kind}
                    </span>
                    <span className="font-mono text-[10px] text-zinc-400 tabular-nums">
                      ×{m.count}
                    </span>
                  </div>
                  <div className="mt-2 text-xs font-semibold text-[#111111]">{m.concept}</div>
                  {m.rootCause && (
                    <p className="mt-1 text-[11px] leading-relaxed text-zinc-500">{m.rootCause}</p>
                  )}
                  {!m.learnedAt && (
                    <div className="mt-2.5 flex gap-1.5">
                      <button
                        onClick={() => void onAnswerReview(m.id, true)}
                        className="flex-1 rounded-full bg-[#111111] py-1.5 text-[10px] font-medium text-white hover:bg-zinc-800"
                      >
                        Correct
                      </button>
                      <button
                        onClick={() => void onAnswerReview(m.id, false)}
                        className="flex-1 rounded-full border border-black/10 bg-white py-1.5 text-[10px] font-medium text-[#111111] hover:bg-red-50 hover:text-red-700"
                      >
                        Repeat
                      </button>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </aside>
  );
}
