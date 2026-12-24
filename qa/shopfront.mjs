// Home shop grid, checkout form, brew aids and one digit system per language.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { base, defaults, plan, quickAdd, weights } from "../domain.ts";
import { check, cities, deliveries, mobile, nobody } from "../checkout.ts";
import { cue, levels, poured, readAlerts, still } from "../brewmode.ts";
import { count, locale, normalDigits } from "../digits.ts";
import { labs } from "../routes.ts";

const source = (name) => readFileSync(new URL("../" + name, import.meta.url), "utf8");

test("quick add buys one 250 g whole-bean bag and keeps an edited recipe", () => {
  const first = quickAdd([], { ...base, id: 1 });
  assert.deepEqual(first, [{ ...base, id: 1, weight: weights[0], grind: 0, qty: 1 }]);
  const edited = [{ ...first[0], dose: 27, ratio: 15 }, { ...first[0], grind: 1 }];
  const twice = quickAdd(edited, { ...base, id: 1 });
  assert.equal(twice.length, 2);
  assert.deepEqual(JSON.parse(JSON.stringify(twice[0])), { ...edited[0], qty: 2 });
  assert.equal(quickAdd([{ ...first[0], qty: 99 }], { ...base, id: 1 })[0].qty, 99);
  // Rwanda is sold out.
  assert.deepEqual(quickAdd([], { ...base, id: 5 }), []);
});

test("checkout reads Saudi mobiles in any digits and rejects the rest", () => {
  for (const v of [
    "0512345678",
    "٠٥١٢٣٤٥٦٧٨",
    "+966 51 234 5678",
    "00966512345678",
    "966-512345678",
    "512345678",
    "\u200e051 234 5678",
  ])
    assert.equal(mobile(v), "0512345678", v);
  for (const v of ["", "05123", "05123456789", "0112345678", "abc", "+201001234567", "0512345678a"])
    assert.equal(mobile(v), "", v);
});

test("checkout names every missing field in both languages", () => {
  assert.deepEqual(Object.keys(check(nobody)), ["name", "phone", "city"]);
  const good = { name: "سارة علي", phone: "٠٥٠٠٠٠٠٠٠٠", city: 0, delivery: 1 };
  assert.deepEqual(check(good), {});
  assert.deepEqual(Object.keys(check({ ...good, name: "0512345678" })), ["name"]);
  assert.deepEqual(Object.keys(check({ ...good, name: "   " })), ["name"]);
  assert.deepEqual(Object.keys(check({ ...good, delivery: 7, city: 99 })), ["city", "delivery"]);
  const messages = [
    ...Object.values(check(nobody)),
    ...Object.values(check({ name: "1", phone: "1", city: 99, delivery: 9 })),
    ...cities,
    ...deliveries.flatMap((d) => [d.name, d.note]),
  ];
  for (const m of messages) assert.match(m, /^[^|]*[\u0600-\u06ff][^|]*\|[^|\u0600-\u06ff]+$/, m);
});

