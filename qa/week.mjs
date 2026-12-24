import assert from "node:assert/strict";
export async function testWeek(browser, base, errors) {
  for (const width of [390, 1440, 768, 360])
    for (const lang of ["ar", "en"]) {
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
          path: "qa/round15/regression/round8/" + name + ".png",
          fullPage: !name.startsWith("feature"),
        });
      };
      await p.goto(base + "/week");
      await el(".weekly .btn").waitFor();
      await p.evaluate((en) => {
        const x = JSON.parse(localStorage.getItem("roast.v1"));
        delete x.slots;
        const r = { id: 0, tool: 0, ratio: 16, dose: 20 };
        x.en = en;
        x.bags = [0, 0, 7, 8].map((id, i) => ({
          uid: "b" + i,
          initial: [55, 90, 60, 60][i],
          weight: 250,
          grind: 0,
          recipe: { ...r, id },
          opened: "2024-11-01",
          source: "",
          uses: [],
        }));
        x.favorites = [{ key: "ftest", name: en ? "Morning" : "الصباح", r }];
        x.session = {
          dose: 15,
          tool: 0,
          index: 0,
          winner: 0,
          cups: [0, 2, 3].map((i) => ({
            uid: "b" + i,
            stamp: 0,
            notes: [1],
            score: 5,
            balance: 4,
          })),
        };
        localStorage.setItem("roast.v1", JSON.stringify(x));
      }, lang === "en");
      await p.goto(base + "/taste");
      await hit(".planWinner");
      await el(".dayEditor[open]").waitFor();
      assert.equal(await el(".dayDose").inputValue(), "15");
      await p.keyboard.press("Escape");
      await p.goto(base + "/compare");
      await hit(".favRow button:nth-of-type(2)");
      await el(".dayEditor[open]").waitFor();
      assert.equal(await el(".dayDose").inputValue(), "20");
      await el(".dayDose").fill("61");
      assert.ok(await el(".saveDay").isDisabled());
      await el(".dayDose").fill("20");
      for (let i of [2, 3, 5])
        await hit(".repeatDays button:nth-child(" + i + ")");
      await hit(".saveDay");
      await hit(".day:nth-child(4)");
      await el(".slotRecipe").selectOption("bag2");
      await hit(".saveDay");
      await p.goto(base + "/shelf");
      await hit(".openWeek");
      await p.reload();
      await el(".resolve").waitFor();
      const before = await data();
      assert.equal(before.slots.length, 5);
      assert.equal(before.bags[0].uses.length, 0);
      assert.equal(await p.locator(".day.short").count(), 2);
      await shot("plan-" + lang + "-" + width);
      if (lang === "en" && [390, 1440].includes(width))
        await shot(width === 390 ? "mobile" : "desktop");
      if (lang === "ar" && width === 1440) await shot("arabic");
      await hit(".weekNav button:nth-of-type(2)");
      assert.equal(await p.locator(".day.free").count(), 7);
      await hit(".weekNav button:first-child");
      await el(".resolve").press("Enter");
      await el(".lessDose").waitFor();
      if (lang === "en" && [390, 1440].includes(width))
        await shot(width === 390 ? "feature-mobile" : "feature");
      await hit(".swapBag");
      assert.equal(await el(".slotBag").inputValue(), "b1");
      assert.deepEqual((await data()).slots, before.slots);
      await hit(".saveDay");
      await hit(".resolve");
      await hit(".lessDose");
      assert.equal(await el(".dayDose").inputValue(), "15");
      await hit(".saveDay");
      assert.equal(await p.locator(".day.short").count(), 0);
      await hit(".day:nth-child(4)");
      await hit(".clearDay");
      assert.equal((await data()).slots.length, 4);
      if (width === 390) {
        await hit(".runDay");
        await hit(".backWeek");
        await el(".resumeWeek").waitFor();
        assert.ok(await el(".present").isDisabled());
        await hit(".resumeWeek");
        p.once("dialog", (d) => d.accept());
        await hit(".actions .reset");
        await hit(".backWeek");
        assert.equal((await data()).bags[0].uses.length, 0);
      }
      await el(".runDay").evaluate((b) => {
        b.click();
        b.click();
      });
      await p.waitForFunction(
        () => JSON.parse(localStorage.getItem("roast.v1")).stamp > 0,
      );
      await p.reload();
      await el(".pickBag:disabled").waitFor();
      await p.evaluate(() => {
        const x = JSON.parse(localStorage.getItem("roast.v1"));
        x.slots.find((y) => y.stamp === x.stamp).stamp = x.stamp - 181000;
        x.stamp -= 181000;
        x.clock.start -= 181000;
        x.tracking.stamp = x.stamp;
        localStorage.setItem("roast.v1", JSON.stringify(x));
      });
      await p.reload();
      await p.waitForFunction(
        () => JSON.parse(localStorage.getItem("roast.v1")).book.length === 1,
      );
      await hit(".backWeek");
      await p.reload();
      await el(".present.done").waitFor();
      await shot("done-" + lang + "-" + width);
      if (width === 1440 && lang === "ar") await shot("result");
      const after = await data();
      assert.equal(after.bags[0].uses.length, 1);
      assert.deepEqual(after.session, before.session);
      assert.equal(after.book.length, 1);
      await hit(".weekHead button");
      p.once("dialog", (d) => d.accept());
      await hit(".reverse");
      await hit(".openWeek");
      await el(".present.planned").waitFor();
      if (width === 390 && lang === "ar") {
        const other = await ctx.newPage();
        await other.goto(base + "/week");
        await other.waitForSelector(".days");
        await hit(".day:last-child");
        await hit(".saveDay");
        await other.waitForSelector(".conflict[open]");
        await other.close();
        await p.evaluate(() => {
          window.put = Storage.prototype.setItem;
          Storage.prototype.setItem = () => {
            throw Error("quota");
          };
        });
        await hit(".day:last-child");
        await hit(".clearDay");
        await el(".retry").waitFor();
        assert.equal((await data()).slots.length, 5);
        await p.evaluate(() => (Storage.prototype.setItem = window.put));
        await hit(".retry");
        await p.waitForFunction(
          () => JSON.parse(localStorage.getItem("roast.v1")).slots.length === 4,
        );
      }
      if (width === 1440 && lang === "en") {
        await hit(".weekHead button");
        await hit(".startBag");
        // The whole bag is reserved for the week, and the page says so.
        await el(".heldBack").waitFor();
        assert.match(await el(".heldBack").innerText(), /Reserved for your week plan 55/);
        assert.ok(await el(".actions .orange").isDisabled());
        await el(".pickBag").selectOption("b1");
        await hit(".actions .orange");
        await p.waitForFunction(
          () =>
            JSON.parse(localStorage.getItem("roast.v1")).tracking?.stamp > 0,
        );
        await p.evaluate(() => {
          const x = JSON.parse(localStorage.getItem("roast.v1"));
          x.stamp -= 181000;
          x.clock.start -= 181000;
          x.tracking.stamp = x.stamp;
          localStorage.setItem("roast.v1", JSON.stringify(x));
        });
        await p.reload();
        await p.waitForFunction(
          () => JSON.parse(localStorage.getItem("roast.v1")).book.length === 2,
        );
        await hit(".backWeek");
        // An extra brew never takes a planned day or its coffee.
        await el(".present.planned").waitFor();
        assert.equal(await p.locator(".resolve").count(), 0);
        assert.equal(await p.locator(".day.done").count(), 0);
        const tomorrow = (await data()).slots.map((x) => x.day).sort()[1];
        await p.clock.setFixedTime(new Date(tomorrow + "T00:00:01+03:00"));
        await p.reload();
        await el(".present.planned").waitFor();
        assert.equal(await p.locator(".day.planned,.day.short").count(), 3);
      }
      await ctx.close();
      console.log("Week", width, lang);
    }
}
