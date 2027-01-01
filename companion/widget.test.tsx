import { expect, open, test } from "nsh/test";
import { signal } from "nsh";
import { createDemo } from "./src/demo";
import { createStore } from "./src/store";
import { dayForWidget, withLaterReading, type WidgetDay } from "./src/widget";

const evening = { clock: { time: new Date(2026, 5, 17, 18, 40) }, safeArea: { top: 47, bottom: 34 } };
const day: WidgetDay = { site: "https://example.atlassian.net", day: "2026-06-17", minutes: 300, waiting: 15, target: 480, workingDays: [1, 2, 3, 4, 5], readAt: 1000 };

test("the widget's button opens a new entry for today", async () => {
  const app = await open("./App.tsx", evening);
  await app.waitFor("text:Log 1h 45m");
  await app.press("id:day:2026-06-16");
  await app.press("text:Find a ticket");
  await app.clock!.runFor(1000);
  await app.openWithUrl("yesterlog://log");
  await app.clock!.runFor(1000);
  expect(app.shows("text:WEB-88")).toBe(true);
  expect(app.shows("text:/Today/")).toBe(true);
  await app.press("label:Close");
  await app.clock!.runFor(1000);
  expect(app.texts("id:left")).toEqual(["4h 10m to log"]);
});

test("a later reading of the widget is not lost to an older copy in the app", () => {
  const shown = JSON.stringify({ ...day, minutes: 420, waiting: 0, readAt: 2000 });
  expect(withLaterReading(day, shown)).toEqual({ ...day, minutes: 420, readAt: 2000 });
  expect(withLaterReading({ ...day, readAt: 3000 }, shown).minutes).toBe(300);
  expect(withLaterReading({ ...day, day: "2026-06-18" }, shown).minutes).toBe(300);
  expect(withLaterReading({ ...day, site: "https://other.atlassian.net" }, shown).minutes).toBe(300);
  expect(withLaterReading(day, null)).toEqual(day);
});

test("the widget gets what Jira has and what still waits on the phone", async () => {
  const isOnline = signal(true);
  const store = createStore(createDemo(isOnline), "widget-test");
  const login = { site: "example", email: "me@example.com", token: "secret-token", accountId: "me", workingDays: [1, 2, 3, 4] as (1 | 2 | 3 | 4)[] };
  expect(dayForWidget(store, login).readAt).toBe(0);
  await store.refresh();
  isOnline.set(false);
  await store.add({ key: "WEB-88", title: "" }, store.todayKey(), { start: 720, length: 45 });
  const sent = dayForWidget(store, login);
  expect({ ...sent, readAt: 0 }).toEqual({ site: "https://example.atlassian.net", day: store.todayKey(), minutes: 230, waiting: 45, target: 480, workingDays: [1, 2, 3, 4], readAt: 0 });
  expect(sent.readAt > 0).toBe(true);
  expect(JSON.stringify(sent).includes("secret-token")).toBe(false);
});

test("an entry sent just before the app was closed is still there without a connection", async () => {
  const isOnline = signal(true);
  const before = createStore(createDemo(isOnline), "widget-closed");
  await before.refresh();
  await before.add({ key: "WEB-88", title: "" }, before.todayKey(), { start: 720, length: 45 });
  while (before.hasUnsent()) await new Promise((resolve) => setTimeout(resolve, 50));
  isOnline.set(false);
  const after = createStore(createDemo(isOnline), "widget-closed");
  await after.ready;
  expect(after.dayBlocks(after.todayKey()).filter(({ key, entry }) => key === "WEB-88" && entry).length).toBe(1);
});