test("checkout details never reach storage or the cloud copy", () => {
  const main = source("main.tsx");
  const saved = main.slice(main.indexOf("const next = JSON.stringify({\n      lab".replace(/\n/g, main.includes("\r\n") ? "\r\n" : "\n")), main.indexOf("queued = next;"));
  const cloud = main.slice(main.indexOf("function snapshot("));
  assert.ok(saved.length > 200 && cloud.length > 200);
  for (const part of [saved, cloud]) assert.doesNotMatch(part, /contact/i);
  for (const f of ["CheckoutForm.tsx", "checkout.ts"])
    assert.doesNotMatch(source(f), /localStorage|sessionStorage|fetch\(|sendBeacon/);
});

test("the drawing follows the targets and conserves water", () => {
  for (const tool of [0, 1, 2]) {
    const r = { ...base, tool, ratio: [16, 15, 12][tool] },
      p = plan(r);
    let last = { water: 0, coffee: 0 };
    for (let t = 0; t <= p.end * 4; t++) {
      const now = levels(r, t / 4);
      assert.ok(now.water >= -1e-9 && now.coffee >= last.coffee - 1e-9);
      assert.ok(Math.abs(now.water + now.coffee - poured(r, t / 4)) < 1e-6);
      last = now;
    }
    // Each target is reached before the next pour starts.
    p.steps.forEach((s, i) =>
      assert.ok(Math.abs(poured(r, p.steps[i + 1]?.at ?? p.end) - s.target) < 1e-6),
    );
    const end = levels(r, p.end);
    assert.equal(end.pouring, false);
    assert.ok(Math.abs(end[tool === 1 ? "water" : "coffee"] - p.total) < 1e-6);
  }
  assert.equal(levels(base, 2).pouring, true);
  assert.equal(levels(base, 38).pouring, false);
});

test("the drawing survives extreme custom schedules", () => {
  for (const [tool, schedule] of [
    [0, [0, 1, 1, 2, 2, 3, 3, 100, 4]],
    [1, [0, 1, 3599, 100, 3600]],
    [2, [0, 1, 1, 100, 2, 100, 3]],
    [0, defaults[0]],
  ])
    for (let t = 0; t <= 3600; t += t < 6 ? 0.25 : 100) {
      const v = levels({ ...base, tool, dose: 80, ratio: 20, schedule }, t);
      for (const n of [v.water, v.coffee, v.plunger]) assert.ok(Number.isFinite(n) && n >= -1e-6);
    }
});

test("reduced motion holds one drawing per step", () => {
  const at = (step, done = false) => still(base, step, done);
  assert.equal(at(0).pouring, false);
  assert.deepEqual(at(1), at(1));
  assert.ok(at(1).water + at(1).coffee < at(2).water + at(2).coffee);
  assert.equal(Math.round(at(3, true).coffee), 320);
});

test("alerts fire once per pour and once at the end", () => {
  const m = (stamp, step, done = false) => ({ stamp, step, done });
  assert.equal(cue(m(0, 0), m(9, 0)), null, "start");
  assert.equal(cue(m(9, 0), m(9, 1)), "pour");
  assert.equal(cue(m(9, 1), m(9, 1)), null);
  assert.equal(cue(m(9, 1), m(9, 3)), "pour", "back from a sleeping tab");
  assert.equal(cue(m(9, 3), m(9, 3, true)), "done");
  assert.equal(cue(m(9, 3, true), m(0, 3, true)), null);
  assert.equal(cue(m(9, 2), m(0, 0)), null, "cancel");
  assert.equal(cue(m(9, 0), m(12, 1)), null, "another brew");
});

test("alerts are off until someone turns them on", () => {
  const off = { sound: false, vibrate: false };
  for (const raw of [null, "", "{broken", "null", '{"sound":1}']) assert.deepEqual(readAlerts(raw), off);
  assert.deepEqual(readAlerts('{"sound":true}'), { sound: true, vibrate: false });
});

test("one digit system per language", () => {
  const n = 1234567.8,
    day = new Date(2026, 11, 24, 13, 5);
  for (const en of [true, false]) {
    assert.doesNotMatch(n.toLocaleString(count(en)), /[٠-٩۰-۹]/);
    assert.doesNotMatch(day.toLocaleString(locale(en)), /[٠-٩۰-۹]/);
  }
  assert.equal(normalDigits("٠١٢٣٤٥٦٧٨٩ ۰۱۲۳۴۵۶۷۸۹"), "0123456789 0123456789");
  // No screen may bring Arabic-Indic digits back through a string or a locale.
  const root = new URL("..", import.meta.url);
  for (const f of readdirSync(root).filter((f) => /\.tsx?$/.test(f))) {
    if (f !== "digits.ts") assert.doesNotMatch(source(f), /[٠-٩]|"ar-EG"/, f);
  }
});

test("the lab menu reaches every tool once and each has a screen", () => {
  const paths = labs.flatMap((g) => g.links.map(([to]) => to)),
    main = source("main.tsx");
  assert.equal(new Set(paths).size, paths.length);
  for (const to of [
    "/match", "/kit", "/shelf", "/journal", "/attempts", "/week", "/taste", "/compare",
    "/supply", "/receive", "/brew-batches", "/brew-notes/experiment", "/dial-in",
    "/flight", "/house-recipes",
  ])
    assert.ok(paths.includes(to), to);
  for (const to of paths) assert.ok(main.includes('"' + to + '"'), to);
});

test("shared links have a description and a preview", () => {
  const html = source("index.html");
  for (const name of ['name="description"', 'property="og:title"', 'property="og:description"', 'property="og:image"', 'property="og:url"'])
    assert.ok(html.includes(name), name);
  const image = html.match(/https:\/\/roast-az\.vercel\.app(\/brand\/[\w.]+)"/)[1];
  assert.ok(readFileSync(new URL("../public" + image, import.meta.url)).length > 5000);
});
