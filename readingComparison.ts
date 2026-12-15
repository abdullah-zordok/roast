import { waterSteps, cleanReadings, delta } from "./scale.ts";
import { plan, type Entry, type Recipe } from "./domain.ts";
import type { Choice } from "./comparison.ts";
export function scalePath(source: Choice) {
  const values = cleanReadings(source.r, source.entry?.readings);
  const rows = waterSteps(source.r).map((s) => {
    const actual = values[s.i];
    return {
      ...s,
      actual,
      error: actual === undefined ? null : delta(s.target, actual),
    };
  });
  const count = Object.keys(values).length;
  const peak = Math.max(0, ...rows.map((s) => Math.abs(s.error ?? 0)));
  return {
    rows,
    count,
    coverage: Math.round((100 * count) / rows.length),
    total: plan(source.r).total,
    final: rows.at(-1)?.actual,
    peak,
    largest: rows
      .filter((s) => s.error !== null && Math.abs(s.error) === peak)
      .map((s) => s.i + 1),
  };
}
export function samePours(a: Recipe, b: Recipe) {
  const left = waterSteps(a),
    right = waterSteps(b);
  return (
    a.tool === b.tool &&
    left.length === right.length &&
    left.every((s, i) => s.i === right[i].i && s.target === right[i].target)
  );
}
export function compareReadings(a: Choice, b: Choice) {
  const paths = [scalePath(a), scalePath(b)];
  const aligned = samePours(a.r, b.r);
  const gaps = aligned
    ? paths[0].rows.flatMap((s, i) => {
        const other = paths[1].rows[i];
        return s.actual === undefined || other.actual === undefined
          ? []
          : [{ pour: s.i + 1, grams: Math.abs(delta(s.actual, other.actual)) }];
      })
    : [];
  const max = Math.max(0, ...gaps.map((g) => g.grams));
  return {
    paths,
    aligned,
    gaps,
    max,
    largest: gaps.filter((g) => g.grams === max).map((g) => g.pour),
  };
}
export function matchingBrew(entry: Entry, book: Entry[]) {
  const own = cleanReadings(entry.r, entry.readings);
  return book
    .filter((e) => e.stamp !== entry.stamp && samePours(entry.r, e.r))
    .map((e) => {
      const values = cleanReadings(e.r, e.readings);
      return {
        entry: e,
        shared: Object.keys(own).filter((i) => values[+i] !== undefined).length,
      };
    })
    .filter((x) => x.shared > 0)
    .sort((a, b) => b.shared - a.shared || b.entry.stamp - a.entry.stamp)[0]
    ?.entry;
}
