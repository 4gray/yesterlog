import * as RadixPopover from "@radix-ui/react-popover";
import type { ReactNode } from "react";
import { OVERLAY_ATTR } from "./overlay";
import { PopoverAnchor } from "./Popover";

interface HoverCardProps {
  /** The hovered or focused element; the card shows while this is set. */
  anchor: HTMLElement | null;
  onClose: () => void;
  /** Lets the anchor point at the card with aria-describedby. */
  id?: string;
  className?: string;
  side?: "top" | "bottom" | "left" | "right";
  sideOffset?: number;
  children: ReactNode;
}

/**
 * Read-only detail card for something under the pointer or keyboard focus (Radix Popover
 * underneath). The parent opens it on mouseenter / focus and clears `anchor` on
 * mouseleave / blur; the card never takes focus, ignores the pointer and adds only Escape
 * to close it. It follows the anchor when a list scrolls (keyboard focus scrolls rows into
 * view), hides while the anchor is scrolled out of sight, flips below it when there is no
 * room above and stays inside the window.
 */
export const HoverCard = ({ anchor, onClose, id, className, side = "top", sideOffset = 9, children }: HoverCardProps) => {
  return (
    <RadixPopover.Root open={anchor !== null} onOpenChange={(open) => !open && onClose()} modal={false}>
      {anchor && <PopoverAnchor element={anchor} />}
      {anchor && (
        <RadixPopover.Portal>
          <RadixPopover.Content
            {...{ [OVERLAY_ATTR]: "" }}
            id={id}
            role="tooltip"
            className={className ? `hover-card ${className}` : "hover-card"}
            side={side}
            align="start"
            sideOffset={sideOffset}
            collisionPadding={10}
            hideWhenDetached
            onOpenAutoFocus={(event) => event.preventDefault()}
            onCloseAutoFocus={(event) => event.preventDefault()}
            // The parent closes on blur / mouseleave. Radix's own outside-focus dismissal
            // would fire after the next row already opened its card, and close that one.
            onInteractOutside={(event) => event.preventDefault()}
          >
            {children}
          </RadixPopover.Content>
        </RadixPopover.Portal>
      )}
    </RadixPopover.Root>
  );
};
