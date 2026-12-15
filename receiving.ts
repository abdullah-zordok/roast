import { type Line, type Recipe } from "./domain.ts";
import { type Order, quote } from "./shop.ts";
import { type Trio, samples } from "./box.ts";
import { addBag, balance, type Pouch } from "./shelf.ts";
import {
  forecast,
  allowed,
  readWeek,
  completed,
  shift,
  type Slot,
} from "./week.ts";

export type Unit = { source: string; r: Recipe; weight: number; grind: number };
export function receiptUnits(
  invoice: string,
  lines: Line[],
  goods: Order,
  trio: Trio | null,
): Unit[] {
  const units: Unit[] = trio ? samples(trio, invoice) : [];
  if (goods.kit) {
    const q = quote(goods.kit);
    units.push({
      r: q.recipe,
      weight: 250,
      grind: q.grind,
      source: invoice + "-kit",
    });
  }
  lines.forEach(
    ({ id, dose, tool, ratio, schedule, qty, weight, grind }, i) => {
      for (let j = 0; j < qty; j++)
        units.push({
          r: { id, dose, tool, ratio, ...(schedule ? { schedule } : {}) },
          weight,
          grind,
          source: invoice + "-" + i + "-" + j,
        });
    },
  );
  return units;
}
export function receive(
  bags: Pouch[],
  items: Unit[],
  sources: string[],
  now: string,
) {
  return items.reduceRight(
    (list, { source, r, grind, weight }) =>
      sources.includes(source)
        ? addBag(list, {
            uid: "received-" + source,
            source,
            recipe: r,
            weight,
            grind,
            initial: weight,
            opened: now,
            uses: [],
          })
        : list,
    bags,
  );
}
export type Reassignment = { before: Slot; after: Slot };
export type Active = { stamp: number; uid: string; dose: number };
export function readChanges(raw: unknown, bags: Pouch[]): Reassignment[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  return raw.filter((x) => {
    if (
      !x ||
      !readWeek([x.before], bags).length ||
      !readWeek([x.after], bags).length ||
      seen.has(x.before.day) ||
      x.before.day !== x.after.day ||
      x.before.uid === x.after.uid ||
      JSON.stringify({ ...x.before, uid: x.after.uid }) !==
        JSON.stringify(x.after)
    )
      return false;
    seen.add(x.before.day);
    return true;
  });
}
export function windowRows(
  slots: Slot[],
  bags: Pouch[],
  now: string,
  active: Active,
) {
  const reserved =
    active.stamp &&
    active.uid &&
    !slots.some(
      (x) => x.stamp === active.stamp && x.day >= now && x.uid === active.uid,
    );
  const stock = reserved
    ? bags.map((b) =>
        b.uid === active.uid
          ? { ...b, initial: b.initial - Math.min(balance(b), active.dose) }
          : b,
      )
    : bags;
  return forecast(slots, stock, now);
}
// A mask contains exactly the days served by the processed bags. Each new
// bag can add any disjoint compatible subset whose total fits in that bag.
// One witness per mask suffices because processed bags are never used again.
function rescue(
  days: Slot[],
  bags: Pouch[],
  stock: Map<string, number>,
  chronological: Reassignment[],
) {
  if (days.length === chronological.length) return chronological;
  const full = (1 << days.length) - 1;
  const ways = new Map<number, Reassignment[]>([[0, []]]);
  for (const bag of bags) {
    const grams = stock.get(bag.uid)!;
    const eligible = days.reduce(
      (mask, s, i) =>
        s.uid !== bag.uid && allowed(bag, s.r) && s.r.dose <= grams
          ? mask | (1 << i)
          : mask,
      0,
    );
    if (!eligible) continue;
    for (const [mask, path] of [...ways]) {
      const available = eligible & ~mask;
      for (let sub = available; sub; sub = (sub - 1) & available) {
        if (ways.has(mask | sub)) continue;
        const group = days.filter((_, i) => sub & (1 << i));
        if (group.reduce((sum, s) => sum + s.r.dose, 0) > grams) continue;
        ways.set(mask | sub, [
          ...path,
          ...group.map((before) => ({
            before,
            after: { ...before, uid: bag.uid },
          })),
        ]);
      }
    }
    if (ways.has(full)) break;
  }
  let best = chronological;
  for (const path of ways.values()) if (path.length > best.length) best = path;
  return best.sort((a, b) => a.before.day.localeCompare(b.before.day));
}
function byDate(waiting: Slot[], bags: Pouch[], free: Map<string, number>) {
  const greedy: Reassignment[] = [];
  for (const before of waiting) {
    const choice = bags
      .filter(
        (b) =>
          allowed(b, before.r) &&
          b.uid !== before.uid &&
          free.get(b.uid)! >= before.r.dose,
      )
      .sort(
        (a, b) =>
          Number(!a.grind) - Number(!b.grind) ||
          free.get(a.uid)! - free.get(b.uid)!,
      )[0];
    if (!choice) continue;
    greedy.push({ before, after: { ...before, uid: choice.uid } });
    free.set(choice.uid, free.get(choice.uid)! - before.r.dose);
  }

  return greedy;
}
export type Pin = { day: string; uid: string };
export function review(
  slots: Slot[],
  bags: Pouch[],
  now: string,
  offset: number,
  active: Active,
  skip: string[] = [],
  pins: Pin[] = [],
  maximize = false,
) {
  const rows = windowRows(slots, bags, now, active);
  const free = new Map(bags.map((b) => [b.uid, balance(b)]));
  const blocked = (x: Slot) => !!active.stamp && x.stamp === active.stamp;
  if (active.uid)
    free.set(active.uid, (free.get(active.uid) ?? 0) - active.dose);
  for (const x of rows)
    if (x.state === "planned" && !blocked(x))
      free.set(x.uid, free.get(x.uid)! - x.r.dose);
  const first = shift(now, offset * 7),
    last = shift(first, 6);
  const week = rows.filter((x) => x.day >= first && x.day <= last);
  const shortages = week.filter((x) => x.state === "short" && !blocked(x));
  // Tentative earlier swaps get first use of unreserved shelf stock.
  const prior = rows.filter(
    (x) => x.state === "short" && !blocked(x) && x.day < first,
  );
  const earlier = byDate(prior, bags, free);
  const available = new Map(free);
  const locked: Reassignment[] = [],
    waiting: Slot[] = [],
    invalid: string[] = [];
  for (const x of shortages) {
    const before = slots.find((s) => s.day === x.day)!;
    const pin = pins.find((p) => p.day === x.day);
    if (!pin) {
      if (!skip.includes(x.day)) waiting.push(before);
      continue;
    }
    const bag = bags.find((b) => b.uid === pin.uid);
    if (
      !bag ||
      bag.uid === x.uid ||
      !allowed(bag, x.r) ||
      free.get(pin.uid)! < x.r.dose
    ) {
      invalid.push(x.day);
      continue;
    }
    locked.push({ before, after: { ...before, uid: bag.uid } });
    free.set(pin.uid, free.get(pin.uid)! - x.r.dose);
  }
  const stock = new Map(free);
  const greedy = byDate(waiting, bags, free);
  const more = rescue(waiting, bags, stock, greedy);
  const combine = (list: Reassignment[]) =>
    [...locked, ...list].sort((a, b) =>
      a.before.day.localeCompare(b.before.day),
    );
  const chronological = combine(greedy),
    maximum = combine(more);
  const changes = maximize ? maximum : chronological;
  const remaining = new Map(available);
  for (const { after } of changes)
    remaining.set(after.uid, remaining.get(after.uid)! - after.r.dose);
  const future = rows.find(
    (x) => x.day > last && x.state === "short" && !blocked(x),
  );
  const jump = future
    ? Math.floor((Date.parse(future.day) - Date.parse(now)) / 604800000)
    : null;
  return {
    week,
    rows,
    earlier,
    later: byDate(
      rows.filter((x) => x.state === "short" && !blocked(x) && x.day > last),
      bags,
      new Map(remaining),
    ),
    chronological,
    maximum,
    available,
    remaining,
    invalid,
    shortages,
    changes,
    jump,
    nextDay: future?.day,
    updated: slots.map((x) => changes.find((c) => c.before === x)?.after ?? x),
  };
}
export function restoreAssignments(
  slots: Slot[],
  bags: Pouch[],
  changes: Reassignment[],
  now: string,
  active: Active,
) {
  const prior = windowRows(slots, bags, now, active);
  const eligible = changes.filter(({ after }) => {
    const x = slots.find((s) => s.day === after.day);
    return (
      x &&
      after.day >= now &&
      (!active.stamp || active.stamp !== x.stamp) &&
      JSON.stringify(x) === JSON.stringify(after) &&
      !completed(
        x,
        bags.find((b) => b.uid === x.uid)!,
      )
    );
  });
  const restored = slots.map(
    (s) => eligible.find((c) => c.after.day === s.day)?.before ?? s,
  );
  const next = windowRows(restored, bags, now, active);
  const unsafe = next.some(
    (x, i) =>
      x.state === "short" &&
      prior[i].state === "planned" &&
      !eligible.some((c) => c.before.day === x.day),
  );
  return {
    count: unsafe ? 0 : eligible.length,
    updated: unsafe ? slots : restored,
  };
}
