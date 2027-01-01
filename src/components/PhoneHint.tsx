import type { CSSProperties } from "react";
import { ChevronRight, Smartphone, X } from "lucide-react";
import { Button } from "./Button";
import { Tooltip } from "./Tooltip";

interface PhoneHintProps {
  collapsed: boolean;
  onOpen: () => void;
  onDismiss: () => void;
}

/** Sidebar hint about the phone app; on the icon-only rail it is a phone icon with a dot. */
export const PhoneHint = ({ collapsed, onOpen, onDismiss }: PhoneHintProps) =>
  collapsed ? (
    <Tooltip text="Log time from your phone" placement="right">
      <button type="button" className="nav-item phone-hint-rail" aria-label="Log time from your phone" onClick={onOpen}>
        <Smartphone size={16} />
        <i aria-hidden="true" />
      </button>
    </Tooltip>
  ) : (
    <section className="phone-hint" aria-label="Yesterlog for your phone">
      <div className="phone-hint-picture" aria-hidden="true">
        <div className="phone-hint-device">
          <b>Wednesday</b>
          <div>
            {[100, 100, 52, 0, 0].map((share, day) => (
              <i key={day} style={{ "--share": `${share}%` } as CSSProperties} />
            ))}
          </div>
          <span />
        </div>
      </div>
      <Button variant="icon" onClick={onDismiss} aria-label="Hide the phone hint">
        <X size={15} />
      </Button>
      <h2>Log time from your phone</h2>
      <p>Forgot something? Add it on the way home.</p>
      <button type="button" className="phone-hint-link" onClick={onOpen}>
        Set up
        <ChevronRight size={14} />
      </button>
    </section>
  );
