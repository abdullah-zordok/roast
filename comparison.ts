import { valid, plan, defaults, type Recipe, type Entry } from "./domain.ts";
export type Favorite = { key: string; name: string; r: Recipe };
export type Choice = { key: string; name: string; r: Recipe; entry?: Entry };
export const examples: Choice[] = [
  {
    key: "s0",
    name: "تقطير هادئ|Slow pour",
    r: { id: 0, tool: 0, dose: 20, ratio: 16 },
  },
  {
    key: "s1",
    name: "صبّات سريعة|Quick pours",
    r: {
      id: 0,
      tool: 0,
      dose: 18,
      ratio: 15,
      schedule: [0, 20, 30, 55, 60, 80, 90, 100, 135],
    },
  },
  {
    key: "s2",
    name: "نقع طويل|Long steep",
    r: { id: 2, tool: 1, dose: 20, ratio: 15 },
  },
  {
    key: "s3",
    name: "كوب السفر|Travel cup",
    r: { id: 7, tool: 2, dose: 15, ratio: 12 },
  },
];
export function readFavorites(raw: unknown): Favorite[] {
  const seen = new Set<string>();
  if (!Array.isArray(raw)) return [];
  return raw.filter((f) => {
    if (
      !f ||
      typeof f.key !== "string" ||
      !/^f[\w-]+$/.test(f.key) ||
      typeof f.name !== "string" ||
      !f.name.trim() ||
      f.name.length > 45 ||
      !valid(f.r) ||
      seen.has(f.key)
    )
      return false;
    seen.add(f.key);
    return true;
  });
}
export function variant(
  r: Recipe,
  dose: number,
  ratio: number,
  duration: number,
): Recipe {
  const next = { ...r, dose, ratio },
    end = plan(r).end;
  if (duration !== end)
    next.schedule = (r.schedule ?? defaults[r.tool]).map((x, i) =>
      i % 2 ? x : Math.round((x * duration) / end),
    );
  else if (r.schedule) next.schedule = [...r.schedule];
  return next;
}
export function points(r: Recipe) {
  const p = plan(r);
  return [
    { at: 0, target: 0 },
    ...p.steps.flatMap((s, i) => [
      { at: s.at, target: p.steps[i - 1]?.target ?? 0 },
      s,
    ]),
    { at: p.end, target: p.total },
  ];
}
export const timeLabel = (sec: number) =>
  [Math.floor(sec / 60), sec % 60]
    .map((n) => String(n).padStart(2, "0"))
    .join(":");
export function selectedPair(pool: Choice[], keys: string[]) {
  const a = pool.find((x) => x.key === keys[0]) ?? pool[0];
  const b =
    pool.find((x) => x.key === keys[1] && x !== a) ??
    pool.find((x) => x !== a)!;
  return [a, b];
}
