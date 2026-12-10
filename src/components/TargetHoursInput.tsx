import { useEffect, useState } from "react";

type TargetHoursInputProps = {
  value: number;
  onChange: (hours: number) => void;
};

const isValidTarget = (hours: number) => Number.isFinite(hours) && hours > 0;

/**
 * Keeps the typed text locally so clearing the field leaves it empty instead
 * of snapping to 0. Only positive numbers reach the settings draft; an empty
 * or invalid entry reverts to the last saved target on blur.
 */
export const TargetHoursInput = ({ value, onChange }: TargetHoursInputProps) => {
  const [text, setText] = useState(String(value));

  useEffect(() => {
    setText((current) => (Number(current) === value ? current : String(value)));
  }, [value]);

  return (
    <input
      type="number"
      min="1"
      max="80"
      step="0.5"
      value={text}
      onChange={(event) => {
        const next = event.target.value;
        setText(next);
        const hours = Number(next);
        if (next.trim() !== "" && isValidTarget(hours)) onChange(hours);
      }}
      onBlur={() => {
        const hours = Number(text);
        if (text.trim() === "" || !isValidTarget(hours)) setText(String(value));
      }}
    />
  );
};
