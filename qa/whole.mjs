import { checkout, openTools } from "./steps.mjs";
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
        path: "qa/round15/regression/round11/" + name + ".png",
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
      [10, 1],
      [10, 1],
    ]) {
      await hit(".newPouch");
      await el(".bagForm[open] .bagGrind").selectOption(String(grind));
      await el(".bagForm[open] .remaining").fill(String(grams));
      await hit(".bagForm[open] .btn");
    }
    await hit(".openWeek");
    for (const i of [1]) {
      await hit(".day:nth-child(" + i + ")");
      await el(".slotRecipe").selectOption("bag0");
      await el(".dayDose").fill("20");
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
      await shot("before");
      console.log(await p.locator("main").innerText());
      await hit(".openReceiving");
      await el(".moveRow").waitFor();
      await shot("before-review");
      console.log(await p.locator("main").innerText());
    } else {
      await hit(".openSupply");
      await el(".packJump").waitFor();
      assert.equal(await p.locator(".doseLine[data-state=missing]").count(), 1);
      assert.equal(await p.locator(".sourceBalance").count(), 2);
      await shot(
        stage === "edge"
          ? "edge-recheck"
          : (lang === "ar" ? "ar-" : "") +
              (width === 1440 ? "desktop" : width === 390 ? "mobile" : width),
      );
      const lefts = await p
        .locator(".shelfLedger>div>*:first-child")
        .evaluateAll((ns) =>
          ns.map((n) =>
            document.dir === "rtl"
              ? n.getBoundingClientRect().right
              : n.getBoundingClientRect().left,
          ),
        );
      assert.ok(Math.max(...lefts) - Math.min(...lefts) < 2);
      await hit(".lang");
      await hit(".packJump");
      assert.ok(
        await el(".packPicker fieldset").evaluate(
          (e) => document.activeElement === e,
        ),
      );
      await hit(".previewBuy");
      await p.keyboard.press("Escape");
      assert.deepEqual((await data()).lines, old.lines);
      await hit(".lang");
      await hit(".previewBuy");
      await el(".confirmBuy").dblclick();
      await el(".stockSuccess").waitFor();
      await p.reload();
      await el(".doseLine[data-state=cart]").waitFor();
      assert.ok(
        await el(".doseLine[data-state=cart]").evaluate((e) => {
          const style = getComputedStyle(e);
          return (
            style.backgroundColor === "rgba(0, 0, 0, 0)" &&
            getComputedStyle(e.querySelector("span")).color !==
              getComputedStyle(e.parentElement).backgroundColor
          );
        }),
      );
      await hit(".returnPlan");
      await p.goBack();
      await el(".fullyCovered").waitFor();
      assert.equal(await p.locator(".previewBuy").count(), 0);
      const packed = await data();
      assert.deepEqual(packed.bags, old.bags);
      assert.equal(packed.lines[0].qty, 1);
      assert.equal(packed.lines[0].forDays[0].grams, 20);
      if (stage === "after" && width === 360 && lang === "ar")
        await shot("after");
      await hit(".fullyCovered button");
      await hit("main .btn");
      await checkout(p);
      await el(".openReceiving").waitFor();
      await hit(".openReceiving");
      await hit(".toSupply");
      await el(".receiptFirst").waitFor();
      assert.equal(await p.locator(".previewBuy").count(), 0);
      await hit(".shopAnyway");
      await hit(".packMode button:last-child");
      await hit(".weightOptions button:last-child");
      assert.equal(await p.locator(".receiptFirst").count(), 0);
      await el(".previewBuy").waitFor();
      await p.reload();
      await el(".receiptFirst").waitFor();
      await hit(".receiptLink");
      await hit(".importUnits");
      await el(".reviewAssignments:enabled").waitFor();
      await hit(".toSupply");
      await el(".swapLink").waitFor();
      assert.equal(await p.locator(".previewBuy").count(), 0);
      await hit(".swapLink");
      await hit(".reviewAssignments");
      await hit(".applyAssignments");
      await el(".undoAssignments").waitFor();
      // A keyboard user can focus the disclosure before the route's next animation frame.
      await p.evaluate(() => {
        const watch = new MutationObserver(() => {
          const next = document.querySelector(".need summary");
          if (next) {
            watch.disconnect();
            next.focus();
          }
        });
        watch.observe(document.body, { childList: true, subtree: true });
      });
      await hit(".toSupply");
      await el(".fullyCovered").waitFor();
      await p.evaluate(
        () =>
          new Promise((done) =>
            requestAnimationFrame(() =>
              requestAnimationFrame(() => done(true)),
            ),
          ),
      );
      assert.ok(
        await el(".need summary").evaluate((e) => e === document.activeElement),
      );
      await p.keyboard.press("Enter");
      await el(".doseLine[data-state=assigned]").waitFor();
      const end = await data();
      assert.equal(end.bags.length, 3);
      assert.equal(end.slots[0].uid, end.bags[0].uid);
      assert.deepEqual(end.bags.slice(1), old.bags);
      assert.equal(end.bags[0].uses.length, 0);
      console.log("whole dose ok", width, lang);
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
