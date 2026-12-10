// @vitest-environment jsdom
import { act, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TargetHoursInput } from "./TargetHoursInput";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement;
let root: Root;

const input = () => container.querySelector<HTMLInputElement>("input")!;

const type = (value: string) => {
  act(() => {
    Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value")?.set?.call(input(), value);
    input().dispatchEvent(new Event("input", { bubbles: true }));
  });
};

const blur = () => {
  act(() => {
    input().dispatchEvent(new FocusEvent("focusout", { bubbles: true }));
  });
};

function Harness({ onChange }: { onChange: (hours: number) => void }) {
  const [value, setValue] = useState(40);
  return (
    <TargetHoursInput
      value={value}
      onChange={(hours) => {
        setValue(hours);
        onChange(hours);
      }}
    />
  );
}

const renderHarness = (onChange = vi.fn()) => {
  act(() => {
    root.render(<Harness onChange={onChange} />);
  });
  return onChange;
};

describe("TargetHoursInput", () => {
  beforeEach(() => {
    container = document.createElement("div");
    document.body.append(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
  });

  it("stays empty while cleared instead of showing 0", () => {
    const onChange = renderHarness();

    type("");

    expect(input().value).toBe("");
    expect(onChange).not.toHaveBeenCalled();
  });

  it("lets the user clear the field and type a new target", () => {
    const onChange = renderHarness();

    type("");
    type("3");
    type("32");

    expect(input().value).toBe("32");
    expect(onChange).toHaveBeenLastCalledWith(32);
    expect(onChange).not.toHaveBeenCalledWith(0);
  });

  it("does not save zero and restores the last target on blur", () => {
    const onChange = renderHarness();

    type("0");
    expect(onChange).not.toHaveBeenCalled();
    blur();

    expect(input().value).toBe("40");
  });

  it("restores the last target when left empty", () => {
    renderHarness();

    type("");
    blur();

    expect(input().value).toBe("40");
  });
});
