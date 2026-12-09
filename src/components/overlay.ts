import { createContext, useEffect, useRef, useState, type RefObject } from "react";

/**
 * True inside a `Modal`. Popovers and menus opened there render inline instead of
 * portalling to <body>, so the dialog's Tab trap and backdrop treat them as part of it.
 */
export const OverlayInlineContext = createContext(false);

/** A viewport position (clientX / clientY) an overlay can hang from instead of an element. */
export interface OverlayPoint {
  x: number;
  y: number;
}

/** Marks overlay panels, so scroll inside one does not dismiss it. */
export const OVERLAY_ATTR = "data-overlay";

/** The `getBoundingClientRect` shape Radix wants for a virtual anchor. */
export const pointRect = ({ x, y }: OverlayPoint) =>
  ({ x, y, left: x, top: y, right: x, bottom: y, width: 0, height: 0, toJSON: () => ({}) }) as DOMRect;

/**
 * Focus return shared by Popover and Menu: whatever had focus when the overlay opened
 * gets it back on close (trigger, menu row, date select…), unless the user clicked
 * elsewhere or focus already moved into something real (another overlay, a dialog).
 */
export const useFocusReturn = () => {
  const opener = useRef<Element | null>(null);
  const interactedOutside = useRef(false);
  return {
    opener,
    interactedOutside,
    onInteractOutside: () => {
      interactedOutside.current = true;
    },
    onCloseAutoFocus: (event: Event) => {
      event.preventDefault();
      if (interactedOutside.current) {
        return;
      }
      const active = document.activeElement;
      if (active && active !== document.body) {
        return;
      }
      const target = opener.current;
      if (target instanceof HTMLElement && target !== document.body && target.isConnected) {
        target.focus({ preventScroll: true });
      }
    }
  };
};

/**
 * Rendered as the first child of an overlay's content, which only mounts while open:
 * records the focused element before Radix moves focus into the panel.
 */
export const CaptureOpener = ({
  opener,
  interactedOutside
}: {
  opener: RefObject<Element | null>;
  interactedOutside: RefObject<boolean>;
}) => {
  useState(() => {
    opener.current = document.activeElement;
    interactedOutside.current = false;
    return null;
  });
  return null;
};

/**
 * Pointer-anchored overlays do not follow the page, so they close when anything outside
 * them scrolls or the window resizes (the old context menu and copy popover behaviour).
 */
export const useDismissOnScroll = (active: boolean, close: () => void) => {
  const latest = useRef(close);
  useEffect(() => {
    latest.current = close;
  });
  useEffect(() => {
    if (!active) {
      return undefined;
    }
    const onScroll = (event: Event) => {
      if (event.target instanceof Element && event.target.closest(`[${OVERLAY_ATTR}]`)) {
        return;
      }
      latest.current();
    };
    const onResize = () => latest.current();
    window.addEventListener("scroll", onScroll, true);
    window.addEventListener("resize", onResize);
    return () => {
      window.removeEventListener("scroll", onScroll, true);
      window.removeEventListener("resize", onResize);
    };
  }, [active]);
};
