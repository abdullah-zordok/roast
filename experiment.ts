import { flavors, plan, type Recipe } from "./domain.ts";
import { changeOne } from "./calibration.ts";
import { limit } from "./batches.ts";

export const factors = ["dose", "ratio", "duration"] as const;
export type Axis = (typeof factors)[number];
export type Taste = { score: number; notes: number[] };
export type Trial = {
  base: Recipe;
  source?: string;
  axis: Axis;
  value: number;
  phase: "setup" | "taste" | "result";
  cups: [Taste, Taste];
};
export type Experiment = { current: Trial; last?: Trial };

export const baseline = (r: Recipe, axis: Axis) =>
  axis === "duration" ? plan(r).end : r[axis];

// B is derived every time, never accepted as a second editable recipe.
export function sample(r: Recipe, axis: Axis, value: number) {
  if (
    !limit(r) ||
    !factors.includes(axis) ||
    !Number.isInteger(value) ||
    value === baseline(r, axis)
  )
    return null;
  const b = changeOne(r, axis, value);
  return b && limit(b) ? b : null;
}

export function options(r: Recipe, axis: Axis) {
  const a = baseline(r, axis);
  const range =
    axis === "duration"
      ? [-60, -30, -15, 15, 30, 60].map((n) => a + n)
      : axis === "ratio"
        ? Array.from({ length: 11 }, (_, i) => 10 + i)
        : Array.from({ length: 60 }, (_, i) => 1 + i);
  return range.filter((n) => sample(r, axis, n));
}

export function setup(
  base: Recipe,
  axis: Axis = "ratio",
  value?: number,
): Trial {
  const a = baseline(base, axis);
  const values = options(base, axis);
  const next = value ?? values.find((n) => n > a) ?? values.at(-1);
  if (next === undefined || !values.includes(next))
    throw Error("Unsupported variation");
  return {
    base,
    axis,
    value: next,
    phase: "setup",
    cups: [
      { score: 0, notes: [] },
      { score: 0, notes: [] },
    ],
  };
}

export function verdict(cups: Trial["cups"]) {
  const [a, b] = cups.map((c) => c.score);
  if (!a || !b) return null;
  return { pick: a > b ? "A" : a < b ? "B" : "tie", gap: Math.abs(a - b) };
}

function check(x: Trial) {
  if (
    !x ||
    (x.source !== undefined && typeof x.source !== "string") ||
    !sample(x.base, x.axis, x.value) ||
    !options(x.base, x.axis).includes(x.value) ||
    !["setup", "taste", "result"].includes(x.phase) ||
    !Array.isArray(x.cups) ||
    x.cups.length !== 2
  )
    return false;
  return (
    x.cups.every(
      (c) =>
        c &&
        Number.isInteger(c.score) &&
        c.score >= 0 &&
        c.score <= 5 &&
        Array.isArray(c.notes) &&
        new Set(c.notes).size === c.notes.length &&
        c.notes.every(
          (n: number) => Number.isInteger(n) && n >= 0 && n < flavors.length,
        ) &&
        (x.phase !== "setup" || (!c.score && !c.notes.length)),
    ) &&
    (x.phase !== "result" || !!verdict(x.cups))
  );
}

export function restoreExperiment(raw: string): Experiment {
  const data = JSON.parse(raw);
  if (
    !check(data?.current) ||
    (data.last !== undefined &&
      (!check(data.last) || data.last.phase !== "result"))
  )
    throw Error("Invalid experiment");
  return data;
}

export function repeat(x: Trial): Experiment {
  if (x.phase !== "result" || !verdict(x.cups))
    throw Error("Both ratings required");
  const current = setup(x.base, x.axis, x.value);
  if (x.source) current.source = x.source;
  return { current, last: x };
}
