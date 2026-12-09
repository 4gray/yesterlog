import { useEffect, useRef, useState, type ReactNode } from "react";
import { OverlayInlineContext } from "./overlay";

const FOCUSABLE =
  'a[href]:not([tabindex="-1"]), button:not([disabled]):not([tabindex="-1"]), input:not([disabled]):not([tabindex="-1"]), textarea:not([disabled]):not([tabindex="-1"]), select:not([disabled]):not([tabindex="-1"]), [tabindex]:not([tabindex="-1"])';

export interface ModalProps {
  /** Accessible dialog name (aria-label). */
  label: string;
  onClose: () => void;
  /** Extra class(es) on .modal-panel, e.g. "add-time-modal-panel". */
  panelClassName?: string;
  /** Extra class(es) on .modal-overlay, e.g. "is-drawer" for a right-docked panel. */
  overlayClassName?: string;
  /** Set false when the consumer owns the Escape key (e.g. nested pickers). */
  closeOnEscape?: boolean;
  /** ⌘/Ctrl+Enter handler; fires only while this is the topmost dialog. */
  onSubmitShortcut?: () => void;
  children: ReactNode;
}

// Open Modal panels, oldest first. Only the last one owns keyboard handling,
// so Escape / Tab / ⌘Enter never reach a dialog stacked underneath.
const openPanels: HTMLElement[] = [];

/** True while any modal dialog is open (this shell or a hand-rolled aria-modal one). */
export const isModalOpen = () => document.querySelector('[aria-modal="true"]') !== null;

/**
 * The one dialog shell: renders the .modal-overlay / .modal-backdrop /
 * .modal-panel convention (position: fixed, so it renders in place), closes
 * on Escape and backdrop click, traps Tab focus inside the panel and
 * restores focus on unmount. When dialogs stack, only the topmost handles keys.
 * Popovers and menus inside render inline (OverlayInlineContext) so the Tab trap
 * and backdrop count them as part of the dialog.
 */
export const Modal = ({ label, onClose, panelClassName, overlayClassName, closeOnEscape = true, onSubmitShortcut, children }: ModalProps) => {
  const panelRef = useRef<HTMLDivElement>(null);
  // Recorded during the first render: by the time effects run, an autoFocus field
  // inside the dialog has already taken focus and would be "restored" on close.
  const [opener] = useState(() => (typeof document === "undefined" ? null : document.activeElement));
  // Latest callbacks in a ref: parents pass inline closures, and re-running the
  // mount effect on every render would bounce focus to the opener and back.
  const latest = useRef({ onClose, closeOnEscape, onSubmitShortcut });
  useEffect(() => {
    latest.current = { onClose, closeOnEscape, onSubmitShortcut };
  });

  useEffect(() => {
    const panel = panelRef.current;
    if (!panel) {
      return undefined;
    }
    openPanels.push(panel);

    // Respect autoFocus inside the panel; otherwise focus the panel itself.
    if (!panel.contains(document.activeElement)) {
      const target = panel.querySelector<HTMLElement>("[autofocus]") ?? panel;
      target.focus({ preventScroll: true });
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (openPanels[openPanels.length - 1] !== panel) {
        return;
      }
      const { onClose: close, closeOnEscape: escapeCloses, onSubmitShortcut: submit } = latest.current;
      // A popover or menu inside the dialog already took this Escape (Radix calls
      // preventDefault when it dismisses), so it closes only that innermost layer.
      if (event.key === "Escape" && escapeCloses && !event.defaultPrevented) {
        event.stopPropagation();
        close();
        return;
      }
      if (event.key === "Enter" && (event.metaKey || event.ctrlKey) && submit) {
        event.preventDefault();
        submit();
        return;
      }
      if (event.key === "Tab") {
        const focusable = Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
          (el) => el.offsetParent !== null || el === document.activeElement
        );
        if (focusable.length === 0) {
          event.preventDefault();
          return;
        }
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        const active = document.activeElement;
        if (event.shiftKey && (active === first || !panel.contains(active))) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && (active === last || !panel.contains(active))) {
          event.preventDefault();
          first.focus();
        }
      }
    };

    // Window, not document: modal keys must fire no matter where focus sits.
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      openPanels.splice(openPanels.indexOf(panel), 1);
      if (opener instanceof HTMLElement && opener.isConnected) {
        opener.focus({ preventScroll: true });
      }
    };
  }, []);

  return (
    <div
      className={overlayClassName ? `modal-overlay ${overlayClassName}` : "modal-overlay"}
      role="dialog"
      aria-modal="true"
      aria-label={label}
    >
      <div className="modal-backdrop" onClick={onClose} />
      <div ref={panelRef} tabIndex={-1} className={panelClassName ? `modal-panel ${panelClassName}` : "modal-panel"}>
        <OverlayInlineContext value={true}>{children}</OverlayInlineContext>
      </div>
    </div>
  );
};
