import assert from "node:assert/strict";
export async function testSupply(browser, base, errors) {
  for (const width of [390, 1440, 768, 360])
    for (const lang of ["en", "ar"]) {
      const ctx = await browser.newContext({
        viewport: { width, height: width === 1440 ? 900 : 844 },
        timezoneId: "Asia/Riyadh",
        hasTouch: width < 900,
        reducedMotion: "reduce",
      });
      ctx.setDefaultTimeout(7000);
      const p = await ctx.newPage();
      p.on("pageerror", (e) => errors.push(e.message));
      p.on("console", (m) => {
        if (m.type() === "error") errors.push(m.text());
      });
      const el = (s) => p.locator(s).first();
      const hit = (s) => (width < 900 ? el(s).tap() : el(s).click());
      const data = () =>
        p.evaluate(() =>
          navigator.locks.request("roast.v1", () =>
            JSON.parse(localStorage.getItem("roast.v1")),
          ),
        );
      const shot = async (name) => {
        await p.evaluate(() => {
          scrollTo(0, 0);
          return document.fonts.ready;
        });
        assert.ok(
          await p.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
          name,
        );
        await p.screenshot({
          path: "qa/round15/regression/round9/" + name + ".png",
          fullPage: !name.startsWith("feature") && name !== "arabic",
        });
      };
      await p.goto(base + "/supply");
      await el(".supplyEmpty").waitFor();
      await p.evaluate((en) => {
        const x = JSON.parse(localStorage.getItem("roast.v1"));
        const r = { id: 0, dose: 20, tool: 0, ratio: 16 };
        x.en = en;
        x.bags = [0, 0, 7, 7, 1].map((id, i) => ({
          uid: "bag" + i,
          source: "",
          recipe: { ...r, id },
          initial: [15, 20, 10, 25, 5][i],
          grind: i === 1 ? 1 : 0,
          weight: 250,
          uses: [],
          opened: "2024-01-01",
        }));
        x.slots = [0, 0, 0, 2, 4, 4, 0].map((b, i) => {
          const d = new Date();
          d.setDate(d.getDate() + i);
          return {
            uid: "bag" + b,
            day: d.toLocaleDateString("sv-SE"),
            stamp: 0,
            name: "Morning",
            r: {
              ...x.bags[b].recipe,
              dose: i < 2 ? 60 : 20,
              tool: i === 2 ? 1 : 0,
            },
          };
        });
        x.lines = [
          { ...r, id: 1, weight: 250, qty: 1, grind: 1 },
          { ...r, id: 3, weight: 500, qty: 1, grind: 0 },
        ];
        localStorage.setItem("roast.v1", JSON.stringify(x));
      }, lang === "en");
      await p.goto(base + "/week");
      await hit(".openSupply");
      await el(".previewBuy").waitFor();
      const initial = await data();
      assert.equal(await p.locator(".need").count(), 4);
      await hit(".listDates button:last-child");
      await el(".supplyEmpty").waitFor();
      await hit(".listDates button:first-child");
      await el(".need summary").press("Enter");
      await hit(".need:nth-of-type(3) summary");
      assert.equal(
        await p.locator(".need:nth-of-type(3) .sourceBalance").count(),
        2,
      );
      await hit(".packMode button:last-child");
      assert.equal(await p.locator(".packPicker fieldset").count(), 1);
      assert.equal(await p.locator(".weightOptions button").count(), 2);
      await shot("list-" + lang + "-" + width);
      if (width === 1440 || width === 390)
        await shot(
          (lang === "ar" ? "ar-" : "") +
            (width === 1440 ? "desktop" : "mobile"),
        );
      await hit(".weightOptions button:last-child");
      await hit(".previewBuy");
      await hit(".closeBuy");
      assert.deepEqual((await data()).lines, initial.lines);
      await hit(".weightOptions button:first-child");
      await hit(".previewBuy");
      await el(".confirmBuy").waitFor();
      if (lang === "en" && [1440, 390].includes(width))
        await shot(width === 1440 ? "feature" : "feature-mobile");
      if (lang === "ar" && width === 390) await shot("arabic");
      if (width === 390 && lang === "en") {
        await p.evaluate(() => {
          window.put = Storage.prototype.setItem;
          Storage.prototype.setItem = () => {
            throw Error("quota");
          };
        });
        await hit(".confirmBuy");
        await el(".supplyReview [role=alert]").waitFor();
        assert.deepEqual((await data()).lines, initial.lines);
        await p.evaluate(() => (Storage.prototype.setItem = window.put));
      }
      await el(".confirmBuy").evaluate((b) => {
        b.click();
        b.click();
      });
      await el(".stockSuccess").waitFor();
      if (width === 1440 && lang === "ar") await shot("result");
      const settled = await data();
      assert.equal(settled.lines.length, 3);
      assert.deepEqual(settled.lines.slice(0, 2), initial.lines);
      assert.equal(settled.lines[2].qty, 1);
      assert.equal(settled.lines[2].weight, 250);
      for (const field of ["bags", "slots", "clock", "book", "receipt"])
        assert.deepEqual(settled[field], initial[field]);
      await p.reload();
      await el(".fullyCovered").waitFor();
      if (width === 360 && lang === "en") {
        await p.goto(base + "/week");
        await hit(".weekNav button:nth-of-type(2)");
        await hit(".openSupply");
        await el(".supplyEmpty").waitFor();
        await hit(".returnPlan");
        await el(".day.free").waitFor();
        assert.equal(await p.locator(".day.free").count(), 7);
      }
      if (width === 1440) {
        await p.evaluate(() => {
          const x = JSON.parse(localStorage.getItem("roast.v1"));
          x.lines.pop();
          localStorage.setItem("roast.v1", JSON.stringify(x));
        });
        await p.reload();
        await hit(".previewBuy");
        if (lang === "ar") {
          const other = await ctx.newPage();
          await other.goto(base + "/week");
          await other.locator(".day").first().click();
          await other.locator(".clearDay").click();
          await el(".conflict[open]").waitFor();
          assert.equal((await data()).slots.length, 6);
          await other.close();
        } else {
          const tomorrow = initial.slots[1].day;
          await p.clock.setFixedTime(new Date(tomorrow + "T00:00:01+03:00"));
          await el(".supplyReview [role=alert]").waitFor();
          assert.equal(await p.locator(".confirmBuy").count(), 0);
        }
        assert.deepEqual((await data()).lines, initial.lines);
      }
      await ctx.close();
      console.log("Supply", width, lang);
    }
}
