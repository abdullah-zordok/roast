import { checkout } from "./steps.mjs";
import assert from "node:assert/strict";
export async function testStore(browser, base, errors) {
  for (const width of [1440, 390, 768, 360]) {
    const page = await browser.newPage({
      viewport: { width, height: width === 1440 ? 900 : 844 },
      reducedMotion: "reduce",
    });
    page.setDefaultTimeout(6000);
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });
    page.on("response", (r) => {
      if (r.status() >= 400) errors.push(r.url());
    });
    const click = (s) => page.locator(s).first().click();
    const shot = async (name, fullPage = false) => {
      await page.waitForSelector("main");
      await page.evaluate(() => document.fonts.ready);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - innerWidth,
      );
      if (overflow > 0) errors.push([width, page.url(), overflow]);
      if (name)
        await page.screenshot({
          path: "qa/round15/regression/round3/" + name + ".png",
          fullPage,
        });
    };
    const data = () =>
      page.evaluate(() =>
        navigator.locks.request("roast.v1", () =>
          JSON.parse(localStorage.getItem("roast.v1")),
        ),
      );
    await page.goto(base + "/gear");
    await page.waitForSelector(".gearGrid");
    await page.evaluate(() => {
      const r = { id: 0, dose: 20, ratio: 16, tool: 0 },
        line = { ...r, weight: 250, grind: 0, qty: 1 };
      localStorage.setItem(
        "roast.v1",
        JSON.stringify({
          r,
          en: false,
          lines: [line],
          receipt: [line],
          tool: 0,
          taste: 0,
          book: [{ stamp: 12345, r, score: 3, notes: "old" }],
        }),
      );
    });
    await page.reload();
    await page.waitForSelector(".gearGrid");
    const old = await data();
    assert.equal(old.book[0].notes, "old");
    assert.equal(old.receipt.length, 1);
    assert.equal(old.lines.length, 1);
    await shot(width === 1440 ? "arabic" : null, true);
    await click(".filterGear button:nth-child(3)");
    assert.equal(await page.locator(".gearGrid a").count(), 4);
    await click(".filterGear button:first-child");
    await click(".gearGrid a:last-child");
    assert.ok(await page.locator(".addGear").isDisabled());
    await page.goto(base + "/gear/3");
    await click(".addGear");
    await page.waitForSelector(".accessory");
    await page.goto(base + "/gear/3");
    assert.ok(await page.locator(".addGear").isDisabled());
    await page.goto(base + "/kit");
    await page.waitForSelector(".saveKit");
    await shot(
      width === 1440 ? "desktop" : width === 390 ? "mobile" : "kit-" + width,
    );
    await page.locator(".budget").fill("50");
    assert.ok(await page.locator(".saveKit").isDisabled());
    await click(".choices button:last-child");
    assert.ok(await page.locator('.cups option[value="2"]').isDisabled());
    await click(".choices button:first-child");
    await page.locator(".crop").selectOption("7");
    await page.locator(".budget").fill("420");
    await page.locator(".cups").selectOption("2");
    await click('.own[data-id="7"]');
    await click(".lang");
    await page.waitForSelector("html[dir=ltr]");
    assert.equal(await page.locator(".cups").inputValue(), "2");
    assert.equal(await page.locator(".crop").inputValue(), "7");
    await shot(
      width === 1440 ? "feature" : width === 390 ? "feature-mobile" : null,
      true,
    );
    await click(".saveKit");
    await page.waitForSelector(".editKit");
    assert.deepEqual((await data()).order.loose, []);
    await page.reload();
    await click(".editKit");
    await page.locator(".cups").selectOption("1");
    await click(".configure .row button:last-child");
    await page.waitForSelector(".editKit");
    assert.equal((await data()).order.kit.cups, 2);
    await click(".editKit");
    await page.locator(".cups").selectOption("1");
    await click('.extra[data-id="6"]');
    await click(".saveKit");
    await page.waitForSelector(".editKit");
    assert.equal((await data()).order.kit.cups, 1);
    await shot(null);
    await click('main a[href="/checkout"]');
    await checkout(page);
    await page.waitForSelector(".brewKit");
    await page.reload();
    await page.waitForSelector(".brewKit");
    assert.equal((await data()).lastOrder.kit.bean, 7);
    assert.equal((await data()).order.kit, null);
    await shot(width === 1440 ? "result" : null, true);
    await click(".brewKit");
    await page.waitForSelector(".orange");
    assert.equal(await page.locator("output").innerText(), "320 g");
    await click(".orange");
    await page.waitForFunction(
      () => JSON.parse(localStorage.getItem("roast.v1")).clock.start > 0,
    );
    await page.evaluate(() => {
      const x = JSON.parse(localStorage.getItem("roast.v1"));
      x.clock.start -= 182000;
      x.stamp -= 182000;
      localStorage.setItem("roast.v1", JSON.stringify(x));
    });
    await page.reload();
    await page.getByText("Brew complete", { exact: true }).waitFor();
    await click(".orange");
    await page.waitForSelector(".journal");
    assert.equal((await data()).book[0].r.id, 7);
    assert.equal((await data()).book.length, 2);
    for (const path of [
      "/beans",
      "/beans/6",
      "/beans/7",
      "/origins/8",
      "/gear/6",
      "/gear",
      "/kit",
    ]) {
      await page.goto(base + path);
      await shot(null);
    }
    await click(".choices button:nth-child(2)");
    await page.locator(".cups").selectOption("3");
    await page.locator(".budget").fill("150");
    await click(".saveKit");
    await page.waitForSelector(".removeKit");
    assert.equal((await data()).order.kit.tool, 1);
    await click(".removeKit");
    await page.waitForSelector('main a[href="/beans"]');
    assert.equal((await data()).order.kit, null);
    await page.goto(base + "/kit");
    await click(".choices button:last-child");
    await click(".saveKit");
    await page.waitForSelector(".editKit");
    assert.equal((await data()).order.kit.cups, 1);
    await page.goto(base + "/gear/4");
    assert.ok(await page.locator(".addGear").isDisabled());
    await page.goto(base + "/cart");
    await click(".removeKit");
    await page.goto(base + "/gear/5");
    await click(".addGear");
    await page.waitForSelector(".accessory");
    await click(".accessory button");
    await page.waitForSelector('main a[href="/beans"]');
    assert.equal((await data()).order.loose.length, 0);
    await page.close();
    console.log("store ok", width);
  }
}
