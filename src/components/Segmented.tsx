import { useRef, type KeyboardEvent, type ReactNode } from "react";

export interface SegmentedOption<T extends string> {
  value: T;
  label: ReactNode;
  title?: string;
  disabled?: boolean;
}

export interface SegmentedProps<T extends string> {
  /** Accessible group name (aria-label). */
  label: string;
  value: T;
  options: readonly SegmentedOption<T>[];
  onChange: (value: T) => void;
  size?: "sm" | "md" | "lg";
  /** "accent" tints the active segment with --segmented-accent (blue unless overridden). */
  tone?: "neutral" | "accent";
  disabled?: boolean;
  className?: string;
}

const NEXT_KEYS: Record<string, 1 | -1> = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };

/**
 * The one single-choice toggle: a radiogroup of segments on a sunken track.
 * Tab reaches the selected segment; arrow keys move and select, like native radios.
 */
export const Segmented = <T extends string>({
  label,
  value,
  options,
  onChange,
  size = "md",
  tone = "neutral",
  disabled = false,
  className
}: SegmentedProps<T>) => {
  const buttonsRef = useRef<(HTMLButtonElement | null)[]>([]);
  const enabled = (option: SegmentedOption<T>) => !disabled && !option.disabled;
  const selectedIndex = options.findIndex((option) => option.value === value);
  const tabStop = selectedIndex >= 0 && enabled(options[selectedIndex]) ? selectedIndex : options.findIndex(enabled);

  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const step = NEXT_KEYS[event.key];
    if (!step) {
      return;
    }
    event.preventDefault();
    for (let offset = 1; offset < options.length; offset += 1) {
      const next = (index + step * offset + options.length) % options.length;
      if (enabled(options[next])) {
        buttonsRef.current[next]?.focus();
        onChange(options[next].value);
        return;
      }
    }
  };

  const classes = ["segmented", `is-${size}`, tone === "accent" ? "is-accent" : "", className ?? ""].filter(Boolean).join(" ");

  return (
    <div className={classes} role="radiogroup" aria-label={label} aria-disabled={disabled || undefined}>
      {options.map((option, index) => {
        const checked = option.value === value;
        return (
          <button
            key={option.value}
            ref={(node) => {
              buttonsRef.current[index] = node;
            }}
            type="button"
            role="radio"
            aria-checked={checked}
            className="segmented-option"
            tabIndex={index === tabStop ? 0 : -1}
            title={option.title}
            disabled={!enabled(option)}
            // Fires for the checked option too: some callers treat a click as an
            // explicit choice (e.g. pinning the theme that matches the system).
            onClick={() => onChange(option.value)}
            onKeyDown={(event) => onKeyDown(event, index)}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
};
