import { useEffect, useState } from 'react';
import { X } from 'lucide-react';

interface ModalInputDialogProps {
  open: boolean;
  title: string;
  label: string;
  placeholder?: string;
  initialValue?: string;
  confirmLabel?: string;
  onSubmit: (value: string) => void;
  onCancel: () => void;
}

export function ModalInputDialog({
  open,
  title,
  label,
  placeholder = '',
  initialValue = '',
  confirmLabel = 'Save',
  onSubmit,
  onCancel,
}: ModalInputDialogProps) {
  const [value, setValue] = useState(initialValue);

  useEffect(() => {
    if (open) setValue(initialValue);
  }, [open, initialValue]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = value.trim();
    if (!trimmed) return;
    onSubmit(trimmed);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-xs"
      onClick={onCancel}
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md rounded-[26px] border border-black/[0.07] bg-white p-6 shadow-[0_20px_60px_rgba(0,0,0,0.16)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h3 className="text-base font-semibold tracking-tight text-[#111111]">{title}</h3>
          <button
            type="button"
            onClick={onCancel}
            className="rounded-full p-1.5 text-zinc-400 transition hover:bg-zinc-100 hover:text-[#111111]"
          >
            <X className="h-4 w-4" strokeWidth={1.7} />
          </button>
        </div>

        <label className="mt-4 block text-xs font-medium text-zinc-600">{label}</label>
        <input
          autoFocus
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder={placeholder}
          className="mt-2 w-full rounded-2xl border border-black/10 bg-[#F7F8FA] px-3.5 py-2.5 text-sm text-[#111111] placeholder:text-zinc-400 focus:border-[#111111] focus:bg-white focus:outline-none"
        />

        <div className="mt-6 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-full border border-black/12 bg-white px-4 py-2 text-sm font-medium text-[#111111] transition hover:bg-zinc-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={!value.trim()}
            className="rounded-full bg-[#111111] px-5 py-2 text-sm font-medium text-white transition hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {confirmLabel}
          </button>
        </div>
      </form>
    </div>
  );
}
