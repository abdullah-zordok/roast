import { type Pouch, balance } from "./shelf.ts";
import { flavors } from "./domain.ts";
export type Cup = {
  uid: string;
  stamp: number;
  notes: number[];
  balance: number;
  score: number;
};
export type Session = {
  cups: Cup[];
  dose: number;
  tool: number;
  index: number;
  winner: number;
};
export function blankCup(uid: string): Cup {
  return { uid, stamp: 0, notes: [], balance: 0, score: 0 };
}
export function startSession(bags: Pouch[]): Session {
  const ids = new Set<number>();
  const cups = bags
    .filter((b) => {
      if (ids.has(b.recipe.id)) return false;
      ids.add(b.recipe.id);
      return true;
    })
    .slice(0, 3)
    .map((b) => blankCup(b.uid));
  return { cups, dose: 15, tool: 0, index: 0, winner: -1 };
}
export const rated = (c: Cup) => !!(c.notes.length && c.score && c.balance);
const inRange = (v: number, min: number, max: number) =>
  Number.isSafeInteger(v) && v >= min && v <= max;
export function readSession(value: unknown, bags: Pouch[]): Session | null {
  const s = value as Session;
  if (
    !s ||
    !Array.isArray(s.cups) ||
    s.cups.length !== 3 ||
    !inRange(s.tool, 0, 2) ||
    ![10, 15, 20].includes(s.dose) ||
    !inRange(s.index, 0, 2) ||
    !inRange(s.winner, -1, 2)
  )
    return null;
  const ids = new Set<number>();
  for (const c of s.cups) {
    const b = c && bags.find((b) => b.uid === c.uid);
    if (
      !b ||
      ids.has(b.recipe.id) ||
      !inRange(c.stamp, 0, 8640000000000000) ||
      !inRange(c.score, 0, 5) ||
      !inRange(c.balance, 0, 5) ||
      !Array.isArray(c.notes) ||
      new Set(c.notes).size !== c.notes.length ||
      !c.notes.every((n) => inRange(n, 0, flavors.length - 1))
    )
      return null;
    ids.add(b.recipe.id);
  }
  return s.winner < 0 || s.cups.every(rated) ? s : null;
}
export function cupRecipe(s: Session, b: Pouch) {
  return {
    id: b.recipe.id,
    dose: s.dose,
    tool: s.tool,
    ratio: [16, 15, 12][s.tool],
  };
}
export function cupState(c: Cup, b: Pouch, dose: number) {
  if (b.uses.some((u) => u.stamp === c.stamp && !u.undo)) return "done";
  return balance(b) < dose ? "short" : "ready";
}
export function updateCup(s: Session, patch: Partial<Cup>) {
  return {
    ...s,
    cups: s.cups.map((c, i) => (i === s.index ? { ...c, ...patch } : c)),
  };
}
