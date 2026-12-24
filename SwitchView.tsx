import { locale } from "./digits";
import { useState, useEffect, useRef } from "react";
import { beans, grinds, roasts, methods, flavors, defaults } from "./domain";
import { Bag } from "./Art";
import { balance, today } from "./shelf";
import type { SupplyInput } from "./supply";
import { replacements, previewSwitch } from "./substitute";
import type { Reassignment } from "./receiving";
import "./week.css";
import "./switch.css";
export type ApplySwitch = (
  record: Reassignment,
  now: string,
  offset: number,
  undo: boolean,
) => Promise<boolean>;
type Props = {
  input: SupplyInput;
  apply: ApplySwitch;
  t: (s: string) => string;
  g: (n: number) => string;
  go: (path: string) => void;
  en: boolean;
};
export function SwitchView({ input, apply, t, g, go, en }: Props) {
  const params = new URLSearchParams(location.search);
  const day = params.get("day") ?? "",
    offset = Math.min(
      52,
      Math.max(0, Math.trunc(Number(params.get("offset")) || 0)),
    );
  const [now, clock] = useState(today);
  const [uid, pick] = useState(params.get("bag") ?? "");
  const [snapshot, remember] = useState("");
  const [busy, wait] = useState(false),
    [error, fail] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const id = setInterval(() => clock(today()), 1000);
    return () => clearInterval(id);
  }, []);
  const list = replacements(input, now, offset, day);
  const back = () => go("/week?offset=" + offset);
  if (!list)
    return (
      <div className="lotSwitch">
        <h2>{t("اليوم غير متاح للتبديل|Day unavailable for a switch")}</h2>
        <button onClick={back}>{t("أسبوع التحضير|Brew week")}</button>
      </div>
    );
  const { before, available, blocked } = list;
  const x = available.find((c) => c.bag.uid === uid) ?? available[0];
  const preview = x && previewSwitch(input, now, offset, day, x.bag.uid);
  const { r } = before;
  const stamp = JSON.stringify([now, preview, input.bags, input.active]);
  const shortDate = (d: string) =>
    new Date(d + "T12:00:00").toLocaleDateString(locale(en), {
      month: "short",
      day: "numeric",
    });
  const date = new Date(day + "T12:00:00").toLocaleDateString(
    locale(en),
    { weekday: "long", month: "short", day: "numeric" },
  );
  const num = (uid: string) =>
    "\u2066#" + (input.bags.findIndex((b) => b.uid === uid) + 1) + "\u2069";
  function card(id: number, label: string) {
    const bean = beans[id];
    return (
      <article className="lotCard">
        <div className="lotArt">
          <Bag id={id} />
        </div>
        <div>
          <small>{label}</small>
          <h2>{t(bean.name)}</h2>
          <p>{t(bean.notes)}</p>
          <b>
            {t("تحميص|Roast")} · {t(roasts[bean.roast])}
          </b>
          <b>
            {t("حموضة|Acidity")} ·{" "}
            {t(bean.acid ? "بارزة|Bright" : "هادئة|Mellow")}
          </b>
        </div>
      </article>
    );
  }
  async function confirm() {
    if (!preview || snapshot !== stamp || busy) return;
    wait(true);
    try {
      if (await apply(preview.record, now, offset, false)) back();
      else fail(true);
    } catch {
      fail(true);
    } finally {
      wait(false);
    }
  }
  return (
    <div className="lotSwitch">
      <div className="weekHead">
        <div>
          <small>ROAST / {date}</small>
          <h1>{t("بدّل المحصول|Switch coffee")}</h1>
        </div>
        <button className="under leaveSwap" onClick={back}>
          {t("أسبوع التحضير|Brew week")}
        </button>
      </div>
      <div className="recipeBand">
        <strong>{t(methods[r.tool])}</strong>
        <b>{g(r.dose)}</b>
        <bdi dir="ltr">1:{r.ratio}</bdi>
        <span>
          {t("ماء|Water")} · {g(r.dose * r.ratio)}
        </span>
        <details>
          <summary>{t("جدول الصبّات|Pour schedule")}</summary>
          <div dir="ltr">
            {(r.schedule ?? defaults[r.tool]).map((n, i, a) =>
              i % 2 ? null : (
                <b key={i}>
                  {n}s · {a[i + 1] ? a[i + 1] + "%" : t("نهاية|End")}
                </b>
              ),
            )}
          </div>
        </details>
      </div>
      {x && preview ? (
        <>
          <label className="swapPick">
            {t("اختر كيسًا من الرف|Choose a shelf bag")}
            <select
              className="otherCoffee"
              value={x.bag.uid}
              onChange={(e) => {
                pick(e.target.value);
                params.set("bag", e.target.value);
                history.replaceState(null, "", "/substitute?" + params);
              }}
            >
              {available.map((c) => (
                <option value={c.bag.uid} key={c.bag.uid}>
                  {num(c.bag.uid)} · {t(c.bean.name)} · {g(c.grams)}{" "}
                  {t("متاح|free")}
                </option>
              ))}
            </select>
          </label>
          <div className="lotPair">
            {card(r.id, t("الأصلي|Original") + " " + num(before.uid))}
            {card(
              x.bag.recipe.id,
              t("البديل|Alternative") + " " + num(x.bag.uid),
            )}
          </div>
          <div className="swapFacts" aria-live="polite">
            <div>
              <strong>{t("ترتيب حسب التشابه|Ranked by similarity")}</strong>
              <p>
                {x.shared.length
                  ? t("نكهات مشتركة|Shared flavors") +
                    " · " +
                    x.shared.map((i) => t(flavors[i])).join(en ? ", " : "، ")
                  : t("نكهات مختلفة|Different flavor families")}
              </p>
              <p>
                {t(
                  "نرتّب بعدد النكهات المشتركة، ثم تطابق التحميص والحموضة، ثم توصية الأداة.|Shared flavors first, then matching roast, acidity and tool recommendation.",
                )}
              </p>
            </div>
            <div>
              <strong>
                {t("الطحنة|Grind")} · {t(grinds[x.bag.grind])}
              </strong>
              <p>
                {t(
                  x.bag.grind
                    ? "طحنة متوافقة|Compatible grind"
                    : "اطحن الحبوب حسب الأداة|Grind the beans for your brewer",
                )}
              </p>
              <p>
                {t(
                  x.recommended
                    ? "الأداة موصى بها لهذا المحصول|Recommended brewer for this coffee"
                    : "الأداة خارج توصيات المحصول، ويمكن استخدامها|Brewer works but is outside the suggested methods",
                )}
              </p>
            </div>
            <div className="swapNumbers">
              <div>
                {t("المتاح بعد الحجوزات|Free after holds")}
                <b>
                  {g(preview.free)} {en ? "→" : "←"} {g(preview.left)}
                </b>
              </div>
              <div>
                {t("عجز قائمة الأسبوع|Weekly list shortage")}
                <b>
                  {g(preview.was)} {en ? "→" : "←"} {g(preview.next)}
                </b>
              </div>
            </div>
          </div>
        </>
      ) : (
        <p className="noOther" role="status">
          {t(
            "لا يوجد كيس من محصول آخر يكفي الجرعة. راجع الجرعة أو أضف كيسًا إلى الرف.|No other coffee covers this dose. Check the dose or stock another bag.",
          )}
        </p>
      )}
      <div className="swapFoot">
        <span>
          {t(
            "ليوم واحد فقط. لا خصم حتى يكتمل التحضير.|One day only. Stock changes when brewing finishes.",
          )}
        </span>
        {preview ? (
          <button
            className="btn checkSwitch"
            onClick={() => {
              fail(false);
              remember(stamp);
              dialog.current?.showModal();
            }}
          >
            {t("راجع التبديل|Review switch")}
          </button>
        ) : (
          <button onClick={() => go("/shelf")}>
            {t("افتح الرف|Open shelf")}
          </button>
        )}
      </div>
      {!!blocked.length && (
        <details className="excluded">
          <summary>
            {t("لماذا استُبعدت أكياس؟|Why were bags excluded?")} (
            {blocked.length})
          </summary>
          {blocked.map((c) => (
            <div key={c.bag.uid} data-reason={c.blocked}>
              <b>
                {num(c.bag.uid)} · {t(c.bean.name)}
              </b>
              <span>
                {t(
                  c.blocked === "grind"
                    ? "طحنة غير متوافقة|Wrong grind"
                    : c.blocked === "held"
                      ? "محجوز|Reserved"
                      : "لا يكفي|Too little",
                )}{" "}
                ·{" "}
                {c.blocked === "grind"
                  ? t(grinds[c.bag.grind])
                  : t("متاح |Free ") +
                    g(c.grams) +
                    t(" من | of ") +
                    g(balance(c.bag))}
              </span>
              {c.blocked === "held" && c.holds.length > 0 && (
                <button
                  className="under showHold"
                  onClick={() =>
                    go(
                      "/week?offset=" +
                        Math.floor(
                          (Date.parse(c.holds[0]) - Date.parse(now)) /
                            604800000,
                        ),
                    )
                  }
                >
                  {t("راجع حجز |See hold · ")}
                  {shortDate(c.holds[0])}
                </button>
              )}
            </div>
          ))}
        </details>
      )}
      <dialog
        ref={dialog}
        className="switchDialog"
        aria-label={t("تأكيد التبديل|Confirm switch")}
      >
        <h2>{date}</h2>
        {snapshot !== stamp || error ? (
          <p role="alert">
            {t(
              "تعذّر اعتماد المعاينة. أعد فتح الأسبوع للتحقق من الرصيد.|Could not apply this preview. Reopen the week to check stock.",
            )}
          </p>
        ) : (
          <>
            <strong>
              {t(beans[r.id].name)} {en ? "→" : "←"} {t(x.bean.name)} ·{" "}
              {num(x.bag.uid)}
            </strong>
            <p>
              {t(
                "تبقى الأداة والجرعة والنسبة والصبّات كما هي. لا تتغير المفضلة أو جلسة التذوق.|Brewer, dose, ratio and pours stay the same. Favorites and tasting stay unchanged.",
              )}
            </p>
            <button
              className="btn applySwitch"
              disabled={busy}
              onClick={confirm}
            >
              {t("أكّد لهذا اليوم|Confirm for this day")}
            </button>
          </>
        )}
        <button
          className="under"
          disabled={busy}
          onClick={() => dialog.current?.close()}
        >
          {t("إلغاء|Cancel")}
        </button>
      </dialog>
    </div>
  );
}
