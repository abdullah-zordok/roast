import test from "node:test";
import assert from "node:assert/strict";
import { base, plan } from "../domain.ts";
import { examples } from "../comparison.ts";
import {
  baseline,
  factors,
  options,
  sample,
  setup,
  verdict,
  repeat,
  restoreExperiment,
} from "../experiment.ts";

test("A/B keeps the coffee, tool, and the two other controls fixed", () => {
  for (const { r } of examples) {
    const original = structuredClone(r);
    for (const axis of factors) {
      assert.equal(sample(r, axis, baseline(r, axis)), null);
      const values = options(r, axis);
      assert.ok(values.length);
      for (const value of values) {
        const b = sample(r, axis, value);
        assert.equal(b.tool, r.tool);
        assert.equal(b.id, r.id);
        assert.equal(plan(b).total, b.dose * b.ratio);
        for (const key of factors)
          assert.equal(
            baseline(b, key),
            key === axis ? value : baseline(r, key),
          );
        if (axis !== "duration") assert.deepEqual(b.schedule, r.schedule);
        else
          assert.deepEqual(
            plan(b).steps.map((s) => s.target),
            plan(r).steps.map((s) => s.target),
          );
      }
    }
    assert.deepEqual(r, original);
  }
  assert.equal(plan(sample(base, "ratio", 17)).total, 340);
  assert.equal(sample(base, "grind", 2), null);
  assert.equal(sample(base, "duration", 0), null);
  assert.equal(sample(base, "dose", 61), null);
  assert.equal(sample({ ...base, tool: 2, dose: 15 }, "dose", 16), null);
  assert.equal(sample({ ...base, tool: 1, dose: 60 }, "ratio", 17), null);
});
test("A/B requires two scores, handles ties and keeps a replay independent", () => {
  const trial = setup(base);
  assert.equal(verdict(trial.cups), null);
  trial.phase = "taste";
  trial.cups[1] = { score: 4, notes: [1] };
  assert.equal(verdict(trial.cups), null);
  assert.throws(() => repeat(trial));
  trial.cups[0].score = 4;
  assert.deepEqual(verdict(trial.cups), { pick: "tie", gap: 0 });
  trial.cups[0].score = 1;
  assert.deepEqual(verdict(trial.cups), { pick: "B", gap: 3 });
  trial.phase = "result";
  const saved = repeat(trial);
  assert.deepEqual(saved.last, trial);
  assert.deepEqual(saved.current, setup(base));
  assert.equal(repeat({ ...trial, source: "s0" }).current.source, "s0");
  saved.current.phase = "taste";
  saved.current.cups[1].notes.push(3);
  assert.deepEqual(saved.last.cups[1].notes, [1]);
  assert.deepEqual(restoreExperiment(JSON.stringify(saved)), saved);
});
test("A/B rejects partial or forged local results", () => {
  const x = setup(base);
  for (const patch of [
    { phase: "result" },
    { axis: "tool" },
    { value: 16 },
    { base: null },
    { cups: [] },
    { phase: "taste", cups: [{ score: 6, notes: [] }, x.cups[0]] },
    { phase: "taste", cups: [{ score: 0, notes: [1, 1] }, x.cups[0]] },
  ])
    assert.throws(() =>
      restoreExperiment(JSON.stringify({ current: { ...x, ...patch } })),
    );
  assert.throws(() =>
    restoreExperiment(JSON.stringify({ current: x, last: x })),
  );
});
