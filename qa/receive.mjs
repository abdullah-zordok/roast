import assert from "node:assert/strict";
export async function testReceive(browser, base, errors) {
  for (const width of [390, 1440, 768, 360])
    for (const lang of ["en", "ar"]) {
      const ctx = await browser.newContext({
        viewport: { width, height: width === 1440 ? 900 : 844 },
        timezoneId: "Asia/Riyadh",
        hasTouch: width < 900,
        reducedMotion: "reduce",
      });
      ctx.setDefaultTimeout(7500);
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
      const shot = async (name, fullPage = true) => {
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
          path: "qa/round15/regression/receive/" + name + ".png",
          fullPage,
        });
      };
      await p.goto(base + "/receive");
      await el(".noGaps").waitFor();
      await p.evaluate((en) => {
        const x = JSON.parse(localStorage.getItem("roast.v1"));
        x.en = en;
        delete x.assignments;
        const r = { id: 0, dose: 20, tool: 0, ratio: 16 };
        const start = Date.now() - 3000;
        x.invoice = "new";
        x.clock = { start: null, ms: 1750 };
        x.stamp = start;
        x.tracking = { uid: "bag0", stamp: start };
        x.r = r;
        x.bags = [0, 7, 8, 7].map((id, i) => ({
          uid: "bag" + i,
          source: "",
          recipe: { ...r, id },
          initial: [20, 10, 40, 20][i],
          grind: 0,
          weight: 250,
          uses: i === 2 ? [{ stamp: 333, at: 444, grams: 20, undo: 0 }] : [],
          opened: "2024-01-01",
        }));
        x.book = [{ r: x.bags[2].recipe, score: 4, notes: "old", stamp: 333 }];
        x.slots = [0, 0, 1, 2, 0, 2, 1].map((b, i) => {
          const d = new Date();
          d.setDate(d.getDate() + (i === 6 ? 9 : i));
          return {
            uid: "bag" + b,
            day: d.toLocaleDateString("sv-SE"),
            stamp: i === 0 ? start : i === 5 ? 333 : 0,
            name: "Morning",
            r: x.bags[b].recipe,
          };
        });
        x.receipt = [0, 7, 0].map((id, i) => ({
          ...r,
          id,
          grind: i === 2 ? 2 : 1,
          weight: 250,
          qty: 1,
        }));
        localStorage.setItem("roast.v1", JSON.stringify(x));
      }, lang === "en");
      await p.goto(base + "/receipt");
      await hit(".openReceiving");
      await el(".importUnits").waitFor();
      const initial = await data();
      assert.equal(await p.locator(".unit.picked").count(), 2);
      assert.equal(await p.locator(".moveRow").count(), 3);
      await shot("review-" + lang + "-" + width);
      if (width === 1440 || width === 390)
        await shot(
          (lang === "ar" ? "ar-" : "") +
            (width === 1440 ? "desktop" : "mobile"),
        );
      await hit(".shelfOnly");
      assert.equal(await p.locator(".unit.picked").count(), 0);
      assert.equal(await p.locator(".impactDay.proposed").count(), 1);
      assert.ok(await el(".reviewAssignments").isEnabled());
      await hit(".shelfOnly");
      await hit(".jumpGap");
      assert.equal(await p.locator(".moveRow").count(), 1);
      await hit(".receiveNav button:first-child");
      await p.locator(".unit input").nth(1).press("Space");
      assert.equal(await p.locator(".unit.picked").count(), 1);
      assert.deepEqual((await data()).bags, initial.bags);
      if (width === 390 && lang === "en") {
        await p.evaluate(() => {
          window.put = Storage.prototype.setItem;
          Storage.prototype.setItem = () => {
            throw Error("quota");
          };
        });
        await hit(".importUnits");
        await p.waitForFunction(() =>
          document.querySelector(".reviewInfo").innerText.includes("Couldn’t"),
        );
        assert.deepEqual((await data()).bags, initial.bags);
        await p.evaluate(() => (Storage.prototype.setItem = window.put));
      }
      await el(".importUnits").evaluate((b) => {
        b.click();
        b.click();
      });
      await el(".reviewAssignments:enabled").waitFor();
      assert.equal((await data()).bags.length, 5);
      assert.deepEqual((await data()).slots, initial.slots);
      await hit(".skipDay");
      await hit(".skipDay");
      await hit(".reviewAssignments");
      await el(".applyAssignments").waitFor();
      if (lang === "en" && [390, 1440].includes(width))
        await shot(width === 390 ? "feature-mobile" : "feature", false);
      if (lang === "ar" && width === 390) await shot("arabic", false);
      await hit(".applyAssignments");
      await el(".undoAssignments").waitFor();
      await p.reload();
      await el(".undoAssignments").waitFor();
      if (lang === "ar" && width === 1440) await shot("result");
      const after = await data();
      assert.equal(after.assignments.length, 3);
      assert.equal(after.slots[2].uid, "bag3");
      for (const i of [0, 3, 5, 6])
        assert.deepEqual(after.slots[i], initial.slots[i]);
      for (const key of ["book", "stamp", "clock", "tracking", "receipt"])
        assert.deepEqual(after[key], initial[key]);
      await hit(".undoAssignments");
      await el(".moveRow").waitFor();
      assert.deepEqual((await data()).slots, initial.slots);
      await hit(".originalReceipt");
      await hit(".fromReceipt");
      assert.equal(
        await p.locator(".bagForm select").first().locator("option").count(),
        2,
      );
      await hit(".bagForm .btn");
      await el(".shelf").waitFor();
      await p.goto(base + "/supply");
      await hit(".openReceiving");
      await el(".unit").waitFor();
      assert.equal(await p.locator(".unit input:disabled").count(), 2);
      const final = await data();
      assert.equal(
        new Set(final.bags.filter((b) => b.source).map((b) => b.source)).size,
        2,
      );
      assert.equal(final.bags.length, 6);
      if (width === 1440 && lang === "en") {
        await hit(".reviewAssignments");
        const other = await ctx.newPage();
        await other.goto(base + "/week");
        await other.locator(".day").nth(1).click();
        await other.locator(".clearDay").click();
        await el(".conflict[open]").waitFor();
        assert.equal((await data()).slots.length, 6);
        await other.close();
      }
      if (width === 360 && lang === "ar") {
        await p.evaluate(() => {
          const x = JSON.parse(localStorage.getItem("roast.v1"));
          x.receipt = [];
          localStorage.setItem("roast.v1", JSON.stringify(x));
        });
        await p.reload();
        await hit(".reviewAssignments");
        await hit(".applyAssignments");
        await el(".undoAssignments").waitFor();
        assert.equal((await data()).bags.length, 6);
        assert.equal((await data()).assignments.length, 3);
      }
      await ctx.close();
      console.log("Receive", width, lang);
    }
}
