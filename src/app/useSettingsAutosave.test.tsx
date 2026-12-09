// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { AppSettings } from "../../shared/types";
import { DEFAULT_SETTINGS } from "../domain/week";
import { SETTINGS_AUTOSAVE_DELAY_MS, useSettingsAutosave } from "./useSettingsAutosave";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

type Api = ReturnType<typeof useSettingsAutosave>;
let api: Api;
let root: Root;
let host: HTMLDivElement;
const setSettingsDraft = vi.fn();
const commitSettings = vi.fn(async (draft: AppSettings) => ({ ...draft, jiraEmail: draft.jiraEmail.trim() }));
const onError = vi.fn();

const Harness = ({ isBooting }: { isBooting: boolean }) => {
  api = useSettingsAutosave({ isBooting, setSettingsDraft, commitSettings, onError });
  return null;
};
const render = (isBooting = false) => act(() => root.render(<Harness isBooting={isBooting} />));
const draft = (email: string): AppSettings => ({ ...DEFAULT_SETTINGS, jiraEmail: email });

beforeEach(() => {
  vi.useFakeTimers();
  vi.clearAllMocks();
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  render();
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.useRealTimers();
});

describe("useSettingsAutosave", () => {
  it("updates the draft at once and commits only the last edit after a pause", async () => {
    act(() => api.editDraft(draft("a")));
    act(() => api.editDraft(draft("ab ")));
    expect(setSettingsDraft).toHaveBeenLastCalledWith(draft("ab "));
    expect(api.isSaving).toBe(true);
    expect(commitSettings).not.toHaveBeenCalled();

    await act(async () => {
      vi.advanceTimersByTime(SETTINGS_AUTOSAVE_DELAY_MS);
    });

    expect(commitSettings).toHaveBeenCalledTimes(1);
    expect(commitSettings).toHaveBeenCalledWith(draft("ab "));
    expect(api.isSaving).toBe(false);
    // The as-typed draft is not rewritten by the save.
    expect(setSettingsDraft).toHaveBeenCalledTimes(2);
  });

  it("flushes a pending edit immediately and returns the cleaned settings", async () => {
    act(() => api.editDraft(draft(" me@example.com ")));
    let cleaned: AppSettings | undefined;
    await act(async () => {
      cleaned = await api.flush();
    });

    expect(cleaned?.jiraEmail).toBe("me@example.com");
    await act(async () => {
      vi.advanceTimersByTime(SETTINGS_AUTOSAVE_DELAY_MS);
    });
    expect(commitSettings).toHaveBeenCalledTimes(1);
  });

  it("never saves while the app is still loading stored settings", async () => {
    render(true);
    act(() => api.editDraft(draft("boot")));
    await act(async () => {
      vi.advanceTimersByTime(SETTINGS_AUTOSAVE_DELAY_MS * 2);
    });

    expect(setSettingsDraft).toHaveBeenCalledWith(draft("boot"));
    expect(commitSettings).not.toHaveBeenCalled();
    expect(api.isSaving).toBe(false);
  });

  it("reports a failed write", async () => {
    commitSettings.mockRejectedValueOnce(new Error("quota"));
    act(() => api.editDraft(draft("x")));
    await act(async () => {
      vi.advanceTimersByTime(SETTINGS_AUTOSAVE_DELAY_MS);
    });

    expect(onError).toHaveBeenCalledWith("Unable to save settings.");
    expect(api.isSaving).toBe(false);
  });
});
