import { useRef, useState } from 'react';
import {
  ArrowUpRight,
  BookOpen,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  FileText,
  Folder,
  Link2,
  PenTool,
  Plus,
  Repeat,
  SlidersHorizontal,
  Tablet,
  Upload,
  X,
} from 'lucide-react';
import { BRAND, PDF_LIMITS } from '../config/brand';
import type {
  DocumentDto,
  FolderDto,
  LibraryDto,
  MistakeDto,
  NotebookDto,
  UserDto,
} from '../api/types';
import { formatRelativeTime } from '../utils/device';
import { BrandMark } from './BrandMark';

interface HomeViewProps {
  library: LibraryDto;
  user: UserDto | null;
  deviceId: string;
  reviewsToday: MistakeDto[];
  mistakes: MistakeDto[];
  recentDocuments: DocumentDto[];
  onSelectNotebook: (id: number) => void;
  onCreateNotebook: (folderId: number | null) => void;
  onUploadPdfToNotebook: (notebookId: number, file: File) => Promise<void>;
  onCheckApp: () => void;
  onOpenReviews: () => void;
  onOpenSettings: (tab?: 'preferences' | 'calibration' | 'studio') => void;
}

function getFolderPath(folderId: number | null, folders: FolderDto[]): string {
  if (folderId === null) return 'Root';
  const parts: string[] = [];
  let curr = folders.find((f) => f.id === folderId);
  let guard = 0;
  while (curr && guard < 10) {
    parts.unshift(curr.name);
    curr = curr.parentId !== null ? folders.find((f) => f.id === curr?.parentId) : undefined;
    guard += 1;
  }
  return parts.join(' / ') || 'Root';
}

