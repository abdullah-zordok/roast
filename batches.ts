import { plan, valid, type Recipe } from "./domain.ts";
import { capacity } from "./shop.ts";
import { allowed, maxDose } from "./week.ts";
import { freeStock } from "./substitute.ts";
import type { SupplyInput } from "./supply.ts";

export type Source = {
  // Keep the recipe even if the guide changes or a favorite is deleted.
  r: Recipe;
  name: string;
  translated: boolean;
  grind?: number;
};
export type BatchPlan = {
  source: Source;
  guests: number;
  cups: number;
  size: number;
  served: number[];
};
export type BatchHistory = { current: BatchPlan; previous?: BatchPlan };
export const maxGuests = 24;
export const maxCups = 4;

export function limit(r: Recipe) {
  if (!valid(r)) return 0;
  // The one-litre press may fill before reaching its dose limit.
  return Math.min(
    capacity[r.tool],
    Math.floor(maxDose(r.tool) / r.dose),
    r.tool === 1 ? Math.floor(1000 / plan(r).total) : Infinity,
  );
}

const within = (n: number, high: number) =>
  Number.isInteger(n) && n > 0 && n <= high;

function validPlan(p: BatchPlan) {
  const s = p?.source;
  if (
    !s ||
    typeof s.name !== "string" ||
    typeof s.translated !== "boolean" ||
    (s.grind !== undefined && !within(s.grind, 3)) ||
    !within(p.guests, maxGuests) ||
    !within(p.cups, maxCups) ||
    !within(p.size, limit(s.r)) ||
    !Array.isArray(p.served)
  )
    return false;
  const count = Math.ceil((p.guests * p.cups) / p.size);
  return (
    p.served.length <= count &&
    new Set(p.served).size === p.served.length &&
    p.served.every((i) => Number.isInteger(i) && i >= 0 && i < count)
  );
}

export function readBatches(raw: string): BatchHistory {
  const data = JSON.parse(raw);
  if (
    !validPlan(data?.current) ||
    (data.previous !== undefined && !validPlan(data.previous))
  )
    throw Error("Invalid batch plan");
  return data;
}

export function batches(p: BatchPlan) {
  if (!validPlan(p)) throw Error("Invalid batch plan");
  const r = p.source.r,
    one = plan(r);
  const cups = p.guests * p.cups;
  const rows = Array.from({ length: Math.ceil(cups / p.size) }, (_, i) => {
    const count = Math.min(p.size, cups - i * p.size);
    return {
      cups: count,
      recipe: { ...r, dose: r.dose * count },
      water: count * one.total,
      served: p.served.includes(i),
    };
  });
  return {
    rows,
    cups,
    coffee: cups * r.dose,
    water: cups * one.total,
    seconds: rows.length * one.end,
  };
}

export function coverage(p: BatchPlan, input: SupplyInput, day: string) {
  const { r, grind } = p.source;
  const { free } = freeStock(input, day, 0);
  const grams = input.bags
    .filter((b) => allowed(b, r) && (!grind || !b.grind || b.grind === grind))
    .map((b) => Math.max(0, free.get(b.uid) ?? 0));
  const available = grams.reduce((a, b) => a + b, 0);
  // Full batches precede the single smaller tail. A dose cannot span bags.
  const remaining = batches(p).rows.filter((row) => !row.served);
  let covered = 0;
  for (const { recipe } of remaining) {
    const i = grams.findIndex((n) => n >= recipe.dose);
    if (i >= 0) {
      grams[i] -= recipe.dose;
      covered++;
    }
  }
  return { available, covered, remaining: remaining.length };
}
