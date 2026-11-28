import { Dialog } from "./Dialog.jsx";

export function Confirm({ title, children, onConfirm, onClose, busy = false }) {
  return (
    <Dialog title={title} onClose={() => !busy && onClose()}>
      <p>{children}</p>
      <div className="actions">
        <button className="button danger" disabled={busy} onClick={onConfirm}>
          {busy ? "Working…" : "Confirm"}
        </button>
        <button className="button secondary" disabled={busy} onClick={onClose}>
          Keep it
        </button>
      </div>
    </Dialog>
  );
}
