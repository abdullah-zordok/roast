import { locale } from "./digits";
import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ShoppingBag,
  ChevronDown,
} from "lucide-react";
import { Bag } from "./Art";
import { beans, grinds, weights, available, type Line } from "./domain";
import { shift } from "./week";
import { receive, type Unit } from "./receiving";
import { today } from "./shelf";
import { needs, proposal, type SupplyInput } from "./supply";
import "./supply.css";
type Props = {
  input: SupplyInput;
  pending: Unit[];
  t: (s: string) => string;
  g: (n: number) => string;
  money: (n: number) => string;
  en: boolean;
  go: (s: string) => void;
  commit: (lines: Line[], check: () => boolean) => Promise<boolean>;
};
export function SupplyView({
  input,
  pending,
  t,
  g,
  money,
  en,
  go,
  commit,
}: Props) {
  const [now, clock] = useState(today);
  const [offset, setOffset] = useState(() =>
    Math.max(
      0,
      Math.min(
        52,
        Math.trunc(
          Number(new URLSearchParams(location.search).get("offset")) || 0,
        ),
      ),
    ),
  );
  const [whole, mode] = useState(false),
    [picks, pick] = useState<Record<string, number>>({});
  const [review, show] = useState(""),
    [error, fail] = useState(false),
    [busy, wait] = useState(false),
    [success, done] = useState(false);
  const ref = useRef<HTMLDialogElement>(null),
    lock = useRef(false);
  useEffect(() => {
    const check = () => clock(today());
    const id = setInterval(check, 1000);
    window.addEventListener("focus", check);
    return () => {
      clearInterval(id);
      window.removeEventListener("focus", check);
    };
  }, []);
  const { groups, options, chosen, signature } = proposal(
    input,
    now,
    offset,
    whole,
    picks,
  );
  const previewDays = new Set(
    pending.length
      ? needs(
          {
            ...input,
            bags: receive(
              input.bags,
              pending,
              pending.map((u) => u.source),
              now,
            ),
          },
          now,
          offset,
        ).flatMap((n) =>
          n.days.filter((d) => d.status === "swap").map((d) => d.slot.day),
        )
      : [],
  );
  const [shopAnyway, allowShop] = useState("");
  const receiptKey = JSON.stringify([
    now,
    offset,
    pending,
    groups.map((n) => n.uncovered),
  ]);
  const reviewFirst =
    options.length > 0 &&
    groups.every((n) => n.uncovered.every((x) => previewDays.has(x.day))) &&
    shopAnyway !== receiptKey;
  const swap = groups.some((n) => n.days.some((d) => d.status === "swap"));
  const bagNumber = (uid: string) =>
    "#" + (input.bags.findIndex((b) => b.uid === uid) + 1);
  const stale = !!review && signature !== review;
  const total = chosen.reduce((a, c) => a + c.cost, 0);
  const count = (key: "grams" | "cart" | "shelf" | "remaining") =>
    groups.reduce((a, x) => a + x[key], 0);
  const date = (d: string) =>
    new Date(d + "T12:00:00").toLocaleDateString(locale(en), {
      day: "numeric",
      month: "short",
    });
  const first = shift(now, offset * 7),
    last = shift(first, 6);
  const ids = [...new Set(groups.map((n) => n.id))];
  function change(i: number) {
    setOffset(i);
    pick({});
    done(false);
    history.replaceState(null, "", "/supply?offset=" + i);
  }
  function close() {
    if (!lock.current) {
      show("");
      fail(false);
      ref.current?.close();
    }
  }
  async function confirm() {
    if (lock.current || !chosen.length || stale) return;
    lock.current = true;
    wait(true);
    fail(false);
    try {
      const ok = await commit(
        chosen.map((c) => c.line),
        () =>
          today() === now &&
          proposal(input, now, offset, whole, picks).signature === review,
      );
      if (ok) {
        done(true);
        show("");
        ref.current?.close();
        window.scrollTo(0, 0);
      } else fail(true);
    } catch {
      fail(true);
    } finally {
      lock.current = false;
      wait(false);
    }
  }
  return (
    <div className="supply">
      <div className="supplyHead">
        <div>
          <small>ROAST / WEEKLY LIST</small>
          <h1>{t("قائمة بن الأسبوع|Weekly coffee list")}</h1>
        </div>
        <button
          className="under returnPlan"
          onClick={() => go("/week?offset=" + offset)}
        >
          {t("أسبوع التحضير|Brew week")}
        </button>
      </div>
      <div className="supplyTools">
        <div className="listDates">
          <button
            aria-label={t("الأسبوع السابق|Previous week")}
            disabled={!offset}
            onClick={() => change(offset - 1)}
          >
            {en ? <ArrowLeft /> : <ArrowRight />}
          </button>
          <b>
            {date(first)} – {date(last)}
          </b>
          <button
            aria-label={t("الأسبوع التالي|Next week")}
            disabled={offset === 52}
            onClick={() => change(offset + 1)}
          >
            {en ? <ArrowRight /> : <ArrowLeft />}
          </button>
        </div>
        <button
          className="openReceiving"
          onClick={() => go("/receive?offset=" + offset)}
        >
          {t("مراجعة الاستلام والرف|Review delivery and shelf")}
        </button>
      </div>
      {success && (
        <div role="status" className="stockSuccess">
          <Check />
          <strong>
            {t(
              "أُضيف البن للسلة. رصيد الرف لم يتغيّر.|Added to cart. Shelf balances are unchanged.",
            )}
          </strong>
          <button onClick={() => go("/cart")}>
            {t("عرض السلة|View cart")}
          </button>
        </div>
      )}
      {!groups.length ? (
        <div className="supplyEmpty">
          <h2>{t("لا توجد تحضيرات معلّقة|No pending brews")}</h2>
          <button className="btn" onClick={() => go("/week?offset=" + offset)}>
            {t("خطّط لأيامك|Plan your week")}
          </button>
        </div>
      ) : (
        <>
          <div className="supplyHero">
            <div className="supplyBags" aria-hidden="true">
              {ids.slice(0, 3).map((id) => (
                <Bag key={id} id={id} />
              ))}
            </div>
            <div className="supplyTotals">
              <span>{t("جرعات بلا تغطية|Uncovered doses")}</span>
              <strong>{g(count("remaining"))}</strong>
              <div className="supplyMeter" aria-hidden="true">
                <i
                  style={{
                    width: (count("shelf") / count("grams")) * 100 + "%",
                  }}
                />
                <i
                  style={{
                    width: (count("cart") / count("grams")) * 100 + "%",
                  }}
                />
              </div>
              <div className="listAmounts">
                {(["grams", "shelf", "cart"] as const).map((key, i) => (
                  <div key={key}>
                    {t(
                      [
                        "الجرعات|Planned",
                        "يغطيه الرف|Shelf cover",
                        "متوقع بالسلة|Cart forecast",
                      ][i],
                    )}
                    <b>{g(count(key))}</b>
                  </div>
                ))}
              </div>
            </div>
          </div>
          <p className="supplyHint">
            {t(
              "كل جرعة من كيس واحد. نعرض التوزيع الزمني، وتبقى السلة منفصلة عن الرف.|One bag per dose, earliest first. Cart estimates are separate from shelf stock.",
            )}{" "}
            {offset > 0 &&
              t(
                "تُوزّع الكميات غير المخصصة على الأسابيع الأقرب أولًا.|Unassigned stock goes to earlier weeks first.",
              )}
          </p>
          <div className="supplyBody">
            <section className="needs">
              <h2>{t("تغطية الجرعات|Dose coverage")}</h2>
              {groups.map((n) => (
                <details className="need" key={n.key} open={n.selectedShort}>
                  <summary>
                    <span>
                      <strong>{t(beans[n.id].name)}</strong>
                      <small>
                        {t(grinds[n.grind])} · {g(n.grams)}
                      </small>
                    </span>
                    <b>
                      {n.remaining
                        ? g(n.remaining) + " " + t("نقص|short")
                        : n.cart
                          ? t("تغطيه السلة|In cart")
                          : n.selectedShort
                            ? t("كيس بديل|Other bag")
                            : t("متوفر بالرف|On shelf")}
                    </b>
                    <ChevronDown size={18} />
                  </summary>
                  <div className="needDetails">
                    {n.days.map(({ slot: x, status, uid }) => (
                      <div className="doseLine" data-state={status} key={x.day}>
                        <b>
                          {date(x.day)} · {g(x.r.dose)}
                        </b>
                        <span>
                          {status === "missing"
                            ? t("لا يكفي كيس واحد|No single bag fits")
                            : status === "cart"
                              ? t("بانتظار الاستلام|Awaiting delivery")
                              : status === "swap"
                                ? t("بديل مقترح |Suggested ") + bagNumber(uid!)
                                : t("محجوز |Reserved ") + bagNumber(uid!)}
                        </span>
                      </div>
                    ))}
                    <div className="shelfLedger">
                      <div>
                        <b>{t("الكيس|Bag")}</b>
                        <b>{t("الرصيد الفعلي|On hand")}</b>
                        <b>{t("بعد الحجز|Free after plan")}</b>
                      </div>
                      {n.sources.map((b) => (
                        <div key={b.uid} className="sourceBalance">
                          <bdi>{bagNumber(b.uid)}</bdi>
                          <span>{g(b.actual)}</span>
                          <b>{g(b.free)}</b>
                        </div>
                      ))}
                    </div>
                    {n.uncovered.length > 0 && (
                      <p className="doseReason">
                        {t(
                          n.sources.filter((b) => b.free > 0).length > 1
                            ? "لا نجمع البقايا. أكبر كمية متاحة في كيس واحد |Separate bags can’t be combined. Largest free portion "
                            : "المتاح في أكبر كيس متوافق بعد الحجز |Largest compatible portion after reservations ",
                        )}
                        <strong>
                          {g(Math.max(0, ...n.sources.map((b) => b.free)))}
                        </strong>
                      </p>
                    )}
                    {n.days.some((d) => d.status === "swap") && (
                      <button
                        className="swapLink"
                        onClick={() => go("/receive?offset=" + offset)}
                      >
                        {t("راجع تغيير الكيس|Review bag swap")}
                      </button>
                    )}
                    {n.uncovered.some((x) => previewDays.has(x.day)) ? (
                      <button
                        className="receiptLink"
                        onClick={() => go("/receive?offset=" + offset)}
                      >
                        {t(
                          "قد يفيدك كيس من الإيصال · راجع الاستلام|A receipt bag may help · Review delivery",
                        )}
                      </button>
                    ) : (
                      n.remaining > 0 &&
                      options.some(
                        (o) =>
                          o.id === n.id &&
                          o.choices.length > 0 &&
                          (whole || o.grind === n.grind),
                      ) && (
                        <button
                          className="under packJump"
                          onClick={() =>
                            document
                              .getElementById(
                                "pack-" + n.id + "-" + (whole ? 0 : n.grind),
                              )
                              ?.focus()
                          }
                        >
                          {t("راجع عبوة تكفي الجرعة|Review a full-dose pack")}
                        </button>
                      )
                    )}
                  </div>
                </details>
              ))}
            </section>
            <section className="packPicker">
              <h2>{t("خيارات الشراء|Pack options")}</h2>
              {reviewFirst ? (
                <div className="receiptFirst">
                  <strong>
                    {t("تحقّق من الإيصال قبل الشراء|Check your receipt first")}
                  </strong>
                  <p>
                    {t(
                      "قد تغطي أكياس الطلب الأخير الجرعات الناقصة عند إضافتها للرف.|Your last order could cover these doses once you stock the bags.",
                    )}
                  </p>
                  <button
                    className="receiptLink"
                    onClick={() => go("/receive?offset=" + offset)}
                  >
                    {t("راجع الاستلام|Review delivery")}
                  </button>
                  <button
                    className="under shopAnyway"
                    onClick={() => allowShop(receiptKey)}
                  >
                    {t("عرض خيارات شراء أخرى|Show purchase options")}
                  </button>
                </div>
              ) : !options.length ? (
                <div className="fullyCovered">
                  <Check />
                  {t("لا تحتاج إلى إضافة عبوات|No extra packs needed")}
                  <button
                    className="under"
                    onClick={() =>
                      go(
                        count("cart")
                          ? "/cart"
                          : swap
                            ? "/receive?offset=" + offset
                            : "/week?offset=" + offset,
                      )
                    }
                  >
                    {t(
                      count("cart")
                        ? "عرض السلة|View cart"
                        : swap
                          ? "راجع البديل|Review swap"
                          : "الجدول|Schedule",
                    )}
                  </button>
                </div>
              ) : (
                <>
                  <div className="packMode">
                    <button aria-pressed={!whole} onClick={() => mode(false)}>
                      {t("حسب الطحنة|By grind")}
                    </button>
                    <button aria-pressed={whole} onClick={() => mode(true)}>
                      {t("حبوب كاملة|Whole beans")}
                    </button>
                  </div>
                  {whole && (
                    <p className="wholeHint">
                      {t(
                        "نجمع عجز الطحنات للمحصول نفسه. تحتاج إلى مطحنة.|One lot covers multiple grinds. A grinder is needed.",
                      )}
                    </p>
                  )}
                  {options.map((p) => (
                    <fieldset key={p.key} tabIndex={-1} id={"pack-" + p.key}>
                      <legend>
                        {t(beans[p.id].name)} · {t(grinds[p.grind])} ·{" "}
                        {g(p.amount)}
                      </legend>
                      {p.choices.length > 0 &&
                        weights.some((w) => !available(p.id, w)) && (
                          <div className="soldWeight">
                            {t("نفد وزن|Sold out")}{" "}
                            {weights
                              .filter((w) => !available(p.id, w))
                              .map(g)
                              .join(" / ")}
                          </div>
                        )}
                      {!p.choices.length ? (
                        <p className="unavailable">
                          {t(
                            "لا توجد عبوات متاحة. لن تُضاف هذه الكمية.|No available packs. This coffee will be skipped.",
                          )}
                        </p>
                      ) : (
                        <div className="weightOptions">
                          {p.choices.map((c) => (
                            <button
                              key={c.weight}
                              aria-pressed={chosen.includes(c)}
                              onClick={() =>
                                pick({ ...picks, [p.key]: c.weight })
                              }
                            >
                              <strong>
                                <bdi>
                                  {c.qty} × {g(c.weight)}
                                </bdi>
                              </strong>
                              <span>{money(c.cost)}</span>
                              <span>
                                {t("فائض|Extra")} {g(c.extra)}
                              </span>
                              {c === p.cheap && (
                                <em>{t("الأقل سعرًا|Lowest price")}</em>
                              )}
                              {c.extra === p.lean.extra && (
                                <em>{t("الأقل فائضًا|Least extra")}</em>
                              )}
                            </button>
                          ))}
                        </div>
                      )}
                    </fieldset>
                  ))}
                  {!!chosen.length && (
                    <button
                      className="btn previewBuy"
                      onClick={() => {
                        show(signature);
                        ref.current?.showModal();
                      }}
                    >
                      <ShoppingBag size={20} />
                      {t("راجع الإضافة|Review addition")} · {money(total)}
                    </button>
                  )}
                </>
              )}
            </section>
          </div>
        </>
      )}
      <dialog
        ref={ref}
        className="supplyReview"
        aria-label={t("مراجعة الإضافة|Review addition")}
        onCancel={(e) => {
          e.preventDefault();
          close();
        }}
      >
        <small>ROAST / CART</small>
        <h2>{t("إضافة للسلة|Add to cart")}</h2>
        {stale ? (
          <p role="alert">
            {t(
              "تغيّر الاحتياج. أغلق المعاينة وراجع القائمة.|Needs changed. Close and review the updated list.",
            )}
          </p>
        ) : (
          <>
            {chosen.map((c) => (
              <div key={c.line.id + "-" + c.line.grind} className="cartPreview">
                <Bag id={c.line.id} weight={c.weight} />
                <div>
                  <strong>{t(beans[c.line.id].name)}</strong>
                  <div>{t(grinds[c.line.grind])}</div>
                  <bdi>
                    {c.qty} × {g(c.weight)}
                  </bdi>
                  <div>
                    {t("فائض|Extra")} {g(c.extra)}
                  </div>
                </div>
                <b>{money(c.cost)}</b>
              </div>
            ))}
            {options.length > chosen.length && (
              <p>
                {t(
                  "استُبعدت المحاصيل غير المتاحة.|Unavailable coffees are excluded.",
                )}
              </p>
            )}
            <p>
              {t(
                "تكلفة الإضافة قبل الشحن. لا يتم إنشاء طلب.|Additional cost before shipping. No order will be placed.",
              )}
            </p>
            {error && (
              <p role="alert">
                {t(
                  "لم تحفظ الإضافة. تحقق من التخزين وأعد المحاولة.|Could not save. Check browser storage and retry.",
                )}
              </p>
            )}
            <button
              className="btn confirmBuy"
              disabled={busy}
              onClick={confirm}
            >
              {t("أكّد الإضافة|Confirm addition")} · {money(total)}
            </button>
          </>
        )}
        <button className="under closeBuy" disabled={busy} onClick={close}>
          {t("رجوع|Back")}
        </button>
      </dialog>
    </div>
  );
}
