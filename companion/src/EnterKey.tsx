import { cleanup, signal, Text, View } from "nsh";
import { OtpInput } from "nsh/base";
import type { OtpInputRef } from "nsh/base";
import leftIcon from "../assets/left.svg";
import { PAIRING_KEY_LENGTH, type PhoneLogin } from "../../shared/phonePairing";
import { nav, scanned, signIn } from "./app";
import { findComputer, type Computer } from "./pairing";
import { IconButton, page, Pill } from "./ui";
import { color } from "./theme";

type Step = "finding" | "key" | "checking" | "failed";

/** After the scan: finds the computer, takes the key it shows and signs in. */
export const EnterKey = () => {
  const step = signal<Step>("finding");
  const key = signal("");
  const problem = signal("");
  let input: OtpInputRef | undefined;
  const computer = signal<Computer | undefined>(undefined);
  const received = signal<PhoneLogin | undefined>(undefined);
  let isGone = false;
  cleanup(() => {
    isGone = true;
  });

  const askForKey = () => {
    step.set("key");
    // The field is there once this change is drawn.
    setTimeout(() => input?.focus(), 0);
  };
  const fail = (message: string) => {
    problem.set(message);
    step.set("failed");
  };

  const find = async () => {
    step.set("finding");
    problem.set("");
    try {
      const found = await findComputer(scanned()!, () => !isGone);
      if (isGone) return;
      computer.set(found);
      askForKey();
    } catch {
      fail("Your computer did not answer. Keep both devices on the same Wi-Fi, let Yesterlog use the local network, and check that the code is still on the screen.");
    }
  };

  const submit = async (value: string) => {
    const found = computer();
    if (step() !== "key" || !found) return;
    step.set("checking");
    problem.set("");
    let answer;
    try {
      answer = await found.tryKey(value);
    } catch {
      return fail("The connection to your computer was lost. Show a new code there and scan it.");
    }
    if ("attemptsLeft" in answer) {
      const { attemptsLeft } = answer;
      if (!attemptsLeft) return fail("Five wrong keys, so the code no longer works. Show a new one on your computer and scan it.");
      key.set("");
      problem.set(`That is not the key. ${attemptsLeft} ${attemptsLeft === 1 ? "try" : "tries"} left.`);
      askForKey();
      return;
    }
    received.set(answer.login);
    await enter();
  };

  /** Asks Jira about the login. Without a connection it may still be fine, so it can be tried again. */
  const enter = async () => {
    step.set("checking");
    problem.set("");
    try {
      await signIn(received()!);
      await computer()?.report(true);
    } catch (error) {
      const status = (error as { status?: number }).status;
      if (status === 401 || status === 403 || status === 404) {
        received.set(undefined);
        await computer()?.report(false);
      }
      fail(error instanceof Error ? error.message : String(error));
    }
  };

  void find();

  return (
    <View style={{ ...page(), paddingBottom: "env(keyboard-inset-height)" }}>
      <View style={{ paddingTop: 8, paddingHorizontal: 20 }}>
        <View style={{ marginLeft: -12 }}>
          <IconButton src={leftIcon} label="Back" onPress={() => nav.pop()} />
        </View>
        <Text role="header" style={{ marginTop: 8, fontSize: 25, fontWeight: "600", letterSpacing: -0.25, color: color.strong }}>
          {step() === "finding" ? "Looking for your computer" : step() === "failed" ? "Not connected" : "Enter the key from your computer"}
        </Text>
        <If when={step() === "finding"}>
          <Text style={{ marginTop: 8, fontSize: 15, color: color.muted }}>If your phone asks, let Yesterlog find devices on your local network.</Text>
        </If>
        <If when={step() === "key" || step() === "checking"}>
          <Text style={{ marginTop: 8, fontSize: 15, color: color.muted }}>It is on the screen where the code was.</Text>
          <OtpInput
            ref={(node) => (input = node)}
            testID="key"
            length={PAIRING_KEY_LENGTH}
            validationType="alphanumeric"
            value={key()}
            disabled={step() === "checking"}
            onChange={({ value }) => key.set(value)}
            onComplete={({ value }) => void submit(value)}
            accessibilityLabel="Key from your computer, 4 letters or digits"
            style={{ marginTop: 24 }}
            groupStyle={{ flexDirection: "row", justifyContent: "space-between", gap: 10 }}
            cellStyle={{ flex: 1, maxWidth: 80, height: 104, alignItems: "center", justifyContent: "center", borderRadius: 24, fontSize: 46, fontWeight: "600", color: color.accentText }}
            cellClass={`bg-[${color.soft}] data-filled:bg-[${color.accentSoft}]`}
            caretStyle={{ width: 2, height: 44, backgroundColor: color.accent }}
          />
          <If when={step() === "checking"}>
            <Text style={{ marginTop: 18, fontSize: 15, color: color.muted }}>Connecting…</Text>
          </If>
        </If>
        <If when={problem()}>
          <Text testID="problem" accessibilityLiveRegion="polite" style={{ marginTop: 18, fontSize: 15, color: step() === "failed" ? color.text : color.owed }}>{problem()}</Text>
        </If>
        <If when={step() === "failed"}>
          <View style={{ flexDirection: "row", gap: 10, marginTop: 20 }}>
            <Pill strong label="Scan the code" onPress={() => nav.replace({ name: "scan" })} />
            <If when={!computer() || received()}>
              <Pill label="Try again" onPress={() => void (received() ? enter() : find())} />
            </If>
          </View>
        </If>
      </View>
    </View>
  );
};
