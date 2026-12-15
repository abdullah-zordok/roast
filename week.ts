import { valid, type Recipe } from "./domain.ts";
import { balance, today, type Pouch } from "./shelf.ts";
import { capacity } from "./shop.ts";
export type Slot = {
  day: string;
  uid: string;
  r: Recipe;
  stamp: number;
  name: string;
  source?: "bag" | "favorite" | "winner";
};
export function shift(day: string, n: number) {
  const date = new Date(day + "T12:00:00");
  date.setDate(date.getDate() + n);
  return today(date);
}
export const maxDose = (tool: number) =>
  capacity[tool] * (tool === 2 ? 15 : 20);
export const allowed = (b: Pouch, r: Recipe) =>
  valid(r) &&
  b.recipe.id === r.id &&
  (!b.grind || b.grind === r.tool + 1) &&
  r.dose <= maxDose(r.tool);
export function readWeek(raw: unknown, bags: Pouch[]): Slot[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  return raw.filter((x) => {
    const b = x && bags.find((b) => b.uid === x.uid);
    if (
      !b ||
      typeof x.day !== "string" ||
      !/^\d{4}-\d\d-\d\d$/.test(x.day) ||
      !Number.isFinite(Date.parse(x.day)) ||
      shift(x.day, 0) !== x.day ||
      seen.has(x.day) ||
      !allowed(b, x.r) ||
      !Number.isSafeInteger(x.stamp) ||
      x.stamp < 0 ||
      typeof x.name !== "string" ||
      x.name.length > 100
    )
      return false;
    seen.add(x.day);
    return true;
  });
}
export function completed(x: Slot, b: Pouch) {
  return b.uses.some((u) => u.stamp === x.stamp && !u.undo);
}
export function replaceDays(
  slots: Slot[],
  days: string[],
  draft: Slot | null,
  bags: Pouch[],
  now: string,
  active: number,
) {
  const editable = [...new Set(days)].filter((day) => {
    const old = slots.find((x) => x.day === day);
    return (
      day >= now &&
      (!old ||
        (!(active && old.stamp === active) &&
          !completed(
            old,
            bags.find((b) => b.uid === old.uid)!,
          )))
    );
  });
  const fresh = draft
    ? readWeek(
        editable.map((day) => ({ ...draft, day, stamp: 0 })),
        bags,
      )
    : [];
  if (draft && fresh.length !== editable.length) return slots;
  return [...slots.filter((x) => !editable.includes(x.day)), ...fresh];
}
export function forecast(slots: Slot[], bags: Pouch[], now: string) {
  const amounts = new Map(bags.map((b) => [b.uid, balance(b)]));
  const rows = [...slots]
    .sort((a, b) => a.day.localeCompare(b.day))
    .map((x) => {
      const bag = bags.find((b) => b.uid === x.uid)!;
      const before = amounts.get(x.uid)!;
      const state: "done" | "past" | "short" | "planned" = completed(x, bag)
        ? "done"
        : x.day < now
          ? "past"
          : before < x.r.dose
            ? "short"
            : "planned";
      const after = before - (state === "planned" ? x.r.dose : 0);
      amounts.set(x.uid, after);
      return { ...x, bag, before, after, state };
    });
  // Only suggest stock that is still free after all scheduled days.
  return rows.map((x) => ({
    ...x,
    alternate:
      x.state === "short"
        ? bags.find(
            (b) =>
              b.uid !== x.uid &&
              allowed(b, x.r) &&
              amounts.get(b.uid)! >= x.r.dose,
          )
        : undefined,
  }));
}
