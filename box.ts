import { beans, available } from "./domain.ts";
import { defaultRecipe, addBag, today, type Pouch } from "./shelf.ts";
export type Trio = { ids: number[]; weight: number };
export const flights = [
  [0, 7, 8],
  [0, 3, 1],
];
export function readBox(v: unknown): Trio | null {
  const b = v as Trio;
  return b &&
    [60, 100].includes(b.weight) &&
    Array.isArray(b.ids) &&
    b.ids.length === 3 &&
    new Set(b.ids).size === 3 &&
    Array.from(b.ids).every(
      (id) => Number.isInteger(id) && beans[id] && available(id, b.weight),
    )
    ? b
    : null;
}
export function totals(b: Trio) {
  const cost = b.ids.reduce(
    (sum, id) => sum + Math.round((beans[id].price * b.weight) / 250),
    0,
  );
  return { cost, grams: b.weight * 3, cups: 3 * Math.floor(b.weight / 20) };
}
export function samples(b: Trio, invoice: string) {
  return b.ids.map((id, i) => ({
    r: defaultRecipe(id, 0),
    weight: b.weight,
    grind: 0,
    source: invoice + "-sample-" + i,
  }));
}
export function stockBox(b: Trio, invoice: string, bags: Pouch[]) {
  return samples(b, invoice).reduceRight(
    (list, { r, ...item }) =>
      addBag(list, {
        ...item,
        recipe: r,
        uid: crypto.randomUUID(),
        initial: item.weight,
        opened: today(),
        uses: [],
      }),
    bags,
  );
}
