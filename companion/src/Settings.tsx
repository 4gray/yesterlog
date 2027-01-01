import { platform, Scroll, signal, Text, View } from "nsh";
import { Input } from "nsh/base";
import closeIcon from "../assets/close.svg";
import { demoOnline, isDemo, isLoginKept, leaveJira, nav, signIn, store } from "./app";
import { color, Heading, IconButton, Notice, page, Pill, TextButton } from "./ui";
import { hasVault } from "./vault";

const field = {
  height: 48,
  paddingHorizontal: 16,
  borderRadius: 14,
  backgroundColor: color.soft,
  fontSize: 16,
  color: color.text,
  placeholderColor: color.muted,
  caretColor: color.accent
} as const;

export const Settings = () => {
  const site = signal("");
  const email = signal("");
  const token = signal("");
  const isBusy = signal(false);
  const problem = signal("");
  const isTyping = signal(false);

  const isComplete = () => Boolean(site() && email() && token());

  const connect = async () => {
    if (isBusy() || !isComplete()) return;
    isBusy.set(true);
    problem.set("");
    const login = { site: site(), email: email(), token: token() };
    // Cleared before the screen closes, or iOS offers to save the token in Passwords, which syncs.
    token.set("");
    try {
      await signIn(login);
    } catch (error) {
      token.set(login.token);
      problem.set(error instanceof Error ? error.message : String(error));
    } finally {
      isBusy.set(false);
    }
  };

  return (
    <View style={{ ...page, paddingBottom: "env(keyboard-inset-height)" }}>
      <Scroll style={{ flex: 1 }} contentStyle={{ paddingTop: 8, paddingHorizontal: 20, paddingBottom: 32, gap: 24 }} keyboardShouldPersistTaps="handled">
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginRight: -10, marginBottom: -12 }}>
          <Text role="header" style={{ fontSize: 21, fontWeight: "600", color: color.strong }}>Settings</Text>
          <IconButton src={closeIcon} label="Close" onPress={() => nav.pop()} />
        </View>

        <If
          when={isDemo()}
          else={
            <Notice title={store().clientName} detail={isLoginKept() ? "Signed in on this phone." : "Connected until the app is closed."}>
              <Pill label="Disconnect" onPress={() => void leaveJira()} />
            </Notice>
          }
        >
          <Notice
            title={demoOnline() ? "Sample data, connected" : "Sample data, no connection"}
            detail={demoOnline() ? "Cut it to see how entries wait." : "Log something, then reconnect."}
          >
            <Pill
              id="connection"
              label={demoOnline() ? "Go offline" : "Reconnect"}
              onPress={() => {
                demoOnline.set(!demoOnline());
                if (demoOnline()) void store().refresh();
              }}
            />
          </Notice>
        </If>

        <If
          when={platform.os !== "web"}
          else={<Text style={{ fontSize: 15, color: color.muted, paddingHorizontal: 2 }}>This browser preview only has sample data. Jira does not answer web pages, so connecting works in the phone app.</Text>}
        >
          <View style={{ gap: 10 }}>
            <Heading>Your Jira</Heading>
            <Text style={{ fontSize: 15, color: color.text, paddingHorizontal: 2 }}>
              In Yesterlog on your computer, turn on Phone companion in Settings › Labs. Then open Settings › Phone and scan the code it shows.
            </Text>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
              <Pill strong label="Scan the code" onPress={() => nav.push({ name: "scan" })} />
              <If when={!isTyping()}>
                <TextButton label="Enter Jira details by hand" onPress={() => isTyping.set(true)} />
              </If>
            </View>
          </View>
          <If when={isTyping()}>
          <View style={{ gap: 10 }}>
            <Input accessibilityLabel="Jira site" value={site()} onChange={({ value }) => site.set(value)} placeholder="company.atlassian.net" keyboardType="url" autoCapitalize="none" autoCorrect={false} style={field} />
            <Input accessibilityLabel="Email" value={email()} onChange={({ value }) => email.set(value)} placeholder="Email" keyboardType="email-address" autoComplete="email" autoCapitalize="none" autoCorrect={false} style={field} />
            <Input accessibilityLabel="API token" value={token()} onChange={({ value }) => token.set(value)} placeholder="API token" masked autoComplete="one-time-code" returnKeyType="go" onSubmit={() => void connect()} autoCapitalize="none" autoCorrect={false} style={field} />
            <Text style={{ fontSize: 13.5, color: color.muted, paddingHorizontal: 2 }}>
              {hasVault
                ? "The token is kept encrypted on this phone and goes only to your Jira."
                : "The token goes only to your Jira. It is not stored, so the app asks again after a restart."}
            </Text>
            <If when={problem()}>
              <Text style={{ fontSize: 13.5, color: color.owed, paddingHorizontal: 2 }}>{problem()}</Text>
            </If>
            <View style={{ flexDirection: "row" }}>
              <Pill strong label={isBusy() ? "Connecting…" : "Connect"} disabled={isBusy() || !isComplete()} onPress={() => void connect()} />
            </View>
          </View>
          </If>
        </If>
      </Scroll>
    </View>
  );
};
