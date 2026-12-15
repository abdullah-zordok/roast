import { type Line, goodLine, price, weights, available } from "./domain.ts";
import { type Order, quote } from "./shop.ts";
import { type Trio, readBox } from "./box.ts";
import { type Pouch, balance } from "./shelf.ts";
import { type Slot, allowed } from "./week.ts";
import { review, type Active } from "./receiving.ts";

export type SupplyInput = {
  bags: Pouch[];
  active?: Active;
  slots: Slot[];
  lines: Line[];
  order: Order;
  box: Trio | null;
};
type Pool = { id: number; grind: number; grams: number; days?: Set<string> };
type Need = {
  key: string;
  id: number;
  grind: number;
  slots: Slot[];
  uncovered: Slot[];
  days: {
    slot: Slot;
    status: "assigned" | "swap" | "cart" | "missing";
    uid?: string;
  }[];
  sources: { uid: string; actual: number; free: number }[];
  grams: number;
  shelf: number;
  cart: number;
  remaining: number;
  selectedShort: boolean;
  from: Map<string, number>;
};
export function needs(
  {
    bags,
    slots,
    lines,
    box,
    order,
    active = { stamp: 0, uid: "", dose: 0 },
  }: SupplyInput,
  now: string,
  offset: number,
) {
  if (offset < 0) return [];
  const plan = review(slots, bags, now, offset, active);
  const swaps = new Map(
    [...plan.earlier, ...plan.changes, ...plan.later].map((c) => [
      c.before.day,
      c.after.uid,
    ]),
  );
  const cart: Pool[] = [];
  for (const l of lines.filter(goodLine)) {
    const days = new Set<string>();
    if (Array.isArray(l.forDays))
      for (const a of l.forDays)
        if (a && Number.isSafeInteger(a.grams) && a.grams > 0) days.add(a.day);
    for (let i = 0; i < l.qty; i++)
      cart.push({ id: l.id, grind: l.grind, grams: l.weight, days });
  }
  if (box && readBox(box))
    for (const id of box.ids) cart.push({ id, grind: 0, grams: box.weight });
  if (order.kit) {
    const q = quote(order.kit);
    if (q.ok) cart.push({ id: order.kit.bean, grind: q.grind, grams: 250 });
  }
  const gaps = plan.rows.filter(
    (x) =>
      x.state === "short" &&
      !swaps.has(x.day) &&
      !(active.stamp && x.stamp === active.stamp),
  );
  const inCart = new Set<string>();
  // Reserve explicitly selected dates first, even if an old line tagged only part of a dose.
  for (const held of [true, false]) {
    for (const x of gaps) {
      if (inCart.has(x.day)) continue;
      const p = cart
        .filter(
          (b) =>
            (!held || b.days?.has(x.day)) &&
            b.id === x.r.id &&
            (!b.grind || b.grind === x.r.tool + 1) &&
            b.grams >= x.r.dose,
        )
        .sort(
          (a, b) => Number(!a.grind) - Number(!b.grind) || a.grams - b.grams,
        )[0];
      if (p) {
        p.grams -= x.r.dose;
        inCart.add(x.day);
      }
    }
  }
  const groups = new Map<string, Need>();
  for (const x of plan.week) {
    if (
      x.state === "done" ||
      x.state === "past" ||
      (active.stamp && active.stamp === x.stamp)
    )
      continue;
    const id = x.r.id,
      grind = x.r.tool + 1,
      key = id + "-" + grind;
    let n = groups.get(key);
    if (!n) {
      n = {
        key,
        id,
        grind,
        slots: [],
        uncovered: [],
        days: [],
        sources: bags
          .filter((b) => allowed(b, x.r))
          .map((b) => ({
            uid: b.uid,
            actual: balance(b),
            free: Math.max(0, plan.remaining.get(b.uid)!),
          })),
        grams: 0,
        shelf: 0,
        cart: 0,
        remaining: 0,
        selectedShort: false,
        from: new Map(),
      };
      groups.set(key, n);
    }
    n.slots.push(x);
    n.grams += x.r.dose;
    const uid = x.state === "planned" ? x.uid : swaps.get(x.day);
    if (x.state === "short") n.selectedShort = true;
    if (uid) {
      n.shelf += x.r.dose;
      n.from.set(uid, (n.from.get(uid) ?? 0) + x.r.dose);
      n.days.push({
        slot: x,
        status: uid === x.uid ? "assigned" : "swap",
        uid,
      });
    } else if (inCart.has(x.day)) {
      n.cart += x.r.dose;
      n.days.push({ slot: x, status: "cart" });
    } else {
      n.remaining += x.r.dose;
      n.uncovered.push(x);
      n.days.push({ slot: x, status: "missing" });
    }
  }
  return [...groups.values()];
}
export function offers(groups: Need[], whole: boolean, lines: Line[]) {
  const purchases = new Map<
    string,
    { key: string; id: number; grind: number; amount: number; source: Slot }
  >();
  for (const n of groups) {
    if (!n.remaining) continue;
    const grind = whole ? 0 : n.grind,
      key = n.id + "-" + grind;
    const p = purchases.get(key) ?? {
      key,
      id: n.id,
      grind,
      amount: 0,
      source: n.uncovered[0],
    };
    p.amount += n.remaining;
    purchases.set(key, p);
  }
  return [...purchases.values()].map((p) => {
    const forDays = groups
      .filter((n) => n.id === p.id && (whole || p.grind === n.grind))
      .flatMap((n) => n.uncovered.map((x) => ({ day: x.day, grams: x.r.dose })))
      .sort((a, b) => a.day.localeCompare(b.day));
    const choices = weights.flatMap((weight) => {
      const packs: number[] = [];
      for (const { grams } of forDays) {
        if (grams > weight) return [];
        let i = packs.findIndex((left) => left >= grams);
        if (i < 0) i = packs.push(weight) - 1;
        packs[i] -= grams;
      }
      const qty = packs.length;
      const inCart = lines
        .filter(
          (x) => x.id === p.id && x.weight === weight && x.grind === p.grind,
        )
        .reduce((sum, l) => sum + l.qty, 0);
      if (!available(p.id, weight) || qty + inCart > 99) return [];
      return [
        {
          weight,
          qty,
          cost: qty * price(p.id, weight),
          extra: qty * weight - p.amount,
          line: { ...p.source.r, weight, qty, grind: p.grind, forDays },
        },
      ];
    });
    const cheap = [...choices].sort(
      (a, b) => a.cost - b.cost || a.extra - b.extra,
    )[0];
    const lean = [...choices].sort(
      (a, b) => a.extra - b.extra || a.cost - b.cost,
    )[0];
    return { ...p, choices, cheap, lean };
  });
}
export function proposal(
  input: SupplyInput,
  now: string,
  offset: number,
  whole: boolean,
  picks: Record<string, number>,
) {
  const groups = needs(input, now, offset);
  const options = offers(groups, whole, input.lines);
  const chosen = options
    .map((p) => p.choices.find((c) => c.weight === picks[p.key]) ?? p.cheap)
    .filter(Boolean);
  return {
    groups,
    options,
    chosen,
    signature: JSON.stringify([
      now,
      offset,
      whole,
      groups.map((n) => ({ ...n, from: [...n.from] })),
      chosen,
      input.lines,
      input.order,
      input.box,
    ]),
  };
}
export function mergeLines(lines: Line[], items: Line[]) {
  const out = [...lines];
  for (const l of items) {
    if (!goodLine(l)) return null;
    const i = out.findIndex(
      (x) => x.id === l.id && x.grind === l.grind && x.weight === l.weight,
    );
    if (i < 0) out.push(l);
    else if (out[i].qty + l.qty > 99) return null;
    else
      out[i] = {
        ...out[i],
        qty: out[i].qty + l.qty,
        forDays: [
          ...(Array.isArray(out[i].forDays) ? out[i].forDays! : []),
          ...(l.forDays ?? []),
        ],
      };
  }
  return out;
}
