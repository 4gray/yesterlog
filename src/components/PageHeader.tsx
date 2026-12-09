import type { ReactNode } from "react";

/**
 * The one header every secondary view uses (Reports tabs, Review, Reconstruct,
 * Tickets), so moving between them never changes the page's shape: a mono
 * eyebrow (where you are), one figure line of the same size everywhere, an
 * optional details row, and controls on the right. `children` render as a
 * full-width row underneath, e.g. Tickets' filters.
 *
 * The calendar views (Today / Week / Month) keep their hero header with the
 * progress ring, where the number is the answer.
 */
export const PageHeader = ({
  eyebrow,
  figure,
  unit,
  accent,
  caption,
  details,
  controls,
  className,
  children
}: {
  eyebrow: ReactNode;
  figure: ReactNode;
  unit?: ReactNode;
  /** Colour token for the figure, e.g. "var(--purple)". Defaults to bright. */
  accent?: string;
  caption?: ReactNode;
  /** Optional second row under the figure (Summary's billable split and categories). */
  details?: ReactNode;
  controls?: ReactNode;
  className?: string;
  children?: ReactNode;
}) => (
  <header className={className ? `page-header ${className}` : "page-header"}>
    <div className="page-header-row">
      <div className="page-heading">
        <div className="eyebrow">{eyebrow}</div>
        <div className="page-figure-row">
          <span className="page-figure" style={accent ? { color: accent } : undefined}>
            {figure}
            {unit ? <span className="unit"> {unit}</span> : null}
          </span>
          {caption ? <span className="page-caption">{caption}</span> : null}
        </div>
        {details ? <div className="page-details">{details}</div> : null}
      </div>
      {controls ? <div className="page-actions">{controls}</div> : null}
    </div>
    {children}
  </header>
);
