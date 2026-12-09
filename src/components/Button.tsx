import { forwardRef, type ButtonHTMLAttributes } from "react";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "icon";
export type ButtonSize = "sm" | "md" | "lg";
export type ButtonTone = "accent" | "ai" | "purple" | "amber" | "danger";

const VARIANT_CLASS: Record<ButtonVariant, string> = {
  primary: "primary-button",
  secondary: "secondary-button",
  ghost: "ghost-button",
  icon: "icon-button"
};

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  /** Height step: sm 30px, md 38px (header controls), lg 48px. Icon buttons use --icon-btn-*. */
  size?: ButtonSize;
  /** Recolors a primary fill, or tints a secondary/icon outline. */
  tone?: ButtonTone;
}

/**
 * The one button. Renders the canonical classes from styles/primitives.css;
 * defaults to type="button" so it never submits a form by accident.
 * A className passed in should only position the button (flex, width,
 * margins), not restyle it.
 */
export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ variant = "secondary", size = "md", tone, className, type = "button", ...rest }, ref) => {
    const classes = [VARIANT_CLASS[variant]];
    if (size !== "md") classes.push(`is-${size}`);
    if (tone) classes.push("is-toned", `tone-${tone}`);
    if (className) classes.push(className);
    return <button ref={ref} type={type} className={classes.join(" ")} {...rest} />;
  }
);

Button.displayName = "Button";
