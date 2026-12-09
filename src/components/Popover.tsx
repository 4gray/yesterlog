import * as RadixPopover from "@radix-ui/react-popover";
import { useContext, useMemo, type ReactElement, type ReactNode } from "react";
import {
  CaptureOpener,
  OVERLAY_ATTR,
  OverlayInlineContext,
  pointRect,
  useDismissOnScroll,
  useFocusReturn,
  type OverlayPoint
} from "./overlay";

interface PopoverProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Close when anything outside scrolls or the window resizes (pointer-anchored panels). */
  dismissOnScroll?: boolean;
  children: ReactNode;
}

/**
 * The one non-modal floating panel (Radix Popover underneath). Always controlled.
 * Escape and outside clicks close only the topmost layer, focus goes back to whatever
 * opened it, and inside a `Modal` the panel renders inline so the dialog's focus trap holds.
 *
 *   <Popover open={open} onOpenChange={setOpen}>
 *     <PopoverTrigger><button>…</button></PopoverTrigger>
 *     <PopoverContent label="…">…</PopoverContent>
 *   </Popover>
 */
export const Popover = ({ open, onOpenChange, dismissOnScroll = false, children }: PopoverProps) => {
  useDismissOnScroll(open && dismissOnScroll, () => onOpenChange(false));
  return (
    <RadixPopover.Root open={open} onOpenChange={onOpenChange} modal={false}>
      {children}
    </RadixPopover.Root>
  );
};

/** Toggles the popover and sets aria-expanded / aria-controls on its single child. */
export const PopoverTrigger = ({ children }: { children: ReactElement }) => (
  <RadixPopover.Trigger asChild>{children}</RadixPopover.Trigger>
);

type PopoverAnchorProps =
  | { children: ReactElement; point?: undefined; element?: undefined }
  | { point: OverlayPoint; children?: undefined; element?: undefined }
  | { element: HTMLElement; children?: undefined; point?: undefined };

/**
 * What the panel is positioned against when that is not the trigger: a wrapping element
 * (children), an element rendered elsewhere (`element`) or a pointer position (`point`).
 */
export const PopoverAnchor = ({ children, point, element }: PopoverAnchorProps) => {
  const x = point?.x;
  const y = point?.y;
  const virtualRef = useMemo(
    () => ({
      current: {
        getBoundingClientRect: () => (element ? element.getBoundingClientRect() : pointRect({ x: x ?? 0, y: y ?? 0 }))
      }
    }),
    [element, x, y]
  );
  if (children) {
    return <RadixPopover.Anchor asChild>{children}</RadixPopover.Anchor>;
  }
  return <RadixPopover.Anchor virtualRef={virtualRef} />;
};

export interface PopoverContentProps extends Omit<RadixPopover.PopoverContentProps, "asChild"> {
  /** Accessible name of the panel (role="dialog"). */
  label?: string;
}

export const PopoverContent = ({
  label,
  className,
  children,
  side = "bottom",
  align = "start",
  sideOffset = 6,
  collisionPadding = 8,
  onCloseAutoFocus,
  onInteractOutside,
  ...rest
}: PopoverContentProps) => {
  const inline = useContext(OverlayInlineContext);
  const focus = useFocusReturn();
  const content = (
    <RadixPopover.Content
      {...rest}
      {...{ [OVERLAY_ATTR]: "" }}
      aria-label={label}
      className={className ? `popover ${className}` : "popover"}
      side={side}
      align={align}
      sideOffset={sideOffset}
      collisionPadding={collisionPadding}
      onInteractOutside={(event) => {
        onInteractOutside?.(event);
        focus.onInteractOutside();
      }}
      onCloseAutoFocus={(event) => {
        onCloseAutoFocus?.(event);
        if (!event.defaultPrevented) {
          focus.onCloseAutoFocus(event);
        }
      }}
    >
      <CaptureOpener opener={focus.opener} interactedOutside={focus.interactedOutside} />
      {children}
    </RadixPopover.Content>
  );
  return inline ? content : <RadixPopover.Portal>{content}</RadixPopover.Portal>;
};
