import { expect, open, test } from "nsh/test";

// A Wednesday evening, on the way home.
const evening = { clock: { time: new Date(2026, 5, 17, 18, 40) }, safeArea: { top: 47, bottom: 34 } };
const start = async () => {
  const app = await open("./App.tsx", evening);
  await app.waitFor("text:Log 1h 45m");
  return app;
};

test("a suggestion is logged in one tap and can be taken back", async () => {
  const app = await start();
  expect(app.texts("id:left")).toEqual(["4h 10m to log"]);
  await app.press("text:Log 1h 45m");
  await app.waitFor("text:Logged 1h 45m to WEB-88");
  expect(app.texts("id:left")).toEqual(["2h 25m to log"]);
  await app.clock!.runFor(2000);
  await app.press("text:Undo");
  await app.clock!.runFor(2000);
  expect(app.texts("id:left")).toEqual(["4h 10m to log"]);
});

test("a suggestion is swiped away, stays away and can be taken back", async () => {
  const app = await start();
  await app.drag("id:suggestion:WEB-88", { x: 40, y: 0 });
  await app.clock!.runFor(1000);
  expect(app.shows("id:suggestion:WEB-88")).toBe(true);

  await app.drag("id:suggestion:WEB-88", { x: -200, y: 0 });
  await app.waitFor("text:Dismissed WEB-88");
  expect(app.shows("id:suggestion:WEB-88")).toBe(false);
  await app.press("text:Undo");
  await app.waitFor("id:suggestion:WEB-88");

  await app.drag("id:suggestion:WEB-88", { x: 200, y: 0 });
  await app.waitFor("text:Dismissed WEB-88");
  // Its place goes to the next one Jira has.
  expect(app.shows("id:suggestion:OPS-81")).toBe(false);
  await app.press("label:Look for new suggestions");
  await app.waitFor("id:suggestion:OPS-81");
  await app.press("text:Undo");
  await app.waitFor("id:suggestion:WEB-88");

  await app.drag("id:suggestion:WEB-88", { x: 200, y: 0 });
  await app.waitFor("text:Dismissed WEB-88");
  const again = await open("./App.tsx", { ...evening, storage: app.storage() });
  await again.waitFor("id:suggestion:OPS-77");
  await again.clock!.runFor(2000);
  expect(again.shows("id:suggestion:WEB-88")).toBe(false);
});

test("without suggestions the day says where they come from", async () => {
  const app = await start();
  for (const key of ["WEB-88", "OPS-77"]) {
    await app.drag(`id:suggestion:${key}`, { x: 200, y: 0 });
    await app.waitFor(`text:Dismissed ${key}`);
  }
  expect(app.texts("id:nothing")[0]).toContain("your comments and changes in Jira");
});

test("forgotten time is found by number and logged from the search", async () => {
  const app = await start();
  await app.press("text:Find a ticket");
  await app.waitFor("text:Worked on, not logged");
  await app.type("id:query", "45m 204");
  await app.waitFor("id:log:YLOG-204");
  expect(app.texts("id:hint")).toEqual(["45m goes to today, 16:30 – 17:15"]);
  await app.press("id:log:YLOG-204");
  await app.waitFor("text:Logged 45m to YLOG-204");
});

test("the rest of Jira follows my own tickets", async () => {
  const app = await start();
  await app.press("text:Find a ticket");
  await app.type("id:query", "dash");
  await app.waitFor("text:WEB-17");
  expect(app.shows("text:Everything in Jira")).toBe(true);
  await app.type("id:query", "zzz");
  await app.waitFor("text:/^Nothing found/");
});

test("dragging the block moves it, dragging an edge changes its length", async () => {
  const app = await start();
  await app.press("text:Log time");
  await app.waitFor("id:slot");
  expect(app.texts("id:span")).toEqual(["12:45 – 14:30"]);
  await app.drag("id:slot", { x: 0, y: -52 });
  expect(app.texts("id:span")).toEqual(["11:45 – 13:30"]);
  expect(app.texts("id:clash")).toEqual(["Overlaps YLOG-401"]);
  await app.drag("id:slot", { x: 0, y: 26 });
  await app.drag("id:grip:bottom", { x: 0, y: 26 });
  expect(app.texts("id:span")).toEqual(["12:15 – 14:30"]);
  await app.drag("id:grip:top", { x: 0, y: 26 });
  expect(app.texts("id:span")).toEqual(["12:45 – 14:30"]);
  await app.press("label:Previous day");
  expect(app.texts("id:day")).toEqual(["Yesterday"]);
});

test("without a connection the entry waits, survives a restart and goes out once", async () => {
  const app = await start();
  await app.press("label:Settings");
  await app.press("id:connection");
  await app.press("label:Close");
  await app.press("text:Log 1h 45m");
  await app.clock!.runFor(1000);
  await app.waitFor("text:1 entry is waiting for a connection");
  const queue = app.storage()["demo:queue"];
  expect(JSON.parse(queue).length).toBe(1);

  const again = await open("./App.tsx", { ...evening, storage: { "demo:queue": queue } });
  await again.clock!.runFor(3000);
  expect(JSON.parse(again.storage()["demo:queue"])).toEqual([]);
  expect(again.texts("id:left")).toEqual(["2h 25m to log"]);

  await app.press("label:Settings");
  await app.press("id:connection");
  await app.press("label:Close");
  await app.clock!.runFor(3000);
  expect(app.shows("id:waiting")).toBe(false);
  expect(app.count("text:WEB-88")).toBe(1);
});

test("a logged entry can be changed and deleted", async () => {
  const app = await start();
  await app.press("text:Rework weekly progress model");
  await app.waitFor("text:Change entry");
  await app.drag("id:grip:bottom", { x: 0, y: 26 });
  await app.press("id:save");
  await app.clock!.runFor(2000);
  expect(app.texts("id:left")).toEqual(["3h 40m to log"]);
  await app.press("text:Rework weekly progress model");
  await app.press("text:Delete");
  await app.clock!.runFor(2000);
  expect(app.shows("text:Rework weekly progress model")).toBe(false);
});

test("a block held at the edge of the timeline keeps scrolling", async () => {
  const app = await start();
  await app.press("text:Log time");
  await app.dragAndHold("id:slot", { x: 0, y: -190 });
  const first = app.texts("id:span")[0];
  await app.clock!.runFor(1000);
  expect(app.texts("id:span")[0] === first).toBe(false);
  await app.drop();
  const last = app.texts("id:span")[0];
  await app.clock!.runFor(1000);
  expect(app.texts("id:span")[0]).toBe(last);
});

test("writing a note leaves the timeline and the button above the keyboard", async () => {
  for (const [height, keyboard, top, bottom] of [[874, 336, 59, 34], [667, 260, 20, 0]]) {
    const app = await open("./App.tsx", { clock: evening.clock, width: 390, height, safeArea: { top, bottom }, keyboardHeight: keyboard });
    await app.waitFor("text:Log 1h 45m");
    await app.press("text:Log time");
    await app.type("id:note", "Standup");
    await app.clock!.runFor(1000);
    const save = app.layout("id:save")!;
    expect(save.y + save.height).toBe(height - keyboard - 12);
    const timeline = app.layout("id:timeline")!;
    expect(timeline.height).toBeGreaterThan(height > 700 ? 130 : 40);
    expect(app.layout("id:slot")!.y - timeline.y).toBeLessThan(20);
  }
});
