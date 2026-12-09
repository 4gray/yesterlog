import { useEffect } from "react";
import { isModalOpen } from "../components/Modal";
import { getVisibleNavViews, NO_HIDDEN_VIEWS, type AppView } from "../components/Sidebar";

interface UseViewShortcutsOptions {
  enabled: boolean;
  hiddenViews?: ReadonlySet<AppView>;
  onViewChange: (view: AppView) => void;
}

/**
 * ⌘1…⌘9 (Ctrl on non-mac) jump to the sidebar views in their visible order,
 * matching the numbering shown in the command palette's "Go to" entries.
 */
export const useViewShortcuts = ({ enabled, hiddenViews = NO_HIDDEN_VIEWS, onViewChange }: UseViewShortcutsOptions) => {
  useEffect(() => {
    if (!enabled) {
      return undefined;
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || (!event.metaKey && !event.ctrlKey) || event.shiftKey || event.altKey) {
        return;
      }
      // Switching views unmounts the view behind an open dialog and drops its draft.
      if (isModalOpen()) {
        return;
      }
      const digit = Number(event.key);
      if (!Number.isInteger(digit) || digit < 1 || digit > 9) {
        return;
      }
      const target = getVisibleNavViews(hiddenViews)[digit - 1];
      if (!target) {
        return;
      }
      event.preventDefault();
      onViewChange(target.id);
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [enabled, hiddenViews, onViewChange]);
};
