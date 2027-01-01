import { effect, lifecycle, mount, network, signal, untracked, UrlScheme, View } from "nsh";
import { NavPage, NavStack } from "nsh/base";
import { Window } from "nsh/desktop";
import { parsePairingCode } from "../shared/phonePairing";
import { demoOnline, isDemo, isRestored, logToday, nav, restoreLogin, store, useCode, type Route } from "./src/app";
import { EnterKey } from "./src/EnterKey";
import { Log } from "./src/Log";
import { Scan } from "./src/Scan";
import { Search } from "./src/Search";
import { Settings } from "./src/Settings";
import { Today } from "./src/Today";
import { color, isThemeRead, readTheme, shownMode } from "./src/theme";
import { keepWidget, LOG_LINK } from "./src/widget";

const RETRY_MS = 30_000;

const pageFor = (route: Route) => {
  switch (route.name) {
    case "today":
      return <Today />;
    case "search":
      return <Search forDraft={route.forDraft} />;
    case "log":
      return <Log />;
    case "settings":
      return <Settings />;
    case "scan":
      return <Scan />;
    case "key":
      return <EnterKey />;
  }
};

const App = () => {
  void readTheme();
  if (!isRestored()) void restoreLogin();
  const wantsLog = signal(false);
  UrlScheme.on("open", ({ url }) => {
    if (url === LOG_LINK) return wantsLog.set(true);
    const code = parsePairingCode(url);
    if (code) useCode(code);
  });

  // The link may have started the app: first the day it logs to has to be there.
  effect(() => {
    if (!wantsLog() || !isRestored()) return;
    wantsLog.set(false);
    untracked(() => void logToday());
  });
  keepWidget();

  // Coming back to the app or to a connection shows what changed elsewhere and sends what waits.
  effect(() => {
    if (!isRestored() || lifecycle() === "background" || !network().online) return;
    untracked(() => void store().refreshIfStale());
  });
  effect(() => {
    if (!store().hasUnsent() || lifecycle() === "background" || (isDemo() && !demoOnline())) return;
    const timer = setInterval(() => void store().flush(), RETRY_MS);
    return () => clearInterval(timer);
  });

  return (
    <View class="font-app" style={{ flex: 1, backgroundColor: color.page }}>
      <If when={isRestored() && isThemeRead()}>
        <NavStack state={nav} style={{ flex: 1, width: "100%", maxWidth: 480, alignSelf: "center" }}>
          {(route) => (
            <NavPage headerVisible={false} statusBar={{ foreground: route.name === "scan" || shownMode() === "dark" ? "light" : "dark" }}>
              {pageFor(route)}
            </NavPage>
          )}
        </NavStack>
      </If>
    </View>
  );
};

mount(() => (
  <Window id="main" title="Yesterlog" defaultSize={{ width: 390, height: 844 }}>
    <App />
  </Window>
));
