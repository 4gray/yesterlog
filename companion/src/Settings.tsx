import { platform, Scroll, signal, Text, View } from "nsh";
import { Input } from "nsh/base";
import closeIcon from "../assets/close.svg";
import { demoOnline, isDemo, isLoginKept, leaveJira, nav, signIn, store } from "./app";
import { Heading, IconButton, Notice, page, Pill, TextButton } from "./ui";
import { appearance, APPEARANCES, chooseAppearance, chooseTheme, color, shownMode, themeName, THEMES, type Theme } from "./theme";
import { hasVault } from "./vault";

const field = () => ({
  height: 48,
  paddingHorizontal: 16,
  borderRadius: 14,
  backgroundColor: color.soft,
  fontSize: 16,
  color: color.text,
  placeholderColor: color.muted,
  caretColor: color.accent
}) as const;

const LABELS = { system: "System", light: "Light", dark: "Dark" };

const ThemeTile = (props: { theme: Theme }) => {
  const isOn = () => themeName() === props.theme.name;
  const look = () => props.theme[shownMode()];
  return (
    <View
      role="radio"
      accessibilityLabel={props.theme.name}
      accessibilityState={{ checked: isOn() }}
      onPress={() => chooseTheme(props.theme.name)}
      activeStyle={{ opacity: 0.6 }}
      style={{ width: "31%", gap: 6, alignItems: "center" }}
    >
      {/* A small day in the theme's own colors. */}
      <View style={{ width: "100%", height: 68, paddingHorizontal: 12, flexDirection: "row", alignItems: "flex-end", gap: 6, borderRadius: 16, overflow: "hidden", borderWidth: 2, borderColor: isOn() ? color.accent : color.line, backgroundColor: look().page }}>
        <View style={{ flex: 1, height: 26, borderTopLeftRadius: 5, borderTopRightRadius: 5, backgroundColor: look().projects[0].dot }} />
        <View style={{ flex: 1, height: 44, borderTopLeftRadius: 5, borderTopRightRadius: 5, backgroundColor: look().accent }} />
        <View style={{ flex: 1, height: 34, borderTopLeftRadius: 5, borderTopRightRadius: 5, backgroundColor: look().projects[3].dot }} />
      </View>
      <Text style={{ fontSize: 13, fontWeight: isOn() ? "600" : "500", color: isOn() ? color.strong : color.muted }}>{props.theme.name}</Text>
    </View>
  );
};

const Look = () => (
  <View style={{ gap: 12 }}>
    <Heading>Theme</Heading>
    <View role="radiogroup" accessibilityLabel="Appearance" style={{ flexDirection: "row", gap: 8 }}>
      <Each of={APPEARANCES}>
        {(name) => {
          const isOn = () => appearance() === name();
          return (
            <View
              role="radio"
              accessibilityState={{ checked: isOn() }}
              onPress={() => chooseAppearance(name())}
              activeStyle={{ opacity: 0.6 }}
              style={{ flex: 1, height: 44, borderRadius: 14, alignItems: "center", justifyContent: "center", backgroundColor: isOn() ? color.accent : color.soft }}
            >
              <Text style={{ fontSize: 15, fontWeight: "600", color: isOn() ? color.onAccent : color.text }}>{LABELS[name()]}</Text>
            </View>
          );
        }}
      </Each>
    </View>
    <View role="radiogroup" accessibilityLabel="Theme" style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", rowGap: 14 }}>
      <Each of={THEMES}>{(theme) => <ThemeTile theme={theme()} />}</Each>
    </View>
  </View>
);

export const Settings = () => {
  const site = signal("");
  const email = signal("");
  const token = signal("");
  const isBusy = signal(false);
  const problem = signal("");
  const isTyping = signal(false);

  const bitbucketText = () => {
    const { bitbucket } = store();
    if (!bitbucket) return "Commits and reviews can become suggestions too: connect Bitbucket on your computer, then scan its code again.";
    return bitbucket.problem() || `Commits and reviews from Bitbucket (${bitbucket.workspace}) become suggestions.`;
  };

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
    <View style={{ ...page(), paddingBottom: "env(keyboard-inset-height)" }}>
      <Scroll style={{ flex: 1 }} contentStyle={{ paddingTop: 8, paddingHorizontal: 20, paddingBottom: 32, gap: 24 }} keyboardShouldPersistTaps="handled">
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginRight: -10, marginBottom: -12 }}>
          <Text role="header" style={{ fontSize: 21, fontWeight: "600", color: color.strong }}>Settings</Text>
          <IconButton src={closeIcon} label="Close" onPress={() => nav.pop()} />
        </View>

        <If
          when={isDemo()}
          else={
            <View style={{ gap: 8 }}>
              <Notice title={store().clientName} detail={isLoginKept() ? "Signed in on this phone." : "Connected until the app is closed."}>
                <Pill label="Disconnect" onPress={() => void leaveJira()} />
              </Notice>
              <Text testID="bitbucket" style={{ paddingHorizontal: 2, fontSize: 13.5, color: store().bitbucket?.problem() ? color.owed : color.muted }}>
                {bitbucketText()}
              </Text>
            </View>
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
            <Input accessibilityLabel="Jira site" value={site()} onChange={({ value }) => site.set(value)} placeholder="company.atlassian.net" keyboardType="url" autoCapitalize="none" autoCorrect={false} style={field()} />
            <Input accessibilityLabel="Email" value={email()} onChange={({ value }) => email.set(value)} placeholder="Email" keyboardType="email-address" autoComplete="email" autoCapitalize="none" autoCorrect={false} style={field()} />
            <Input accessibilityLabel="API token" value={token()} onChange={({ value }) => token.set(value)} placeholder="API token" masked autoComplete="one-time-code" returnKeyType="go" onSubmit={() => void connect()} autoCapitalize="none" autoCorrect={false} style={field()} />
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

        <Look />
      </Scroll>
    </View>
  );
};
