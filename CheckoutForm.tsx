import { useId, useState, type ReactNode } from "react";
import { Info } from "lucide-react";
import {
  check,
  cities,
  deliveries,
  mobile,
  type Contact,
  type Problems,
} from "./checkout";

type Translate = (s: string) => string;
export const checkoutId = "demo-checkout";
const order = ["name", "phone", "city", "delivery"] as const;

export function CheckoutForm({
  contact,
  change,
  confirm,
  t,
}: {
  contact: Contact;
  change: (c: Contact) => void;
  confirm: (c: Contact) => void;
  t: Translate;
}) {
  const uid = useId();
  // Fields show an error once someone tries to confirm, then track the input.
  const [tried, attempt] = useState(false);
  const problems: Problems = tried ? check(contact) : {};
  const field = (key: keyof Contact) => ({
    id: uid + key,
    "aria-invalid": !!problems[key],
    "aria-describedby": problems[key] ? uid + key + "-error" : undefined,
  });
  const wrap = (key: keyof Contact, label: string, input: ReactNode) => (
    <div className="field">
      <label htmlFor={uid + key}>{t(label)}</label>
      {input}
      {problems[key] && (
        <p className="fieldError" id={uid + key + "-error"}>
          {t(problems[key])}
        </p>
      )}
    </div>
  );
  return (
    <form
      id={checkoutId}
      className="checkoutForm"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        attempt(true);
        const found = check(contact),
          first = order.find((key) => found[key]);
        if (first) document.getElementById(uid + first)?.focus();
        else confirm({ ...contact, name: contact.name.trim(), phone: mobile(contact.phone) });
      }}
    >
      <h2>{t("بيانات الاستلام|Delivery details")}</h2>
      <p className="demoNote">
        <Info size={20} aria-hidden="true" />
        <span>
          <b>{t("نموذج تجريبي.|Demo form.")}</b>{" "}
          {t(
            "ما فيه دفع ولا شحن. بياناتك تبقى في هذه الصفحة فقط، ما نرسلها لأي خادم وما نحفظها، وتختفي عند التحديث.|No payment and no shipping. Your details stay on this page only. We do not send them to a server or save them, and they disappear on reload.",
          )}
        </span>
      </p>
      {wrap(
        "name",
        "اسم المستلم|Recipient’s name",
        <input
          {...field("name")}
          name="name"
          autoComplete="name"
          maxLength={60}
          required
          value={contact.name}
          onChange={(e) => change({ ...contact, name: e.target.value })}
        />,
      )}
      <div className="fieldPair">
        {wrap(
          "phone",
          "رقم الجوال|Mobile number",
          <input
            {...field("phone")}
            name="tel"
            type="tel"
            dir="ltr"
            autoComplete="tel"
            maxLength={24}
            placeholder="05XXXXXXXX"
            required
            value={contact.phone}
            onChange={(e) => change({ ...contact, phone: e.target.value })}
          />,
        )}
        {wrap(
          "city",
          "المدينة|City",
          <select
            {...field("city")}
            name="city"
            required
            value={contact.city}
            onChange={(e) => change({ ...contact, city: +e.target.value })}
          >
            <option value={-1}>{t("اختر المدينة|Choose a city")}</option>
            {cities.map((c, i) => (
              <option key={c} value={i}>
                {t(c)}
              </option>
            ))}
          </select>,
        )}
      </div>
      <fieldset className="deliveryChoice">
        <legend>{t("طريقة الاستلام|Delivery method")}</legend>
        {deliveries.map((d, i) => (
          <label key={d.name}>
            <input
              type="radio"
              name="delivery"
              id={i === 0 ? uid + "delivery" : undefined}
              checked={contact.delivery === i}
              onChange={() => change({ ...contact, delivery: i })}
            />
            <span>
              <b>{t(d.name)}</b>
              {t(d.note)}
            </span>
          </label>
        ))}
        <p>{t("سعر الشحن نفسه للخيارين.|Shipping costs the same either way.")}</p>
      </fieldset>
      {tried && Object.keys(problems).length > 0 && (
        <p className="srOnly" role="alert">
          {t("راجع الحقول المطلوبة.|Check the required fields.")}
        </p>
      )}
    </form>
  );
}
