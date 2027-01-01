// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { PhonePairingState } from "../../shared/phonePairing";
import { PHONE_HINT_DONE_KEY, usePhoneHint } from "./usePhoneHint";
import { useWhatsNew, WHATS_NEW_SEEN_KEY } from "./useWhatsNew";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root;

/** Renders a hook; `current` is its latest result, `update` renders it with new options. */
const renderHook = <Options, Result>(hook: (options: Options) => Result, initial: Options) => {
  const view = {
    current: undefined as Result,
    update: (options: Options) => act(() => root.render(<Harness options={options} />))
  };
  const Harness = ({ options }: { options: Options }) => {
    view.current = hook(options);
    return null;
  };
  view.update(initial);
  return view;
};

beforeEach(() => {
  localStorage.clear();
  root = createRoot(document.createElement("div"));
});

afterEach(() => act(() => root.unmount()));

describe("useWhatsNew", () => {
  const booting = { appVersion: "4.2.0", isDemo: false, isBooting: true, isConfigured: false };
  const existingUser = { ...booting, isBooting: false, isConfigured: true };

  it("shows the card once to someone who updated", () => {
    const view = renderHook(useWhatsNew, booting);
    expect(view.current.isCardOpen).toBe(false);

    view.update(existingUser);
    expect(view.current.isCardOpen).toBe(true);
    expect(localStorage.getItem(WHATS_NEW_SEEN_KEY)).toBeNull();

    act(() => view.current.closeCard());
    expect(view.current.isCardOpen).toBe(false);
    expect(localStorage.getItem(WHATS_NEW_SEEN_KEY)).toBe("4.2.0");

    act(() => root.unmount());
    root = createRoot(document.createElement("div"));
    expect(renderHook(useWhatsNew, existingUser).current.isCardOpen).toBe(false);
  });

  it("stays quiet on a fresh install, also after Jira is connected", () => {
    const view = renderHook(useWhatsNew, booting);
    view.update({ ...existingUser, isConfigured: false });
    view.update(existingUser);

    expect(view.current.isCardOpen).toBe(false);
    expect(localStorage.getItem(WHATS_NEW_SEEN_KEY)).toBe("4.2.0");
  });

  it("shows the card again for a newer entry", () => {
    localStorage.setItem(WHATS_NEW_SEEN_KEY, "4.1.0");
    expect(renderHook(useWhatsNew, existingUser).current.isCardOpen).toBe(true);
  });

  it("trades the card for the dialog with every version", () => {
    const view = renderHook(useWhatsNew, existingUser);
    act(() => view.current.openAll());

    expect(view.current).toMatchObject({ isCardOpen: false, isDialogOpen: true });
    expect(localStorage.getItem(WHATS_NEW_SEEN_KEY)).toBe("4.2.0");
  });
});

describe("usePhoneHint", () => {
  let pairing: ((state: PhonePairingState) => void) | undefined;
  const client = {
    onPhonePairingState: (callback: (state: PhonePairingState) => void) => {
      pairing = callback;
      return vi.fn();
    }
  };
  const ready = { isDemo: false, hasLoggedTime: true, isHeldBack: false, published: true, client };

  it("waits for the phone app, logged time and the What's new card", () => {
    const view = renderHook(usePhoneHint, { ...ready, published: false });
    expect(view.current.isVisible).toBe(false);
    view.update({ ...ready, hasLoggedTime: false });
    expect(view.current.isVisible).toBe(false);
    view.update({ ...ready, isHeldBack: true });
    expect(view.current.isVisible).toBe(false);
    view.update(ready);
    expect(view.current.isVisible).toBe(true);
  });

  it("never returns once it was closed", () => {
    const view = renderHook(usePhoneHint, ready);
    act(() => view.current.dismiss());
    expect(view.current.isVisible).toBe(false);
    expect(localStorage.getItem(PHONE_HINT_DONE_KEY)).toBe("1");

    act(() => root.unmount());
    root = createRoot(document.createElement("div"));
    expect(renderHook(usePhoneHint, ready).current.isVisible).toBe(false);
  });

  it("goes away when a phone connects", () => {
    const view = renderHook(usePhoneHint, ready);
    act(() => pairing?.({ status: "connected", device: "iPhone" } as PhonePairingState));
    expect(view.current.isVisible).toBe(false);
  });
});
