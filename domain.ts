export const methods = [
  "تقطير V60|V60 pour-over",
  "فرنش برس|French press",
  "إيروبرس|AeroPress",
];
export const flavors = [
  "فاكهية|Fruity",
  "زهرية|Floral",
  "شوكولاتة|Chocolate",
  "مكسرات|Nutty",
  "حمضيات|Citrus",
];
export const roasts = ["فاتح|Light", "متوسط|Medium", "داكن|Dark"];
export const grinds = [
  "حبوب كاملة|Whole beans",
  "متوسطة للتقطير|Medium · filter",
  "خشنة|Coarse",
  "متوسطة ناعمة|Medium fine",
];
export const weights = [250, 500, 1000];
export const beans = [
  {
    country: "إثيوبيا|Ethiopia",
    name: "يرغاتشيف|Yirgacheffe",
    notes: "خوخ، ياسمين، ليمون|Peach, jasmine, lemon",
    taste: [0, 1, 4],
    tools: [0, 2],
    roast: 0,
    acid: 1,
    body: 0,
    price: 6200,
  },
  {
    country: "كولومبيا|Colombia",
    name: "هويلا|Huila",
    notes: "كرز، كاكاو، برتقال|Cherry, cocoa, orange",
    taste: [0, 2, 4],
    tools: [0, 1],
    roast: 1,
    acid: 1,
    body: 1,
    price: 5600,
  },
  {
    country: "البرازيل|Brazil",
    name: "سيرادو|Cerrado",
    notes: "بندق، شوكولاتة، لوز|Hazelnut, chocolate, almond",
    taste: [3, 2],
    tools: [1, 2],
    roast: 2,
    acid: 0,
    body: 1,
    price: 4800,
  },
  {
    country: "كينيا|Kenya",
    name: "نييري|Nyeri",
    notes: "توت، جريب فروت|Berry, grapefruit",
    taste: [4, 0],
    tools: [0, 2],
    roast: 0,
    acid: 1,
    body: 1,
    price: 6800,
  },
  {
    country: "غواتيمالا|Guatemala",
    name: "أنتيغوا|Antigua",
    notes: "لوز، كاكاو، زهر|Almond, cocoa, blossom",
    taste: [3, 2, 1],
    tools: [0, 1, 2],
    roast: 1,
    acid: 0,
    body: 0,
    price: 5400,
  },
  {
    country: "رواندا|Rwanda",
    name: "نياماشيكي|Nyamasheke",
    notes: "ورد، فراولة|Rose, strawberry",
    taste: [0, 1],
    tools: [0, 1],
    roast: 1,
    acid: 1,
    body: 0,
    price: 6100,
  },
  {
    country: "بيرو|Peru",
    name: "كوسكو|Cusco",
    notes: "تفاح، لوز، زهر|Apple, almond, blossom",
    taste: [0, 3, 1],
    tools: [0, 1],
    roast: 1,
    acid: 0,
    body: 1,
    price: 5200,
  },
  {
    country: "اليمن|Yemen",
    name: "حراز|Haraz",
    notes: "تمر، كاكاو، توت|Date, cocoa, berry",
    taste: [2, 0],
    tools: [0, 2],
    roast: 1,
    acid: 1,
    body: 1,
    price: 8600,
  },
  {
    country: "إندونيسيا|Indonesia",
    name: "سومطرة|Sumatra",
    notes: "بندق، شوكولاتة داكنة|Hazelnut, dark chocolate",
    taste: [2, 3],
    tools: [1, 2],
    roast: 2,
    acid: 0,
    body: 1,
    price: 5800,
  },
];
export type Recipe = {
  id: number;
  tool: number;
  dose: number;
  ratio: number;
  schedule?: number[];
};
export type Line = Recipe & {
  forDays?: { day: string; grams: number }[];
  weight: number;
  grind: number;
  qty: number;
};
export const base: Recipe = { id: 0, tool: 0, dose: 20, ratio: 16 };
export const available = (id: number, w: number) =>
  id !== 5 && !(id === 0 && w === 1000);
export const price = (id: number, w: number) =>
  Math.round(beans[id].price * [1, 1.9, 3.6][weights.indexOf(w)]);
const range = (n: number, a: number, b: number) =>
  Number.isInteger(n) && n >= a && n <= b;
