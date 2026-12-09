import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import { useContext, useState, type ReactElement, type ReactNode } from "react";
import {
  CaptureOpener,
  OVERLAY_ATTR,
  OverlayInlineContext,
  useDismissOnScroll,
  useFocusReturn,
  type OverlayPoint
} from "./overlay";

export interface MenuItem {
  id: string;
  label: string;
  icon?: ReactNode;
  hint?: string;
  disabled?: boolean;
  onSelect: () => void;
}

interface MenuBaseProps {
  /** Accessible name of the menu. */
  label: string;
  items: MenuItem[];
  className?: string;
  align?: "start" | "center" | "end";
  /** Controlled open state; required for a pointer menu, optional with a trigger. */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}

type MenuProps = MenuBaseProps &
  (
    | { /** Button that toggles the menu (dropdown). */ trigger: ReactElement; point?: undefined }
    | { /** Pointer position for a right-click menu. */ point: OverlayPoint; trigger?: undefined }
  );

/**
 * The one action menu (Radix DropdownMenu underneath): opened from a trigger button or at
 * a pointer position. Arrows move and loop, typing jumps to an item, Enter/Space select,
 * Escape and outside clicks close only this layer, and focus returns to the opener.
 */
export const Menu = ({ label, items, className, align = "start", open, onOpenChange, trigger, point }: MenuProps) => {
  const inline = useContext(OverlayInlineContext);
  const focus = useFocusReturn();
  const [uncontrolledOpen, setUncontrolledOpen] = useState(false);
  const isOpen = open ?? uncontrolledOpen;
  const setOpen = (next: boolean) => {
    if (open === undefined) {
      setUncontrolledOpen(next);
    }
    onOpenChange?.(next);
  };
  useDismissOnScroll(Boolean(point) && isOpen, () => setOpen(false));

  const content = (
    <DropdownMenu.Content
      {...{ [OVERLAY_ATTR]: "" }}
      className={className ? `menu ${className}` : "menu"}
      aria-label={label}
      // `label` names the menu; Radix would otherwise point aria-labelledby at the
      // trigger, which wins over aria-label (and is an empty marker for pointer menus).
      aria-labelledby={undefined}
      side="bottom"
      align={point ? "start" : align}
      sideOffset={point ? 0 : 6}
      collisionPadding={8}
      loop
      onInteractOutside={focus.onInteractOutside}
      // A trigger menu lets Radix return focus to its trigger (the trigger blocks focus on
      // pointerdown, so it is never the recorded opener). A pointer menu has no real
      // trigger, so focus goes back to whatever was focused before it opened.
      onCloseAutoFocus={point ? focus.onCloseAutoFocus : undefined}
      onContextMenu={(event) => event.preventDefault()}
    >
      <CaptureOpener opener={focus.opener} interactedOutside={focus.interactedOutside} />
      {items.map((item) => (
        <DropdownMenu.Item key={item.id} className="menu-item" disabled={item.disabled} onSelect={item.onSelect}>
          {item.icon && (
            <span className="menu-icon" aria-hidden="true">
              {item.icon}
            </span>
          )}
          <span className="menu-label">{item.label}</span>
          {item.hint && <span className="menu-hint">{item.hint}</span>}
        </DropdownMenu.Item>
      ))}
    </DropdownMenu.Content>
  );

  return (
    <DropdownMenu.Root open={isOpen} onOpenChange={setOpen} modal={false}>
      <DropdownMenu.Trigger asChild>
        {point ? (
          <span className="menu-point-anchor" style={{ left: point.x, top: point.y }} aria-hidden="true" />
        ) : (
          trigger
        )}
      </DropdownMenu.Trigger>
      {inline ? content : <DropdownMenu.Portal>{content}</DropdownMenu.Portal>}
    </DropdownMenu.Root>
  );
};
