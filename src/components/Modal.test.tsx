// @vitest-environment jsdom
import { act, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { isModalOpen, Modal } from "./Modal";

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

const press = (key: string, init: KeyboardEventInit = {}) => {
  act(() => {
    window.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, ...init }));
  });
};

describe("Modal", () => {
  it("lets only the topmost of stacked dialogs handle Escape and ⌘Enter", () => {
    const closeLower = vi.fn();
    const submitLower = vi.fn();
    const closeUpper = vi.fn();
    const submitUpper = vi.fn();
    act(() => {
      root.render(
        <>
          <Modal label="Lower" onClose={closeLower} onSubmitShortcut={submitLower}>
            <button type="button">lower</button>
          </Modal>
          <Modal label="Upper" onClose={closeUpper} onSubmitShortcut={submitUpper}>
            <button type="button">upper</button>
          </Modal>
        </>
      );
    });

    expect(isModalOpen()).toBe(true);
    press("Enter", { metaKey: true });
    press("Escape");

    expect(submitUpper).toHaveBeenCalledTimes(1);
    expect(closeUpper).toHaveBeenCalledTimes(1);
    expect(submitLower).not.toHaveBeenCalled();
    expect(closeLower).not.toHaveBeenCalled();
  });

  it("keeps focus in the dialog when the parent re-renders with a new onClose", () => {
    const Host = () => {
      const [text, setText] = useState("");
      return (
        <Modal label="Typing" onClose={() => setText("")}>
          <input aria-label="note" value={text} onChange={(event) => setText(event.target.value)} />
        </Modal>
      );
    };
    const opener = document.createElement("button");
    document.body.appendChild(opener);
    opener.focus();

    act(() => root.render(<Host />));
    const input = container.querySelector<HTMLInputElement>("input")!;
    act(() => input.focus());

    const valueSetter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value")?.set;
    act(() => {
      valueSetter?.call(input, "a");
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });

    expect(input.value).toBe("a");
    expect(document.activeElement).toBe(input);

    act(() => root.render(<></>));
    expect(document.activeElement).toBe(opener);
    expect(isModalOpen()).toBe(false);
    opener.remove();
  });

  it("returns focus to the opener even when a field inside autofocuses", () => {
    const Harness = () => {
      const [open, setOpen] = useState(false);
      return (
        <>
          <button type="button" onClick={() => setOpen(true)}>
            New note
          </button>
          {open && (
            <Modal label="New note" onClose={() => setOpen(false)}>
              <input aria-label="Note" autoFocus />
            </Modal>
          )}
        </>
      );
    };
    act(() => root.render(<Harness />));
    const opener = container.querySelector("button")!;
    act(() => {
      opener.focus();
      opener.click();
    });
    expect(document.activeElement?.getAttribute("aria-label")).toBe("Note");
    press("Escape");
    expect(isModalOpen()).toBe(false);
    expect(document.activeElement).toBe(opener);
  });
});
