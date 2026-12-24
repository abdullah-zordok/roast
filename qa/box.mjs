import { checkout } from "./steps.mjs";
import assert from "node:assert/strict";
export async function testBox(browser, base, errors) {
  for (const width of [1440, 390, 768, 360])
    for (const lang of ["ar", "en"]) {
      const p = await browser.newPage({
        viewport: { width, height: width === 1440 ? 900 : 844 },
        hasTouch: width < 500,
        reducedMotion: "reduce",
      });
      p.setDefaultTimeout(5000);
      p.on("pageerror", (e) => errors.push(e.message));
      p.on("response", (r) => {
        if (r.status() >= 400) errors.push(r.url());
      });
      const hit = async (selector) =>
        width < 500
          ? p.locator(selector).first().tap()
          : p.locator(selector).first().click();
      const shot = async (name, fullPage = false) => {
        await p.evaluate(() => document.fonts.ready);
        assert.ok(
          await p.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
          name,
        );
        await p.screenshot({
          path: "qa/round15/regression/round6/" + name + ".png",
          fullPage,
        });
      };
      await p.goto(base);
      if (lang === "en") await hit(".lang");
      await p.locator("html[lang=" + lang + "]").waitFor();
      await p.locator("header img").evaluate((img) => img.decode());
      assert.equal(
        await p
          .getByRole("banner")
          .getByRole("link", { name: "ROAST", exact: true })
          .count(),
        1,
      );
      await shot("home-" + lang + "-" + width);
      if (width === 1440 && lang === "en") await shot("desktop");
      if (width === 390 && lang === "ar") await shot("mobile");
      assert.deepEqual(
        await p
          .locator(".shopFront h3")
          .evaluateAll((all) =>
            all
              .filter((el) => el.scrollWidth > el.clientWidth + 1)
              .map((el) => el.textContent),
          ),
        [],
        width + lang,
      );
      await hit(".f-pour .under");
      await p.waitForURL("**/brew*");
      await p.goBack();
      await hit('.extras a[href="/box"]');
      await shot("box-" + lang + "-" + width, true);
      if (width === 1440) await shot(lang === "en" ? "feature" : "arabic");
      if (width === 390 && lang === "en") await shot("feature-mobile", true);
      await p.locator(".choices button").last().press("Enter");
      const orig = await p.locator(".trioSummary").innerText();
      assert.equal(
        await p
          .locator(".slot select")
          .first()
          .locator("option:disabled")
          .count(),
        3,
      );
      await p.locator(".slot select").first().selectOption("6");
      assert.notEqual(await p.locator(".trioSummary").innerText(), orig);
      await hit(".addTrio");
      await p.reload();
      await hit(".boxLine button");
      await hit(".sampleSize button:last-child");
      await hit(".addTrio");
      assert.equal(await p.locator(".boxLine").count(), 1);
      await hit('a[href="/checkout"]');
      await checkout(p);
      await p.locator(".stockBox").waitFor();
      if (width === 1440 && lang === "ar") await shot("result", true);
      await hit(".stockBox");
      await p.waitForFunction(
        () => JSON.parse(localStorage.getItem("roast.v1")).bags.length === 3,
      );
      await p.reload();
      const bags = await p.evaluate(
        () => JSON.parse(localStorage.getItem("roast.v1")).bags,
      );
      assert.deepEqual(
        bags.map((x) => x.recipe.id),
        [6, 3, 1],
      );
      assert.ok(bags.every((x) => x.initial === 100));
      await p.goto(base + "/receipt");
      await p.locator(".onShelf").waitFor();
      assert.equal(await p.locator(".stockBox").count(), 0);
      await p.close();
      console.log("Box", width, lang);
    }
}
