import { beans } from "./domain.ts";
import { balance, type Pouch } from "./shelf.ts";
import { readWeek, type Slot } from "./week.ts";
import { review, restoreAssignments, type Reassignment } from "./receiving.ts";
import { needs, type SupplyInput } from "./supply.ts";
const idle = { stamp: 0, uid: "", dose: 0 };
function switchTo(before: Slot, bag: Pouch): Slot {
  const id = bag.recipe.id;
  return {
    ...before,
    r: { ...before.r, id },
    uid: bag.uid,
    stamp: 0,
    name: beans[id].name,
    source: "bag",
  };
}
export function readSwitch(raw: unknown, bags: Pouch[]): Reassignment | null {
  const x = raw as Reassignment;
  if (
    !x ||
    !readWeek([x.before], bags).length ||
    !readWeek([x.after], bags).length ||
    x.before.r.id === x.after.r.id
  )
    return null;
  const bag = bags.find((b) => b.uid === x.after.uid)!;
  return JSON.stringify(switchTo(x.before, bag)) === JSON.stringify(x.after)
    ? x
    : null;
}
export function undoSwitch(
  input: SupplyInput,
  record: Reassignment | null,
  now: string,
) {
  const valid = readSwitch(record, input.bags);
  if (!valid) return null;
  const restored = restoreAssignments(
    input.slots,
    input.bags,
    [valid],
    now,
    input.active ?? idle,
  );
  return restored.count ? restored.updated : null;
}
export function freeStock(input: SupplyInput, now: string, offset: number) {
  const plan = review(
    input.slots,
    input.bags,
    now,
    offset,
    input.active ?? idle,
  );
  const free = new Map(plan.remaining);
  for (const { after } of plan.later)
    free.set(after.uid, free.get(after.uid)! - after.r.dose);
  return { plan, free };
}
export function replacements(
  input: SupplyInput,
  now: string,
  offset: number,
  day: string,
) {
  const { plan, free } = freeStock(input, now, offset);
  const before = input.slots.find((x) => x.day === day);
  if (!before || !plan.shortages.some((x) => x.day === day)) return null;
  const original = beans[before.r.id];
  const heldDays = [
    ...plan.rows.filter((x) => x.state === "planned"),
    ...[...plan.earlier, ...plan.changes, ...plan.later].map((c) => c.after),
  ];
  const choices = input.bags
    .filter((b) => b.recipe.id !== before.r.id)
    .map((bag) => {
      const bean = beans[bag.recipe.id],
        grams = Math.max(0, free.get(bag.uid)!);
      const shared = bean.taste.filter((i) => original.taste.includes(i));
      const sameRoast = bean.roast === original.roast,
        sameAcid = bean.acid === original.acid;
      const recommended = bean.tools.includes(before.r.tool);
      const blocked =
        bag.grind && bag.grind !== before.r.tool + 1
          ? "grind"
          : grams < before.r.dose
            ? balance(bag) >= before.r.dose
              ? "held"
              : "low"
            : null;
      return {
        bag,
        bean,
        holds: heldDays
          .filter((x) => x.uid === bag.uid)
          .map((x) => x.day)
          .sort(),
        shared,
        grams,
        sameRoast,
        sameAcid,
        recommended,
        blocked,
      };
    })
    .sort(
      (a, b) =>
        b.shared.length - a.shared.length ||
        Number(b.sameRoast) - Number(a.sameRoast) ||
        Number(b.sameAcid) - Number(a.sameAcid) ||
        Number(b.recommended) - Number(a.recommended),
    );
  return {
    before,
    available: choices.filter((c) => !c.blocked),
    blocked: choices.filter((c) => c.blocked),
  };
}
export function previewSwitch(
  input: SupplyInput,
  now: string,
  offset: number,
  day: string,
  uid: string,
) {
  const list = replacements(input, now, offset, day);
  const choice = list?.available.find((c) => c.bag.uid === uid);
  if (!choice || !list) return null;
  const { before } = list,
    after = switchTo(before, choice.bag);
  const updated = input.slots.map((x) => (x === before ? after : x));
  const missing = (s: Slot[]) =>
    needs({ ...input, slots: s }, now, offset).reduce(
      (sum, n) => sum + n.remaining,
      0,
    );
  return {
    record: { before, after },
    updated,
    free: choice.grams,
    left: choice.grams - before.r.dose,
    was: missing(input.slots),
    next: missing(updated),
  };
}
