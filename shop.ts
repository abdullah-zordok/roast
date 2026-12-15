import { beans, price, available } from "./domain.ts";
export const gear = [
  {
    name: "قطّارة مخروطية|Cone dripper",
    spec: "مقاس 02 · حتى ٣ أكواب|Size 02 · up to 3 cups",
    why: "تعتمد على مرشح مخروطي لتقطير البن مباشرة فوق الكوب.|Takes a cone filter for brewing over a cup.",
    tools: [0],
    cost: 4900,
    stock: 5,
  },
  {
    name: "فرنش برس|French press",
    spec: "١ لتر · شبكة معدنية|1 L · mesh plunger",
    why: "للنقع والطحن الخشن. الشبكة مدمجة فلا تحتاج ورقًا.|Steep coarse grounds. Built-in mesh replaces paper.",
    tools: [1],
    cost: 8900,
    stock: 3,
  },
  {
    name: "مكبس سفر|Travel press",
    spec: "٢٥٠ مل · كوب واحد|250 ml · single cup",
    why: "حجرة مدمجة تناسب وصفة الإيروبرس ومرشحات الأقراص فقط.|Compact chamber for the AeroPress recipe. Uses disc filters only.",
    tools: [2],
    cost: 11500,
    stock: 4,
  },
  {
    name: "مرشحات مخروطية|Cone filters",
    spec: "٤٠ ورقة · مقاس 02|40 papers · size 02",
    why: "تلائم القطّارة المخروطية فقط. ورقة جديدة لكل تحضير.|Only fits the cone dripper. Use one paper per brew.",
    tools: [0],
    cost: 1900,
    stock: 10,
  },
  {
    name: "مرشحات دائرية|Disc filters",
    spec: "٥٠ قرصًا · ٦٤ مم|50 discs · 64 mm",
    why: "للمكبس الصغير، وليست للقطّارة المخروطية.|For the travel press, incompatible with the cone.",
    tools: [2],
    cost: 1600,
    stock: 6,
  },
  {
    name: "ميزان رقمي|Digital scale",
    spec: "حتى ٢ كجم · دقة ٠٫١ غ|2 kg limit · 0.1 g steps",
    why: "صفّر الميزان تحت الوعاء واتبع الأوزان التراكمية في الدليل.|Tare under the vessel to follow cumulative targets.",
    tools: [0, 1, 2],
    cost: 7900,
    stock: 3,
  },
  {
    name: "إبريق برقبة منحنية|Gooseneck kettle",
    spec: "١ لتر · صب يدوي|1 L · manual pour",
    why: "يضبط تدفّق الماء في الصبّات المتتابعة. يُملأ بالماء الساخن.|For precise flow between pours. Fill with hot water.",
    tools: [0, 1, 2],
    cost: 12900,
    stock: 2,
  },
  {
    name: "مطحنة يدوية|Hand grinder",
    spec: "سعة الدفعة ٣٠ غ|30 g per batch",
    why: "تتيح اختيار حبوب كاملة وتعديل الطحنة. اطحن على دفعتين فوق ٣٠ غ.|Choose whole beans and adjust the grind. Split doses above 30 g.",
    tools: [0, 1, 2],
    cost: 14900,
    stock: 2,
  },
  {
    name: "خادم زجاجي|Glass server",
    spec: "٦٠٠ مل · كوب واحد من وصفة التقطير|600 ml · one pour-over serving",
    why: "لتجميع القهوة تحت القطّارة. اختياري عند التقطير مباشرة في الكوب.|Collects pour-over coffee. Optional when brewing into a cup.",
    tools: [0],
    cost: 6900,
    stock: 0,
  },
];
export type Kit = {
  tool: number;
  cups: number;
  budget: number;
  bean: number;
  owned: number[];
  extras: number[];
};
export type Order = { kit: Kit | null; loose: number[] };
export const empty: Order = { kit: null, loose: [] };
export const initialKit: Kit = {
  tool: 0,
  cups: 1,
  budget: 500,
  bean: 6,
  owned: [],
  extras: [5, 6, 7],
};
export const required = [[0, 3], [1], [2, 4]];
export const optional = [5, 6, 7];
export const capacity = [3, 3, 1];
export const fits = (i: number, m: number) => !!gear[i]?.tools.includes(m);
const ints = (x: number, min: number, max: number) =>
  Number.isInteger(x) && x >= min && x <= max;
const ids = (a: number[]) =>
  Array.isArray(a) &&
  a.length === new Set(a).size &&
  a.every((n) => ints(n, 0, gear.length - 1));
export function shape(k: Kit) {
  return (
    !!k &&
    ints(k.tool, 0, 2) &&
    ints(k.cups, 1, capacity[k.tool]) &&
    ints(k.budget, 1, 9999) &&
    ints(k.bean, 0, beans.length - 1) &&
    beans[k.bean].tools.includes(k.tool) &&
    ids(k.owned) &&
    ids(k.extras) &&
    k.extras.every((i) => optional.includes(i) && !k.owned.includes(i))
  );
}
export const equipmentCost = (items: number[]) =>
  items.reduce((s, i) => s + gear[i].cost, 0);
export function quote(k: Kit) {
  const parts = [...required[k.tool], ...k.extras].filter(
    (i) => !k.owned.includes(i),
  );
  const amount = price(k.bean, 250) + equipmentCost(parts);
  const dose = k.cups * (k.tool === 2 ? 15 : 20);
  const recipe = {
    id: k.bean,
    tool: k.tool,
    dose,
    ratio: [16, 15, 12][k.tool],
  };
  const stock = available(k.bean, 250) && parts.every((i) => gear[i].stock > 0);
  return {
    parts,
    amount,
    recipe,
    stock,
    grind: parts.includes(7) || k.owned.includes(7) ? 0 : k.tool + 1,
    ok: shape(k) && stock && amount <= k.budget * 100,
  };
}
export function suggest(k: Kit) {
  const chosen = { ...k, extras: [] as number[] };
  for (const i of optional)
    if (
      !k.owned.includes(i) &&
      gear[i].stock &&
      quote({ ...chosen, extras: [...chosen.extras, i] }).ok
    )
      chosen.extras.push(i);
  return chosen;
}
export function pack(k: Kit, o: Order): Order {
  const q = quote(k);
  if (!q.ok) return o;
  return { kit: k, loose: o.loose.filter((i) => !q.parts.includes(i)) };
}
export const contains = (o: Order, id: number) =>
  o.loose.includes(id) || (!!o.kit && quote(o.kit).parts.includes(id));
export function addGear(o: Order, i: number): Order {
  return !gear[i]?.stock || contains(o, i)
    ? o
    : { ...o, loose: [...o.loose, i] };
}
export function readOrder(o: Order): Order {
  if (!o) return empty;
  const kit = shape(o.kit!) && quote(o.kit!).ok ? o.kit : null;
  const loose = ids(o.loose)
    ? o.loose.filter(
        (i) => gear[i].stock && !(kit && quote(kit).parts.includes(i)),
      )
    : [];
  return { kit, loose };
}
export const orderPrice = (o: Order) =>
  equipmentCost(o.loose) + (o.kit ? quote(o.kit).amount : 0);
export const shippingFee = (sum: number) => (sum >= 15000 || !sum ? 0 : 1800);
