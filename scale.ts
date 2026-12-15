import { plan, type Recipe } from "./domain.ts";
export type Readings = Record<number, number>;
// Key by original step, even if rounding collapses an intermediate target.
export function waterSteps(r: Recipe) {
  const { steps } = plan(r);
  return steps
    .map((step, i) => ({ ...step, i }))
    .filter((s, i) => s.target > (steps[i - 1]?.target ?? 0));
}
export function grams(raw: string) {
  const digits = raw
    .trim()
    .replace(/[٠-٩۰-۹]/g, (c) => String(c.charCodeAt(0) & 15))
    .replace(/[٫,]/g, ".");
  return /^\d{1,4}(\.\d)?$/.test(digits) ? Number(digits) : null;
}
export function changeReading(
  r: Recipe,
  values: Readings,
  i: number,
  value: number | null,
) {
  if (!waterSteps(r).some((s) => s.i === i)) return null;
  const next = { ...values };
  if (value === null) delete next[i];
  else {
    if (!Number.isInteger(value * 10) || value < 0 || value > 9999.9)
      return null;
    next[i] = value;
  }
  let last = 0;
  for (const s of waterSteps(r)) {
    const v = next[s.i];
    if (v === undefined) continue;
    if (v < last) return null;
    last = v;
  }
  return next;
}
export function cleanReadings(r: Recipe, raw: unknown) {
  let values: Readings = {};
  if (raw && typeof raw === "object" && !Array.isArray(raw)) {
    for (const step of waterSteps(r)) {
      const v = (raw as Readings)[step.i];
      if (typeof v === "number")
        values = changeReading(r, values, step.i, v) ?? values;
    }
  }
  return values;
}
export function delta(target: number, value: number) {
  return Math.round((value - target) * 10) / 10;
}
export function needed(target: number, value: number) {
  return Math.max(0, -delta(target, value));
}

// Round cumulative shares in tenths, then difference adjacent boundaries.
export function redistribute(r: Recipe, values: Readings) {
  const steps = waterSteps(r);
  const latest = steps.filter((s) => values[s.i] !== undefined).at(-1);
  if (!latest) return null;
  const reading = values[latest.i];
  const total = plan(r).total;
  const left = Math.max(0, total * 10 - Math.round(reading * 10));
  let previous = 0;
  const pours = steps
    .filter((s) => s.i > latest.i)
    .map((s) => {
      const boundary = Math.round(
        (left * (s.target - latest.target)) / (total - latest.target),
      );
      const amount = (boundary - previous) / 10;
      previous = boundary;
      return {
        i: s.i,
        target: s.target,
        amount,
        scale: (Math.round(reading * 10) + boundary) / 10,
      };
    });
  return { reading, remaining: left / 10, total, pours };
}
