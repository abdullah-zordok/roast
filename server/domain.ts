import { z } from "zod";
import {
  beans,
  weights,
  available,
  price,
  valid,
  goodLine,
  plan,
  type Line,
} from "../domain.ts";
import { balance } from "../shelf.ts";
import { readOrder, shippingFee, orderPrice, type Order } from "../shop.ts";
import { readBox, totals, type Trio } from "../box.ts";
import { readSession } from "../tasting.ts";
import { allowed } from "../week.ts";
import { receiptUnits } from "../receiving.ts";
import { cleanReadings } from "../scale.ts";

const int = z.int().nonnegative();
const stamp = int.min(1).max(8640000000000000);
const key = z.string().regex(/^[\w-]{1,120}$/);
const recipeFields = {
  id: int,
  tool: int,
  dose: int,
  ratio: int,
  schedule: z.array(int).max(9).optional(),
};
const recipe = z.strictObject(recipeFields).refine(valid);
const line = z
  .strictObject({
    ...recipeFields,
    weight: int,
    grind: int,
    qty: int,
    forDays: z
      .array(z.strictObject({ day: z.iso.date(), grams: int.min(1).max(80) }))
      .max(700)
      .optional(),
  })
  .refine(goodLine);
const ids = z.array(int).max(8);
const order = z
  .strictObject({
    loose: ids,
    kit: z
      .strictObject({
        tool: int,
        cups: int,
        budget: int,
        bean: int,
        owned: ids,
        extras: ids,
      })
      .nullable(),
  })
  .refine((o) => {
    const parsed = readOrder(o);
    return !!parsed.kit === !!o.kit && parsed.loose.length === o.loose.length;
  });
const box = z
  .strictObject({ ids, weight: int })
  .refine((v) => !!readBox(v))
  .nullable();
