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
        path: "qa/round15/" + name + ".png",
        fullPage: false,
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
    await hit('nav a[href="/shelf"]');
    await hit(".newPouch");
    await hit(".bagForm[open] .btn");
    if (await el(".menu").isVisible()) await hit(".menu");
    await hit('nav a[href="/brew"]');
    const original = await data();

    await el(".pickBag").selectOption(original.bags[0].uid);
    await hit(".actions .orange");
    await hit(".mode");
    const start = await data();
    const at = async (s) => {
      await p.clock.setFixedTime(new Date(start.stamp + s * 1000));
      await p.waitForTimeout(410);
    };
    const record = async (i, v) => {
      await hit('.logPour[data-step="' + i + '"]');
      if (v === null) await hit(".eraseReading");
      else {
        await el("#manualReading").fill(String(v));
        await el(".storeReading").press("Enter");
      }
    };
    await at(42);
    await record(1, 150);
    if (stage === "before") {
      await shot("before");
      console.log(await el(".hand").innerText());
    } else {
      const cells = () => p.locator(".splitWater td").allTextContents();
      const expected = ["240", "92.7", "242.7", "320", "77.3", "320"];
      await el(".splitToggle").press("Enter");
      assert.deepEqual(await cells(), expected);
      await shot(
        stage === "edge"
          ? "edge-check"
          : (lang === "ar" ? "ar-" : "") +
              (width === 1440 ? "desktop" : width === 390 ? "mobile" : width),
      );
      assert.ok(
        await el(".hand").evaluate((e) => e.scrollHeight <= e.clientHeight + 1),
      );
      console.log(
        width,
        lang,
        await el(".hand").evaluate((e) => e.scrollHeight - e.clientHeight),
      );
      await record(1, "١٣٨");
      assert.deepEqual(await cells(), [
        "240",
        "99.3",
        "237.3",
        "320",
        "82.7",
        "320",
      ]);
      await record(1, 320);
      assert.equal((await cells()).length, 0);
      await record(1, 322.5);
      assert.match(await el(".splitWater").innerText(), /2.5/);
      await record(0, 0);
      await record(1, null);
      assert.equal((await cells()).length, 9);
      await record(0, null);
      assert.equal(await p.locator(".splitToggle").count(), 0);
      await record(1, 150);
      await hit(".actions .orange");
      await hit(".mode");
      await hit(".lang");
      assert.deepEqual(await cells(), expected);
      await p.reload();
      await hit(".splitToggle");
      assert.deepEqual(await cells(), expected);
      await hit(".timer .orange");
      await at(82);
      await hit(".mode");
      await el(".splitWater [aria-current]").waitFor();
      if (stage === "after" && width === 360 && lang === "en")
        await shot("after");
      await hit(".mode");
      await at(123);
      await hit(".mode");
      assert.match(await el(".splitWater").innerText(), /passed|مرّ/);
      await record(3, 315);
      assert.match(await el(".splitWater").innerText(), /Final|آخر/);
      await record(3, null);
      assert.deepEqual(await cells(), expected);
      const end = await data();
      for (const k of ["bags", "book", "r", "stamp"])
        assert.deepEqual(end[k], start[k]);
      assert.deepEqual(end.scale.values, { 1: 150 });
      p.once("dialog", (d) => d.accept());
      await hit(".reset");
      assert.equal((await data()).scale, null);
      await hit(".timer .orange");
      await record(0, 50);
      assert.equal(await p.locator(".splitWater").count(), 0);
      console.log("split ok", width, lang);
    }
    assert.deepEqual(errors, []);
    await p.context().close();
  }
  if (stage === "before") await trial(360, "ar");
  else if (stage === "edge") await trial(360, "ar");
  else if (stage === "week") await trial(390, "ar");
  else
    for (const width of [360, 1440, 390, 768])
      for (const lang of ["ar", "en"]) await trial(width, lang);
} finally {
  await browser?.close();
  await server.close();
}
