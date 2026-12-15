import assert from "node:assert/strict";
export async function testCompare(browser, base, errors) {
  for (const width of [390, 1440, 768, 360]) {
    const ctx = await browser.newContext({
      viewport: { width, height: width === 1440 ? 900 : 844 },
      hasTouch: width < 900,
      reducedMotion: "reduce",
    });
    const page = await ctx.newPage();
    ctx.setDefaultTimeout(8500);
    ctx.on("page", watch);
    function watch(p) {
      p.on("pageerror", (e) => errors.push(e.message));
      p.on("console", (m) => {
        if (m.type() === "error") errors.push(m.text());
      });
      p.on("response", (r) => {
        if (r.status() >= 400) errors.push(r.url());
      });
    }
    watch(page);
    const loc = (s) => page.locator(s).first();
    const click = (s) => (width < 900 ? loc(s).tap() : loc(s).click());
    const data = () =>
      page.evaluate(() =>
        navigator.locks.request("roast.v1", () =>
          JSON.parse(localStorage.getItem("roast.v1")),
        ),
      );
    const shot = async (name, fullPage = false) => {
      await page.waitForSelector("main");
      await page.evaluate(() => document.fonts.ready);
      if (
        await page.evaluate(
          () => document.documentElement.scrollWidth > innerWidth,
        )
      )
        errors.push([width, page.url(), "overflow"]);
      if (name)
        await page.screenshot({
          path: "qa/round15/regression/round5/" + name + ".png",
          fullPage,
        });
    };
    await page.goto(base + "/journal");
    await click(".openLab");
    await page.waitForSelector(".emptyNote");
    assert.equal((await data()).book.length, 0);
    await loc(".seek input").press("End");
    assert.equal(await loc(".seek input").inputValue(), "180");
    await loc(".accessible summary").press("Enter");
    await page.waitForSelector(".accessible p");
    await click(".accessible summary");
    await click(".fork");
    await loc(".copyName").fill("ترشيح الصباح");
    await loc(".field-dose").fill("0");
    assert.ok(await loc(".variantDialog .btn").isDisabled());
    await loc(".field-dose").fill("19");
    await shot(
      width === 390 ? "feature-mobile" : width === 1440 ? "feature" : null,
    );
    await click(".variantDialog .btn");
    await page.waitForFunction(
      () => JSON.parse(localStorage.getItem("roast.v1")).favorites.length === 1,
    );
    await page.reload();
    await page.waitForSelector(".favRow");
    assert.equal((await data()).book.length, 0);
    await click(".fork");
    await loc(".copyName").fill("ترشيح الصباح");
    assert.ok(await loc(".variantDialog .btn").isDisabled());
    await page.keyboard.press("Escape");
    await page.evaluate(() => {
      const state = JSON.parse(localStorage.getItem("roast.v1"));
      const r = { id: 0, dose: 20, ratio: 16, tool: 0 };
      const b = {
        uid: "home",
        source: "",
        recipe: r,
        weight: 250,
        initial: 250,
        grind: 0,
        opened: "2026-01-01",
        uses: [],
      };
      state.bags = [{ ...b, uid: "short", initial: 10 }, b];
      state.book = [
        { r, score: 4, notes: "ياسمين واضح وقوام خفيف", stamp: 1767225600000 },
        {
          r: {
            ...r,
            dose: 18,
            ratio: 15,
            schedule: [0, 20, 30, 50, 60, 80, 90, 100, 135],
          },
          score: 3,
          notes: "حموضة أوضح مع برودة الكوب",
          stamp: 1767312000000,
        },
      ];
      state.pair = [];
      localStorage.setItem("roast.v1", JSON.stringify(state));
    });
    await page.goto(base + "/journal");
    await click(".journalCompare");
    await page.waitForSelector(".plot");
    await loc(".seek input").fill("65");
    await page.evaluate(() => scrollTo(0, 0));
    await shot(
      width === 1440 ? "desktop" : width === 390 ? "mobile" : "ar-" + width,
    );
    if (width === 1440) await shot("arabic", true);
    await click(".lang");
    await page.waitForSelector("html[dir=ltr]");
    await shot("en-" + width, true);
    await click(".swap");
    assert.equal(await loc(".source0").inputValue(), "j1767312000000");
    await loc(".source1").selectOption("s0");
    await loc(".source1").selectOption("j1767225600000");
    await click(".fork");
    await loc(".copyName").fill("Slow 17");
    await loc(".field-ratio").fill("17");
    await click(".variantDialog .btn");
    await page.waitForFunction(
      () => JSON.parse(localStorage.getItem("roast.v1")).favorites.length === 2,
    );
    assert.equal((await data()).book[0].r.ratio, 16);
    await loc(".compareBag").selectOption("short");
    assert.ok(await loc(".launch").isDisabled());
    await loc(".compareBag").selectOption("home");
    await click(".launch");
    await page.waitForSelector(".pickBag");
    assert.equal(await loc(".pickBag").inputValue(), "home");
    assert.equal((await data()).bags[1].uses.length, 0);
    await click(".orange");
    await page.waitForFunction(
      () => JSON.parse(localStorage.getItem("roast.v1")).tracking?.stamp > 0,
    );
    await page.evaluate(() => {
      const s = JSON.parse(localStorage.getItem("roast.v1"));
      s.stamp -= 181000;
      s.clock.start -= 181000;
      s.tracking.stamp = s.stamp;
      localStorage.setItem("roast.v1", JSON.stringify(s));
    });
    await page.reload();
    await click(".viewResult");
    await page.waitForFunction(
      () => JSON.parse(localStorage.getItem("roast.v1")).book.length === 3,
    );
    await page.reload();
    await page.waitForSelector(".source1");
    const state = await data();
    assert.equal(state.bags[1].uses.length, 1);
    assert.equal(state.bags[1].uses[0].grams, 20);
    assert.equal(await loc(".source1").inputValue(), "j" + state.book[0].stamp);
    assert.equal(await loc(".source0").inputValue(), "j1767225600000");
    assert.equal(state.book[0].r.ratio, 17);
    await shot(width === 1440 ? "result" : null, true);
    if (width === 390) {
      await page.goto(
        base +
          "/brew?id=0&tool=0&dose=20&ratio=16&schedule=0,16,1,45,2,75,3,100,5",
      );
      await loc(".pickBag").selectOption("home");
      await click(".orange");
      await page.waitForFunction(
        () => JSON.parse(localStorage.getItem("roast.v1")).stamp > 0,
      );
      const other = await ctx.newPage();
      await other.goto(base + "/brew");
      await other.waitForSelector(".pickBag:disabled");
      await page.waitForFunction(
        () => JSON.parse(localStorage.getItem("roast.v1")).book.length === 4,
        null,
        { timeout: 12000 },
      );
      const stale = await Promise.race(
        [page, other].map(async (p) => {
          await p.waitForSelector(".conflict[open]");
          return p;
        }),
      );
      await stale.locator(".conflict button").click();
      await stale.waitForSelector(".orange");
      const result = await data();
      assert.equal(result.bags[1].uses.length, 2);
      assert.equal(result.book.length, 4);
      assert.equal(new Set(result.bags[1].uses.map((x) => x.stamp)).size, 2);
      await other.close();
    }
    await page.goto(base + "/shelf");
    await loc(".shelfRecipe select").selectOption({ index: 1 });
    await click(".shelfTabs button:nth-child(2)");
    await loc(".shelfRecipe select").selectOption({ index: 1 });
    await click(".startBag");
    await page.waitForSelector(".pickBag");
    assert.equal(await loc(".pickBag").inputValue(), "home");
    assert.equal(await loc(".settings select").inputValue(), "17");
    assert.equal((await data()).bags[1].uses.length, width === 390 ? 2 : 1);
    await ctx.close();
    console.log("compare ok", width);
  }
}
