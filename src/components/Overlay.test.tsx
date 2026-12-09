// @vitest-environment jsdom
import { act, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Menu } from "./Menu";
import { Modal } from "./Modal";
import { Popover, PopoverAnchor, PopoverContent, PopoverTrigger } from "./Popover";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

/** Escape as the browser sends it: to the focused element, bubbling up to window. */
const pressEscape = () => {
  act(() => {
    (document.activeElement ?? document.body).dispatchEvent(
      new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true })
    );
  });
};

/** Radix defers focus return and outside-click wiring by one task. */
const flush = () => act(() => new Promise((resolve) => setTimeout(resolve, 0)));

const byText = (text: string) =>
  Array.from(document.body.querySelectorAll<HTMLElement>("button")).find((el) => el.textContent === text)!;

const DialogWithPopover = ({ onCloseDialog }: { onCloseDialog: () => void }) => {
  const [open, setOpen] = useState(false);
  return (
    <Modal label="Outer dialog" onClose={onCloseDialog}>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger>
          <button type="button">Pick</button>
        </PopoverTrigger>
        <PopoverContent label="Inner picker">
          <button type="button">Option</button>
        </PopoverContent>
      </Popover>
    </Modal>
  );
};

describe("overlay layering", () => {
  it("closes only the innermost layer on Escape and returns focus to the trigger", async () => {
    const onCloseDialog = vi.fn();
    act(() => root.render(<DialogWithPopover onCloseDialog={onCloseDialog} />));
    const trigger = byText("Pick");
    act(() => {
      trigger.focus();
      trigger.click();
    });
    await flush();
    const picker = document.querySelector('[role="dialog"][aria-label="Inner picker"]');
    expect(picker).not.toBeNull();
    // Inside a Modal the panel renders inline, so the dialog's Tab trap covers it.
    expect(document.querySelector(".modal-panel")?.contains(picker)).toBe(true);
    expect(document.activeElement).toBe(byText("Option"));

    pressEscape();
    await flush();
    expect(document.querySelector('[aria-label="Inner picker"]')).toBeNull();
    expect(onCloseDialog).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(trigger);

    pressEscape();
    expect(onCloseDialog).toHaveBeenCalledTimes(1);
  });

  it("returns focus to the element that opened a pointer-anchored popover", async () => {
    const Harness = () => {
      const [open, setOpen] = useState(false);
      return (
        <>
          <button type="button" onClick={() => setOpen(true)}>
            Copy
          </button>
          <Popover open={open} onOpenChange={setOpen} dismissOnScroll>
            <PopoverAnchor point={{ x: 40, y: 40 }} />
            <PopoverContent label="Days">
              <button type="button">Tue</button>
            </PopoverContent>
          </Popover>
        </>
      );
    };
    act(() => root.render(<Harness />));
    const opener = byText("Copy");
    act(() => {
      opener.focus();
      opener.click();
    });
    await flush();
    expect(document.activeElement).toBe(byText("Tue"));
    // Rendered outside a Modal, the panel portals to <body>.
    expect(container.contains(document.querySelector('[aria-label="Days"]'))).toBe(false);

    pressEscape();
    await flush();
    expect(document.querySelector('[aria-label="Days"]')).toBeNull();
    expect(document.activeElement).toBe(opener);
  });

  it("closes a pointer-anchored popover when the page scrolls", async () => {
    const onOpenChange = vi.fn();
    act(() =>
      root.render(
        <Popover open onOpenChange={onOpenChange} dismissOnScroll>
          <PopoverAnchor point={{ x: 0, y: 0 }} />
          <PopoverContent label="Days">
            <button type="button">Tue</button>
          </PopoverContent>
        </Popover>
      )
    );
    await flush();
    act(() => {
      document.querySelector('[aria-label="Days"]')!.dispatchEvent(new Event("scroll"));
    });
    expect(onOpenChange).not.toHaveBeenCalled();
    act(() => {
      window.dispatchEvent(new Event("scroll"));
    });
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});

describe("Menu", () => {
  const items = (onCopy: () => void) => [
    { id: "copy", label: "Copy text", onSelect: onCopy },
    { id: "pdf", label: "Print", disabled: true, onSelect: vi.fn() }
  ];

  it("selects an item, closes and returns focus to its trigger", async () => {
    const onCopy = vi.fn();
    act(() =>
      root.render(<Menu label="Export" trigger={<button type="button">Export</button>} items={items(onCopy)} />)
    );
    const trigger = byText("Export");
    act(() => {
      trigger.focus();
      trigger.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
    });
    await flush();
    const menu = document.querySelector<HTMLElement>('[role="menu"][aria-label="Export"]');
    expect(menu).not.toBeNull();
    const [copy, print] = Array.from(menu!.querySelectorAll<HTMLElement>('[role="menuitem"]'));
    expect(print.getAttribute("aria-disabled")).toBe("true");

    act(() => copy.click());
    await flush();
    expect(onCopy).toHaveBeenCalledTimes(1);
    expect(document.querySelector('[role="menu"]')).toBeNull();
    expect(document.activeElement).toBe(trigger);
  });

  it("closes on Escape without closing the dialog it sits in", async () => {
    const onCloseDialog = vi.fn();
    act(() =>
      root.render(
        <Modal label="Dialog" onClose={onCloseDialog}>
          <Menu label="Row actions" point={{ x: 10, y: 10 }} open onOpenChange={vi.fn()} items={items(vi.fn())} />
        </Modal>
      )
    );
    await flush();
    const menu = document.querySelector<HTMLElement>('[role="menu"]');
    expect(menu?.getAttribute("aria-label")).toBe("Row actions");
    expect(menu?.hasAttribute("aria-labelledby")).toBe(false);
    pressEscape();
    expect(onCloseDialog).not.toHaveBeenCalled();
  });
});
