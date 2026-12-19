import { AlertTriangle, X } from 'lucide-react';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = 'Delete permanently',
  cancelLabel = 'Cancel',
  destructive = true,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-xs"
      onClick={onCancel}
    >
      <div
        className="w-full max-w-md rounded-[26px] border border-black/[0.07] bg-white p-6 shadow-[0_20px_60px_rgba(0,0,0,0.16)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border ${
                destructive
                  ? 'border-red-200 bg-red-50 text-red-600'
                  : 'border-black/10 bg-[#F5F6F8] text-[#111111]'
              }`}
            >
              <AlertTriangle className="h-4 w-4" strokeWidth={1.7} />
            </div>
            <h3 className="text-base font-semibold tracking-tight text-[#111111]">{title}</h3>
          </div>
          <button
            onClick={onCancel}
            className="rounded-full p-1.5 text-zinc-400 transition hover:bg-zinc-100 hover:text-[#111111]"
          >
            <X className="h-4 w-4" strokeWidth={1.7} />
          </button>
        </div>

        <p className="mt-3 text-sm leading-relaxed text-zinc-500">{description}</p>

        <div className="mt-6 flex items-center justify-end gap-2.5">
          <button
            onClick={onCancel}
            className="rounded-full border border-black/12 bg-white px-4 py-2 text-sm font-medium text-[#111111] transition hover:bg-zinc-50"
          >
            {cancelLabel}
          </button>
          <button
            onClick={onConfirm}
            className={`rounded-full px-4 py-2 text-sm font-medium transition ${
              destructive
                ? 'bg-red-600 text-white hover:bg-red-700'
                : 'bg-[#111111] text-white hover:bg-zinc-800'
            }`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
