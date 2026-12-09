export interface SwitchProps {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  /** Accessible name; omit only when a wrapping <label> already names it. */
  label?: string;
  disabled?: boolean;
  className?: string;
}

/** The one on/off toggle: role="switch" with aria-checked, styled by .switch in primitives.css. */
export const Switch = ({ checked, onCheckedChange, label, disabled, className }: SwitchProps) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    aria-label={label}
    disabled={disabled}
    className={["switch", checked ? "on" : "", className ?? ""].filter(Boolean).join(" ")}
    onClick={() => onCheckedChange(!checked)}
  >
    <span />
  </button>
);
