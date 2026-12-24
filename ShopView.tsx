import { useState } from "react";
import { beans, methods, grinds, available, type Recipe } from "./domain";
import {
  gear,
  optional,
  required,
  capacity,
  fits,
  quote,
  contains,
  addGear,
  pack,
  suggest,
  initialKit,
  type Order,
  type Kit,
} from "./shop";
import { Product, Bench } from "./Workshop";
import { ArrowUpLeft, Check, ShoppingBag, Plus, Minus } from "lucide-react";
type Props = {
  t: (x: string) => string;
  money: (x: number) => string;
  num: (x: number) => string;
  go: (s: string) => void;
  order: Order;
  set: (o: Order) => void;
};
export function Gear({
  id,
  t,
  money,
  go,
  order,
  set,
}: { id?: number } & Props) {
  const [tool, filter] = useState(-1);
  if (id !== undefined) {
    const item = gear[id],
      exists = contains(order, id);
    return (
      <>
        <button className="under" onClick={() => go("/gear")}>
          {t("جميع الأدوات|All gear")}
        </button>
        <div className="split product">
          <div className="paper">
            <Product id={id} />
          </div>
          <div>
            <small>ROAST SUPPLY / 0{id + 1}</small>
            <h1>{t(item.name)}</h1>
            <h3>{money(item.cost)}</h3>
            <p>{t(item.spec)}</p>
            <p>{t(item.why)}</p>
            <p>
              {t("يناسب|Fits")} ·{" "}
              {item.tools.map((i) => t(methods[i])).join(" / ")}
            </p>
            <div className="row">
              <button
                className="btn addGear"
                disabled={exists || !item.stock}
                onClick={() => {
                  set(addGear(order, id));
                  go("/cart");
                }}
              >
                {!item.stock
                  ? t("نفد المخزون|Sold out")
                  : exists
                    ? t("موجود في السلة|Already in cart")
                    : t("أضف الأداة|Add gear")}
              </button>
              <button onClick={() => go(exists ? "/cart" : "/kit")}>
                {exists ? t("السلة|Cart") : t("جهّز ركن القهوة|Build a kit")}
              </button>
            </div>
          </div>
        </div>
      </>
    );
  }
  return (
    <>
      <div className="storeHead">
        <h1>{t("أدوات التحضير|Brew gear")}</h1>
        <button className="btn" onClick={() => go("/kit")}>
          {t("جهّز ركن القهوة|Build your coffee bar")}
          <ArrowUpLeft />
        </button>
      </div>
      <div className="row filterGear">
        {["الكل|All", ...methods].map((s, i) => (
          <button
            key={i}
            onClick={() => filter(i - 1)}
            aria-pressed={tool === i - 1}
          >
            {t(s)}
          </button>
        ))}
      </div>
      <div className="gearGrid">
        {gear.map((x, i) =>
          tool < 0 || fits(i, tool) ? (
            <a
              key={i}
              href={"/gear/" + i}
              onClick={(e) => {
                e.preventDefault();
                go(e.currentTarget.pathname);
              }}
            >
              <div className="paper">
                <small>0{i + 1}</small>
                <Product id={i} />
              </div>
              <h3>{t(x.name)}</h3>
              <p>{t(x.spec)}</p>
              <strong>
                {x.stock ? money(x.cost) : t("نفد المخزون|Sold out")}
              </strong>
            </a>
          ) : null,
        )}
      </div>
    </>
  );
}
export function Builder({ t, money, num, go, order, set }: Props) {
  const [k, update] = useState(order.kit ?? initialKit);
  const q = quote(k),
    must = required[k.tool],
    d = q.recipe.dose,
    delta = k.budget * 100 - q.amount;
  const overlap = order.loose.filter((i) => q.parts.includes(i));
  function auto(patch: Partial<Kit>) {
    update(suggest({ ...k, ...patch }));
  }
  function switchTo(tool: number) {
    const bean = beans[k.bean].tools.includes(tool)
      ? k.bean
      : beans.findIndex((b, i) => b.tools.includes(tool) && available(i, 250));
    auto({ tool, bean, cups: Math.min(capacity[tool], k.cups) });
  }
  const toggle = (a: number[], i: number) =>
    a.includes(i) ? a.filter((n) => n !== i) : [...a, i];
  return (
    <div className="kit">
      <div className="assembly">
        <div className="stampRow">
          <b>ROAST / SUPPLY</b>
          <span>SET / 0{k.tool + 1}</span>
        </div>
        <Bench
          tool={k.tool}
          bean={k.bean}
          parts={[...q.parts, ...k.owned.filter((i) => fits(i, k.tool))]}
        />
        <div className="benchInfo">
          <div>
            <b>{t(beans[k.bean].name)}</b>
            <span>{t(beans[k.bean].notes)}</span>
          </div>
          <div>
            <b>
              {num(d)} {t("غ بن|g coffee")}
            </b>
            <span>
              {num(d * q.recipe.ratio)} {t("غ ماء|g water")}
            </span>
          </div>
        </div>
      </div>
      <div className="configure">
        <h1>{t("جهّز ركن القهوة|Build your coffee bar")}</h1>
        <p>
          {t(
            "حدّد ميزانيتك قبل الشحن. نبدأ بالأساسيات، ثم نضيف ما يناسبها.|Set a budget before shipping. We fit the essentials first, then extras.",
          )}
        </p>
        <div className="choices">
          {methods.map((s, i) => (
            <button
              key={i}
              aria-pressed={k.tool === i}
              onClick={() => switchTo(i)}
            >
              {t(s)}
            </button>
          ))}
        </div>
        <div className="pair">
          <label>
            {t("عدد الأكواب|Cups")}
            <select
              className="cups"
              value={k.cups}
              onChange={(e) => update({ ...k, cups: +e.target.value })}
            >
              {[1, 2, 3].map((n) => (
                <option disabled={n > capacity[k.tool]} value={n} key={n}>
                  {num(n)}
                </option>
              ))}
            </select>
          </label>
          <label>
            {t("الميزانية بالريال|Budget in SAR")}
            <input
              type="number"
              min={1}
              max={9999}
              className="budget"
              value={k.budget || ""}
              onChange={(e) => auto({ budget: +e.target.value })}
            />
          </label>
        </div>
        {k.tool === 2 && (
          <p>
            {t("مكبس السفر يسع كوبًا واحدًا.|The travel press makes one cup.")}
          </p>
        )}
        <label>
          {t("محصول متوافق · 250 غ|Compatible coffee · 250 g")}
          <select
            className="crop"
            value={k.bean}
            onChange={(e) => auto({ bean: +e.target.value })}
          >
            {beans.map((x, i) =>
              x.tools.includes(k.tool) && available(i, 250) ? (
                <option key={i} value={i}>
                  {t(x.country)} · {t(x.name)} — {money(x.price)}
                </option>
              ) : null,
            )}
          </select>
        </label>
        <a className="summaryJump" href="#kit-total">
          {t("راجع مكوّنات الطقم|Review kit items")} · {money(q.amount)} ↓
        </a>
        <div className="gearList">
          {[...must, ...optional].map((i) => {
            const x = gear[i],
              owned = k.owned.includes(i),
              inc = q.parts.includes(i);
            return (
              <div key={i} className="gearLine">
                <Product id={i} />
                <div>
                  <strong>{t(x.name)}</strong>
                  <span>{owned ? t("لن تُحتسب|Excluded") : money(x.cost)}</span>
                </div>
                <button
                  className="own"
                  aria-label={t("أملكها|I own it") + " · " + t(x.name)}
                  data-id={i}
                  aria-pressed={owned}
                  onClick={() => auto({ owned: toggle(k.owned, i) })}
                >
                  {owned && <Check size={15} />}
                  {t("أملكها|I own it")}
                </button>
                {must.includes(i) ? (
                  <span className="essential">{t("أساسي|Required")}</span>
                ) : (
                  <button
                    className="extra"
                    data-id={i}
                    aria-label={t(x.name)}
                    aria-pressed={inc}
                    disabled={owned}
                    onClick={() =>
                      update({ ...k, extras: toggle(k.extras, i) })
                    }
                  >
                    {inc ? <Minus /> : <Plus />}
                  </button>
                )}
              </div>
            );
          })}
        </div>
        {order.loose.some((i) => k.owned.includes(i)) && (
          <p>
            {t(
              "الأداة المملوكة المضافة منفردة ستبقى في سلّتك حتى تحذفها.|A separately added item marked as owned stays in your cart until removed.",
            )}
          </p>
        )}
        <div className="purchase" id="kit-total">
          <div aria-live="polite">
            <b>{money(q.amount)}</b>
            <span>
              {!Number.isInteger(k.budget) || k.budget < 1 || k.budget > 9999
                ? t("أدخل 1 إلى 9999|Enter 1 to 9999")
                : !q.stock
                  ? t("غير متاح|Unavailable")
                  : delta < 0
                    ? t("تجاوز بـ |Over by ") + money(-delta)
                    : t("متبقي |Left ") + money(delta)}
            </span>
          </div>
          <button
            disabled={!q.ok}
            className="btn saveKit"
            onClick={() => {
              set(pack(k, order));
              go("/cart");
            }}
          >
            <ShoppingBag size={19} />
            {t(order.kit ? "حفظ التعديل|Save changes" : "أضف الطقم|Add kit")}
          </button>
        </div>
        {overlap.length > 0 && (
          <p>
            {t(
              "سنضمّ الأدوات التالية من سلّتك للطقم دون تكرارها|These cart items will move into your kit at no extra charge",
            )}{" "}
            · {overlap.map((i) => t(gear[i].name)).join("، ")}
          </p>
        )}
        <details className="why">
          <summary>{t("لماذا هذا الطقم؟|Why this kit?")}</summary>
          <p>
            {t(gear[k.tool].why)}{" "}
            {t(
              "نقترح الميزان ثم الإبريق ثم المطحنة حسب الميزانية. يحدّث تغيير الميزانية أو المحصول أو الملكية الاقتراح.|We prioritize scale, kettle, then grinder. Budget, crop and ownership changes refresh the suggestion.",
            )}
          </p>
          {q.parts.map((i) => (
            <p key={i}>
              <strong>{t(gear[i].name)}</strong> · {t(gear[i].why)}
            </p>
          ))}
        </details>
        <p className="yield">
          {t(grinds[q.grind])} · {num(Math.floor(250 / d))}{" "}
          {t("تحضيرات كاملة، يتبقى |full brews, remainder ")}
          {num(250 % d)} {t("غ|g")}
        </p>
        {k.cups > 1 && k.tool === 0 && (
          <p>
            {t(
              "لأكثر من كوب استخدم وعاء تقطير يتسع لكل الماء.|For multiple cups, use a vessel that holds the whole brew.",
            )}
          </p>
        )}
        <div className="row">
          <button className="under" onClick={() => go("/gear")}>
            {t("تصفّح الأدوات|Browse gear")}
          </button>
          {order.kit && (
            <button className="under" onClick={() => go("/cart")}>
              {t("إلغاء التعديل|Cancel changes")}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export function Merchandise({
  t,
  money,
  go,
  order,
  set,
  editing,
  complete,
  brew,
  num,
}: Props & { editing: boolean; complete: boolean; brew: (r: Recipe) => void }) {
  const k = order.kit,
    q = k ? quote(k) : null;
  return (
    <>
      {k && q && (
        <article className="kitLine">
          <div className="assembly">
            <Bench tool={k.tool} bean={k.bean} parts={q.parts} />
          </div>
          <div>
            <small>ROAST / SET / 0{k.tool + 1}</small>
            <h3>
              {t(methods[k.tool])} · {money(q.amount)}
            </h3>
            <div className="bill">
              <span>
                {t(beans[k.bean].name)} · {num(250)} {t("غ|g")} ·{" "}
                {t(grinds[q.grind])}
              </span>
              <b>{money(beans[k.bean].price)}</b>
            </div>
            {q.parts.map((i) => (
              <div key={i} className="bill">
                <span>{t(gear[i].name)}</span>
                <b>{money(gear[i].cost)}</b>
              </div>
            ))}
            <p>
              {t("الأكواب|Cups")} · {num(k.cups)} / {num(q.recipe.dose)}{" "}
              {t("غ بن|g coffee")} / {num(q.recipe.dose * q.recipe.ratio)}{" "}
              {t("غ ماء|g water")}
            </p>
            {editing && (
              <div className="row">
                <button className="editKit" onClick={() => go("/kit")}>
                  {t("عدّل الطقم|Edit kit")}
                </button>
                <button
                  className="under removeKit"
                  onClick={() => set({ ...order, kit: null })}
                >
                  {t("حذف الطقم|Remove kit")}
                </button>
              </div>
            )}
            {complete && (
              <>
                <button
                  className="btn green brewKit"
                  onClick={() => brew(q.recipe)}
                >
                  {t("افتح وصفة الطقم|Open kit recipe")}
                </button>
                <p>
                  {t(
                    "ابدأ المؤقت في الدليل لتُسجّل الوصفة في الدفتر عند اكتمالها.|Start the timer in the guide to log the finished brew.",
                  )}
                </p>
              </>
            )}
          </div>
        </article>
      )}
      {order.loose.map((i) => (
        <article className="line accessory" key={i}>
          <Product id={i} />
          <div>
            <h3>{t(gear[i].name)}</h3>
            {money(gear[i].cost)}
          </div>
          {editing && (
            <button
              className="under"
              onClick={() =>
                set({ ...order, loose: order.loose.filter((n) => n !== i) })
              }
            >
              {t("حذف|Remove")}
            </button>
          )}
        </article>
      ))}
    </>
  );
}
