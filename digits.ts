/**
 * Each language uses one digit system. Arabic screens use 0-9 as well, because
 * number fields, date pickers, lot codes and the bag artwork can only show those.
 */
export const locale = (en: boolean) => (en ? "en-GB" : "ar-EG-u-nu-latn");
export const count = (en: boolean) => (en ? "en-US" : "ar-EG-u-nu-latn");
/** People can still type Arabic or Persian digits. */
export const normalDigits = (s: string) =>
  s.replace(/[٠-٩۰-۹]/g, (c) => String(c.charCodeAt(0) & 15));
