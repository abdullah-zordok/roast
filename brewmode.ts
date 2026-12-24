import { plan, type Recipe } from "./domain.ts";

// Grams per second from a gooseneck kettle. Only the drawing uses this.
const flow = 6;

function windows(r: Recipe) {
  const p = plan(r);
  return p.steps.map((s, i) => {
    const amount = s.target - (p.steps[i - 1]?.target ?? 0),
      gap = (p.steps[i + 1]?.at ?? p.end) - s.at;
    return { at: s.at, amount, last: Math.min(gap, amount / flow) };
  });
}
/** Water poured so far, following the targets shown beside the clock. */
export function poured(r: Recipe, seconds: number) {
  return windows(r).reduce(
    (sum, w) =>
      sum +
      (w.amount && w.last
        ? w.amount * Math.min(1, Math.max(0, (seconds - w.at) / w.last))
        : 0),
    0,
  );
}
/**
 * An illustration of the brew, not a measurement: water in the brewer, coffee
 * in the server, how far the plunger is down and whether water is falling.
 */
export function levels(r: Recipe, seconds: number) {
  const p = plan(r),
    t = Math.min(p.end, Math.max(0, seconds)),
    water = poured(r, t);
  const pouring = windows(r).some(
    (w) => w.amount > 0 && t > w.at && t < w.at + w.last,
  );
  if (r.tool === 1) {
    // Steep, then the plunger goes down when the time is up.
    const plunger = seconds >= p.end ? 1 : 0;
    return { water, coffee: 0, plunger, pouring };
  }
  if (r.tool === 2) {
    const from = p.steps[2].at,
      plunger = Math.max(0, (t - from) / (p.end - from));
    return {
      water: water * (1 - plunger),
      coffee: water * plunger,
      plunger,
      pouring,
    };
  }
  // The filter drains behind the pour and is empty when the timer ends.
  const last = windows(r).at(-1)!,
    lag = Math.max(1, Math.min(45, p.end - last.at - last.last)),
    samples = 24;
  let coffee = 0;
  for (let i = 0; i < samples; i++)
    coffee += poured(r, t - (lag * (i + 0.5)) / samples) / samples;
  if (t >= p.end) coffee = water;
  return { water: water - coffee, coffee, plunger: 0, pouring };
}
/** With reduced motion the drawing only changes when the step changes. */
export function still(r: Recipe, step: number, done: boolean) {
  const p = plan(r);
  return {
    ...levels(r, done ? p.end : (p.steps[step + 1]?.at ?? p.end - 0.001)),
    pouring: false,
  };
}

export type Moment = { stamp: number; step: number; done: boolean };
/** One alert per new pour and one at the end. None on start, cancel or edit. */
export function cue(before: Moment, next: Moment): "pour" | "done" | null {
  if (!before.stamp || before.done) return null;
  if (next.done) return "done";
  return next.stamp === before.stamp && next.step > before.step ? "pour" : null;
}

export type Alerts = { sound: boolean; vibrate: boolean };
export function readAlerts(raw: string | null): Alerts {
  try {
    const v = JSON.parse(raw ?? "null");
    return { sound: v?.sound === true, vibrate: v?.vibrate === true };
  } catch {
    return { sound: false, vibrate: false };
  }
}
