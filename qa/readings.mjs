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
        path: "qa/round15/regression/round14/" + name + ".png",
        fullPage: stage !== "before",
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
    async function brew(values, remove = false) {
      await el(".pickBag").selectOption(original.bags[0].uid);
      await hit(".actions .orange");
      await el(".logPour").waitFor();
      const started = await data();
      assert.ok(started.stamp);
      for (const [i, v] of values.entries()) {
        await p.clock.setFixedTime(
          new Date(started.stamp + [2, 42, 82, 122][i] * 1000),
        );
        await hit('.logPour[data-step="' + i + '"]');
        await el("#manualReading").fill(String(v));
        await hit(".storeReading");
      }
      await p.clock.setFixedTime(new Date(started.stamp + 182000));
      await el(".scaleReport").waitFor();
      if (remove) {
        await p.locator(".meterRow").last().click();
        await hit(".eraseReading");
      }
      await hit(".timer .orange");
      await el(".journal").waitFor();
    }
    await brew([50, 150, 242, 321]);
    await hit(".journal article .btn");
    await brew([60, 134, 255, 317]);
    const saved = await data();
    assert.equal(saved.book.length, 2);
    assert.equal(saved.bags[0].uses.length, 2);
    console.log(saved.book.map((e) => e.readings));
    if (stage === "before") {
      await hit(".journalCompare");
      await el(".plot").waitFor();
      await shot("before");
      console.log(await el(".compareGrid").innerText());
    } else {
      await hit(".compareManual");
      await el(".readingPanel").waitFor();
      assert.match(await el(".gapSummary").innerText(), /16/);
      assert.equal(await p.locator(".sharedGaps span").count(), 4);
      assert.match(await el(".pathPanel .peakText").innerText(), /15/);
      await shot(
        stage === "edge"
          ? "edge-check"
          : (lang === "ar" ? "ar-" : "") +
              (width === 1440 ? "desktop" : width === 390 ? "mobile" : width),
      );
      assert.match(await el(".jointData").innerText(), /134/);
      await el(".pickPour").press("Enter");
      assert.match(await el(".jointData").innerText(), /60/);
      await hit(".lang");
      await hit(".swap");
      await p.reload();
      await el(".readingPanel").waitFor();
      assert.equal(
        await el(".source0").inputValue(),
        "j" + saved.book[1].stamp,
      );
      assert.match(await el(".pathPanel .peakText").innerText(), /6/);
      await el(".targetsMode").press("Enter");
      await el(".seek input").press("End");
      assert.equal(await el(".seek input").inputValue(), "180");
      await hit(".manualMode");
      await hit(".lang");
      await hit(".compareHead button");
      await p.goBack();
      await el(".readingPanel").waitFor();
      await hit(".fork");
      await el(".copyName").fill("Morning");
      await hit(".variantDialog .btn");
      await el(".favRow").waitFor();
      assert.equal(
        await p.locator(".pathPanel:nth-child(2) .absent").count(),
        4,
      );
      assert.equal(await p.locator(".sharedGaps").count(), 0);
      await el(".source1").selectOption("s3");
      assert.equal(
        await p.locator(".pathPanel:nth-child(2) tbody tr").count(),
        2,
      );
      assert.equal(await p.locator(".sharedGaps").count(), 0);
      const compareState = await data();
      assert.deepEqual(compareState.book, saved.book);
      assert.deepEqual(compareState.bags, saved.bags);
      assert.ok(
        await el(
          '.source1 option[value="j' + saved.book[0].stamp + '"]',
        ).isDisabled(),
      );
      await el(".source1").selectOption("j" + saved.book[1].stamp);
      await hit(".launch");
      await el(".settings input").fill("18");
      await brew([0, 126, 225, 288], true);
      const third = await data();
      assert.equal(third.bags[0].uses.length, 3);
      assert.equal(third.book[0].r.dose, 18);
      assert.deepEqual(third.book[0].readings, { 0: 0, 1: 126, 2: 225 });
      await hit(".compareManual");
      await el(".readingPanel").waitFor();
      assert.equal(await p.locator(".sharedGaps").count(), 0);
      assert.match(await el(".pathHeading").innerText(), /75%/);
      assert.equal(
        await el(".pathPanel tbody td:nth-child(3)").innerText(),
        "0",
      );
      assert.equal(
        await p.locator(".pathPanel:first-child .absent").count(),
        1,
      );
      if (stage === "after" && lang === "ar" && width === 390)
        await shot("after");
      await data();
      await p.evaluate(() => {
        const s = JSON.parse(localStorage.getItem("roast.v1"));
        s.book.push({ r: s.book[1].r, stamp: 1, notes: "legacy", score: 0 });
        localStorage.setItem("roast.v1", JSON.stringify(s));
      });
      await p.reload();
      await el(".source1").selectOption("j1");
      assert.equal(
        await p.locator(".pathPanel:nth-child(2) .absent").count(),
        4,
      );
      await hit(".compareHead button");
      await p.locator(".compareManual").nth(1).click();
      await el(".readingPanel").waitFor();
      assert.equal(
        await el(".source1").inputValue(),
        "j" + saved.book[1].stamp,
      );
      assert.deepEqual((await data()).bags, third.bags);
      assert.deepEqual((await data()).book.slice(0, 3), third.book);
      console.log("readings ok", width, lang);
    }
    assert.deepEqual(errors, []);
    await p.context().close();
  }
  if (stage === "before") await trial(1440, "en");
  else if (stage === "edge") await trial(360, "ar");
  else if (stage === "week") await trial(390, "ar");
  else
    for (const width of [360, 1440, 390, 768])
      for (const lang of ["ar", "en"]) await trial(width, lang);
} finally {
  await browser?.close();
  await server.close();
}
