/**
 * Modal — focus-trapped, keyboard-operable dialog.
 * Props: open, onClose, title, description?, children, footer?
 * Keyboard: Escape closes. Focus trapped inside.
 */
import { useEffect, useRef } from "react";
import { clsx } from "clsx";
import { X } from "lucide-react";

const FOCUSABLE =
  'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])';

export function Modal({ open, onClose, title, description, children, footer, className }) {
  const dialogRef = useRef(null);
  const previousFocus = useRef(null);

  // Lock focus inside modal
  useEffect(() => {
    if (!open) return;
    previousFocus.current = document.activeElement;
    const dialog = dialogRef.current;
    if (!dialog) return;

    const focusable = [...dialog.querySelectorAll(FOCUSABLE)];
    const first = focusable[0];
    const last = focusable[focusable.length - 1];

    function trap(e) {
      if (e.key !== "Tab") return;
      if (focusable.length === 0) { e.preventDefault(); return; }
      if (e.shiftKey) {
        if (document.activeElement === first) { e.preventDefault(); last?.focus(); }
      } else {
        if (document.activeElement === last) { e.preventDefault(); first?.focus(); }
      }
    }

    function escClose(e) {
      if (e.key === "Escape") onClose();
    }

    dialog.addEventListener("keydown", trap);
    dialog.addEventListener("keydown", escClose);
    // Move focus into dialog
    requestAnimationFrame(() => first?.focus());

    return () => {
      dialog.removeEventListener("keydown", trap);
      dialog.removeEventListener("keydown", escClose);
      previousFocus.current?.focus();
    };
  }, [open, onClose]);

  // Prevent scroll on body
  useEffect(() => {
    if (open) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => { document.body.style.overflow = ""; };
  }, [open]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[1000] flex items-center justify-center p-4"
      aria-modal="true"
      role="dialog"
      aria-labelledby="modal-title"
      aria-describedby={description ? "modal-desc" : undefined}
    >
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-[rgba(18,53,78,0.45)]"
        aria-hidden="true"
        onClick={onClose}
      />
      {/* Panel */}
      <div
        ref={dialogRef}
        className={clsx(
          "relative z-10 w-full max-w-lg rounded-xl bg-surface shadow-[0_8px_32px_0_rgba(18,53,78,0.18)] border border-border flex flex-col max-h-[90dvh]",
          className
        )}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 px-6 pt-6 pb-4 border-b border-border">
          <div>
            <h2 id="modal-title" className="text-base font-semibold text-text">{title}</h2>
            {description && (
              <p id="modal-desc" className="mt-1 text-sm text-pending">{description}</p>
            )}
          </div>
          <button
            onClick={onClose}
            className="shrink-0 rounded p-1 text-pending hover:text-text focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            aria-label="Close dialog"
          >
            <X size={18} />
          </button>
        </div>
        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5">
          {children}
        </div>
        {/* Footer */}
        {footer && (
          <div className="flex justify-end gap-3 px-6 py-4 border-t border-border">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}
