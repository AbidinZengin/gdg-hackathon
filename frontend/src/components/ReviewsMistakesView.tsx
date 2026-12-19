import { CheckCircle2, Menu, Repeat, RotateCcw } from 'lucide-react';
import type { MistakeDto } from '../api/types';
import { formatRelativeTime } from '../utils/device';

interface ReviewsMistakesViewProps {
  mode: 'REVIEWS' | 'MISTAKES';
  reviewsToday: MistakeDto[];
  mistakes: MistakeDto[];
  onAnswerReview: (mistakeId: number, correct: boolean) => Promise<void>;
  onOpenMobileSidebar: () => void;
}

const INTERVAL_LABELS = ['1 day', '3 days', '7 days', '14 days', 'Mastered'];

export function ReviewsMistakesView({
  mode,
  reviewsToday,
  mistakes,
  onAnswerReview,
  onOpenMobileSidebar,
}: ReviewsMistakesViewProps) {
  const list = mode === 'REVIEWS' ? reviewsToday : mistakes;

  return (
    <div className="mx-auto w-full max-w-4xl px-4 pb-8 pt-3 sm:px-6">
      <div className="flex items-center gap-3">
        <button
          onClick={onOpenMobileSidebar}
          className="rounded-xl p-1.5 text-zinc-500 hover:bg-black/5 hover:text-[#111111] lg:hidden"
        >
          <Menu className="h-4 w-4" />
        </button>
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#111111]">
            {mode === 'REVIEWS' ? 'Review Today' : 'Mistake Log'}
          </h1>
          <p className="mt-1 text-sm text-zinc-500">
            {mode === 'REVIEWS'
              ? 'Concepts due based on your spaced repetition schedule (1 → 3 → 7 → 14 days).'
              : 'Persistent user mistake history preserved even when folders or notebooks are deleted.'}
          </p>
        </div>
      </div>

      <div className="mt-6 space-y-3">
        {list.length === 0 ? (
          <div className="rounded-[26px] border border-black/[0.05] bg-white p-10 text-center shadow-[0_4px_20px_rgba(0,0,0,0.03)]">
            <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl border border-[#A78BFA]/30 bg-[#F5F3FF] text-[#7C3AED]">
              {mode === 'REVIEWS' ? (
                <CheckCircle2 className="h-5 w-5" strokeWidth={1.7} />
              ) : (
                <Repeat className="h-5 w-5" strokeWidth={1.7} />
              )}
            </div>
            <p className="mt-4 text-sm font-semibold text-[#111111]">
              {mode === 'REVIEWS'
                ? 'All reviews for today are complete.'
                : 'No mistakes recorded yet.'}
            </p>
            <p className="mt-1 text-xs text-zinc-500">
              Gaps detected when running Check App in your notebooks will appear here.
            </p>
          </div>
        ) : (
          list.map((m) => (
            <div
              key={m.id}
              className="rounded-[26px] border border-black/[0.05] bg-white p-6 shadow-[0_4px_20px_rgba(0,0,0,0.03)] transition hover:border-[#A78BFA]/45"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="rounded-full border border-[#A78BFA]/35 bg-[#F5F3FF] px-2.5 py-0.5 font-mono text-[10px] font-medium text-[#6D28D9]">
                    {m.kind}
                  </span>
                  <span className="font-mono text-[11px] text-zinc-500 tabular-nums">
                    Count: {m.count} · Severity: {m.severity}
                  </span>
                </div>
                <span className="rounded-full border border-black/[0.08] bg-[#F7F8FA] px-2.5 py-0.5 text-[10px] font-medium text-zinc-600">
                  {m.learnedAt
                    ? 'Mastered'
                    : `Stage: ${INTERVAL_LABELS[Math.min(m.reviewStep, INTERVAL_LABELS.length - 1)]}`}
                </span>
              </div>

              <h3 className="mt-3 text-base font-semibold tracking-tight text-[#111111]">
                {m.concept}
              </h3>
              {m.rootCause && (
                <p className="mt-1.5 text-sm leading-relaxed text-zinc-500">{m.rootCause}</p>
              )}

              {m.reviewQuestion && (
                <div className="mt-4 rounded-2xl border border-[#A78BFA]/30 bg-[#F5F3FF]/65 p-4">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-[#6D28D9]">
                    Review Question
                  </div>
                  <p className="mt-1 text-sm font-medium text-[#111111]">{m.reviewQuestion}</p>
                </div>
              )}

              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-black/[0.06] pt-4">
                <span className="text-xs text-zinc-500">
                  Last seen: {formatRelativeTime(m.lastSeen)}
                </span>

                {!m.learnedAt && (
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => void onAnswerReview(m.id, false)}
                      className="inline-flex items-center gap-1.5 rounded-full border border-black/12 bg-white px-4 py-2 text-xs font-medium text-[#111111] transition hover:border-red-300 hover:bg-red-50 hover:text-red-700"
                    >
                      <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.7} />
                      Incorrect / Repeat
                    </button>
                    <button
                      onClick={() => void onAnswerReview(m.id, true)}
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#111111] px-4 py-2 text-xs font-medium text-white transition hover:bg-zinc-800"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5 text-[#C4B5FD]" strokeWidth={1.8} />
                      Got It Right
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
