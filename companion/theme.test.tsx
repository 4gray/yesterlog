import { expect, open, test } from "nsh/test";
import { contrastRatio } from "../src/domain/themes";
import { THEMES } from "./src/theme";

const evening = { clock: { time: new Date(2026, 5, 17, 18, 40) }, safeArea: { top: 47, bottom: 34 } };
const background = (app: Awaited<ReturnType<typeof open>>, selector: string) => app.viewStyle(selector)?.backgroundColor;

test("the app follows the phone's appearance", async () => {
  const app = await open("./App.tsx", { ...evening, colorScheme: "dark" });
  await app.waitFor("id:log");
  const dark = background(app, "id:log");
  await app.setColorScheme("light");
  const light = background(app, "id:log");
  expect([dark, light]).toEqual(["#a9c4adff", "#4f6b55ff"]);
});

test("a chosen theme and appearance survive a restart", async () => {
  const app = await open("./App.tsx", evening);
  await app.waitFor("label:Settings");
  await app.press("label:Settings");
  await app.press("label:Catppuccin");
  await app.press("text:Dark");
  const storage = app.storage();
  expect(JSON.parse(storage.theme)).toEqual({ name: "Catppuccin", appearance: "dark" });

  const again = await open("./App.tsx", { ...evening, storage });
  await again.waitFor("id:log");
  expect(background(again, "id:log")).toBe("#89b4faff");
  await again.press("label:Settings");
  await again.press("text:System");
  await again.press("label:Close");
  await again.clock!.runFor(1000);
  expect(background(again, "id:log")).toBe("#1e66f5ff");
});

test("a theme this version does not know falls back to Yesterlog", async () => {
  const app = await open("./App.tsx", { ...evening, storage: { theme: '{"name":"Gone","appearance":"sepia"}' } });
  await app.waitFor("id:log");
  expect(background(app, "id:log")).toBe("#4f6b55ff");
});

test("words stay readable in every theme", () => {
  const faint = THEMES.flatMap(({ name, light, dark }) =>
    [light, dark].flatMap((c) =>
      (
        [
          ["text", c.text, c.page], ["text on soft", c.text, c.soft], ["muted", c.muted, c.page], ["muted on soft", c.muted, c.soft],
          ["muted on wash", c.muted, c.wash], ["muted on card", c.muted, c.card], ["button", c.onAccent, c.accent], ["pill", c.accentText, c.accentSoft],
          ["link", c.accentText, c.page], ["owed", c.owed, c.page], ...c.projects.map(({ ink }, index) => [`ticket ${index}`, ink, c.card])
        ] as [string, string, string][]
      )
        .filter(([, ink, ground]) => contrastRatio(ink, ground) < 4.5)
        .map(([what, ink, ground]) => `${name} ${c === light ? "light" : "dark"}: ${what} ${contrastRatio(ink, ground).toFixed(2)}`)
    )
  );
  expect(faint).toEqual([]);
});
