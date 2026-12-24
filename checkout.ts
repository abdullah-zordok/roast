import { normalDigits } from "./digits.ts";

export const cities = [
  "الرياض|Riyadh",
  "جدة|Jeddah",
  "مكة المكرمة|Makkah",
  "المدينة المنورة|Madinah",
  "الدمام|Dammam",
  "الخبر|Khobar",
  "الطائف|Taif",
  "بريدة|Buraidah",
  "حائل|Hail",
  "تبوك|Tabuk",
  "أبها|Abha",
  "جازان|Jazan",
];
export const deliveries = [
  {
    name: "توصيل للباب|Door delivery",
    note: "المندوب يتصل بك قبل الوصول|The courier calls before arriving",
  },
  {
    name: "استلام من نقطة قريبة|Nearby pickup point",
    note: "توصلك رسالة فيها موقع النقطة|You get a message with its location",
  },
];
/** Lives in page memory only. Never add it to the saved or cloud state. */
export type Contact = {
  name: string;
  phone: string;
  city: number;
  delivery: number;
};
export const nobody: Contact = { name: "", phone: "", city: -1, delivery: 0 };
export type Problems = Partial<Record<keyof Contact, string>>;

/** A Saudi mobile in any common spelling, as 05XXXXXXXX. Otherwise "". */
export function mobile(input: string) {
  const digits = normalDigits(input).replace(/[\s().\-\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, "");
  const m = digits.match(/^(?:\+?966|00966|0)?(5\d{8})$/);
  return m ? "0" + m[1] : "";
}
export function check(c: Contact): Problems {
  const found: Problems = {},
    letters = c.name.match(/\p{L}/gu)?.length ?? 0;
  if (!c.name.trim()) found.name = "اكتب اسم المستلم|Enter the recipient’s name";
  else if (letters < 2 || /\p{N}/u.test(c.name))
    found.name = "اكتب الاسم بالحروف|Use letters for the name";
  if (!c.phone.trim()) found.phone = "اكتب رقم الجوال|Enter a mobile number";
  else if (!mobile(c.phone))
    found.phone =
      "اكتب رقم جوال سعودي من 10 أرقام يبدأ بـ 05|Enter a 10-digit Saudi mobile starting with 05";
  if (!cities[c.city]) found.city = "اختر المدينة|Choose a city";
  if (!deliveries[c.delivery])
    found.delivery = "اختر طريقة الاستلام|Choose a delivery method";
  return found;
}
