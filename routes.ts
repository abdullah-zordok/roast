/** The tools behind "Coffee lab" in the header, grouped by what they are for. */
export const labs: { title: string; links: [string, string][] }[] = [
  {
    title: "اختر|Choose",
    links: [
      ["/match", "اختر قهوتك|Coffee finder"],
      ["/kit", "جهّز ركنك|Build a kit"],
      ["/taste", "جلسة التذوّق|Tasting session"],
      ["/flight", "تذوّق كوبين|Blind tasting"],
    ],
  },
  {
    title: "خطّط|Plan",
    links: [
      ["/shelf", "رف البن|Bean shelf"],
      ["/week", "أسبوع التحضير|Brew week"],
      ["/supply", "قائمة بن الأسبوع|Weekly coffee list"],
      ["/receive", "تغطية الأسبوع|Week coverage"],
      ["/brew-batches", "دفعات الضيافة|Brew for guests"],
    ],
  },
  {
    title: "حسّن|Improve",
    links: [
      ["/journal", "دفتر التحضير|Journal"],
      ["/compare", "قارن تحضيرين|Compare brews"],
      ["/attempts", "محاولات المحصول|Coffee attempts"],
      ["/dial-in", "معايرة الوصفة|Dial in"],
      ["/house-recipes", "وصفات البيت|House recipes"],
      ["/brew-notes/experiment", "تجربة A/B|A/B experiment"],
    ],
  },
];
