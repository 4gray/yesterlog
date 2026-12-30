import { effect, lifecycle, mount, network, untracked, View } from "nsh";
import { NavPage, NavStack } from "nsh/base";
import { Window } from "nsh/desktop";
import { demoOnline, isDemo, nav, store } from "./src/app";
import { Log } from "./src/Log";
import { Search } from "./src/Search";
import { Settings } from "./src/Settings";
import { Today } from "./src/Today";
import { color } from "./src/ui";

const RETRY_MS = 30_000;

const App = () => {
  // Coming back to the app or to a connection shows what changed elsewhere and sends what waits.
  effect(() => {
    if (lifecycle() === "background" || !network().online) return;
    untracked(() => void store().refreshIfStale());
  });
  effect(() => {
    if (!store().hasUnsent() || lifecycle() === "background" || (isDemo() && !demoOnline())) return;
    const timer = setInterval(() => void store().flush(), RETRY_MS);
    return () => clearInterval(timer);
  });

  return (
    <View class="font-app" style={{ flex: 1, backgroundColor: color.page }}>
      <NavStack state={nav} style={{ flex: 1, width: "100%", maxWidth: 480, alignSelf: "center" }}>
        {(route) => (
          <NavPage headerVisible={false} statusBar={{ foreground: "dark" }}>
            {route.name === "today" ? <Today /> : route.name === "search" ? <Search forDraft={route.forDraft} /> : route.name === "log" ? <Log /> : <Settings />}
          </NavPage>
        )}
      </NavStack>
    </View>
  );
};

mount(() => (
  <Window id="main" title="Yesterlog" defaultSize={{ width: 390, height: 844 }}>
    <App />
  </Window>
));
