import { checkout } from "./steps.mjs";
import { testReceive } from "./receive.mjs";
import { testSupply } from "./supply.mjs";
import { testWeek } from "./week.mjs";
import { testTasting } from "./tasting.mjs";
import { testBox } from "./box.mjs";
import { testCompare } from "./compare.mjs";
import { testShelf } from "./shelf.mjs";
import { testStore } from "./store.mjs";
import { preview } from "vite";
import { chromium } from "playwright";
import { existsSync, writeFileSync } from "node:fs";
import assert from "node:assert/strict";
let port = 4714;
const start = () =>
  preview({ preview: { host: "127.0.0.1", port, strictPort: true } });
const server = await start().catch((e) => {
  if (e.code !== "EACCES") throw e;
  port = 14714;
  console.log("Reserved 4714, using 14714");
  return start();
});
let browser;
const base = "http://127.0.0.1:" + port,
  errors = [],
  metrics = [];
try {
  const exe =
    process.env.LOCALAPPDATA +
    "/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-win64/chrome-headless-shell.exe";
  browser = await chromium.launch(
    existsSync(exe) ? { executablePath: exe } : {},
  );
  await testReceive(browser, base, errors);
  await testSupply(browser, base, errors);
  await testWeek(browser, base, errors);
  await testTasting(browser, base, errors);
  await testBox(browser, base, errors);
  await testCompare(browser, base, errors);
  await testShelf(browser, base, errors);
  for (const width of [390, 1440, 768, 360]) {
    const context = await browser.newContext({
      viewport: { width, height: width === 1440 ? 900 : 844 },
      reducedMotion: "reduce",
    });
    const page = await context.newPage();
    page.setDefaultTimeout(15000);
    page.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("response", (r) => {
      if (r.status() >= 400) errors.push(r.url());
    });
    await page.addInitScript(() => {
      window.metrics = { lcp: 0, cls: 0 };
      new PerformanceObserver((l) => {
        for (let e of l.getEntries())
          if (!e.hadRecentInput) window.metrics.cls += e.value;
      }).observe({ type: "layout-shift", buffered: true });
      new PerformanceObserver((l) => {
        window.metrics.lcp = l.getEntries().at(-1).startTime;
      }).observe({ type: "largest-contentful-paint", buffered: true });
    });
    const click = (s) => page.locator(s).first().click(),
      btn = (s) =>
        page.getByRole("button", { name: s, exact: true }).first().click();
    async function shot(name) {
      await page.waitForSelector("main");
      await page.evaluate(() => document.fonts.ready);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - innerWidth,
      );
      if (overflow > 0) errors.push([width, page.url(), name, overflow]);
      if (name)
        await page.screenshot({
          path: "qa/round15/regression/" + width + "-" + name + ".png",
          fullPage: !["home", "hand", "steps"].includes(name),
        });
    }
    await page.goto(base);
    await shot("home");
    await page.waitForTimeout(300);
    metrics.push({ width, ...(await page.evaluate(() => window.metrics)) });
    await btn("التالي");
    await btn("السابق");
    await click(".intro .under");
    await click("#match fieldset:first-child button:first-child");
    await btn("فاكهية");
    await click("#match .btn");
    await shot("match");
    await click(".cards a");
    await shot("bag");
    await click(".green");
    await page.reload();
    await shot("brew");
    assert.equal(await page.locator("output").innerText(), "320 غ");
    await page.locator(".settings input").first().fill("-1");
    assert.ok(await page.locator(".orange").isDisabled());
    await page.locator(".settings input").first().fill("20");
    await click(".orange");
    await page.waitForTimeout(1100);
    await click("fieldset button:nth-child(2)");
    await btn("إلغاء");
    await click(".orange");
    await click(".orange");
    page.once("dialog", (d) => d.accept());
    await click(".timer .reset");
    await btn("متوسطة للتقطير");
    await btn("1,000 غ");
    assert.ok(await page.locator(".buy .btn").isDisabled());
    await btn("250 غ");
    await click(".buy .btn");
    await shot("cart");
    await click("main .btn");
    await checkout(page);
    await shot("receipt");
    await page.reload();
    await click(".line .under");
    assert.equal(await page.locator("select").inputValue(), "16");
    await page.goBack();
    await page.waitForSelector(".line");
    await click(".lang");
    await page.waitForSelector("html[dir=ltr]");
    for (const route of [
      "/",
      "/beans",
      "/origins/1",
      "/beans/5",
      "/match",
      "/brew",
      "/cart",
      "/receipt",
    ]) {
      await page.goto(base + route);
      await shot(route === "/" ? "english" : null);
    }
    await click(".lang");
    for (const route of [
      "/beans",
      "/origins/2",
      "/beans/3",
      "/cart",
      "/checkout",
    ]) {
      await page.goto(base + route);
      await shot(null);
    }
    await page.goto(base + "/journal");
    await page.getByText("لم تُكمل تحضيرًا بعد.").waitFor();
    await page.goto(base + "/brew?id=0&tool=0&dose=20&ratio=16");
    await click(".custom");
    const field = (n) => page.locator(".editor input").nth(n);
    await field(7).fill("98");
    assert.ok(await page.locator(".editor .btn").isDisabled());
    await field(7).fill("100");
    await field(2).fill("90");
    assert.ok(await page.locator(".editor .btn").isDisabled());
    await field(2).fill("30");
    await field(1).fill("20");
    await shot("steps");
    await click(".editor .btn");
    await page.reload();
    assert.ok(page.url().includes("schedule="));
    assert.ok((await page.locator(".step").first().innerText()).includes("64"));
    await click(".mode");
    await shot("hand");
    await click(".orange");
    await page.waitForTimeout(1100);
    await page.reload();
    await page.getByText("إيقاف مؤقت", { exact: true }).waitFor();
    if (width === 390) {
      const other = await page.context().newPage();
      await other.bringToFront();
      const cdp = await page.context().newCDPSession(page);
      await cdp.send("Page.setWebLifecycleState", { state: "frozen" });
      await page.waitForTimeout(2200);
      await cdp.send("Page.setWebLifecycleState", { state: "active" });
      await page.bringToFront();
      await other.close();
      await page.waitForTimeout(300);
      assert.ok(
        Number(
          (await page.locator(".dial strong").innerText()).split(":")[1],
        ) >= 3,
      );
    }
    await click(".orange");
    const frozen = await page.locator(".dial strong").innerText();
    await page.reload();
    await page.waitForTimeout(1050);
    assert.equal(await page.locator(".dial strong").innerText(), frozen);
    await click(".orange");
    await page.waitForFunction(
      () => JSON.parse(localStorage.getItem("roast.v1")).clock.start > 0,
    );
    await page.evaluate(() => {
      const v = JSON.parse(localStorage.getItem("roast.v1"));
      v.stamp -= 185000;
      v.clock.start -= 185000;
      localStorage.setItem("roast.v1", JSON.stringify(v));
    });
    await page.reload();
    await page.getByText("اكتمل التحضير").waitFor();
    await click(".orange");
    await page.reload();
    await page.reload();
    assert.equal(await page.locator(".journal article").count(), 1);
    await btn("التقييم والملاحظات");
    await page.locator(".journal select").selectOption("4");
    await page.locator("textarea").fill("تجربة · حلاوة أوضح بعد التبريد");
    await btn("حفظ التقييم");
    await page.reload();
    await page.getByText(/حلاوة/).waitFor();
    await shot("journal");
    assert.equal(
      await page.locator(".journal strong").getAttribute("dir"),
      "ltr",
    );
    await btn("حذف");
    await btn("تراجع عن الحذف");
    await page.locator(".journal article").waitFor();
    await click(".lang");
    await btn("Repeat or adjust");
    assert.ok(page.url().includes("schedule="));
    await page.locator(".settings input").first().fill("25");
    assert.equal(await page.locator("output").innerText(), "400 g");
    await shot("brew-en");
    if (width === 390) {
      await context.grantPermissions(["clipboard-read", "clipboard-write"], {
        origin: base,
      });
      await btn("Copy recipe link");
      await page.getByText("Copied", { exact: true }).waitFor();
      const shared = await page.evaluate(() => navigator.clipboard.readText());
      assert.equal(shared, page.url());
      assert.ok(!shared.includes("notes"));
      await click(".buy .btn");
      await click("main .btn");
      await checkout(page);
      await page.reload();
      await click(".line .under");
      assert.equal(page.url(), shared);
      await click(".custom");
      await btn("Defaults");
      await btn("Cancel");
      assert.equal(page.url(), shared);
      await click(".mode");
      await page.keyboard.press("Escape");
      await page.locator(".hand").waitFor({ state: "detached" });
    }
    await click(".lang");
    if (width === 390) {
      await page.goto(base + "/brew?id=1&tool=1&dose=23&ratio=17");
      await click(".orange");
      await click("fieldset button:nth-child(3)");
      await btn("إيقاف وتغيير");
      assert.equal(await page.locator("select").inputValue(), "12");
      await click("fieldset button:nth-child(2)");
      await page.locator("select").selectOption("17");
      await click(".buy .btn");
      await click(".line .under");
      await btn("خشنة");
      await click(".buy .btn");
      await page.locator(".line .under").last().click();
      await click(".buy .btn");
      assert.equal(await page.locator(".line").count(), 2);
      assert.ok((await page.locator(".line").last().innerText()).includes("2"));
      await click("main .btn");
      await checkout(page);
      await page.reload();
      await page.locator(".line .under").last().click();
      assert.equal(await page.locator("select").inputValue(), "17");
      assert.equal(
        await page.locator(".settings input").first().inputValue(),
        "23",
      );
      assert.ok(page.url().includes("tool=1"));
      await click(".lang");
      await page.waitForSelector("html[dir=ltr]");
      assert.equal(await page.locator("output").innerText(), "391 g");
      await page.goto(base + "/beans");
      await page.locator("select").nth(1).selectOption("5");
      await page.locator("select").last().selectOption("1");
      await page.getByText(/No results/).waitFor();
      await btn("Reset");
      assert.equal(await page.locator(".cards a").count(), 9);
      await page.evaluate(() => localStorage.setItem("roast.v1", "{broken"));
      await page.goto(base + "/cart");
      assert.equal(await page.locator(".line").count(), 0);
      await page.addInitScript(() => {
        Storage.prototype.setItem = () => {
          throw Error("blocked");
        };
      });
      await page.reload();
      await page.waitForSelector("aside");
    }
    if (width === 1440) {
      await page.emulateMedia({ reducedMotion: "no-preference" });
      await page.goto(base);
      await click(".controls button:last-child");
      await page.waitForFunction(
        () =>
          document
            .querySelector(".intro h1")
            ?.textContent.includes("Colombia") ||
          document.querySelector(".intro h1")?.textContent.includes("كولومبيا"),
      );
      await page.waitForTimeout(550);
      await shot("second");
    }
    await context.close();
  }
  await testStore(browser, base, errors);
  console.log({ metrics, errors });
  writeFileSync(
    new URL("round15/regression/results.json", import.meta.url),
    JSON.stringify({ metrics, errors }, null, 2),
  );
  assert.deepEqual(errors, []);
} finally {
  await browser?.close();
  await server.close();
}