export const valid = (r: Recipe) =>
  !!r &&
  range(r.id, 0, beans.length - 1) &&
  range(r.tool, 0, 2) &&
  range(r.dose, 1, 80) &&
  range(r.ratio, 10, 20) &&
  (r.schedule === undefined || validSchedule(r.tool, r.schedule));
export const goodLine = (l: Line) =>
  valid(l) &&
  weights.includes(l.weight) &&
  available(l.id, l.weight) &&
  range(l.grind, 0, 3) &&
  range(l.qty, 1, 99);
export function add(lines: Line[], item: Line) {
  const i = lines.findIndex(
    (l) =>
      l.id === item.id && l.weight === item.weight && l.grind === item.grind,
  );
  return i < 0
    ? [...lines, item]
    : lines.map((l, j) =>
        j === i
          ? { ...item, forDays: l.forDays, qty: Math.min(99, l.qty + item.qty) }
          : l,
      );
}
/** One 250 g whole-bean bag. Keeps the recipe of a line that is already there. */
export function quickAdd(lines: Line[], r: Recipe) {
  const line = lines.find(
    (l) => l.id === r.id && l.weight === 250 && l.grind === 0,
  );
  return available(r.id, 250)
    ? add(lines, { ...(line ?? { ...r, weight: 250, grind: 0 }), qty: 1 })
    : lines;
}
export function rank(tool: number, taste: number, acid: number, body: number) {
  return beans
    .map((b, id) => ({
      id,
      hits: [
        b.tools.includes(tool),
        b.taste.includes(taste),
        b.acid === acid,
        b.body === body,
      ],
    }))
    .filter((x) => available(x.id, 250))
    .sort(
      (a, b) =>
        b.hits.filter(Boolean).length - a.hits.filter(Boolean).length ||
        a.id - b.id,
    );
}
// Alternating start seconds and cumulative percent, followed by finish time.
export const defaults = [
  [0, 16, 40, 45, 80, 75, 120, 100, 180],
  [0, 30, 30, 100, 240],
  [0, 25, 20, 100, 70, 100, 100],
];
export function validSchedule(tool: number, a: number[]) {
  if (
    !Array.isArray(a) ||
    a.length !== defaults[tool]?.length ||
    a[0] !== 0 ||
    a.at(-2) !== 100
  )
    return false;
  if (tool === 2 && a[3] !== 100) return false;
  for (let i = 0; i < a.length; i += 2) {
    if (!range(a[i], i ? a[i - 2] + 1 : 0, 3600)) return false;
    if (
      i + 1 < a.length &&
      !range(
        a[i + 1],
        i === 0 ? 1 : tool === 2 && i === 4 ? 100 : a[i - 1] + 1,
        100,
      )
    )
      return false;
  }
  return true;
}
export function plan(r: Recipe) {
  if (!valid(r)) throw Error("Invalid recipe");
  const a = r.schedule ?? defaults[r.tool],
    total = r.dose * r.ratio;
  return {
    total,
    end: a.at(-1)!,
    steps: Array.from({ length: (a.length - 1) / 2 }, (_, i) => ({
      at: a[i * 2],
      target: Math.round((total * a[i * 2 + 1]) / 100),
    })),
  };
}
export type Timer = { ms: number; start: number | null };
export const zero: Timer = { ms: 0, start: null };
export const elapsed = (t: Timer, now: number) =>
  t.ms + (t.start === null ? 0 : Math.max(0, now - t.start));
export const run = (t: Timer, now: number) =>
  t.start === null ? { ...t, start: now } : t;
export const pause = (t: Timer, now: number) => ({
  ms: elapsed(t, now),
  start: null,
});
export type Entry = {
  stamp: number;
  r: Recipe;
  score: number;
  notes: string;
  readings?: Record<number, number>;
};
export function isEntry(v: Entry) {
  return (
    !!v &&
    valid(v.r) &&
    range(v.stamp, 1, 8640000000000000) &&
    range(v.score, 0, 5) &&
    typeof v.notes === "string" &&
    v.notes.length <= 500
  );
}
export function record(list: Entry[], entry: Entry) {
  return list.some((x) => x.stamp === entry.stamp)
    ? list
    : [entry, ...list].slice(0, 100);
}
export function restore(t: Timer, stamp: number, r: Recipe, now: number) {
  if (
    !t ||
    !range(stamp, 1, now) ||
    !range(t.ms, 0, plan(r).end * 1000) ||
    (t.start !== null && !range(t.start, stamp, now))
  )
    return { clock: zero, stamp: 0 };
  return { clock: t, stamp };
}
