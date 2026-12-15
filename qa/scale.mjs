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
        path: "qa/round15/regression/round13/" + name + ".png",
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
    if (await el(".menu").isVisible()) await hit(".menu");
    await hit('nav a[href="/brew"]');
    await hit(".timer .orange");
    await hit(".mode");
    await el(".hand[open]").waitFor();
    if (stage === "before") {
      await shot("before");
      console.log(await el(".hand").innerText());
    } else {
      const started = await data();
      const at = async (s) => {
        await p.clock.setFixedTime(new Date(started.stamp + s * 1000));
        await p.waitForTimeout(350);
      };
      const enter = async (raw) => el("#manualReading").fill(raw);
      await hit(".logPour");
      await enter("٥٤٫٥");
      await at(41);
      await el(".storeReading").press("Enter");
      await el('.logPour[data-step="1"]').waitFor();
      assert.deepEqual((await data()).scale.values, { 0: 54.5 });
      await hit('.logPour[data-step="1"]');
      await enter("٥٣");
      assert.ok(await el(".storeReading").isDisabled());
      await enter("٢٦٠");
      assert.ok((await el(".measureHint").innerText()).includes("0"));
      await hit(".storeReading");
      await hit('.logPour[data-step="0"]');
      await hit(".eraseReading");
      await hit('.logPour[data-step="0"]');
      await enter("٠");
      await hit(".storeReading");
      await hit(".actions .orange");
      await p.reload();
      await el('.logPour[data-step="1"]').waitFor();
      assert.deepEqual((await data()).scale.values, { 0: 0, 1: 260 });
      await hit(".lang");
      await hit(".timer .orange");
      await at(82);
      await hit(".mode");
      await hit('.logPour[data-step="2"]');
      await enter("٢٦٨");
      if (stage === "edge") await shot("edge-recheck");
      await p.keyboard.press("Escape");
      await hit(".hand .mode");
      await hit(".lang");
      await hit(".mode");
      await hit('.logPour[data-step="2"]');
      await enter("٢٦٨");
      assert.ok((await el(".pour").innerText()).includes("320"));
      assert.ok((await el(".measureHint").innerText()).includes("52"));
      if (stage === "after")
        await shot(
          (lang === "ar" ? "ar-" : "") +
            (width === 1440 ? "desktop" : width === 390 ? "mobile" : width),
        );
      await at(123);
      await hit(".storeReading");
      assert.deepEqual((await data()).scale.values, { 0: 0, 1: 260, 2: 268 });
      await hit('.logPour[data-step="3"]');
      await enter("335");
      await at(183);
      await hit(".storeReading");
      await el(".scaleReport").waitFor();
      const finished = await data();
      assert.equal(finished.book.length, 1);
      assert.deepEqual(finished.book[0].readings, {
        0: 0,
        1: 260,
        2: 268,
        3: 335,
      });
      if (stage === "after" && [390, 1440].includes(width))
        await shot("result-" + lang + "-" + width);
      await p.locator(".meterRow").nth(2).click();
      await hit(".eraseReading");
      await hit(".timer .orange");
      await p.reload();
      await el(".journal .scaleReport").waitFor();
      assert.deepEqual((await data()).book[0].readings, {
        0: 0,
        1: 260,
        3: 335,
      });
      if (stage === "after" && width === 390 && lang === "ar")
        await shot("after");
      await hit(".journal article .btn");
      await hit(".timer .orange");
      await hit(".logPour");
      await hit(".useTarget");
      await hit(".storeReading");
      p.once("dialog", (d) => d.accept());
      await hit(".timer .reset");
      assert.equal((await data()).scale, null);
      await at(190);
      await hit(".timer .orange");
      assert.equal((await data()).scale, null);
      assert.equal((await data()).book.length, 1);
      p.once("dialog", (d) => d.accept());
      await hit(".timer .reset");
      await p.waitForFunction(
        () => JSON.parse(localStorage.getItem("roast.v1")).stamp === 0,
      );
      if (width === 360) {
        for (const [tool, ratio, secs, steps] of [
          [1, 18, 36, 2],
          [2, 12, 78, 2],
          [0, 10, 95, 1],
        ]) {
          const custom =
            tool === 0 ? "&schedule=0,1,35,8,80,11,120,100,180" : "";
          await p.goto(
            base +
              "/brew?id=0&tool=" +
              tool +
              "&dose=" +
              (tool === 0 ? 1 : 20) +
              "&ratio=" +
              ratio +
              custom,
          );
          await hit(".timer .orange");
          const v = await data();
          await p.clock.setFixedTime(new Date(v.stamp + secs * 1000));
          await p.waitForTimeout(420);
          assert.equal(await p.locator(".logPour").count(), steps);
          await hit(".logPour");
          await hit(".useTarget");
          await hit(".increment");
          await hit(".storeReading");
          assert.ok((await data()).scale.values[tool === 0 ? 1 : 0] >= 1);
          p.once("dialog", (d) => d.accept());
          await hit(".timer .reset");
          await p.waitForFunction(
            () => JSON.parse(localStorage.getItem("roast.v1")).stamp === 0,
          );
        }
      }
      if (width === 390) {
        await p.evaluate(() => {
          const v = JSON.parse(localStorage.getItem("roast.v1"));
          const r = {
            id: 0,
            tool: 0,
            dose: 20,
            ratio: 17,
            schedule: [0, 20, 45, 55, 90, 80, 130, 100, 180],
          };
          v.bags = [
            {
              uid: "weekly",
              initial: 50,
              weight: 250,
              grind: 1,
              recipe: r,
              source: "",
              opened: "2024-01-01",
              uses: [],
            },
          ];
          v.slots = [
            {
              day: new Date().toLocaleDateString("sv-SE"),
              uid: "weekly",
              r,
              name: "custom",
              stamp: 0,
            },
          ];
          v.book.push({ r, stamp: 1, notes: "legacy", score: 3 });
          localStorage.setItem("roast.v1", JSON.stringify(v));
        });
        await p.goto(base + "/week");
        await el(".weekly").waitFor();
        await hit(".runDay");
        await hit(".logPour");
        await enter("٦٨");
        await hit(".storeReading");
        const d = await data();
        assert.deepEqual(d.scale.values, { 0: 68 });
        assert.equal(d.bags[0].uses.length, 0);
        await p.reload();
        await el(".actualSummary").waitFor();
        await p.clock.setFixedTime(new Date(d.stamp + 184000));
        await el(".scaleReport").waitFor();
        await hit(".timer .orange");
        await p.reload();
        await el(".journal").waitFor();
        const end = await data();
        assert.equal(end.book.length, 3);
        assert.equal(end.book[2].notes, "legacy");
        assert.deepEqual(end.book[0].readings, { 0: 68 });
        assert.deepEqual(end.book[0].r, d.slots[0].r);
        assert.equal(end.bags[0].uses.length, 1);
        assert.equal(end.bags[0].uses[0].grams, 20);
      }
      console.log("scale ok", width, lang);
    }
    assert.deepEqual(errors, []);
    await p.context().close();
  }
  if (stage === "before") await trial(390, "ar");
  else if (stage === "edge") await trial(360, "ar");
  else if (stage === "week") await trial(390, "ar");
  else
    for (const width of [360, 1440, 390, 768])
      for (const lang of ["ar", "en"]) await trial(width, lang);
} finally {
  await browser?.close();
  await server.close();
}
