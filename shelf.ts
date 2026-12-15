import {
  beans,
  grinds,
  weights,
  valid,
  available,
  type Recipe,
  type Line,
} from "./domain.ts";
export type Use = { stamp: number; grams: number; at: number; undo: number };
export type Pouch = {
  uid: string;
  source: string;
  opened: string;
  weight: number;
  initial: number;
  grind: number;
  recipe: Recipe;
  uses: Use[];
};
export type Track = { uid: string; stamp: number };
export const today = (date = new Date()) =>
  new Date(date.getTime() - date.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 10);
const integer = (n: number, low = 1, high = Number.MAX_SAFE_INTEGER) =>
  Number.isSafeInteger(n) && n >= low && n <= high;
export const balance = (b: Pouch) =>
  b.initial - b.uses.reduce((a, u) => a + (u.undo ? 0 : u.grams), 0);
export const portions = (b: Pouch, dose: number) =>
  Math.floor(balance(b) / dose);
export function goodPouch(b: Pouch) {
  if (
    !b ||
    !valid(b.recipe) ||
    typeof b.uid !== "string" ||
    !b.uid ||
    typeof b.source !== "string" ||
    ![60, 100, ...weights].includes(b.weight) ||
    !integer(b.grind, 0, grinds.length - 1) ||
    !integer(b.initial, 1, b.weight) ||
    !Array.isArray(b.uses)
  )
    return false;
  if (
    typeof b.opened !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(b.opened) ||
    !Number.isFinite(Date.parse(b.opened)) ||
    new Date(b.opened).toISOString().slice(0, 10) !== b.opened ||
    b.opened > today()
  )
    return false;
  return (
    b.uses.every(
      (u) =>
        u &&
        integer(u.stamp) &&
        integer(u.at) &&
        integer(u.undo, 0) &&
        integer(u.grams, 1, 80),
    ) &&
    new Set(b.uses.map((u) => u.stamp)).size === b.uses.length &&
    balance(b) >= 0
  );
}
export function loadPouches(v: unknown): Pouch[] {
  if (!Array.isArray(v)) return [];
  const seen = new Set<string>();
  return v.filter((b) => {
    if (!goodPouch(b) || seen.has(b.uid)) return false;
    seen.add(b.uid);
    return true;
  });
}
export function consume(
  list: Pouch[],
  track: Track | null,
  stamp: number,
  r: Recipe,
  at: number,
) {
  if (
    !track ||
    !stamp ||
    track.stamp !== stamp ||
    !valid(r) ||
    list.some((b) => b.uses.some((u) => u.stamp === stamp))
  )
    return list;
  const b = list.find((x) => x.uid === track.uid);
  if (!b || b.recipe.id !== r.id || balance(b) < r.dose) return list;
  const use = { stamp, grams: r.dose, at, undo: 0 };
  return list.map((x) => (x === b ? { ...b, uses: [use, ...b.uses] } : x));
}
export function reverse(list: Pouch[], uid: string, stamp: number, at: number) {
  return list.map((b) =>
    b.uid === uid
      ? {
          ...b,
          uses: b.uses.map((u) =>
            u.stamp === stamp && !u.undo ? { ...u, undo: at } : u,
          ),
        }
      : b,
  );
}
export function reorder(b: Pouch): Line | null {
  const { id } = b.recipe;
  return weights.includes(b.weight) && available(id, b.weight)
    ? { ...b.recipe, weight: b.weight, grind: b.grind, qty: 1 }
    : null;
}
export function defaultRecipe(id: number, grind: number) {
  const tool = grind ? grind - 1 : beans[id].tools[0];
  return { id, tool, dose: tool === 2 ? 15 : 20, ratio: [16, 15, 12][tool] };
}
export function addBag(list: Pouch[], b: Pouch) {
  return !goodPouch(b) ||
    list.some((x) => x.uid === b.uid || (!!b.source && x.source === b.source))
    ? list
    : [b, ...list];
}