const usage = z.strictObject({
  stamp,
  grams: int.min(1).max(80),
  at: stamp,
  undo: int,
});
const pouch = z.strictObject({
  uid: key,
  source: z.union([key, z.literal("")]),
  opened: z.iso.date(),
  weight: z.literal([60, 100, 250, 500, 1000]),
  initial: int.min(1),
  grind: int.max(3),
  recipe,
  uses: z.array(usage).max(2500),
});
const score = int.max(5);
const entry = z.strictObject({
  stamp,
  r: recipe,
  score,
  notes: z.string().max(500),
  readings: z.record(z.string().regex(/^[0-3]$/), z.number()).optional(),
});
const cup = z.strictObject({
  uid: key,
  stamp: int,
  notes: ids,
  balance: score,
  score,
});
const slot = z.strictObject({
  day: z.iso.date(),
  uid: key,
  r: recipe,
  stamp: int,
  name: z.string().max(100),
  source: z.enum(["bag", "favorite", "winner"]).optional(),
});
const snapshot = z.strictObject({
  version: z.literal(1),
  en: z.boolean(),
  r: recipe,
  lines: z.array(line).max(120),
  receipt: z.array(line).max(120),
  invoice: key,
  order,
  lastOrder: order,
  box,
  lastBox: box,
  bags: z.array(pouch).max(500),
  book: z.array(entry).max(100),
  favorites: z
    .array(
      z.strictObject({
        key: key.regex(/^f[\w-]+$/),
        name: z
          .string()
          .max(45)
          .refine((v) => !!v.trim()),
        r: recipe,
      }),
    )
    .max(300),
  slots: z.array(slot).max(700),
  session: z
    .strictObject({
      cups: z.array(cup).length(3),
      tool: int,
      dose: int,
      index: int,
      winner: z.int(),
    })
    .nullable(),
});
type Snapshot = z.infer<typeof snapshot>;
function check(ok: unknown): asserts ok {
  if (!ok) throw Error("Invalid ROAST snapshot");
}
function unique(values: (number | string)[]) {
  check(new Set(values).size === values.length);
}
function basket(lines: Line[], order: Order, box: Trio | null) {
  unique(lines.map((l) => [l.id, l.weight, l.grind].join("/")));
  const subtotal =
    lines.reduce((n, l) => n + price(l.id, l.weight) * l.qty, 0) +
    orderPrice(order) +
    (box ? totals(box).cost : 0);
  const shipping = shippingFee(subtotal);
  return { lines, order, box, subtotal, shipping, total: subtotal + shipping };
}
function ledger(s: Snapshot) {
  const uses = s.bags.flatMap((b) =>
    b.uses.map((u) => ({ ...u, uid: b.uid, id: b.recipe.id })),
  );
  unique(uses.map((u) => u.stamp));
  return new Map(uses.map((u) => [u.stamp, u]));
}
export function project(
  input: unknown,
  previous: unknown | null,
): { state: unknown; tables: Record<string, unknown[]> } {
  check(new TextEncoder().encode(JSON.stringify(input)).length <= 524288);
  const state = snapshot.parse(input);
  const { bags, book, favorites, session, slots, invoice } = state;
  const cart = basket(state.lines, state.order, state.box);
  const receipt = basket(state.receipt, state.lastOrder, state.lastBox);
  const units = new Map(
    receiptUnits(invoice, state.receipt, state.lastOrder, state.lastBox).map(
      (u) => [u.source, u],
    ),
  );
  unique(bags.map((b) => b.uid));
  unique(bags.map((b) => b.source).filter(Boolean));
  unique(book.map((e) => e.stamp));
  unique(favorites.map((f) => f.key));
  unique(slots.map((x) => x.day));
  const byId = new Map(bags.map((b) => [b.uid, b]));
  for (const b of bags) {
    check(b.initial <= b.weight && balance(b) >= 0);
    if (b.source.startsWith(invoice + "-")) {
      const unit = units.get(b.source);
      check(
        unit &&
          unit.r.id === b.recipe.id &&
          unit.grind === b.grind &&
          unit.weight === b.weight,
      );
    }
  }
  const uses = ledger(state);
  if (previous !== null) {
    const prior = snapshot.parse(previous);
    for (const old of prior.bags) {
      const b = byId.get(old.uid);
      if (b)
        check(
          b.initial === old.initial &&
            b.weight === old.weight &&
            b.grind === old.grind &&
            b.source === old.source &&
            b.recipe.id === old.recipe.id,
        );
    }
    for (const [id, u] of ledger(prior)) {
      const now = uses.get(id);
      if (now)
        check(
          now.uid === u.uid &&
            now.grams === u.grams &&
            now.id === u.id &&
            now.at === u.at &&
            (!u.undo || now.undo === u.undo),
        );
      else check(!byId.has(u.uid));
    }
  }
  for (const e of book) {
    const u = uses.get(e.stamp);
    if (u) check(u.grams === e.r.dose && u.id === e.r.id);
    const clean = cleanReadings(e.r, e.readings);
    check(Object.keys(clean).length === Object.keys(e.readings ?? {}).length);
  }
  for (const s of slots) {
    const b = byId.get(s.uid);
    check(b && allowed(b, s.r));
  }
  if (session) {
    check(readSession(session, bags));
    unique(session.cups.map((c) => c.stamp).filter(Boolean));
    for (const cup of session.cups) {
      const u = uses.get(cup.stamp);
      if (u) check(u.uid === cup.uid && u.grams === session.dose);
    }
  }
  const tables = {
    beans: beans.map((b, id) => ({ id, ...b })),
    variants: beans.flatMap((_, id) =>
      weights.map((weight) => ({
        id,
        weight,
        price: price(id, weight),
        available: available(id, weight),
      })),
    ),
    carts: cart.total ? [cart] : [],
    orders: receipt.total ? [{ invoice, ...receipt }] : [],
    recipes: [
      { kind: "current", r: state.r },
      ...favorites.map((f) => ({ kind: "favorite", ...f })),
      ...slots.map((s) => ({ kind: "day", ...s })),
    ],
    brew_sessions: [
      ...book.map(({ stamp, r, readings }) => ({
        stamp,
        r,
        water: plan(r).total,
        readings,
        usage: uses.get(stamp) ?? null,
      })),
      ...[...uses.values()]
        .filter((u) => !book.some((e) => e.stamp === u.stamp))
        .map((usage) => ({ stamp: usage.stamp, usage })),
    ],
    tasting_notes: [
      ...book.map(({ stamp, score, notes }) => ({ stamp, score, notes })),
      ...(session ? [{ session }] : []),
    ],
    stock: bags.map(({ uses: history, ...b }) => ({
      ...b,
      remaining: balance({ ...b, uses: history }),
    })),
  };
  check(Object.values(tables).reduce((n, t) => n + t.length, 0) <= 2500);
  return { state, tables };
}
