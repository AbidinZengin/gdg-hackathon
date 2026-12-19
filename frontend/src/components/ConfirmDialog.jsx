import React, { useEffect, useState } from "react";

// Kalıcı silme onayı. onConfirm bitene kadar açık kalır.
export default function ConfirmDialog({ title, text, onConfirm, onClose }) {
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && !busy && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [busy, onClose]);

  return (
    <div className="panel-in fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
      <div
        role="alertdialog"
        aria-modal="true"
        aria-label={title}
        className="pop-in panel max-w-sm w-full rounded-[28px] p-6"
      >
        <h3 className="font-medium text-2xl leading-tight break-words">{title}</h3>
        <p className="mt-3 text-sm leading-relaxed text-ink-soft break-words">{text}</p>
        <div className="mt-6 flex justify-end gap-2">
          <button
            onClick={onClose}
            disabled={busy}
            autoFocus
            className="h-11 px-4 rounded-full text-sm text-ink-soft hover:text-ink hover:bg-hover"
          >
            Cancel
          </button>
          <button
            onClick={async () => {
              setBusy(true);
              await onConfirm();
              onClose();
            }}
            disabled={busy}
            className="h-11 px-5 rounded-full text-sm font-semibold border border-danger text-danger hover:bg-hover disabled:opacity-60"
          >
            {busy ? "Deleting..." : "Delete permanently"}
          </button>
        </div>
      </div>
    </div>
  );
}
