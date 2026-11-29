/**
 * Modal — focus-trapped, keyboard-operable dialog.
 * Props: open, onClose, title, description?, children, footer?
 * Keyboard: Escape closes. Focus trapped inside.
 */
import { useEffect, useEffectEvent, useRef } from "react";
import { clsx } from "clsx";
import { X } from "lucide-react";

const FOCUSABLE =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function Modal({ open, onClose, title, description, children, footer, className, initialFocusRef = null }) {
  const dialogRef = useRef(null);
  const previousFocus = useRef(null);

  const closeOnEscape = useEffectEvent(() => onClose());

  // Lock focus inside modal
  useEffect(() => {
    if (!open) return;
    previousFocus.current = document.activeElement;
    const dialog = dialogRef.current;
    if (!dialog) return;

    function getFocusable() {
      return [...dialog.querySelectorAll(FOCUSABLE)].filter(
        (el) => el.offsetParent !== null || el === document.activeElement
      );
    }

    function trap(e) {
      if (e.key !== "Tab") return;
      const focusable = getFocusable();
      if (focusable.length === 0) {
        e.preventDefault();
        return;
      }
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (!dialog.contains(document.activeElement)) {
        e.preventDefault();
        first?.focus();
        return;
      }
      if (e.shiftKey) {
        if (document.activeElement === first) { e.preventDefault(); last?.focus(); }
      } else {
        if (document.activeElement === last) { e.preventDefault(); first?.focus(); }
      }
    }

    function escClose(e) {
      if (e.key === "Escape") closeOnEscape();
    }

    document.addEventListener("keydown", trap);
    document.addEventListener("keydown", escClose);
    (initialFocusRef?.current ?? getFocusable()[0])?.focus();

    return () => {
      document.removeEventListener("keydown", trap);
      document.removeEventListener("keydown", escClose);
      previousFocus.current?.focus();
    };
  }, [open, initialFocusRef]);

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
        className="absolute inset-0 bg-ink/50"
        aria-hidden="true"
        onClick={onClose}
      />
      {/* Panel */}
      <div
        ref={dialogRef}
        className={clsx(
          "relative z-10 w-full max-w-lg rounded-xl bg-surface shadow-lg border border-border flex flex-col max-h-[90dvh]",
          className
        )}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 px-6 pt-6 pb-4 border-b border-border">
          <div>
            <h2 id="modal-title" className="text-base font-semibold text-text">{title}</h2>
            {description && (
              <p id="modal-desc" className="mt-1 text-sm text-text-muted">{description}</p>
            )}
          </div>
          <button
            onClick={onClose}
            className="shrink-0 rounded min-h-[44px] min-w-[44px] flex items-center justify-center text-text-muted hover:text-text focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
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
