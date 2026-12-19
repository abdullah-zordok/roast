import { type Entry, type Recipe, isEntry, valid, plan } from "./domain.ts";
import { variant } from "./comparison.ts";
import { allowed, type Slot } from "./week.ts";
import { consume, today, type Pouch } from "./shelf.ts";
import { freeStock } from "./substitute.ts";

export type Factor = "repeat" | "dose" | "ratio" | "duration" | "grind";
export type Trial = {
  base: Entry;
  factor: Factor;
  grind: number;
  stamp: number;
  uid: string;
  house?: string;
};
export type Run = Trial & { entry: Entry };
export type Verdict = "X" | "Y" | "tie" | "unsure";
export type Flight = {
  id: string;
  cups: Entry[];
  sealed: boolean;
  choice?: Verdict;
};
export function makeFlight(a: Entry, b: Entry): Flight {
  if (a.stamp === b.stamp || a.r.id !== b.r.id || a.r.tool !== b.r.tool)
    throw Error("Incompatible cups");
  return {
    id: crypto.randomUUID(),
    cups: (crypto.getRandomValues(new Uint8Array(1))[0] % 2
      ? [a, b]
      : [b, a]
    ).map(copyEntry),
    sealed: false,
  };
}
export type House = {
  key: string;
  name: string;
  origin: Entry;
  grind: number;
  version: number;
  uid?: string;
};
export type Lab = {
  houses: House[];
  flights: Flight[];
  trial?: Trial;
  runs: Run[];
  seconds: Record<number, number>;
};
export const emptyLab: Lab = { houses: [], flights: [], runs: [], seconds: {} };
export function readLab(l: Lab): Lab {
  if (
    !l ||
    !Array.isArray(l.runs) ||
    !l.seconds ||
    typeof l.seconds !== "object"
  )
    return emptyLab;
  const good = (x: Trial) =>
    x &&
    isEntry(x.base) &&
    Number.isSafeInteger(x.stamp) &&
    typeof x.uid === "string" &&
    [1, 2, 3].includes(x.grind);
  return {
    houses: Array.isArray(l.houses)
      ? l.houses.filter(
          (h) =>
            h &&
            typeof h.name === "string" &&
            typeof h.key === "string" &&
            isEntry(h.origin) &&
            [1, 2, 3].includes(h.grind),
        )
      : [],
    flights: Array.isArray(l.flights)
      ? l.flights.filter(
          (f) =>
            f &&
            Array.isArray(f.cups) &&
            f.cups.length === 2 &&
            f.cups.every(isEntry),
        )
      : [],
    runs: l.runs.filter(
      (x) => good(x) && isEntry(x.entry) && x.entry.stamp === x.stamp,
    ),
    trial: l.trial && good(l.trial) ? l.trial : undefined,
    seconds: l.seconds,
  };
}
export function refreshRuns(lab: Lab, book: Entry[]) {
  const entries = new Map(book.map((e) => [e.stamp, e]));
  let changed = false;
  const runs = lab.runs.map((x) => {
    const e = entries.get(x.stamp);
    if (
      !e ||
      (e.score === x.entry.score &&
        JSON.stringify(e.readings) === JSON.stringify(x.entry.readings))
    )
      return x;
    changed = true;
    return { ...x, entry: copyEntry(e) };
  });
  return changed ? { ...lab, runs } : lab;
}
export const copyEntry = (e: Entry): Entry => ({ ...e, notes: "" });
export function changeOne(r: Recipe, f: Factor, v: number) {
  if (f === "duration" && (!Number.isInteger(v) || v < 1 || v > 3600))
    return null;
  const next = variant(
    r,
    f === "dose" ? v : r.dose,
    f === "ratio" ? v : r.ratio,
    f === "duration" ? v : plan(r).end,
  );
  if (!valid(next) || (f === "duration" && plan(next).end !== v)) return null;
  return next;
}
export function stock(bags: Pouch[], slots: Slot[], r: Recipe, grind: number, claim?: number | string) {
  const { free, plan: forecast } = freeStock(
    { bags, slots, lines: [], box: null, order: { kit: null, loose: [] } },
    today(),
    0,
  );
  // Only the weekly start (today's date) or that same running timer
  // (nonzero stamp) can spend a planned dose. A reset has no claim.
  const held = claim && forecast.rows.find(row =>
    row.state === "planned" &&
    (typeof claim === "string" ? row.day === today() && row.day === claim : row.stamp === claim) &&
    row.r.id === r.id && row.r.tool === r.tool && row.r.dose === r.dose &&
    row.r.ratio === r.ratio && JSON.stringify(row.r.schedule) === JSON.stringify(r.schedule)
  );
  if (held) free.set(held.uid, (free.get(held.uid) ?? 0) + held.r.dose);
  return bags
    .filter((b) => b.recipe.id === r.id)
    .map((b) => {
      const grams = Math.max(0, free.get(b.uid) ?? 0);
      const compatible = allowed(b, r) && (!b.grind || b.grind === grind);
      return { b, grams, compatible, ok: compatible && grams >= r.dose };
    });
}
export function finishTrial(
  bags: Pouch[],
  slots: Slot[],
  x: Trial,
  r: Recipe,
  at: number,
) {
  if (
    !stock(bags, slots, r, x.grind).some((row) => row.ok && row.b.uid === x.uid)
  )
    return bags;
  return consume(bags, x, x.stamp, r, at);
}
