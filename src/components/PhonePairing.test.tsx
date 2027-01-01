// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { PhoneLogin, PhonePairingState } from "../../shared/phonePairing";
import { nativeApi } from "../api/native";
import { PhonePairing } from "./PhonePairing";

const login: PhoneLogin = {
  site: "https://example.atlassian.net",
  email: "me@example.com",
  token: "computer-token",
  weeklyTargetHours: 40,
  workingDays: [1, 2, 3, 4, 5]
};

describe("PhonePairing", () => {
  let root: Root;
  let container: HTMLDivElement;
  let report: (state: PhonePairingState) => void;
  const button = (name: string) =>
    Array.from(container.querySelectorAll("button")).find((candidate) => candidate.textContent === name);
  const render = (props = login) => act(async () => root.render(<PhonePairing login={props} tokenUrl="https://example.com" />));

  beforeEach(() => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    vi.spyOn(nativeApi, "startPhonePairing").mockResolvedValue({ code: "yesterlog://pair?v=1", expiresAt: 0 });
    vi.spyOn(nativeApi, "stopPhonePairing").mockResolvedValue();
    vi.spyOn(nativeApi, "onPhonePairingState").mockImplementation((callback) => {
      report = callback;
      return () => undefined;
    });
    container = document.createElement("div");
    root = createRoot(container);
  });
  afterEach(() => {
    act(() => root.unmount());
    vi.restoreAllMocks();
  });

  it("shows the code, then the key, then the connected phone", async () => {
    await render();
    await act(async () => button("Show code")!.click());
    expect(nativeApi.startPhonePairing).toHaveBeenCalledWith(login);
    await act(async () => report({ status: "scan" }));
    expect(container.querySelector("[aria-label='Pairing QR code']")).toBeTruthy();

    await act(async () => report({ status: "key", key: "K7QF", device: "iPhone" }));
    expect(container.querySelector("[aria-label='Key K 7 Q F']")).toBeTruthy();
    expect(container.querySelector("[aria-label='Pairing QR code']")).toBeNull();
    expect(container.textContent).toContain("Type this key on the phone");

    await act(async () => report({ status: "connected", device: "iPhone" }));
    expect(container.textContent).toContain("iPhone is connected");
    expect(button("Show a new code")).toBeTruthy();
  });

  it("gives the phone its own token when there is one", async () => {
    await render();
    const input = container.querySelector("input")!;
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, " phone-token ");
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
    await act(async () => button("Show code")!.click());
    expect(nativeApi.startPhonePairing).toHaveBeenCalledWith({ ...login, token: "phone-token" });
  });

  it("hands Bitbucket over unless it is switched off", async () => {
    const bitbucket = { email: "me@example.com", token: "bitbucket-token", workspace: "team", repositories: "web" };
    await render({ ...login, bitbucket });
    expect(container.textContent).toContain("plus your Bitbucket email, token, workspace and repositories");
    await act(async () => button("Show code")!.click());
    expect(nativeApi.startPhonePairing).toHaveBeenLastCalledWith({ ...login, bitbucket });
    await act(async () => button("Cancel")!.click());

    await act(async () => container.querySelector<HTMLButtonElement>("[role='switch']")!.click());
    expect(container.textContent).not.toContain("plus your Bitbucket");
    await act(async () => button("Show code")!.click());
    expect(nativeApi.startPhonePairing).toHaveBeenLastCalledWith({ ...login, bitbucket: undefined });
  });

  it("does not offer Bitbucket when it is not connected", async () => {
    await render();
    expect(container.querySelector("[role='switch']")).toBeNull();
  });

  it("stops listening when Settings is left or the pairing is cancelled", async () => {
    await render();
    await act(async () => button("Show code")!.click());
    await act(async () => button("Cancel")!.click());
    expect(nativeApi.stopPhonePairing).toHaveBeenCalledTimes(1);
    act(() => root.unmount());
    expect(nativeApi.stopPhonePairing).toHaveBeenCalledTimes(2);
    root = createRoot(container);
  });

  it("leads to the stores first, once the app is published", async () => {
    await render();
    expect(container.textContent).not.toContain("Get the app");

    const links = { download: "https://example.com/phone", appStore: "https://example.com/ios", googlePlay: "https://example.com/android" };
    await act(async () => root.render(<PhonePairing login={login} tokenUrl="https://example.com" links={links} />));
    expect(container.querySelector("[aria-label='QR code that opens the download page']")).toBeTruthy();
    const hrefs = Array.from(container.querySelectorAll("a"), (link) => link.getAttribute("href"));
    expect(hrefs).toEqual(expect.arrayContaining([links.appStore, links.googlePlay]));

    await act(async () => button("Show code")!.click());
    expect(container.querySelector("[aria-label='QR code that opens the download page']")).toBeNull();
    await act(async () => button("Show again")!.click());
    expect(container.querySelector("[aria-label='QR code that opens the download page']")).toBeTruthy();
  });

  it("names what is sent next to the button", async () => {
    const bitbucket = { email: "me@example.com", token: "bitbucket-token", workspace: "team", repositories: "web" };
    await render({ ...login, bitbucket });
    expect(container.textContent).toContain("Sends your Jira login and Bitbucket access to the phone");
    await act(async () => container.querySelector<HTMLButtonElement>("[role='switch']")!.click());
    expect(container.textContent).toContain("Sends your Jira login to the phone");
  });

  it("says what is missing", async () => {
    await render({ ...login, site: "" });
    expect(button("Show code")!.disabled).toBe(true);
    expect(container.textContent).toContain("Fill in the Jira section first");

    vi.mocked(nativeApi.startPhonePairing).mockRejectedValue(
      new Error("Error invoking remote method 'phone:start-pairing': Error: This computer is not on a network.")
    );
    await render();
    await act(async () => button("Show code")!.click());
    expect(container.querySelector("[role='alert']")!.textContent).toBe("This computer is not on a network.");
  });
});
