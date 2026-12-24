// The front page film: roasting by scroll, stopping the fire, buying the match, and the still version.
import assert from "node:assert/strict";

const sizes = [
  [1440, 900],
  [390, 844],
  [360, 640],
  [844, 390],
];

export async function testFilm(browser, base, errors) {
  for (const [width, height] of sizes)
    for (const lang of ["ar", "en"]) {
      const context = await browser.newContext({ viewport: { width, height } }),
        page = await context.newPage(),
        name = [width, height, lang].join(" ");
      page.setDefaultTimeout(60000);
      page.on("pageerror", (e) => errors.push(e.message));
      page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
      await page.goto(base);
      if (lang === "en") await page.locator(".lang").first().click();
      await page.waitForSelector(".f-drawn");
      const to = async (p, cue) => {
        await page.evaluate((p) => {
          const film = document.querySelector(".film"),
            view = film.querySelector(".f-stage").clientHeight;
          scrollTo({
            top: film.getBoundingClientRect().top + scrollY + p * (film.offsetHeight - view),
            behavior: "instant",
          });
        }, p);
        await page.waitForFunction(
          (cue) => getComputedStyle(document.querySelector(`div[data-cue="${cue}"]`)).opacity === "1",
          cue,
        );
      };
      const inCart = () =>
        page.evaluate(() => (JSON.parse(localStorage.getItem("roast.v1"))?.lines ?? []).map((l) => l.id));

      // Before the crack there is nothing to stop.
      await to(0.12, "roast");
      assert.ok(await page.locator(".f-stop").isDisabled(), name);
      await to(0.24, "roast");
      await page.locator(".f-stop:enabled").click();
      const stopped = await page.locator(".f-number").innerText();
      await to(0.34, "roast");
      assert.equal(await page.locator(".f-number").innerText(), stopped, name + " keeps the roast");

      // Sound is off until asked for, and the way to the shop is always there.
      const tools = page.locator(".f-tools");
      assert.equal(await tools.locator("button").getAttribute("aria-pressed"), "false", name);
      await tools.locator("button").click();
      assert.equal(await tools.locator("button").getAttribute("aria-pressed"), "true", name);
      await tools.locator("button").click();
      assert.equal(await tools.locator("a").getAttribute("href"), "#shop", name);

      await to(0.7, "pour");
      const clock = await page.locator(".f-pour dd").first().innerText();
      assert.match(clock, /^[1-3]:\d\d$/, name);

      // Every part stays inside the screen, and only the visible one can be reached.
      await to(1, "serve");
      const reach = await page.evaluate(() =>
        [...document.querySelectorAll("div[data-cue]")].filter((x) => !x.inert).map((x) => x.dataset.cue),
      );
      assert.deepEqual(reach, ["serve"], name);
      const box = await page.locator(".f-serve").boundingBox();
      assert.ok(box.y >= 0 && box.y + box.height <= height, name + " fits");
      assert.match(await page.locator(".f-yours").innerText(), /فاتح|Light/, name);
      await page.locator(".f-serve .btn").click();
      await page.waitForFunction(() => JSON.parse(localStorage.getItem("roast.v1"))?.lines?.length === 1);
      const [id] = await inCart();
      assert.ok(
        (await page.locator(".f-serve a[href^='/beans/']").first().getAttribute("href")).endsWith("/" + id),
        name + " buys what it shows",
      );
      // The shop remembers the roast and can narrow down to it.
      const chip = page.locator(".shopRoast button", { has: page.locator("span") });
      assert.match(await chip.innerText(), /فاتح|Light/, name);
      await chip.click();
      const all = await page.locator(".shopGrid article").count();
      assert.ok(all > 0 && all < 8, name + " narrows the shop");

      // One tap on the gauge roasts straight to that level and holds it.
      await to(0.12, "roast");
      await page.locator(".f-gauge button").nth(2).click();
      await page.waitForSelector(".f-gauge button:nth-of-type(3)[aria-pressed=true]");
      await page.waitForSelector(".f-held", { state: "attached" });
      await to(1, "serve");
      assert.match(await page.locator(".f-yours").innerText(), /داكن|Dark/, name);
      assert.ok((await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)) <= 0, name);
      await context.close();
    }

  // Less motion: the same story as pictures, with buttons in place of the scroll.
  const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      reducedMotion: "reduce",
    }),
    page = await context.newPage();
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(base);
  await page.waitForSelector(".f-calm");
  assert.ok((await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)) <= 0, "still version fits");
  const levels = page.locator(".f-roast [role=group] button");
  assert.equal(await levels.count(), 3);
  const names = [];
  for (let i = 0; i < 3; i++) {
    await levels.nth(i).click();
    assert.equal(await levels.nth(i).getAttribute("aria-pressed"), "true");
    names.push(await page.locator(".f-serve h2").innerText());
  }
  assert.equal(new Set(names).size, 3, "each roast has its own coffee");
  for (const img of await page.locator(".f-still").all()) {
    await img.scrollIntoViewIfNeeded();
    await img.evaluate((el) => el.decode());
  }
  await context.close();
}
