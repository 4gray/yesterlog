import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type FocusEvent,
  type MouseEvent,
  type ReactNode
} from "react";
import { HoverCard } from "./HoverCard";

/** What Jira adds to a preview once it has loaded. */
export interface TicketPreviewDetails {
  summary?: string;
  statusName?: string;
  description?: string;
}

export interface TicketPreviewContent {
  /** Jira key; without one the card shows only what is passed here. */
  issueKey?: string;
  title: string;
  /** Shown until Jira answers with the current one. */
  statusName?: string;
  /** Duration, shown at the end of the first line. */
  duration?: string;
  /** When it happened and what kind of entry it is. */
  meta?: string;
  /** Worklog comment, note text or the activity behind a suggestion. */
  note?: string;
  /** What a click does, for entries that are not logged yet. */
  hint?: string;
  side?: "left" | "right";
}

interface TicketPreviewApi {
  open: (anchor: HTMLElement, content: TicketPreviewContent, delayMs: number) => void;
  close: () => void;
}

const HOVER_DELAY_MS = 350;
const TicketPreviewContext = createContext<TicketPreviewApi | undefined>(undefined);

/** Handlers that open the preview card for an element on hover or keyboard focus. */
export const useTicketPreview = () => {
  const api = useContext(TicketPreviewContext);
  return useCallback(
    (content: TicketPreviewContent) =>
      api
        ? {
            onMouseEnter: (event: MouseEvent<HTMLElement>) => {
              // A button is held: something is being dragged across, not read.
              if (event.buttons === 0) api.open(event.currentTarget, content, HOVER_DELAY_MS);
            },
            onMouseLeave: api.close,
            onFocus: (event: FocusEvent<HTMLElement>) => {
              if (event.target.matches(":focus-visible")) api.open(event.currentTarget, content, 0);
            },
            onBlur: api.close,
            onPointerDownCapture: api.close
          }
        : {},
    [api]
  );
};

interface TicketPreviewProviderProps {
  /** Loads the Jira side of a preview; the card is complete without it. */
  loadDetails?: (issueKey: string) => Promise<TicketPreviewDetails | undefined>;
  children: ReactNode;
}

/** Owns the one preview card shared by every calendar block, suggestion and ticket row. */
export const TicketPreviewProvider = ({ loadDetails, children }: TicketPreviewProviderProps) => {
  const cardId = useId();
  const timer = useRef<number | undefined>(undefined);
  const [shown, setShown] = useState<{ anchor: HTMLElement; content: TicketPreviewContent }>();

  const close = useCallback(() => {
    window.clearTimeout(timer.current);
    setShown(undefined);
  }, []);
  const open = useCallback<TicketPreviewApi["open"]>((anchor, content, delayMs) => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      if (anchor.isConnected) setShown({ anchor, content });
    }, delayMs);
  }, []);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const anchor = shown?.anchor;
  useEffect(() => {
    if (!anchor) return;
    anchor.setAttribute("aria-describedby", cardId);
    // The entry can disappear under the pointer (logged, synced, view changed); no mouseleave comes then.
    const watch = window.setInterval(() => !anchor.isConnected && close(), 250);
    return () => {
      window.clearInterval(watch);
      anchor.removeAttribute("aria-describedby");
    };
  }, [anchor, cardId, close]);

  const api = useMemo(() => ({ open, close }), [open, close]);
  return (
    <TicketPreviewContext.Provider value={api}>
      {children}
      <HoverCard
        id={cardId}
        anchor={anchor ?? null}
        onClose={close}
        side={shown?.content.side ?? "right"}
        className="ticket-preview"
      >
        {shown && <PreviewBody key={shown.content.issueKey} content={shown.content} loadDetails={loadDetails} />}
      </HoverCard>
    </TicketPreviewContext.Provider>
  );
};

const PreviewBody = ({
  content,
  loadDetails
}: {
  content: TicketPreviewContent;
  loadDetails: TicketPreviewProviderProps["loadDetails"];
}) => {
  const { issueKey, title, statusName, duration, meta, note, hint } = content;
  const canLoad = Boolean(issueKey && loadDetails);
  const [details, setDetails] = useState<TicketPreviewDetails>();
  const [isLoading, setIsLoading] = useState(canLoad);

  useEffect(() => {
    if (!issueKey || !loadDetails) return;
    let cancelled = false;
    loadDetails(issueKey)
      .then((next) => !cancelled && setDetails(next))
      // The card already says what the entry is; the ticket text is a bonus.
      .catch(() => undefined)
      .finally(() => !cancelled && setIsLoading(false));
    return () => {
      cancelled = true;
    };
  }, [issueKey, loadDetails]);

  // A suggestion is titled after its commit; once Jira answers, the ticket's own name leads.
  const heading = details?.summary || title;
  const status = details?.statusName || statusName;
  const noteText = note?.trim();
  const titleLine = <div className="ticket-preview-title">{heading}</div>;
  return (
    <>
      <div className="ticket-preview-head">
        {issueKey ? <span className="ticket-preview-key">{issueKey}</span> : titleLine}
        {status && <span className="ticket-preview-status">{status}</span>}
        {duration && <span className="ticket-preview-duration">{duration}</span>}
      </div>
      {issueKey && titleLine}
      {meta && <div className="ticket-preview-meta">{meta}</div>}
      {heading !== title && <p className="ticket-preview-note">{title}</p>}
      {noteText && noteText !== heading && <p className="ticket-preview-note">{noteText}</p>}
      {isLoading ? (
        <div className="ticket-preview-loading" aria-hidden="true">
          <span />
          <span />
        </div>
      ) : (
        details?.description && <p className="ticket-preview-description">{details.description}</p>
      )}
      {hint && <div className="ticket-preview-hint">{hint}</div>}
    </>
  );
};
