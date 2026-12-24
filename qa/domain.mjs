import test from "node:test";
import "./batches.mjs";
import "./experiment.mjs";
import "./shopfront.mjs";
import assert from "node:assert/strict";
import {
  base,
  plan,
  valid,
  run,
  zero,
  elapsed,
  pause,
  add,
  rank,
  available,
} from "../domain.ts";
test("water and rounding", () => {
  assert.equal(plan(base).total, 320);
  for (const tool of [0, 1, 2])
    for (let dose = 1; dose <= 80; dose++)
      for (let ratio = 10; ratio <= 20; ratio++) {
        const p = plan({ ...base, dose, ratio, tool });
        assert.equal(p.steps.at(-1).target, dose * ratio);
      }
  for (const dose of [-1, 0, NaN, "2", Infinity])
    assert.equal(valid({ ...base, dose }), false);
});
test("clock and duplicate starts", () => {
  const t = run(run(zero, 0), 1000);
  assert.equal(elapsed(run(pause(t, 30000), 40000), 45000), 35000);
});
test("SKU", () => {
  const l = { ...base, weight: 250, grind: 0, qty: 1 };
  assert.deepEqual(
    add(add([l], { ...l, grind: 1 }), l).map((x) => x.qty),
    [2, 1],
  );
  assert.ok(!available(0, 1000));
});
test("rank", () => assert.equal(rank(0, 0, -1, -1)[0].id, 0));
import { record, restore, defaults, validSchedule } from "../domain.ts";
test("custom cumulative targets", () => {
  for (const [i, a] of defaults.entries()) assert.ok(validSchedule(i, a));
  const a = [0, 20, 30, 40, 60, 80, 100, 100, 140];
  assert.deepEqual(
    plan({ ...base, schedule: a }).steps.map((s) => s.target),
    [64, 128, 256, 320],
  );
  for (const [i, v] of [
    [0, 1],
    [1, 0],
    [2, -3],
    [3, 20],
    [4, 30],
    [5, 110],
    [7, 98],
    [8, 90],
    [8, 4000],
  ])
    assert.ok(
      !validSchedule(
        0,
        a.map((x, j) => (j === i ? v : x)),
      ),
    );
});
test("restore, invalid clock and idempotence", () => {
  const t = run(zero, 1000);
  assert.equal(elapsed(restore(t, 1000, base, 30000).clock, 31000), 30000);
  assert.equal(restore(t, 1000, base, 500).clock, zero);
  assert.equal(restore({ ms: -1, start: null }, 1, base, 12).clock, zero);
  const e = { r: base, stamp: 1, score: 5, notes: "" };
  assert.equal(record(record([], e), e).length, 1);
});
import {
  initialKit,
  gear,
  required,
  empty,
  quote,
  pack,
  addGear,
  orderPrice,
  shippingFee,
  readOrder,
  suggest,
  shape,
} from "../shop.ts";
test("kit pricing, capacity, stock and budget boundaries", () => {
  const k = initialKit;
  assert.equal(quote(k).amount, 47700);
  assert.equal(quote(k).recipe.dose, 20);
  assert.equal(quote({ ...k, budget: 477 }).ok, true);
  assert.equal(quote({ ...k, budget: 476 }).ok, false);
  assert.equal(quote({ ...k, bean: 5 }).stock, false);
  assert.equal(shape({ ...k, cups: 4 }), false);
  assert.equal(shape({ ...k, tool: 2, bean: 7, cups: 2 }), false);
  assert.equal(shape({ ...k, tool: 2 }), false);
  assert.equal(shape({ ...k, extras: [3, 3] }), false);
  assert.equal(shippingFee(14999), 1800);
  assert.equal(shippingFee(15000), 0);
  assert.deepEqual(readOrder(undefined), empty);
  assert.deepEqual(readOrder({ kit: {}, loose: [100] }), empty);
});
test("owned, pre-ground fallback, dedupe and checkout", () => {
  const limited = suggest({ ...initialKit, budget: 130 });
  assert.deepEqual(quote(limited).parts, [0, 3]);
  assert.equal(quote(limited).grind, 1);
  const own = suggest({ ...limited, owned: [0, 3, 7] });
  assert.equal(quote(own).grind, 0);
  assert.equal(quote(own).amount, 5200);
  const o = addGear(empty, 3);
  assert.equal(addGear(o, 3), o);
  assert.equal(addGear(o, 8), o);
  const ready = pack(limited, o);
  assert.equal(orderPrice(ready), 12000);
  assert.deepEqual(ready.loose, []);
  assert.equal(addGear(ready, 3), ready);
  assert.deepEqual(readOrder(ready), ready);
  assert.equal(pack({ ...limited, budget: 10 }, ready), ready);
  for (const tool of [0, 1, 2]) {
    const kit = suggest({ ...initialKit, bean: 4, tool });
    assert.ok(quote(kit).ok);
    assert.ok(quote(kit).parts.every((i) => gear[i].tools.includes(tool)));
    assert.ok(required[tool].every((i) => quote(kit).parts.includes(i)));
  }
});
import {
  goodPouch,
  loadPouches,
  balance,
  portions,
  consume,
  reverse,
  reorder,
  addBag,
  today,
} from "../shelf.ts";
test("250 g, last 10 g, reversals and replay", () => {
  const b = {
    uid: "home",
    source: "old-0",
    opened: today(),
    weight: 250,
    initial: 250,
    grind: 1,
    recipe: base,
    uses: [],
  };
  let list = addBag([], b);
  assert.ok(goodPouch(b));
  assert.equal(portions(b, 20), 12);
  assert.equal(addBag(list, { ...b, uid: "duplicate" }), list);
  assert.equal(consume(list, null, 1, base, 10), list);
  assert.equal(consume(list, { uid: "home", stamp: 2 }, 1, base, 10), list);
  for (let stamp = 1; stamp <= 12; stamp++) {
    const track = { uid: "home", stamp };
    list = consume(list, track, stamp, base, stamp + 10);
    assert.equal(balance(list[0]), 250 - 20 * stamp);
    assert.equal(consume(list, track, stamp, base, stamp + 10), list);
  }
  const track = { uid: "home", stamp: 13 };
  assert.equal(consume(list, track, 13, base, 35), list);
  list = consume(list, track, 13, { ...base, dose: 10 }, 35);
  assert.equal(balance(list[0]), 0);
  list = reverse(list, "home", 13, 40);
  assert.equal(balance(reverse(list, "home", 13, 42)[0]), 10);
  assert.equal(consume(list, track, 13, { ...base, dose: 10 }, 50), list);
  assert.deepEqual(loadPouches(list), list);
  assert.equal(reorder({ ...b, recipe: { ...base, id: 5 } }), null);
  assert.equal(reorder(b).grind, 1);
  for (const initial of [0, -1, 251, NaN, 5.5])
    assert.ok(!goodPouch({ ...b, initial }));
  assert.deepEqual(loadPouches([null, {}, b, b]), [b]);
});
import {
  examples,
  points,
  variant,
  selectedPair,
  readFavorites,
} from "../comparison.ts";
test("comparison totals, independent copy and invalid changes", () => {
  for (const x of examples) {
    const p = plan(x.r),
      path = points(x.r);
    assert.deepEqual(path.at(-1), { at: p.end, target: p.total });
    assert.ok(
      path.every(
        (s, i) =>
          !i || (s.target >= path[i - 1].target && s.at >= path[i - 1].at),
      ),
    );
  }
  const r = examples[1].r;
  const copy = variant(r, 20, 16, 180);
  assert.equal(plan(copy).total, 320);
  assert.equal(plan(copy).end, 180);
  assert.equal(plan(r).total, 270);
  assert.equal(plan(r).end, 135);
  assert.equal(valid(variant(r, 20, 16, 1)), false);
  assert.equal(valid(variant(r, 0, 16, 180)), false);
  const f = { name: "A", r: copy, key: "f1" };
  assert.deepEqual(readFavorites([null, {}, f, f, { ...f, key: "x" }]), [f]);
  assert.deepEqual(selectedPair(examples, ["s1", "s1"]), [
    examples[1],
    examples[0],
  ]);
});
import { readBox, totals, stockBox, flights } from "../box.ts";
test("sample pricing, availability and unique lots", () => {
  const b = { ids: flights[0], weight: 60 };
  assert.deepEqual(totals(b), { cost: 4944, grams: 180, cups: 9 });
  assert.equal(totals({ ...b, weight: 100 }).cups, 15);
  for (const ids of flights) assert.ok(readBox({ ...b, ids }));
  for (const ids of [
    [0, 0, 1],
    [0, 1, 5],
    [9, 0, 1],
    ["0", 1, 2],
    [0, 1],
    null,
  ])
    assert.equal(readBox({ ...b, ids }), null);
  assert.equal(readBox({ ...b, weight: 250 }), null);
});
test("sample units survive reload and partial receipt imports", () => {
  const b = { ids: flights[1], weight: 100 };
  const bags = stockBox(b, "a", []);
  const restored = loadPouches(stockBox(b, "a", bags.slice(1)));
  assert.equal(restored.length, 3);
  assert.equal(stockBox(b, "a", restored).length, 3);
  assert.equal(stockBox(b, "b", restored).length, 6);
  assert.equal(reorder(bags[0]), null);
});
import {
  startSession,
  readSession,
  cupState,
  cupRecipe,
  rated,
  updateCup,
} from "../tasting.ts";
test("session validation and recipe consistency", () => {
  const list = stockBox({ ids: flights[0], weight: 60 }, "abc", []);
  const s = startSession(list);
  assert.equal(readSession(undefined, list), null);
  assert.deepEqual(readSession(s, list), s);
  assert.equal(readSession({ ...s, winner: 1 }, list), null);
  assert.equal(
    readSession({ ...s, cups: [s.cups[0], s.cups[0], s.cups[2]] }, list),
    null,
  );
  assert.equal(readSession(updateCup(s, { score: 6 }), list), null);
  assert.deepEqual(
    list.map((b) => plan(cupRecipe(s, b)).total),
    [240, 240, 240],
  );
  assert.equal(
    rated(updateCup(s, { score: 5, balance: 4, notes: [0] }).cups[0]),
    true,
  );
  assert.equal(list[0].uses.length, 0);
});
test("session respects actual use, undo and short bags", () => {
  const list = stockBox({ ids: flights[1], weight: 60 }, "abc", []);
  const s = updateCup(startSession(list), { stamp: 123 }),
    c = s.cups[0];
  const b = list[0];
  assert.equal(cupState(c, b, 15), "ready");
  assert.equal(cupState(c, { ...b, initial: 10 }, 15), "short");
  const used = consume(
    list,
    { stamp: c.stamp, uid: b.uid },
    123,
    cupRecipe(s, b),
    200,
  );
  assert.equal(cupState(c, used[0], 15), "done");
  assert.equal(cupState(c, reverse(used, b.uid, 123, 300)[0], 15), "ready");
});
import {
  shift,
  readWeek,
  forecast,
  replaceDays,
  allowed,
  maxDose,
} from "../week.ts";
test("local dates and safe weekly migration", () => {
  assert.equal(shift("2026-12-31", 1), "2027-01-01");
  assert.equal(shift("2024-03-01", -1), "2024-02-29");
  assert.equal(shift("2026-03-07", 7), "2026-03-14");
  assert.equal(today(new Date(2026, 0, 1, 0, 1)), "2026-01-01");
  assert.deepEqual(readWeek(undefined, []), []);
  assert.deepEqual(readWeek([{}, null], []), []);
  assert.deepEqual([0, 1, 2].map(maxDose), [60, 60, 15]);
});
test("rolling bag balances skip misses and shortages and react to external brews and undo", () => {
  const bags = stockBox({ ids: flights[0], weight: 60 }, "week", []);
  const b = { ...bags[0], initial: 45 },
    alt = { ...b, uid: "alt", source: "alt" };
  const list = [b, alt],
    day = "2026-12-31";
  const draft = { day, uid: b.uid, r: b.recipe, stamp: 0, name: "home" };
  assert.equal(allowed(b, { ...b.recipe, tool: 2, dose: 16 }), false);
  assert.equal(allowed({ ...b, grind: 2 }, b.recipe), false);
  const slots = replaceDays(
    [],
    [day, day, shift(day, 1), shift(day, 2)],
    draft,
    list,
    day,
    0,
  );
  assert.equal(slots.length, 3);
  assert.equal(
    readWeek([...slots, { ...draft, day: "2026-02-31" }, draft], list).length,
    3,
  );
  const a = forecast(slots, list, day);
  assert.deepEqual(
    a.map((x) => x.after),
    [25, 5, 5],
  );
  assert.equal(a[2].alternate.uid, "alt");
  assert.equal(a[2].state, "short");
  assert.equal(forecast(slots, list, shift(day, 1))[2].after, 5);
  const used = consume(list, { stamp: 7, uid: b.uid }, 7, b.recipe, 9);
  assert.equal(forecast(slots, used, day)[1].state, "short");
  slots[0].stamp = 7;
  assert.equal(forecast(slots, used, day)[0].state, "done");
  assert.equal(forecast(slots, used, day)[1].after, 5);
  assert.equal(replaceDays(slots, [day], null, used, day, 0).length, 3);
  assert.equal(replaceDays(slots, [day], null, list, day, 7).length, 3);
  assert.equal(
    forecast(slots, reverse(used, b.uid, 7, 12), day)[0].state,
    "planned",
  );
});
import { needs, proposal, mergeLines } from "../supply.ts";
const anchor = "2026-12-31";
function supplyCase() {
  const bags = stockBox({ ids: [0, 7, 6], weight: 60 }, "wk", []).map(
    (b, i) => ({ ...b, initial: [15, 10, 15][i] }),
  );
  bags.push({ ...bags[0], uid: "fine", source: "fine", grind: 1, initial: 20 });
  const slots = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => ({
    day: shift(anchor, i),
    name: "week",
    uid: bags[0].uid,
    stamp: 0,
    r: { ...base, dose: 60, tool: i === 0 ? 1 : 0 },
  }));
  return { bags, slots, lines: [], order: empty, box: null };
}
test("weekly allocation uses ground and whole pools once, respects early weeks and pack stock", () => {
  const input = supplyCase(),
    before = structuredClone(input);
  const { groups, options } = proposal(input, anchor, 0, false, {});
  assert.deepEqual(
    groups.map((x) => x.shelf),
    [0, 0],
  );
  assert.deepEqual(
    groups.map((x) => x.remaining),
    [60, 360],
  );
  assert.deepEqual(
    options[1].choices.map((x) => x.weight),
    [250, 500],
  );
  assert.equal(options[1].cheap.weight, 500);
  assert.equal(options[1].lean.extra, 140);
  assert.equal(proposal(input, anchor, 0, true, {}).options.length, 1);
  assert.equal(needs(input, anchor, 1)[0].remaining, 60);
  assert.deepEqual(input, before);
  const item = { ...base, weight: 250, grind: 2, qty: 1 };
  input.lines = [item];
  assert.deepEqual(
    needs(input, anchor, 0).map((x) => x.remaining),
    [0, 360],
  );
  assert.equal(mergeLines([item], [{ ...item, weight: 1000 }]), null);
  assert.equal(mergeLines([{ ...item, qty: 99 }], [item]), null);
  assert.equal(mergeLines([item], [{ ...item, ratio: 14 }])[0].ratio, 16);
});
test("cart samples, kit, date boundaries, completion and undo", () => {
  const input = supplyCase();
  input.slots = input.slots.slice(0, 1);
  const b = input.bags[0],
    x = input.slots[0];
  input.box = { ids: [0, 7, 6], weight: 60 };
  assert.equal(needs(input, anchor, 0)[0].cart, 60);
  assert.equal(needs(input, shift(anchor, 1), 0).length, 0);
  input.box = null;
  input.order = { kit: initialKit, loose: [] };
  input.slots = [
    { ...x, r: { ...base, id: 6, dose: 60 }, uid: input.bags[2].uid },
  ];
  assert.equal(needs(input, anchor, 0)[0].cart, 60);
  input.slots = [{ ...x, r: { ...base, dose: 10 }, stamp: 8 }];
  input.bags = consume(
    input.bags,
    { stamp: 8, uid: b.uid },
    8,
    { ...base, dose: 10 },
    10,
  );

  assert.equal(needs(input, anchor, 0).length, 0);
  input.bags = reverse(input.bags, b.uid, 8, 15);
  assert.equal(needs(input, anchor, 0)[0].grams, 10);
  input.bags[0] = { ...b, recipe: { ...base, id: 5 } };
  input.slots = [{ ...x, r: { ...x.r, id: 5 } }];
  assert.equal(proposal(input, anchor, 0, false, {}).chosen.length, 0);
});
test("future list keeps only missing grams for planned dates, releases surplus and cancelled plans", () => {
  const input = supplyCase();
  const [pack] = proposal(input, anchor, 1, false, {}).chosen;
  input.lines = mergeLines([], [pack.line]);
  assert.equal(needs(input, anchor, 1)[0].remaining, 0);
  assert.equal(needs(input, anchor, 0)[1].cart, 180);
  input.slots.pop();
  assert.equal(needs(input, anchor, 0)[1].cart, 240);
});
import {
  receiptUnits,
  receive,
  review,
  readChanges,
  restoreAssignments,
} from "../receiving.ts";
const idle = { stamp: 0, dose: 0, uid: "" };
test("shared receipt identities for box, kit, loose quantities and partial deliveries", () => {
  const box = { ids: flights[0], weight: 60 };
  const items = receiptUnits(
    "receipt",
    [{ ...base, weight: 250, grind: 1, qty: 2 }],
    { kit: initialKit, loose: [] },
    box,
  );
  assert.deepEqual(
    items.map((x) => x.source),
    [
      "receipt-sample-0",
      "receipt-sample-1",
      "receipt-sample-2",
      "receipt-kit",
      "receipt-0-0",
      "receipt-0-1",
    ],
  );
  const partial = receive(
    [],
    items,
    [items[1].source, items[4].source],
    today(),
  );
  assert.equal(partial.length, 2);
  const more = stockBox(box, "receipt", partial);
  assert.equal(more.length, 4);
  const all = receive(
    more,
    items,
    items.map((x) => x.source),
    today(),
  );
  assert.equal(all.length, 6);
  assert.equal(
    receive(
      all,
      items,
      items.map((x) => x.source),
      today(),
    ),
    all,
  );
});
test("receiving protects later stock, incompatible grinds, running and completed slots and undo", () => {
  const list = supplyCase();
  const b = { ...list.bags[0], initial: 10 };
  const other = { ...b, uid: "second", initial: 20 };
  const slots = [0, 1, 15].map((i) => ({
    day: shift(anchor, i),
    r: base,
    stamp: 0,
    name: "home",
    uid: i === 1 ? other.uid : b.uid,
  }));
  const bags = [b, other, { ...other, uid: "coarse", grind: 2 }];
  assert.equal(forecast(slots, bags, anchor)[0].alternate, undefined);
  assert.equal(review(slots, bags, anchor, 0, idle).changes.length, 0);
  const spare = { ...other, uid: "extra" };
  bags.push(spare);
  assert.equal(
    review(slots, bags, anchor, 0, { uid: "extra", stamp: 9, dose: 20 }).changes
      .length,
    0,
  );
  const result = review(slots, bags, anchor, 0, idle);
  assert.equal(result.changes.length, 1);
  assert.equal(result.jump, 2);
  assert.equal(result.updated[0].uid, "extra");
  assert.deepEqual(readChanges(result.changes, bags), result.changes);
  assert.deepEqual(
    restoreAssignments(result.updated, bags, result.changes, anchor, idle)
      .updated,
    slots,
  );
  const busy = result.updated.map((x, i) => (i ? x : { ...x, stamp: 7 }));
  assert.equal(
    restoreAssignments(busy, bags, result.changes, anchor, {
      uid: "extra",
      stamp: 7,
      dose: 20,
    }).count,
    0,
  );
  const consumed = consume(bags, { uid: "extra", stamp: 7 }, 7, base, 12);
  assert.equal(review(busy, consumed, anchor, 0, idle).shortages.length, 0);
  assert.equal(
    restoreAssignments(busy, consumed, result.changes, anchor, idle).count,
    0,
  );
});
test("rescue honors pinned swaps, stock reservations, mixed grinds and whole doses", () => {
  const { bags, slots } = supplyCase();
  const stock = [
    { ...bags[0], initial: 10 },
    { ...bags[3], initial: 40 },
    { ...bags[3], uid: "wrong", grind: 2, initial: 60 },
  ];
  const days = [30, 20, 20].map((dose, i) => ({
    ...slots[i],
    r: { ...base, dose },
  }));
  const plan = (pins = [], a = idle) =>
    review(days, stock, anchor, 0, a, [], pins, true);
  assert.equal(plan().chronological.length, 1);
  assert.deepEqual(
    plan().changes.map((c) => c.after.r.dose),
    [20, 20],
  );
  assert.equal(plan().remaining.get("fine"), 0);
  assert.equal(plan([{ day: anchor, uid: "fine" }]).changes.length, 1);
  assert.deepEqual(plan([{ day: anchor, uid: "wrong" }]).invalid, [anchor]);
  assert.equal(
    plan([], { stamp: 888, uid: "fine", dose: 25 }).changes.length,
    0,
  );
  days.push({ ...slots[7], uid: "fine", r: base });
  assert.equal(plan().changes.length, 1);
  stock[1].initial = 35;
  assert.equal(plan().changes.length, 0);
});
test("seven-day rescue matches independent exhaustive assignment search", () => {
  const { bags, slots } = supplyCase();
  let seed = 31;
  const rnd = (n) => {
    seed = (seed * 16807) % 2147483647;
    return seed % n;
  };
  for (let run = 0; run < 500; run++) {
    const stock = [0, 1, 2].map((grind, i) => ({
      ...bags[0],
      uid: String(i),
      grind,
      initial: 5 + rnd(56),
    }));
    const days = slots
      .slice(0, 1 + rnd(7))
      .map((s) => ({ ...s, r: { ...base, dose: 10 + rnd(26), tool: rnd(2) } }));
    const source = { ...bags[0], initial: 1 };
    const left = stock.map((b) => b.initial);
    function solve(i) {
      if (i === days.length) return 0;
      let best = solve(i + 1);
      const { dose, tool } = days[i].r;
      stock.forEach(({ grind }, j) => {
        if (left[j] < dose || (grind && grind !== tool + 1)) return;
        left[j] -= dose;
        best = Math.max(best, 1 + solve(i + 1));
        left[j] += dose;
      });
      return best;
    }
    const plan = review(
      days,
      [source, ...stock],
      anchor,
      0,
      idle,
      [],
      [],
      true,
    );
    assert.equal(plan.changes.length, solve(0));
    assert.ok([...plan.remaining.values()].every((n) => n >= 0));
    assert.equal(
      new Set(plan.changes.map((c) => c.before.day)).size,
      plan.changes.length,
    );
  }
});
function smallBags() {
  const input = supplyCase();
  input.bags = ["a", "b"].map((uid) => ({
    ...input.bags[0],
    uid,
    source: uid,
    initial: 10,
    grind: 1,
  }));
  input.slots = [{ ...input.slots[0], r: base, uid: "a" }];
  return input;
}
test("10 + 10 is not one 20g dose; cart and receipt never alter the shelf", () => {
  const input = smallBags();
  const original = structuredClone(input.bags);
  const p = proposal(input, anchor, 0, false, {});
  assert.equal(p.groups[0].remaining, 20);
  assert.deepEqual(
    p.groups[0].sources.map((x) => x.free),
    [10, 10],
  );
  assert.equal(p.groups[0].shelf, 0);
  assert.deepEqual(p.chosen[0].line.forDays, [{ day: anchor, grams: 20 }]);
  input.lines = [p.chosen[0].line];
  for (let i = 0; i < 2; i++) {
    const next = proposal(input, anchor, 0, false, {});
    assert.equal(next.chosen.length, 0);
    assert.equal(next.groups[0].cart, 20);
  }
  assert.deepEqual(input.bags, original);
  const units = receiptUnits("order", input.lines, empty, null);
  input.lines = [];
  assert.equal(needs(input, anchor, 0)[0].remaining, 20);
  input.bags = receive(input.bags, units, [units[0].source], today());
  const swap = needs(input, anchor, 0)[0];
  assert.equal(swap.days[0].status, "swap");
  assert.equal(swap.shelf, 20);
  assert.equal(
    swap.days[0].uid,
    review(input.slots, input.bags, anchor, 0, idle).changes[0].after.uid,
  );
});
test("one alternate bag cannot be promised to competing days, another week or a running timer", () => {
  const input = smallBags();
  input.bags.push(
    { ...input.bags[0], uid: "spare", initial: 20 },
    { ...input.bags[0], uid: "wrong", initial: 60, grind: 2 },
  );
  input.slots = [0, 1, 7].map((i) => ({
    ...input.slots[0],
    day: shift(anchor, i),
  }));
  assert.deepEqual(
    needs(input, anchor, 0)[0].days.map((x) => x.status),
    ["swap", "missing"],
  );
  assert.equal(needs(input, anchor, 1)[0].remaining, 20);
  assert.equal(
    review(input.slots, input.bags, anchor, 1, idle).changes.length,
    0,
  );
  input.active = { stamp: 91, uid: "spare", dose: 20 };
  assert.equal(needs(input, anchor, 0)[0].remaining, 40);
  input.active = idle;
  input.slots[2].uid = "spare";
  assert.equal(needs(input, anchor, 0)[0].remaining, 40);
  assert.equal(needs(input, anchor, 1)[0].shelf, 20);
  input.slots[0] = { ...input.slots[0], uid: "spare", stamp: 91 };
  input.bags[2].initial = 40;
  input.active = { stamp: 91, uid: "spare", dose: 20 };
  assert.equal(needs(input, anchor, 0)[0].grams, 20);
  assert.equal(needs(input, anchor, 0)[0].remaining, 20);
  assert.equal(needs(input, anchor, 1)[0].shelf, 20);
});
test("cart packs keep individual remainders and reserve the missing date, not the last date", () => {
  const input = smallBags();
  input.slots = [0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => ({
    ...input.slots[0],
    r: { ...base, dose: i === 8 ? 20 : 60 },
    day: shift(anchor, i),
  }));
  input.lines = [{ ...base, qty: 2, grind: 1, weight: 250 }];
  assert.equal(needs(input, anchor, 1)[0].remaining, 20);
  input.lines = [];
  input.slots = [input.slots[0], { ...input.slots[1], r: base }];
  input.bags[1].initial = 20;
  assert.deepEqual(
    proposal(input, anchor, 0, false, {}).chosen[0].line.forDays,
    [{ day: anchor, grams: 60 }],
  );
});
test("a future swap releases a formerly earmarked cart dose for an earlier week", () => {
  const input = smallBags();
  input.slots = [0, 1, 2, 3, 7].map((i) => ({
    ...input.slots[0],
    r: { ...base, dose: i === 7 ? 20 : 60 },
    day: shift(anchor, i),
  }));
  input.lines = [
    {
      ...base,
      qty: 1,
      grind: 1,
      weight: 250,
      forDays: [{ day: input.slots[4].day, grams: 20 }],
    },
  ];
  assert.equal(needs(input, anchor, 0)[0].cart, 180);
  input.bags[1].initial = 20;
  assert.equal(needs(input, anchor, 0)[0].cart, 240);
  assert.equal(needs(input, anchor, 1)[0].shelf, 20);
});
import {
  replacements,
  previewSwitch,
  undoSwitch,
  freeStock,
} from "../substitute.ts";
function switchInput() {
  const s = smallBags();
  const x = s.slots[0];
  x.r = {
    ...base,
    ratio: 17,
    schedule: [0, 20, 42, 50, 90, 75, 134, 100, 190],
  };
  x.name = "Saved";
  x.source = "favorite";
  for (const [uid, id, initial, grind] of [
    ["other", 1, 35, 1],
    ["wrong", 2, 60, 2],
    ["held", 3, 20, 1],
    ["outside", 2, 25, 0],
  ]) {
    s.bags.push({
      ...s.bags[0],
      uid,
      source: uid,
      recipe: { ...base, id },
      initial,
      grind,
    });
  }
  s.slots.push({
    ...x,
    day: shift(anchor, 7),
    r: { ...base, id: 3 },
    uid: "held",
  });
  return s;
}
test("other lots preserve the complete recipe, rank by taste, protect incompatible and future bags", () => {
  const input = switchInput(),
    before = structuredClone(input);
  const { available, blocked } = replacements(input, anchor, 0, anchor);
  assert.deepEqual(
    available.map((x) => x.bag.uid),
    ["other", "outside"],
  );
  assert.equal(available[1].recommended, false);
  assert.equal(blocked.find((x) => x.bag.uid === "wrong").blocked, "grind");
  assert.deepEqual(blocked.find((x) => x.bag.uid === "held").holds, [
    shift(anchor, 7),
  ]);
  const p = previewSwitch(input, anchor, 0, anchor, "other");
  assert.deepEqual(p.updated[0].r, { ...input.slots[0].r, id: 1 });
  assert.equal(p.updated[0].source, "bag");
  assert.match(p.updated[0].name, /Huila/);
  assert.deepEqual([p.free, p.left, p.was, p.next], [35, 15, 20, 0]);
  assert.deepEqual(p.updated[1], input.slots[1]);
  assert.deepEqual(
    undoSwitch({ ...input, slots: p.updated }, p.record, anchor),
    input.slots,
  );
  assert.deepEqual(input, before);
});
test("no cart substitution, active timer, short dose, stale change and unsafe undo", () => {
  const s = switchInput();
  const p = previewSwitch(s, anchor, 0, anchor, "other");
  s.bags.pop();
  s.active = { stamp: 999, uid: "other", dose: 20 };
  s.lines = [{ ...base, id: 1, weight: 250, qty: 1, grind: 1 }];
  assert.equal(replacements(s, anchor, 0, anchor).available.length, 0);
  s.active = idle;
  s.bags[2].initial = 19;
  assert.equal(previewSwitch(s, anchor, 0, anchor, "other"), null);
  s.slots = p.updated.map((x) => ({ ...x }));
  s.slots[0].stamp = 123;
  assert.equal(undoSwitch(s, p.record, anchor), null);
  s.slots[0].stamp = 0;
  s.slots[0].name = "edited";
  assert.equal(undoSwitch(s, p.record, anchor), null);
  assert.equal(
    undoSwitch({ ...s, slots: p.updated }, p.record, shift(anchor, 1)),
    null,
  );
});
test("smaller-dose shortcut keeps later holds and does not pool remnants", () => {
  const s = smallBags();
  s.slots.push({
    ...s.slots[0],
    day: shift(anchor, 8),
    r: { ...base, dose: 10 },
  });
  assert.equal(freeStock(s, anchor, 0).free.get("a"), 0);
  assert.equal(replacements(s, anchor, 0, anchor).available.length, 0);
});
import {
  waterSteps,
  grams,
  needed,
  delta,
  cleanReadings,
  changeReading,
} from "../scale.ts";
test("manual scale supports localized decimals and distinguishes missing, clear and zero", () => {
  for (const value of ["٥١٫٥", "51.5", "۵۱,۵"])
    assert.equal(grams(value), 51.5);
  for (const value of ["", " ", "-1", "20.123", "1e3", "12345"])
    assert.equal(grams(value), null);
  const a = changeReading(base, {}, 0, 0);
  assert.deepEqual(a, { 0: 0 });
  assert.deepEqual(changeReading(base, a, 0, null), {});
  assert.deepEqual(cleanReadings(base, { 0: 0, 2: 241, 3: 100, 10: 5 }), {
    0: 0,
    2: 241,
  });
});
test("pour identity follows original steps and excludes press, initial zero and repeated targets", () => {
  assert.deepEqual(
    waterSteps(base).map((s) => s.target),
    [51, 144, 240, 320],
  );
  assert.deepEqual(
    waterSteps({ ...base, tool: 1, ratio: 18 }).map((s) => s.target),
    [108, 360],
  );
  const press = { ...base, tool: 2, ratio: 12 };
  assert.deepEqual(
    waterSteps(press).map((s) => s.target),
    [60, 240],
  );
  assert.equal(changeReading(press, {}, 2, 240), null);
  const tiny = {
    ...base,
    dose: 1,
    ratio: 10,
    schedule: [0, 1, 35, 8, 80, 11, 120, 100, 180],
  };
  assert.deepEqual(
    waterSteps(tiny).map((s) => s.i),
    [1, 3],
  );
  assert.equal(changeReading(tiny, {}, 2, 1), null);
});
test("edits respect both neighbors, allow overshoot and never ask for negative water", () => {
  const a = { 0: 58.5, 2: 265 };
  assert.equal(changeReading(base, a, 1, 58), null);
  assert.equal(changeReading(base, a, 1, 266), null);
  assert.deepEqual(changeReading(base, a, 1, 265), { 0: 58.5, 1: 265, 2: 265 });
  assert.equal(delta(240, 268), 28);
  assert.equal(needed(320, 268), 52);
  assert.equal(needed(320, 335), 0);
  assert.equal(needed(51, 50.9), 0.1);
});
import {
  compareReadings,
  scalePath,
  matchingBrew,
  samePours,
} from "../readingComparison.ts";
const actualChoice = (stamp, readings, r = base) => ({
  key: "j" + stamp,
  name: "Test",
  r,
  entry: { stamp, r, readings, notes: "", score: 0 },
});
test("largest manual gap is distinct from greatest error; switching sides is symmetric", () => {
  const a = actualChoice(1, { 0: 60, 1: 134, 2: 255, 3: 317 }),
    b = actualChoice(2, { 0: 50, 1: 150, 2: 242, 3: 321 });
  const snapshot = structuredClone([a, b]);
  const m = compareReadings(a, b);
  assert.deepEqual(
    m.gaps.map((x) => x.grams),
    [10, 16, 13, 4],
  );
  assert.deepEqual(m.largest, [2]);
  assert.deepEqual(
    m.paths.map((x) => x.peak),
    [15, 6],
  );
  assert.deepEqual(
    m.paths.map((x) => x.final),
    [317, 321],
  );
  assert.equal(m.paths[0].rows[1].error, -10);
  assert.deepEqual(compareReadings(b, a).gaps, m.gaps);
  assert.deepEqual([a, b], snapshot);
});
test("coverage counts explicit zero and excludes missing final, old entries and favorites", () => {
  const a = actualChoice(1, { 0: 0, 2: 225 });
  const b = actualChoice(2, { 0: 1.5, 1: 150, 2: 223.5, 3: 313 });
  const m = compareReadings(a, b);
  assert.equal(m.paths[0].coverage, 50);
  assert.equal(m.paths[0].rows[0].error, -51);
  assert.equal(m.paths[0].final, undefined);
  assert.deepEqual(m.largest, [1, 3]);
  assert.equal(compareReadings(a, actualChoice(3)).gaps.length, 0);
  assert.equal(scalePath({ r: base, key: "f1", name: "favorite" }).count, 0);
  assert.deepEqual(compareReadings(a, actualChoice(4, { 3: 315 })).largest, []);
});
test("independent paths for nonmatching targets, counts, step identities or methods", () => {
  const press = { ...base, tool: 2 };
  const tiny = {
    ...base,
    dose: 1,
    ratio: 10,
    schedule: [0, 1, 35, 8, 80, 11, 120, 100, 180],
  };
  assert.equal(
    scalePath(actualChoice(1, { 0: 79, 1: 319, 2: 325 }, press)).rows.length,
    2,
  );
  assert.equal(scalePath(actualChoice(1, { 1: 1, 3: 10 }, tiny)).coverage, 100);
  assert.equal(
    samePours(tiny, {
      ...tiny,
      schedule: [0, 1, 35, 3, 80, 11, 120, 100, 180],
    }),
    false,
  );
  for (const r of [press, tiny, { ...base, dose: 18 }, { ...base, tool: 1 }]) {
    const m = compareReadings(
      actualChoice(1, { 0: 20 }),
      actualChoice(2, { 0: 22 }, r),
    );
    assert.equal(m.aligned, false);
    assert.deepEqual(m.gaps, []);
  }
});
test("matching brew prioritizes joint readings, then recency, never self", () => {
  const own = actualChoice(5, { 0: 0, 1: 130 }).entry;
  const list = [
    own,
    actualChoice(4, { 0: 10 }).entry,
    actualChoice(3, { 0: 50, 1: 136 }).entry,
    actualChoice(2, { 0: 44, 1: 144 }).entry,
  ];
  assert.equal(matchingBrew(own, list).stamp, 3);
  assert.equal(
    matchingBrew(own, [own, actualChoice(1, { 3: 300 }).entry]),
    undefined,
  );
});
import { redistribute } from "../scale.ts";
test("redistribute by original increments, using only the last recorded water step", () => {
  assert.equal(redistribute(base, {}), null);
  assert.deepEqual(redistribute(base, { 0: 51, 1: 150 }).pours, [
    { i: 2, target: 240, amount: 92.7, scale: 242.7 },
    { i: 3, target: 320, amount: 77.3, scale: 320 },
  ]);
  assert.equal(redistribute(base, { 1: 138 }).pours[0].amount, 99.3);
  assert.equal(redistribute(base, { 1: 0 }).remaining, 320);
  assert.equal(redistribute(base, { 3: 310 }).pours.length, 0);
});
test("cumulative rounding conserves every tenth and never subtracts", () => {
  for (let x = 0; x <= 3225; x++) {
    const { remaining, pours } = redistribute(base, { 0: x / 10 });
    let sum = x;
    for (const p of pours) {
      assert.ok(p.amount >= 0);
      sum += Math.round(p.amount * 10);
      assert.equal(p.scale, sum / 10);
    }
    assert.equal(sum, Math.max(3200, x));
    assert.equal(remaining, Math.max(0, 3200 - x) / 10);
  }
});
test("rounded duplicate targets and pressing have no shares", () => {
  const tiny = {
    ...base,
    dose: 1,
    ratio: 10,
    schedule: [0, 1, 35, 8, 80, 11, 120, 100, 180],
  };
  assert.deepEqual(redistribute(tiny, { 1: 0.2 }).pours, [
    { i: 3, target: 10, amount: 9.8, scale: 10 },
  ]);
  assert.equal(
    redistribute({ ...base, tool: 2, ratio: 12 }, { 0: 58.7 }).pours.length,
    1,
  );
  assert.equal(
    redistribute({ ...base, tool: 1, ratio: 18 }, { 0: 108 }).pours[0].amount,
    252,
  );
});