export function HomeView({
  library,
  user,
  deviceId,
  reviewsToday,
  mistakes,
  recentDocuments,
  onSelectNotebook,
  onCreateNotebook,
  onUploadPdfToNotebook,
  onCheckApp,
  onOpenReviews,
  onOpenSettings,
}: HomeViewProps) {
  const [targetNotebookId, setTargetNotebookId] = useState<number>(
    library.notebooks[0]?.id ?? 0
  );
  const [dragOver, setDragOver] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [tabletModalOpen, setTabletModalOpen] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const resolvedNotebookId = library.notebooks.some((n) => n.id === targetNotebookId)
    ? targetNotebookId
    : (library.notebooks[0]?.id ?? 0);

  const sortedNotebooks: NotebookDto[] = [...library.notebooks].sort(
    (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
  );

  const tabletUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}${window.location.pathname}?pair=${encodeURIComponent(deviceId)}`
      : '';

  const handleCopyTabletLink = async () => {
    try {
      await navigator.clipboard.writeText(tabletUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      // clipboard unavailable
    }
  };

  const handleFile = async (file: File | null | undefined) => {
    if (!file) return;
    setUploadError(null);
    if (!file.name.toLowerCase().endsWith('.pdf') && file.type !== 'application/pdf') {
      setUploadError('Please upload a PDF file only.');
      return;
    }
    if (file.size > PDF_LIMITS.MAX_SIZE_BYTES) {
      setUploadError(`File size must be under ${PDF_LIMITS.MAX_SIZE_LABEL}.`);
      return;
    }
    if (!resolvedNotebookId) {
      setUploadError('Please create a notebook first.');
      return;
    }
    setUploading(true);
    try {
      await onUploadPdfToNotebook(resolvedNotebookId, file);
      onSelectNotebook(resolvedNotebookId);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Failed to upload PDF.');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-[1160px] space-y-5 px-4 pb-8 pt-3 sm:px-6">
      {/* Apple-style Minimalist Hero Card with Subtle Light-Purple Accents */}
      <section className="hero-hairline-grid relative overflow-hidden rounded-[28px] border border-black/[0.05] bg-white px-6 py-7 shadow-[0_4px_24px_rgba(0,0,0,0.04)] sm:px-9 sm:py-9">
        <div className="pointer-events-none absolute -right-16 -top-16 h-60 w-60 rounded-full bg-[#A78BFA]/12 blur-3xl" />

        <div className="relative z-10 flex flex-col justify-between gap-7 lg:flex-row lg:items-end">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#A78BFA]/30 bg-[#F5F3FF] px-3 py-1">
              <BrandMark size={18} />
              <span className="text-[11px] font-medium tracking-wide text-[#5B21B6]">
                {BRAND.name} · {BRAND.tagline}
              </span>
            </div>

            <h1 className="mt-5 text-3xl font-semibold tracking-[-0.035em] text-[#111111] sm:text-[42px] sm:leading-[1.1]">
              Write on a calm canvas.
              <br />
              <span className="text-zinc-400">Let your notes think.</span>
            </h1>

            <p className="mt-3.5 max-w-xl text-sm leading-relaxed text-zinc-500 sm:text-[15px]">
              {BRAND.description}
            </p>

            {/* Primary Apple-Style Black & White Rounded Action Buttons */}
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <button
                onClick={() => setTabletModalOpen(true)}
                className="inline-flex items-center gap-2.5 rounded-full border border-black/12 bg-white px-5 py-3 text-sm font-medium text-[#111111] shadow-[0_2px_10px_rgba(0,0,0,0.05)] transition hover:border-[#A78BFA]/60 hover:bg-[#FAF8FF] active:scale-[0.98]"
              >
                <Tablet className="h-4 w-4" strokeWidth={1.8} />
                Tablet Link
              </button>

              <button
                onClick={() => fileInputRef.current?.click()}
                disabled={uploading}
                className="inline-flex items-center gap-2.5 rounded-full border border-black/12 bg-white px-5 py-3 text-sm font-medium text-[#111111] shadow-[0_2px_10px_rgba(0,0,0,0.05)] transition hover:border-[#A78BFA]/60 hover:bg-[#FAF8FF] active:scale-[0.98] disabled:opacity-50"
              >
                <Upload className="h-4 w-4" strokeWidth={1.8} />
                {uploading ? 'Uploading...' : 'Upload File'}
              </button>

              <button
                onClick={onCheckApp}
                className="inline-flex items-center gap-2.5 rounded-full bg-[#111111] px-6 py-3 text-sm font-medium text-white shadow-[0_6px_18px_rgba(17,17,17,0.2)] transition hover:bg-zinc-800 active:scale-[0.98]"
              >
                <CheckCircle2 className="h-4 w-4 text-[#C4B5FD]" strokeWidth={1.9} />
                Check App
              </button>
            </div>
          </div>

          {/* Crisp Telemetry Strip */}
          <div className="grid grid-cols-3 gap-2.5 sm:gap-3 lg:w-[320px]">
            {[
              { label: 'Notebooks', value: library.notebooks.length, accent: false },
              { label: 'Folders', value: library.folders.length, accent: false },
              { label: 'Reviews', value: reviewsToday.length, accent: true },
            ].map((stat) => (
              <div
                key={stat.label}
                className={`rounded-2xl border px-4 py-3.5 ${
                  stat.accent
                    ? 'border-[#A78BFA]/30 bg-[#F5F3FF]/70'
                    : 'border-black/[0.06] bg-[#F7F8FA]'
                }`}
              >
                <div
                  className={`font-mono text-2xl font-semibold tracking-tight tabular-nums ${
                    stat.accent ? 'text-[#6D28D9]' : 'text-[#111111]'
                  }`}
                >
                  {stat.value}
                </div>
                <div className="mt-0.5 text-[11px] font-medium text-zinc-500">{stat.label}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Bento Grid */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* Recent Notebooks */}
        <section className="rounded-[26px] border border-black/[0.05] bg-white p-6 shadow-[0_4px_20px_rgba(0,0,0,0.03)] lg:col-span-7">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-[15px] font-semibold tracking-tight text-[#111111]">
                Notebooks & Notes
              </h2>
              <p className="mt-0.5 text-xs text-zinc-500">
                Jump back into your recently edited workspaces
              </p>
            </div>
            <button
              onClick={() => onCreateNotebook(null)}
              className="inline-flex items-center gap-1 rounded-full bg-[#111111] px-3.5 py-1.5 text-xs font-medium text-white transition hover:bg-zinc-800"
            >
              <Plus className="h-3.5 w-3.5" strokeWidth={2} />
              Notebook
            </button>
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {sortedNotebooks.slice(0, 6).map((nb) => (
              <button
                key={nb.id}
                onClick={() => onSelectNotebook(nb.id)}
                className="group flex flex-col justify-between rounded-2xl border border-black/[0.06] bg-[#FAFAFB] p-4 text-left transition hover:border-[#A78BFA]/55 hover:bg-white hover:shadow-xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#A78BFA]/25 bg-[#F5F3FF] text-[#7C3AED] transition group-hover:bg-[#111111] group-hover:text-white">
                    <BookOpen className="h-4 w-4" strokeWidth={1.7} />
                  </div>
                  <ArrowUpRight
                    className="h-4 w-4 text-zinc-400 transition group-hover:text-[#7C3AED]"
                    strokeWidth={1.7}
                  />
                </div>
                <div className="mt-4">
                  <h3 className="truncate text-sm font-semibold text-[#111111]">{nb.title}</h3>
                  {nb.description && (
                    <p className="mt-1 line-clamp-1 text-xs text-zinc-500">{nb.description}</p>
                  )}
                </div>
                <div className="mt-3 flex items-center justify-between gap-2 border-t border-black/[0.06] pt-2.5 text-[11px] text-zinc-500">
                  <span className="inline-flex min-w-0 items-center gap-1 truncate">
                    <Folder className="h-3 w-3 shrink-0" strokeWidth={1.6} />
                    {getFolderPath(nb.folderId, library.folders)}
                  </span>
                  <span className="inline-flex shrink-0 items-center gap-1 font-mono text-[10px] tabular-nums">
                    <Clock className="h-3 w-3" strokeWidth={1.6} />
                    {formatRelativeTime(nb.updatedAt)}
                  </span>
                </div>
              </button>
            ))}

            {sortedNotebooks.length === 0 && (
              <div className="col-span-full rounded-2xl border border-dashed border-black/12 bg-[#FAFAFB] p-8 text-center">
                <p className="text-sm text-zinc-500">You don’t have any notebooks yet.</p>
                <button
                  onClick={() => onCreateNotebook(null)}
                  className="mt-3 rounded-full bg-[#111111] px-4 py-2 text-xs font-medium text-white hover:bg-zinc-800"
                >
                  Create your first notebook
                </button>
              </div>
            )}
          </div>
        </section>

        {/* PDF Hub */}
        <section className="flex flex-col rounded-[26px] border border-black/[0.05] bg-white p-6 shadow-[0_4px_20px_rgba(0,0,0,0.03)] lg:col-span-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-[15px] font-semibold tracking-tight text-[#111111]">
                PDF Hub
              </h2>
              <p className="mt-0.5 text-xs text-zinc-500">
                Import lecture PDFs as interactive page layers
              </p>
            </div>
            <span className="rounded-full border border-[#A78BFA]/30 bg-[#F5F3FF] px-2.5 py-0.5 font-mono text-[10px] font-medium text-[#6D28D9]">
              Max {PDF_LIMITS.MAX_SIZE_LABEL} · {PDF_LIMITS.MAX_PAGES} pg
            </span>
          </div>

          {library.notebooks.length > 0 && (
            <div className="mt-4">
              <label className="text-[11px] font-medium text-zinc-500">Target Notebook</label>
              <select
                value={resolvedNotebookId}
                onChange={(e) => setTargetNotebookId(Number(e.target.value))}
                className="mt-1.5 w-full rounded-xl border border-black/10 bg-[#F7F8FA] px-3 py-2 text-xs text-[#111111] focus:border-[#8B5CF6] focus:bg-white focus:outline-none"
              >
                {library.notebooks.map((nb) => (
                  <option key={nb.id} value={nb.id}>
                    {nb.title}
                  </option>
                ))}
              </select>
            </div>
          )}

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
            onClick={() => fileInputRef.current?.click()}
            className={`mt-3 flex flex-1 cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed px-5 py-7 text-center transition ${
              dragOver
                ? 'border-[#8B5CF6] bg-[#F5F3FF]'
                : 'border-black/14 bg-[#FAFAFB] hover:border-[#A78BFA] hover:bg-[#FAF8FF]'
            }`}
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl border border-[#A78BFA]/30 bg-white text-[#7C3AED] shadow-2xs">
              <FileText className="h-5 w-5" strokeWidth={1.6} />
            </div>
            <p className="mt-3 text-sm font-medium text-[#111111]">
              {uploading ? 'Uploading PDF...' : 'Drag & drop a PDF or click to browse'}
            </p>
            <p className="mt-1 text-xs text-zinc-500">
              Pages are extracted automatically and appended to your notebook
            </p>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/pdf,.pdf"
              className="hidden"
              onChange={(e) => {
                void handleFile(e.target.files?.[0]);
                e.target.value = '';
              }}
            />
          </div>

          {uploadError && (
            <p className="mt-2.5 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              {uploadError}
            </p>
          )}

          {recentDocuments.length > 0 && (
            <div className="mt-3 space-y-1.5">
              {recentDocuments.slice(0, 2).map((doc) => (
                <div
                  key={doc.id}
                  className="flex items-center justify-between rounded-xl border border-black/[0.06] bg-[#FAFAFB] px-3 py-2 text-xs"
                >
                  <span className="truncate font-medium text-[#111111]">{doc.filename}</span>
                  <span className="ml-2 shrink-0 font-mono text-[10px] text-zinc-500">
                    {doc.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Due Today Reviews */}
        <section className="rounded-[26px] border border-black/[0.05] bg-white p-6 shadow-[0_4px_20px_rgba(0,0,0,0.03)] lg:col-span-7">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#F5F3FF] text-[#7C3AED]">
                <Repeat className="h-4 w-4" strokeWidth={1.8} />
              </div>
              <h2 className="text-[15px] font-semibold tracking-tight text-[#111111]">
                Review Today
              </h2>
            </div>
            <button
              onClick={onOpenReviews}
              className="text-xs font-medium text-zinc-500 transition hover:text-[#7C3AED]"
            >
              Open all →
            </button>
          </div>

          <div className="mt-4 space-y-2.5">
            {reviewsToday.length > 0 ? (
              reviewsToday.slice(0, 3).map((m) => (
                <button
                  key={m.id}
                  onClick={onOpenReviews}
                  className="flex w-full items-center justify-between gap-4 rounded-2xl border border-black/[0.06] bg-[#FAFAFB] px-4 py-3.5 text-left transition hover:border-[#A78BFA]/50 hover:bg-white"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="rounded-full border border-[#A78BFA]/30 bg-[#F5F3FF] px-2 py-0.5 font-mono text-[10px] font-medium text-[#6D28D9]">
                        {m.kind}
                      </span>
                      <span className="truncate text-sm font-medium text-[#111111]">
                        {m.concept}
                      </span>
                    </div>
                    {m.rootCause && (
                      <p className="mt-1 truncate text-xs text-zinc-500">{m.rootCause}</p>
                    )}
                  </div>
                  <span className="shrink-0 rounded-full bg-[#111111] px-3.5 py-1.5 text-xs font-medium text-white">
                    Review
                  </span>
                </button>
              ))
            ) : (
              <div className="rounded-2xl border border-black/[0.06] bg-[#FAFAFB] p-6 text-center">
                <p className="text-sm font-medium text-[#111111]">No reviews due today.</p>
                <p className="mt-1 text-xs text-zinc-500">
                  Tracking {mistakes.length} mistake {mistakes.length === 1 ? 'record' : 'records'} in total.
                </p>
              </div>
            )}
          </div>
        </section>

        {/* Personalization & Calibration */}
        <section className="flex flex-col justify-between rounded-[26px] border border-black/[0.05] bg-white p-6 shadow-[0_4px_20px_rgba(0,0,0,0.03)] lg:col-span-5">
          <div>
            <h2 className="text-[15px] font-semibold tracking-tight text-[#111111]">
              Personalization & Calibration
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-zinc-500">
              Customize agent feedback style or calibrate your own handwriting glyphs for personalized margin annotations.
            </p>
          </div>

          <div className="mt-5 grid gap-2.5 sm:grid-cols-2">
            <button
              onClick={() => onOpenSettings('calibration')}
              className="flex flex-col items-start rounded-2xl border border-black/[0.07] bg-[#FAFAFB] p-4 text-left transition hover:border-[#A78BFA]/55 hover:bg-[#FAF8FF]"
            >
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#F5F3FF] text-[#7C3AED]">
                <PenTool className="h-4 w-4" strokeWidth={1.7} />
              </div>
              <div className="mt-3 text-sm font-semibold text-[#111111]">Handwriting</div>
              <div className="mt-0.5 text-[11px] text-zinc-500">
                {user?.calibratedAt ? 'Calibrated' : 'Caveat default'}
              </div>
            </button>
            <button
              onClick={() => onOpenSettings('preferences')}
              className="flex flex-col items-start rounded-2xl border border-black/[0.07] bg-[#FAFAFB] p-4 text-left transition hover:border-[#A78BFA]/55 hover:bg-[#FAF8FF]"
            >
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#F5F3FF] text-[#7C3AED]">
                <SlidersHorizontal className="h-4 w-4" strokeWidth={1.7} />
              </div>
              <div className="mt-3 text-sm font-semibold text-[#111111]">Preferences</div>
              <div className="mt-0.5 text-[11px] text-zinc-500">
                Lang: {user?.language ?? 'en'} · {user?.level ?? 'intermediate'}
              </div>
            </button>
          </div>
        </section>
      </div>

      {/* Tablet Link Modal */}
      {tabletModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-xs"
          onClick={() => setTabletModalOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-[28px] border border-black/[0.07] bg-white p-6 shadow-[0_20px_60px_rgba(0,0,0,0.16)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#111111] text-[#C4B5FD]">
                  <Link2 className="h-4 w-4" strokeWidth={1.9} />
                </div>
                <div>
                  <h3 className="text-base font-semibold tracking-tight text-[#111111]">
                    Tablet Link
                  </h3>
                  <p className="text-xs text-zinc-500">
                    Connect your tablet to this live study session
                  </p>
                </div>
              </div>
              <button
                onClick={() => setTabletModalOpen(false)}
                className="rounded-full p-1.5 text-zinc-400 transition hover:bg-zinc-100 hover:text-[#111111]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-5 space-y-3">
              <div className="rounded-2xl border border-[#A78BFA]/30 bg-[#F5F3FF]/60 p-3.5">
                <div className="text-[11px] font-medium uppercase tracking-wider text-[#6D28D9]">
                  Device Session Code
                </div>
                <div className="mt-1 font-mono text-lg font-semibold tracking-wide text-[#111111]">
                  {deviceId.toUpperCase()}
                </div>
              </div>

              <div>
                <div className="text-xs font-medium text-zinc-600">Shareable Link</div>
                <div className="mt-1.5 flex items-center gap-2">
                  <input
                    readOnly
                    value={tabletUrl}
                    className="min-w-0 flex-1 rounded-2xl border border-black/10 bg-[#F7F8FA] px-3.5 py-2.5 font-mono text-xs text-zinc-700 focus:outline-none"
                  />
                  <button
                    onClick={() => void handleCopyTabletLink()}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-2xl bg-[#111111] px-4 py-2.5 text-xs font-medium text-white transition hover:bg-zinc-800"
                  >
                    {copiedLink ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-[#C4B5FD]" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        Copy
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>

            <div className="mt-6 flex justify-end">
              <button
                onClick={() => setTabletModalOpen(false)}
                className="rounded-full border border-black/12 bg-white px-5 py-2 text-xs font-medium text-[#111111] transition hover:bg-zinc-50"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
