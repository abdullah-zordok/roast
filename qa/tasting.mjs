import { checkout } from "./steps.mjs";
import assert from "node:assert/strict";
export async function testTasting(browser, base, errors) {
  for (const width of [390, 1440, 768, 360])
    for (const lang of ["ar", "en"]) {
      const ctx = await browser.newContext({
        viewport: { width, height: width === 1440 ? 900 : 844 },
        hasTouch: width < 900,
        reducedMotion: "reduce",
      });
      const p = await ctx.newPage();
      ctx.setDefaultTimeout(8000);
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
          path: "qa/round15/regression/round7/" + name + ".png",
          fullPage: true,
        });
      };
      await p.goto(base + "/taste");
      await el(".flightEmpty").waitFor();
      if (lang === "en") await hit(".lang");
      await hit(".flightEmpty button:last-child");
      await hit(".addTrio");
      await hit('a[href="/checkout"]');
      await checkout(p);
      await el(".receiptTaste").waitFor();
      const old = await data();
      await p.evaluate(() => {
        const x = JSON.parse(localStorage.getItem("roast.v1"));
        delete x.session;
        localStorage.setItem("roast.v1", JSON.stringify(x));
      });
      await p.reload();
      await hit(".receiptTaste");
      await el(".heatCup").waitFor();
      await shot("session-" + lang + "-" + width);
      if (width === 1440) await shot(lang === "en" ? "desktop" : "arabic");
      if (width === 390 && lang === "ar") await shot("mobile");
      await hit(".cupChoice:last-child");
      await hit(".sessionLinks button");
      await hit(".openTaste");
      assert.equal((await data()).session.index, 2);
      assert.equal((await data()).book.length, 0);
      if (width === 390) {
        await hit(".heatCup");
        await hit(".actions .orange");
        await hit(".backTaste");
        await hit(".resumeCup");
        p.once("dialog", (dialog) => dialog.accept());
        await hit(".actions .reset");
        await hit(".backTaste");
        await el(".heatCup").waitFor();
        const canceled = await data();
        assert.equal(canceled.stamp, 0);
        assert.equal(canceled.book.length, 0);
        assert.equal(canceled.bags[2].uses.length, 0);
      }
      await hit(".cupChoice:first-child");
      await hit(".heatCup");
      await p.waitForFunction(
        () => JSON.parse(localStorage.getItem("roast.v1")).tracking?.stamp > 0,
      );
      await p.reload();
      await el(".pickBag:disabled").waitFor();
      assert.equal((await data()).bags[0].uses.length, 0);
      await p.evaluate(() => {
        const x = JSON.parse(localStorage.getItem("roast.v1"));
        x.stamp -= 181000;
        x.tracking.stamp = x.session.cups[0].stamp = x.stamp;
        x.clock.start -= 181000;
        localStorage.setItem("roast.v1", JSON.stringify(x));
      });
      await p.reload();
      await p.waitForFunction(
        () => JSON.parse(localStorage.getItem("roast.v1")).book.length === 1,
      );
      await hit(".backTaste");
      await p.reload();
      await el(".cupSource:disabled").waitFor();
      if (width === 390 && lang === "ar") {
        const other = await ctx.newPage();
        await other.goto(base + "/taste");
        await other.waitForSelector(".cupPanel");
        await hit(".tasteNotes button");
        await other.waitForSelector(".conflict[open]");
        await other.locator(".conflict button").click();
        await other.waitForSelector(".tasteNotes button[aria-pressed=true]");
        await other.close();
        await hit(".tasteNotes button");
      }
      for (let i = 0; i < 3; i++) {
        await el(".tasteNotes button:nth-child(" + (i + 1) + ")").press(
          "Enter",
        );
        if (i === 0) await hit(".tasteNotes button:nth-child(2)");
        await hit(".rating.balance button:nth-of-type(" + (4 - i) + ")");
        await hit(".rating.score button:nth-of-type(" + (5 - i) + ")");
        if (i === 0) {
          await p.reload();
          await el(".nextCup:enabled").waitFor();
          if (width === 1440 && lang === "en") await shot("feature");
          if (width === 390 && lang === "en") await shot("feature-mobile");
        }
        if (i !== 2) await hit(".nextCup");
      }
      await hit(".fullScores button");
      await hit(".chooseCup");
      await p.reload();
      await el(".winner").waitFor();
      assert.notEqual(
        await el(".fullScores [aria-pressed=true]").evaluate(
          (x) => getComputedStyle(x).color,
        ),
        "rgb(255, 255, 255)",
      );
      await shot("summary-" + lang + "-" + width);
      if (width === 1440 && lang === "ar") await shot("result");
      const s = await data();
      assert.equal(s.session.winner, 0);
      assert.equal(s.book.length, 1);
      assert.deepEqual(
        s.bags.map((b) => b.uses.length),
        [1, 0, 0],
      );
      assert.deepEqual(s.lastBox, old.lastBox);
      assert.equal(s.invoice, old.invoice);
      await hit(".repeatCup");
      await el(".pickBag").waitFor();
      assert.equal(await el(".pickBag").inputValue(), s.bags[0].uid);
      assert.equal((await data()).bags[0].uses.length, 1);
      await p.evaluate(() => {
        const x = JSON.parse(localStorage.getItem("roast.v1"));
        x.session = null;
        x.bags[0].initial = 25;
        localStorage.setItem("roast.v1", JSON.stringify(x));
      });
      await p.goto(base + "/taste");
      await el(".cupPanel [role=alert]").waitFor();
      assert.equal(await p.locator(".heatCup").count(), 0);
      await el(".sharedBrew label:nth-child(2) select").selectOption("10");
      await el(".heatCup").waitFor();
      await ctx.close();
      console.log("Tasting", width, lang);
    }
}
