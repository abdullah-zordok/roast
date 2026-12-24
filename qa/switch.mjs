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
        path: "qa/round15/regression/round12/" + name + ".png",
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
    for (const [id, grams, grind] of [
      [3, 20, 1],
      [2, 80, 2],
      [1, 35, 1],
      [0, 10, 1],
      [0, 10, 1],
    ]) {
      await hit(".newPouch");
      await el(".bagForm[open] .beanId").selectOption(String(id));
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
    await hit(".weekNav button:nth-of-type(2)");
    await hit(".day:nth-child(1)");
    await el(".slotRecipe").selectOption("bag4");
    await el(".dayDose").fill("20");
    await hit(".saveDay");
    await hit(".weekNav button:first-child");
    const old = await data();
    console.log(
      old.bags.map((b) => [b.initial, b.grind]),
      old.slots.map((x) => x.r.dose),
    );
    await hit(".resolve");
    await el(".dayEditor[open]").waitFor();
    if (stage === "before") {
      await shot("before");
      console.log(await el(".dayEditor").innerText());
    } else {
      await hit(".compareLots");
      await el(".otherCoffee").waitFor();
      assert.equal(await p.locator(".otherCoffee option").count(), 1);
      assert.equal(await el(".otherCoffee").inputValue(), old.bags[2].uid);
      await hit(".excluded summary");
      for (const reason of ["held", "grind"])
        await el("[data-reason=" + reason + "]").waitFor();
      await shot(
        stage === "edge"
          ? "edge-recheck"
          : (lang === "ar" ? "ar-" : "") +
              (width === 1440 ? "desktop" : width === 390 ? "mobile" : width),
      );
      const foot = await el(".swapFoot").boundingBox();
      for (const item of await p.locator(".swapFacts>div").all()) {
        const rect = await item.boundingBox();
        assert.ok(
          rect.y + rect.height <= foot.y + 1 ||
            rect.y >= foot.y + foot.height - 1,
        );
      }
      await hit(".showHold");
      await el(".day.planned").waitFor();
      assert.equal(await p.locator(".day.short").count(), 0);
      await p.goBack();
      await el(".otherCoffee").waitFor();
      await hit(".lang");
      await hit(".checkSwitch");
      await p.keyboard.press("Escape");
      await p.goBack();
      await el(".resolve").waitFor();
      assert.deepEqual((await data()).slots, old.slots);
      await hit(".resolve");
      await hit(".compareLots");
      await hit(".lang");
      await p.reload();
      await el(".checkSwitch").press("Enter");
      await hit(".applySwitch");
      await el(".undoSwitch").waitFor();
      await p.reload();
      await el(".undoSwitch").waitFor();
      const changed = await data();
      assert.deepEqual(changed.bags, old.bags);
      assert.deepEqual(changed.slots[0].r, { ...old.slots[0].r, id: 1 });
      assert.deepEqual(changed.slots[1], old.slots[1]);
      assert.equal(changed.slots[0].uid, old.bags[2].uid);
      await hit(".undoSwitch");
      await el(".resolve").waitFor();
      assert.deepEqual((await data()).slots, old.slots);
      await hit(".resolve");
      await hit(".compareLots");
      await hit(".checkSwitch");
      if (width === 360) {
        await p.evaluate(() => {
          const s = JSON.parse(localStorage.getItem("roast.v1"));
          s.bags[2].initial = 19;
          localStorage.setItem("roast.v1", JSON.stringify(s));
        });
        await hit(".applySwitch");
        await el(".conflict[open]").waitFor();
        assert.deepEqual((await data()).slots, old.slots);
        await p.reload();
        await el(".noOther").waitFor();
        assert.equal(await p.locator(".checkSwitch").count(), 0);
        await p.evaluate(() => {
          const s = JSON.parse(localStorage.getItem("roast.v1"));
          s.bags[2].initial = 35;
          s.bags.push({ ...s.bags[3], uid: "wholeCerrado", grind: 0 });
          localStorage.setItem("roast.v1", JSON.stringify(s));
        });
        await p.reload();
        await el(".otherCoffee").waitFor();
        assert.equal(await p.locator(".otherCoffee option").count(), 2);
        assert.equal(await el(".otherCoffee").inputValue(), old.bags[2].uid);
        await el(".otherCoffee").selectOption("wholeCerrado");
        await p.reload();
        await el(".otherCoffee").waitFor();
        assert.equal(await el(".otherCoffee").inputValue(), "wholeCerrado");
        assert.match(await el(".swapFacts").innerText(), /outside|خارج/);
        await el(".otherCoffee").selectOption(old.bags[2].uid);
        await p.evaluate(() => {
          const s = JSON.parse(localStorage.getItem("roast.v1"));
          s.bags.pop();
          localStorage.setItem("roast.v1", JSON.stringify(s));
        });
        await p.reload();
        await hit(".checkSwitch");
      }
      await hit(".applySwitch");
      await el(".runDay").waitFor();
      if (width === 360 && lang === "ar" && stage === "after")
        await shot("after");
      await el(".runDay").evaluate((b) => {
        b.click();
        b.click();
      });
      await el(".pickBag:disabled").waitFor();
      await p.reload();
      await el(".pickBag:disabled").waitFor();
      const running = await data();
      assert.equal(running.tracking.uid, old.bags[2].uid);
      assert.equal(running.r.id, 1);
      assert.deepEqual(running.bags, old.bags);
      await p.evaluate(() => {
        const s = JSON.parse(localStorage.getItem("roast.v1"));
        s.slots[0].stamp -= 181000;
        s.clock.start -= 181000;
        s.stamp -= 181000;
        s.tracking.stamp = s.stamp;
        localStorage.setItem("roast.v1", JSON.stringify(s));
      });
      await p.reload();
      await p.waitForFunction(
        () => JSON.parse(localStorage.getItem("roast.v1")).book.length === 1,
      );
      await hit(".backWeek");
      await p.reload();
      await el(".present.done").waitFor();
      const end = await data();
      assert.equal(end.book.length, 1);
      assert.equal(end.book[0].r.id, 1);
      assert.equal(end.bags[2].uses.length, 1);
      assert.equal(end.bags[2].uses[0].grams, 20);
      assert.deepEqual(end.bags.slice(0, 2), old.bags.slice(0, 2));
      assert.equal(await p.locator(".undoSwitch").count(), 0);
      console.log("switch ok", width, lang);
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
