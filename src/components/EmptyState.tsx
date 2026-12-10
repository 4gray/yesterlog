import type { ReactNode } from "react";

export interface EmptyStateProps {
  /** Optional lucide icon element, rendered dimmed above the title (beside it when compact). */
  icon?: ReactNode;
  title: ReactNode;
  /** One short sentence: what this means or how to populate it. */
  hint?: ReactNode;
  /** Optional action, typically a <Button>. */
  action?: ReactNode;
  /** One left-aligned line for lists and side panels instead of the centred block. */
  compact?: boolean;
  /** Dashed outline: marks an empty slot inside a panel or dialog. */
  framed?: boolean;
  /** "error" colours the title for a failed load shown in place of the content. */
  tone?: "error";
  className?: string;
}

/**
 * The one empty state: icon + title + hint + optional action. Centred block by
 * default; `compact` is the inline line used inside lists, rails and panels.
 */
export const EmptyState = ({ icon, title, hint, action, compact, framed, tone, className }: EmptyStateProps) => {
  const classes = ["empty-state", compact ? "is-compact" : "", framed ? "is-framed" : "", tone === "error" ? "is-error" : "", className ?? ""]
    .filter(Boolean)
    .join(" ");
  return (
    <div className={classes} role={tone === "error" ? "alert" : undefined}>
      {icon ? <div className="empty-state-icon">{icon}</div> : null}
      <p className="empty-state-title">{title}</p>
      {hint ? <p className="empty-state-hint">{hint}</p> : null}
      {action ? <div className="empty-state-action">{action}</div> : null}
    </div>
  );
};
