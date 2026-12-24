import { openTools } from "./steps.mjs";
import { preview, createServer } from "vite";
import { chromium } from "playwright";
import assert from "node:assert/strict";
const stage = process.argv[2];
const opts = { host: "127.0.0.1", port: 14714, strictPort: true };
const server =
  stage === "edge"
    ? await createServer({ server: opts })
    : await preview({ preview: opts });
let browser;
try {
  if (stage === "edge") await server.listen();
  browser = await chromium.launch({
    executablePath:
      process.env.LOCALAPPDATA +
      "/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-win64/chrome-headless-shell.exe",
  });
  const base = "http://127.0.0.1:14714";
  async function trial(width, lang) {
    const p = await browser.newPage({
      viewport: { width, height: width > 900 ? 900 : 844 },
      reducedMotion: "reduce",
      hasTouch: width < 900,
      timezoneId: "Asia/Riyadh",
    });
    p.setDefaultTimeout(15000);
    p.setDefaultNavigationTimeout(45000);
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    const el = (s) => p.locator(s).first(),
      hit = (s) => (width < 900 ? el(s).tap() : el(s).click());
    const shot = async (name) => {
      await p.evaluate(() => {
        scrollTo(0, 0);
        return document.fonts.ready;
      });
      await p.screenshot({
        path: "qa/round15/regression/round10/" + name + ".png",
        fullPage: true,
      });
      assert.ok(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
    };
    const data = () =>
      p.evaluate(() =>
        navigator.locks.request("roast.v1", () =>
          JSON.parse(localStorage.getItem("roast.v1")),
        ),
      );
    await p.goto(base);
    await el(".lang").waitFor();
    if (lang === "en") await hit(".lang");
    await openTools(p);
    await hit('a[href="/shelf"]:visible');
    for (const [grams, grind] of [
      [40, 1],
      [80, 2],
      [10, 0],
    ]) {
      await hit(".newPouch");
      await el(".bagForm[open] .bagGrind").selectOption(String(grind));
      await el(".bagForm[open] .remaining").fill(String(grams));
      await hit(".bagForm[open] .btn");
    }
    await hit(".openWeek");
    for (const i of [1, 2]) {
      await hit(".day:nth-child(" + i + ")");
      await el(".slotRecipe").selectOption("bag0");
      await el(".dayDose").fill(i === 1 ? "30" : "20");
      if (i === 2) await hit(".repeatDays button:nth-child(3)");
      await hit(".saveDay");
    }
    const old = await data();
    console.log(
      old.bags.map((b) => [b.initial, b.grind]),
      old.slots.map((x) => x.r.dose),
    );
    if (stage === "before") {
      await hit(".openSupply");
      await hit(".openReceiving");
      await el(".moveRow").waitFor();
      await shot("before");
      console.log(await p.locator("main").innerText());
    } else {
      await hit(".rescueWeek");
      // The plan is computed after the press, so wait for it.
      const count = (n) =>
        p.waitForFunction(
          (n) => document.querySelectorAll(".impactDay.proposed").length === n,
          n,
        );
      await count(1);
      async function contrast() {
        const ratio = await el(".pinDay").evaluate((e) => {
          const l = (s) =>
            s
              .match(/\d+/g)
              .slice(0, 3)
              .map((n) => n / 255)
              .map((v) =>
                v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4,
              )
              .reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0.05);
          const c = getComputedStyle(e),
            r = l(c.color) / l(c.backgroundColor);
          return Math.max(r, 1 / r);
        });
        assert.ok(ratio >= 4.5, "pin contrast " + ratio);
        assert.equal(
          await p
            .locator(".moveRow aside:empty:visible,.dayActions:empty:visible")
            .count(),
          0,
        );
      }
      await contrast();
      await hit(".pinDay");
      await contrast();
      await hit(".maximize");
      await count(1);
      await hit(".lang");
      await p.reload();
      await el(".pinDay[aria-pressed=true]").waitFor();
      await count(1);
      await hit(".pinDay");
      await count(2);
      await hit(".lang");
      const tag = lang === "ar" ? "ar-" : "";
      await shot(
        stage === "edge"
          ? "edge-recheck"
          : tag +
              (width === 1440
                ? "desktop"
                : width === 390
                  ? "mobile"
                  : String(width)),
      );
      await el(".reviewAssignments").press("Enter");
      await p.keyboard.press("Escape");
      assert.deepEqual((await data()).slots, old.slots);
      await p.goBack();
      await el(".rescueWeek").waitFor();
      await hit(".rescueWeek");
      await count(2);
      await hit(".reviewAssignments");
      await el(".applyAssignments").dblclick();
      await el(".undoAssignments").waitFor();
      await p.reload();
      await el(".undoAssignments").waitFor();
      const saved = await data();
      assert.deepEqual(saved.bags, old.bags);
      assert.deepEqual(
        saved.slots.map((x) => x.uid),
        [old.bags[0].uid, old.bags[2].uid, old.bags[2].uid],
      );
      if (stage === "after" && width === 360 && lang === "ar")
        await shot("after");
      await hit(".undoAssignments");
      await el(".reviewAssignments").waitFor();
      assert.deepEqual((await data()).slots, old.slots);
      await hit(".earliest");
      await count(1);
      console.log("passed", width, lang);
    }
    assert.deepEqual(errors, []);
    await p.context().close();
  }
  if (stage === "before") await trial(1440, "en");
  else if (stage === "edge") await trial(360, "ar");
  else
    for (const width of [360, 1440, 390, 768])
      for (const lang of ["ar", "en"]) await trial(width, lang);
} finally {
  await browser?.close();
  await server.close();
}
