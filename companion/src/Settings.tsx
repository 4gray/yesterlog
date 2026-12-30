import { platform, Scroll, signal, Text, View } from "nsh";
import { Input } from "nsh/base";
import closeIcon from "../assets/close.svg";
import { demoOnline, isDemo, leaveJira, nav, openStore, store } from "./app";
import { connectJira } from "./jira";
import { color, Heading, IconButton, Notice, page, Pill } from "./ui";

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

  const connect = async () => {
    isBusy.set(true);
    problem.set("");
    try {
      const client = await connectJira({ site: site(), email: email(), token: token() });
      token.set("");
      nav.popToRoot();
      await openStore(client);
    } catch (error) {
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
            <Notice title={store().clientName} detail="Connected until the app is closed.">
              <Pill label="Disconnect" onPress={leaveJira} />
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
            <Input accessibilityLabel="Jira site" value={site()} onChange={({ value }) => site.set(value)} placeholder="company.atlassian.net" keyboardType="url" autoCapitalize="none" autoCorrect={false} style={field} />
            <Input accessibilityLabel="Email" value={email()} onChange={({ value }) => email.set(value)} placeholder="Email" keyboardType="email-address" autoComplete="email" autoCapitalize="none" autoCorrect={false} style={field} />
            <Input accessibilityLabel="API token" value={token()} onChange={({ value }) => token.set(value)} placeholder="API token" masked autoCapitalize="none" autoCorrect={false} style={field} />
            <Text style={{ fontSize: 13.5, color: color.muted, paddingHorizontal: 2 }}>
              This trial keeps the token in memory only, so it asks again after a restart. Pairing with the computer will replace this form.
            </Text>
            <If when={problem()}>
              <Text style={{ fontSize: 13.5, color: color.owed, paddingHorizontal: 2 }}>{problem()}</Text>
            </If>
            <View style={{ flexDirection: "row" }}>
              <Pill strong label={isBusy() ? "Connecting…" : "Connect"} disabled={isBusy() || !site() || !email() || !token()} onPress={() => void connect()} />
            </View>
          </View>
        </If>
      </Scroll>
    </View>
  );
};
