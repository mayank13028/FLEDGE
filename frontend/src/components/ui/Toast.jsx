/**
 * Toast — transient notification.
 * Usage: use the ToastProvider at app root; call useToast() to push toasts.
 * variant: "default" | "success" | "error"
 */
import { createContext, useCallback, useContext, useReducer } from "react";
import { clsx } from "clsx";
import { X } from "lucide-react";

const ToastContext = createContext(null);

const ICON = {
  success: (
    <svg viewBox="0 0 20 20" fill="currentColor" className="h-4 w-4 shrink-0 text-success-text" aria-hidden="true">
      <path fillRule="evenodd" d="M16.704 4.153a.75.75 0 01.143 1.052l-8 10.5a.75.75 0 01-1.127.075l-4.5-4.5a.75.75 0 011.06-1.06l3.894 3.893 7.48-9.817a.75.75 0 011.05-.143z" clipRule="evenodd" />
    </svg>
  ),
  error: (
    <svg viewBox="0 0 20 20" fill="currentColor" className="h-4 w-4 shrink-0 text-risk-text" aria-hidden="true">
      <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-8-5a.75.75 0 01.75.75v4.5a.75.75 0 01-1.5 0v-4.5A.75.75 0 0110 5zm0 10a1 1 0 100-2 1 1 0 000 2z" clipRule="evenodd" />
    </svg>
  ),
};

function reducer(state, action) {
  switch (action.type) {
    case "ADD":
      return [...state, action.toast];
    case "REMOVE":
      return state.filter((t) => t.id !== action.id);
    default:
      return state;
  }
}

let _nextId = 1;

export function ToastProvider({ children }) {
  const [toasts, dispatch] = useReducer(reducer, []);

  const push = useCallback((msg, variant = "default", duration = 4000) => {
    const id = _nextId++;
    dispatch({ type: "ADD", toast: { id, msg, variant } });
    setTimeout(() => dispatch({ type: "REMOVE", id }), duration);
  }, []);

  const dismiss = useCallback((id) => dispatch({ type: "REMOVE", id }), []);

  return (
    <ToastContext.Provider value={push}>
      {children}
      {/* Toast region */}
      <div
        aria-live="polite"
        aria-atomic="false"
        className="fixed bottom-4 right-4 z-[9999] flex flex-col gap-2 pointer-events-none"
      >
        {toasts.map((t) => (
          <div
            key={t.id}
            role={t.variant === "error" ? "alert" : "status"}
            className={clsx(
              "pointer-events-auto flex items-start gap-3 rounded-lg border bg-surface px-4 py-3 shadow-md max-w-sm text-sm text-text",
              "animate-[toast-in_0.18s_cubic-bezier(0.16,1,0.3,1)_both]",
              t.variant === "success" && "border-success-text bg-success-tint text-success-text",
              t.variant === "error"   && "border-risk-text bg-risk-tint text-risk-text",
              t.variant === "default" && "border-border",
            )}
          >
            {ICON[t.variant] ?? null}
            <span className="flex-1 leading-snug">{t.msg}</span>
            <button
              onClick={() => dismiss(t.id)}
              className="shrink-0 text-text-muted hover:text-text focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary rounded min-h-[24px] min-w-[24px] flex items-center justify-center"
              aria-label="Dismiss notification"
            >
              <X size={16} />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used inside ToastProvider");
  return ctx;
}
