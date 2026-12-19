import test from "node:test";
import assert from "node:assert/strict";
import { batches, limit, readBatches, coverage } from "../batches.ts";
import { base, plan } from "../domain.ts";
import { examples } from "../comparison.ts";
import { fixture } from "./fixture.mjs";

const p = {
  source: { name: "Guide", translated: false, r: base },
  guests: 5,
  cups: 1,
  size: 3,
  served: [],
};
test("guests get full servings and a smaller last brew", () => {
  const result = batches(p);
  assert.deepEqual(
    result.rows.map((x) => [x.cups, x.recipe.dose, x.water]),
    [
      [3, 60, 960],
      [2, 40, 640],
    ],
  );
  assert.deepEqual(
    [result.coffee, result.water, result.seconds],
    [100, 1600, 360],
  );
  const custom = examples[1].r;
  const second = batches({ ...p, source: { ...p.source, r: custom }, cups: 2 });
  assert.equal(second.seconds, 4 * 135);
  assert.deepEqual(second.rows.at(-1).recipe, custom);
});
test("all supported brewer sizes preserve dose, schedule and ratio", () => {
  for (const { r } of examples) {
    for (let guests = 1; guests <= 24; guests++)
      for (let cups = 1; cups <= 4; cups++) {
        for (let size = 1; size <= limit(r); size++) {
          const result = batches({
            ...p,
            source: { ...p.source, r },
            size,
            guests,
            cups,
          });
          assert.equal(result.rows.length, Math.ceil((guests * cups) / size));
          assert.equal(
            result.rows.reduce((a, b) => a + b.recipe.dose, 0),
            guests * cups * r.dose,
          );
          assert.equal(
            result.rows.reduce((a, b) => a + plan(b.recipe).total, 0),
            result.water,
          );
          assert.ok(
            result.rows.every(
              (x) =>
                x.cups >= 1 &&
                x.cups <= size &&
                plan(x.recipe).end === plan(r).end,
            ),
          );
        }
      }
  }
  assert.equal(limit({ ...base, tool: 1, ratio: 20 }), 2);
  assert.equal(limit({ ...base, tool: 2 }), 0);
  assert.equal(limit({ ...base, dose: 61 }), 0);
});
test("a saved snapshot preserves progress and undo, rejecting corrupted input", () => {
  const saved = { current: { ...p, served: [1] }, previous: p };
  assert.deepEqual(readBatches(JSON.stringify(saved)), saved);
  for (const change of [
    { size: 0 },
    { size: 4 },
    { guests: 2.5 },
    { guests: 25 },
    { cups: 0 },
    { served: [0, 0] },
    { served: [2] },
    { source: {} },
    { source: { ...p.source, r: { ...base, schedule: [] } } },
  ]) {
    assert.throws(() =>
      readBatches(JSON.stringify({ current: { ...p, ...change } })),
    );
    assert.throws(() =>
      readBatches(
        JSON.stringify({ current: p, previous: { ...p, ...change } }),
      ),
    );
  }
});
test("coverage excludes other grinds, booked coffee and the active timer without deductions", () => {
  const day = "2026-12-19",
    f = fixture();
  const bag = (uid, n, grind = 1) => ({
    ...f.bags[0],
    uid,
    initial: n,
    grind,
    uses: [],
  });
  const input = {
    ...f,
    bags: [bag("a", 80), bag("b", 50), bag("c", 200, 2)],
    slots: [{ day, uid: "a", stamp: 0, r: base, name: "reserved" }],
    active: { stamp: 100, uid: "b", dose: 20 },
  };
  const before = structuredClone(input);
  assert.deepEqual(coverage(p, input, day), {
    available: 90,
    covered: 1,
    remaining: 2,
  });
  assert.deepEqual(coverage({ ...p, served: [0] }, input, day), {
    available: 90,
    covered: 1,
    remaining: 1,
  });
  assert.deepEqual(input, before);
  const split = { ...f, bags: [bag("a", 10), bag("b", 10)] };
  assert.deepEqual(coverage({ ...p, guests: 1 }, split, day), {
    available: 20,
    covered: 0,
    remaining: 1,
  });
});
