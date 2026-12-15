import assert from "node:assert/strict";
export async function testShelf(browser, base, errors) {
  for (const width of [390, 1440, 768, 360]) {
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
    const wait = (s) => page.waitForSelector(s);
    const data = () =>
      page.evaluate(() =>
        navigator.locks.request("roast.v1", () =>
          JSON.parse(localStorage.getItem("roast.v1")),
        ),
      );
    const shot = async (name, fullPage = false) => {
      await wait("main");
      await page.evaluate(() => document.fonts.ready);
      if (
        await page.evaluate(
          () => document.documentElement.scrollWidth > innerWidth,
        )
      )
        errors.push([width, page.url(), "overflow"]);
      if (name)
        await page.screenshot({
          path: "qa/round15/regression/round4/" + name + ".png",
          fullPage,
        });
    };
    const expire = async () => {
      await page.waitForFunction(
        () => JSON.parse(localStorage.getItem("roast.v1")).tracking?.stamp > 0,
      );
      await page.evaluate(() => {
        const x = JSON.parse(localStorage.getItem("roast.v1"));
        x.stamp -= 300000;
        x.tracking.stamp = x.stamp;
        x.clock.start -= 300000;
        localStorage.setItem("roast.v1", JSON.stringify(x));
      });
      await page.reload();
      await page.waitForFunction(
        () => !JSON.parse(localStorage.getItem("roast.v1")).stamp,
      );
    };
    await page.goto(base + "/shelf");
    await wait(".shelfEmpty");
    await page.evaluate(() => {
      const r = { id: 0, tool: 0, dose: 20, ratio: 16 };
      localStorage.setItem(
        "roast.v1",
        JSON.stringify({
          r,
          en: false,
          tool: 0,
          taste: 0,
          lines: [],
          receipt: [{ ...r, weight: 250, grind: 1, qty: 1 }],
          book: [{ stamp: 12345, r, score: 4, notes: "old" }],
        }),
      );
    });
    await page.goto(base + "/receipt");
    await click(".fromReceipt");
    await click(".bagForm .btn");
    await wait(".startBag");
    assert.equal((await data()).bags[0].uses.length, 0);
    assert.equal(await page.locator(".servings").innerText(), "١٢");
    await page.goto(base + "/receipt");
    await wait(".onShelf");
    await click(".onShelf");
    await click(".startBag");
    await wait(".pickBag");
    await page.locator(".settings input").first().fill("20");
    await click(".orange");
    await page.waitForTimeout(300);
    await click(".orange");
    await page.reload();
    assert.ok(await page.locator(".pickBag").isDisabled());
    page.once("dialog", (d) => d.accept());
    await click(".reset");
    await page.waitForFunction(
      () => !JSON.parse(localStorage.getItem("roast.v1")).tracking,
    );
    assert.equal((await data()).bags[0].uses.length, 0);
    await click(".orange");
    await page.reload();
    await wait(".pickBag");
    await expire();
    await page.reload();
    await page.reload();
    assert.equal((await data()).bags[0].uses.length, 1);
    assert.equal((await data()).book.length, 2);
    await page.goto(base + "/journal");
    await wait(".shelfState");
    assert.equal(await page.locator(".shelfState").count(), 1);
    await page.goto(base + "/shelf");
    await wait(".grams");
    assert.equal(await page.locator(".grams").innerText(), "٢٣٠ غ");
    await shot(width === 1440 ? "result" : null, true);
    page.once("dialog", (d) => d.accept());
    await click(".reverse");
    await wait(".reversed");
    await page.reload();
    assert.equal(await page.locator(".grams").innerText(), "٢٥٠ غ");
    await click(".newPouch");
    await page.locator(".beanId").selectOption("7");
    await page.locator(".remaining").fill("251");
    assert.ok(await page.locator(".bagForm .btn").isDisabled());
    await page.locator(".remaining").fill("150");
    await click(".bagForm .btn");
    await page.reload();
    await wait(".shelfTabs");
    await shot(
      width === 1440 ? "desktop" : width === 390 ? "mobile" : "shelf-" + width,
    );
    await click(".lang");
    await wait("html[dir=ltr]");
    await shot(width === 1440 ? "feature" : null, true);
    await click(".newPouch");
    await page.locator(".beanId").selectOption("6");
    await page.locator(".bagGrind").selectOption("1");
    await page.locator(".remaining").fill("10");
    await click(".bagForm .btn");
    await wait(".useLast");
    assert.ok(await page.locator(".startBag").isDisabled());
    await shot(width === 390 ? "feature-mobile" : null, true);
    await click(".reorder");
    await wait(".line");
    const line = (await data()).lines[0];
    assert.deepEqual([line.id, line.weight, line.grind], [6, 250, 1]);
    await page.goto(base + "/shelf");
    await click(".useLast");
    await click(".startBag");
    assert.equal(await page.locator("output").innerText(), "160 g");
    await page.locator(".settings input").first().fill("20");
    assert.ok(await page.locator(".orange").isDisabled());
    await click(".linkBag button:not(.reorder)");
    await click(".orange");
    await expire();
    await page.goto(base + "/shelf");
    assert.equal(await page.locator(".grams").innerText(), "0 g");
    await click(".lang");
    await wait("html[dir=rtl]");
    await shot(width === 1440 ? "arabic" : null, true);
    await click(".newPouch");
    await page.locator(".beanId").selectOption("5");
    await click(".bagForm .btn");
    assert.ok(await page.locator(".reorder").isDisabled());
    if (width === 390) {
      await page.goto(
        base +
          "/brew?id=5&tool=0&dose=20&ratio=16&schedule=0,16,1,45,2,75,3,100,4",
      );
      await page.locator(".pickBag").selectOption({ index: 1 });
      await click(".orange");
      await page.waitForFunction(
        () => JSON.parse(localStorage.getItem("roast.v1")).tracking?.stamp > 0,
      );
      await page.evaluate(() => {
        window.originalSet = Storage.prototype.setItem;
        Storage.prototype.setItem = (key, value) => {
          if (key === "roast.v1" && JSON.parse(value).en)
            window.failedEnglishWrite = true;
          throw Error("quota");
        };
      });
      await page
        .getByText("اكتمل التحضير", { exact: true })
        .waitFor({ timeout: 10000 });
      await wait(".retry");
      assert.equal((await data()).bags[0].uses.length, 0);
      await click(".lang");
      await wait(".retry");
      await page.waitForFunction(() => window.failedEnglishWrite);
      await page.evaluate(() => {
        Storage.prototype.setItem = window.originalSet;
      });
      await click(".retry");
      await page.waitForSelector("aside", { state: "hidden" });
      assert.equal((await data()).en, true);
      await page.reload();
      await wait(".pickBag");
      assert.equal((await data()).bags[0].uses.length, 1);
      const stored = await data();
      await page.addInitScript(() => {
        Storage.prototype.getItem = () => {
          throw Error("read blocked");
        };
      });
      await page.reload();
      await wait("aside");
      assert.deepEqual(
        await page.evaluate(() => JSON.parse(localStorage["roast.v1"])),
        stored,
      );
    }
    await page.close();
    console.log("shelf ok", width);
  }
}
