import * as RadixTooltip from "@radix-ui/react-tooltip";
import type { ReactElement } from "react";

export interface TooltipProps {
  text: string;
  /** Preferred bubble side; flips to the other side when there is no room. */
  placement?: "top" | "right";
  /** A single element that accepts a ref (button, Button, link…). */
  children: ReactElement;
  /** Delay before showing on hover (keyboard focus shows immediately). */
  delayMs?: number;
}

/**
 * Styled replacement for native title="" tooltips (Radix Tooltip underneath).
 * Shows after a hover delay or on keyboard focus, hides on pointer down, scroll and
 * Escape (only the tooltip, never the dialog under it), and is portaled so neither
 * overflow-hidden nor transformed ancestors clip or offset it. While shown, the
 * wrapped element is linked to the text with aria-describedby.
 * Don't combine with a title attribute on the child — one tooltip only.
 */
export const Tooltip = ({ text, placement = "top", children, delayMs = 350 }: TooltipProps) => (
  <RadixTooltip.Provider delayDuration={delayMs}>
    <RadixTooltip.Root disableHoverableContent>
      <RadixTooltip.Trigger asChild>{children}</RadixTooltip.Trigger>
      <RadixTooltip.Portal>
        <RadixTooltip.Content
          className="tooltip-bubble"
          side={placement}
          sideOffset={placement === "right" ? 10 : 8}
          collisionPadding={8}
        >
          {text}
        </RadixTooltip.Content>
      </RadixTooltip.Portal>
    </RadixTooltip.Root>
  </RadixTooltip.Provider>
);
