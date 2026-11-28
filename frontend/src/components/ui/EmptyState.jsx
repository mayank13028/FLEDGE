/**
 * EmptyState — zero-results or first-use placeholder.
 * Props: icon (node), title, description, action (node).
 */
import { clsx } from "clsx";

export function EmptyState({ icon, title, description, action, className }) {
  return (
    <div
      className={clsx(
        "flex flex-col items-center justify-center gap-4 py-16 px-6 text-center",
        className
      )}
      role="status"
    >
      {icon && (
        <div className="text-border" aria-hidden="true">
          {icon}
        </div>
      )}
      <div className="flex flex-col gap-1 max-w-xs">
        <p className="text-sm font-medium text-text">{title}</p>
        {description && (
          <p className="text-sm text-text-muted">{description}</p>
        )}
      </div>
      {action && <div>{action}</div>}
    </div>
  );
}
