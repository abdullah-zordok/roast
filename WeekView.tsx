import { locale } from "./digits";
import { freeStock, undoSwitch } from "./substitute";
import type { SupplyInput } from "./supply";
import type { ApplySwitch } from "./SwitchView";
import type { Reassignment } from "./receiving";
import { useEffect, useState, useRef } from "react";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Plus,
  Play,
  Check,
} from "lucide-react";
import { type Pouch, today, balance, defaultRecipe } from "./shelf";
import { type Favorite } from "./comparison";
import { beans, methods, type Recipe } from "./domain";
import { type Session, cupRecipe } from "./tasting";
import { allowed, maxDose, replaceDays, shift, type Slot } from "./week";
import { ArrowRight, ArrowLeft } from "lucide-react";
import { Bag } from "./Art";
import { windowRows, type Active } from "./receiving";
import "./week.css";
type Props = {
  inputData: SupplyInput;
  lotChange: Reassignment | null;
  apply: ApplySwitch;
  bags: Pouch[];
  slots: Slot[];
  save: (list: Slot[]) => void;
  active: number;
  timer: Active;
  start: (x: Slot) => void;
  resume: () => void;
  go: (s: string) => void;
  favorites: Favorite[];
  session: Session | null;
  t: (s: string) => string;
  en: boolean;
  g: (n: number) => string;
};
export function WeekView({
  inputData,
  lotChange,
  apply,
  bags,
  slots,
  save,
  active,
  timer,
  start,
  resume,
  go,
  favorites,
  session,
  t,
  en,
  g,
}: Props) {
  const [now, clock] = useState(today),
    [offset, setOffset] = useState(() =>
      Math.min(
        52,
        Math.max(
          0,
          Math.trunc(
            Number(new URLSearchParams(location.search).get("offset")) || 0,
          ),
        ),
      ),
    ),
    [focus, inspect] = useState("");
  const [undoError, setUndoError] = useState(false);
  function move(i: number) {
    inspect("");
    setOffset(i);
    history.replaceState(null, "", "/week?offset=" + i);
  }
  const [draft, edit] = useState<Slot | null>(null),
    [dose, input] = useState(""),
    [repeat, copy] = useState<string[]>([]);
  const ref = useRef<HTMLDialogElement>(null);
  const query = new URLSearchParams(location.search).get("source");
  const winner =
    session && session.winner >= 0
      ? bags.find((b) => b.uid === session.cups[session.winner].uid)
      : undefined;
  const recipes: { key: string; name: string; r: Recipe; uid: string }[] = [
    ...(winner && session
      ? [
          {
            key: "winner",
            name: t("مفضّل التذوق|Tasting favorite"),
            r: cupRecipe(session, winner),
            uid: winner.uid,
          },
        ]
      : []),
    ...favorites.map((f) => ({
      ...f,
      uid: bags.find((b) => allowed(b, { ...f.r, dose: 1 }))?.uid ?? "",
    })),
    ...bags.map((b, i) => ({
      key: "bag" + i,
      name: t("وصفة الكيس|Bag recipe") + " #" + (i + 1),
      r: allowed(b, { ...b.recipe, dose: 1 })
        ? b.recipe
        : defaultRecipe(b.recipe.id, b.grind),
      uid: b.uid,
    })),
  ];
  const first = shift(now, offset * 7),
    days = Array.from({ length: 7 }, (_, i) => shift(first, i));
  const date = (day: string, short = false) =>
    new Date(day + "T12:00:00").toLocaleDateString(locale(en), {
      day: "numeric",
      ...(short ? { weekday: "short" } : { month: "short" }),
    });
  const projections = windowRows(slots, bags, now, timer);
  const rows = days.map((day) => projections.find((x) => x.day === day));
  const low = rows.find((x) => x?.state === "short");
  const target =
    bags.find((b) => b.uid === focus) ??
    low?.bag ??
    rows.find((x) => x)?.bag ??
    winner ??
    bags[0];
  const stock = (day: string) =>
    projections.filter((x) => x.uid === target.uid && x.day <= day).at(-1)
      ?.after ?? balance(target);
  const number = (uid: string) =>
    "#" + (bags.findIndex((b) => b.uid === uid) + 1);
  const fixed = (day: string) =>
    day < now ||
    rows.some(
      (x) =>
        x?.day === day &&
        (x.state === "done" || (!!active && x.stamp === active)),
    );
  const option = (source: (typeof recipes)[number], day: string) => ({
    day,
    uid: source.uid,
    r: source.r,
    name: source.name,
    source:
      source.key === "winner"
        ? ("winner" as const)
        : source.key.startsWith("bag")
          ? ("bag" as const)
          : ("favorite" as const),
    stamp: 0,
  });
  function open(day: string, suggest = false) {
    const current = slots.find((x) => x.day === day);
    const seed =
      recipes.find((f) => f.key === query) ??
      recipes.find((f) => f.uid === target.uid) ??
      recipes[0];
    const x = suggest || !current ? option(seed, day) : current;
    edit(x);
    input(String(x.r.dose));
    copy([day]);
  }
  useEffect(() => {
    const check = () => clock(today());
    const id = setInterval(check, 1000);
    window.addEventListener("focus", check);
    return () => {
      clearInterval(id);
      window.removeEventListener("focus", check);
    };
  }, []);
  useEffect(() => {
    if (query && bags.length) {
      const d =
        days.find((x) => !fixed(x) && !slots.some((y) => y.day === x)) ??
        days.find((x) => !fixed(x));
      if (d) open(d, true);
      history.replaceState(null, "", "/week");
    }
  }, []);
  useEffect(() => {
    if (draft) ref.current?.showModal();
  }, [!!draft]);
  const title = (
    <div className="weekHead">
      <div>
        <small>ROAST / 07 DAYS</small>
        <h1>{t("أسبوع التحضير|Brew week")}</h1>
      </div>
      <button className="under" onClick={() => go("/shelf")}>
        {t("رف البن|Bean shelf")}
      </button>
    </div>
  );
  if (!target)
    return (
      <div className="weekly">
        {title}
        <p>
          {t(
            "أضف كيسًا للرف أولًا لتخطيط جرعات الأسبوع.|Add a bag to your shelf to plan the week.",
          )}
        </p>
        <button className="btn" onClick={() => go("/shelf")}>
          {t("افتح الرف|Open shelf")}
        </button>
      </div>
    );
  const bag = bags.find((b) => b.uid === draft?.uid);
  const next = draft && { ...draft, r: { ...draft.r, dose: Number(dose) } };
  const valid = !!(bag && next && allowed(bag, next.r) && !fixed(next.day));
  const proposed = valid
    ? replaceDays(slots, repeat, next, bags, now, active)
    : slots;
  const preview = windowRows(proposed, bags, now, timer);
  const change = preview.find((x) => x.day === draft?.day);
  const issue = preview.find(
    (x) => x.state === "short" && x.day >= first && x.day <= days[6],
  );
  const canUndo =
    lotChange &&
    days.includes(lotChange.after.day) &&
    undoSwitch(inputData, lotChange, now);
  const savedDay = slots.find((x) => x.day === draft?.day);
  const canCompare =
    savedDay &&
    repeat.length === 1 &&
    change?.state === "short" &&
    next?.uid === savedDay.uid &&
    JSON.stringify(next.r) === JSON.stringify(savedDay.r);
  const safeDose =
    change?.state === "short"
      ? Math.min(
          change.before,
          freeStock({ ...inputData, slots: proposed }, now, offset).free.get(
            change.uid,
          ) ?? 0,
        )
      : 0;
  const current = rows.find((x) => x?.day === now);
  const end = stock(days[6]);
  const prev = en ? <ChevronLeft /> : <ChevronRight />,
    forward = en ? <ChevronRight /> : <ChevronLeft />;
  const labels = {
    short: "لا يكفي|Short",
    past: "فات|Missed",
    done: "تم التحضير|Brewed",
    planned: "مخطط|Planned",
  };
  return (
    <div className="weekly">
      {title}
      <div className="weekNav">
        <button
          aria-label={t("الأسبوع السابق|Previous week")}
          disabled={offset <= -52}
          onClick={() => move(offset - 1)}
        >
          {prev}
        </button>
        <strong>
          {date(first)} – {date(days[6])}
        </strong>
        <button
          aria-label={t("الأسبوع التالي|Next week")}
          disabled={offset >= 52}
          onClick={() => move(offset + 1)}
        >
          {forward}
        </button>
        <button className="under" onClick={() => move(0)}>
          {t("اليوم|Today")}
        </button>
      </div>
      {offset >= 0 && (
        <button
          className="openSupply"
          onClick={() => go("/supply?offset=" + offset)}
        >
          {t("قائمة بن الأسبوع|Weekly coffee list")}{" "}
          {en ? <ArrowRight size={18} /> : <ArrowLeft size={18} />}
        </button>
      )}
      {offset >= 0 && low && (
        <button
          className="rescueWeek"
          onClick={() => go("/receive?offset=" + offset)}
        >
          {t("قارن توزيع الأكياس|Compare bag allocations")}
        </button>
      )}
      <div className="reserve">
        <div className="bagHero">
          <Bag id={target.recipe.id} weight={target.weight} />
          <div>
            <label>
              {t("توقّع رصيد الكيس|Bag forecast")}
              <select
                className="inspectStock"
                value={target.uid}
                onChange={(e) => inspect(e.target.value)}
              >
                {bags.map((b) => (
                  <option key={b.uid} value={b.uid}>
                    {number(b.uid)} · {t(beans[b.recipe.id].name)}
                  </option>
                ))}
              </select>
            </label>
            <div className="quantities">
              <span>
                {t("فعلي الآن|Actual now")}
                <strong>{g(balance(target))}</strong>
              </span>
              <span>
                {t("نهاية الفترة|Projected end")}
                <strong>{days[6] < now ? "—" : g(end)}</strong>
              </span>
            </div>
          </div>
        </div>
        <div
          role="group"
          className="forecastChart"
          aria-label={t("المتبقي المتوقع بالجرام|Projected grams remaining")}
        >
          {days.map((day, i) => {
            const row = rows[i],
              missing = row?.uid === target.uid && row.state === "short";
            return (
              <div
                role="img"
                aria-label={
                  date(day) +
                  " · " +
                  (day < now ? "—" : g(stock(day))) +
                  (missing ? " · " + t(labels.short) : "")
                }
                key={day}
                className={missing ? "missing" : ""}
              >
                <b>{day < now ? "—" : stock(day)}</b>
                <div>
                  <i
                    style={{
                      height:
                        (day < now
                          ? 0
                          : (stock(day) * 100) / Math.max(balance(target), 1)) +
                        "%",
                    }}
                  />
                </div>
                <span>{new Date(day + "T12:00:00").getDate()}</span>
              </div>
            );
          })}
        </div>
      </div>
      {lotChange && canUndo && (
        <div className="undoLot">
          <strong>
            {date(lotChange.after.day)} · {t(beans[lotChange.before.r.id].name)}{" "}
            {en ? "→" : "←"} {t(beans[lotChange.after.r.id].name)}
          </strong>
          <button
            className="undoSwitch"
            onClick={async () => {
              try {
                setUndoError(!(await apply(lotChange, now, offset, true)));
              } catch {
                setUndoError(true);
              }
            }}
          >
            {t("تراجع عن التبديل|Undo switch")}
          </button>
          {undoError && (
            <span role="alert">
              {t("تعذّر التراجع. راجع الخطة.|Undo failed. Check the plan.")}
            </span>
          )}
        </div>
      )}
      <div className="planNotice">
        <span>
          {t(
            "الأرقام المتوقعة بالجرام. لا يُخصم البن إلا باكتمال التحضير.|Forecast in grams. Only a completed brew uses beans.",
          )}
        </span>
        {low && (
          <button className="resolve" onClick={() => open(low.day)}>
            {t("أول نقص|First shortage")} · {date(low.day)} · {number(low.uid)}{" "}
            · {t("راجع|Review")}
          </button>
        )}
      </div>
      <div className="days">
        {days.map((day, i) => {
          const x = rows[i],
            locked = fixed(day);
          return (
            <button
              className={
                "day " + (day === now ? "present " : "") + (x?.state ?? "free")
              }
              key={day}
              disabled={locked}
              onClick={() => open(day)}
            >
              <span>{day === now ? t("اليوم|Today") : date(day, true)}</span>
              {x ? (
                <>
                  <strong>{t(beans[x.r.id].name)}</strong>
                  <bdi>
                    {number(x.uid)} · {g(x.r.dose)}
                  </bdi>
                  <em>
                    {x.state === "done" ? <Check size={16} /> : null}
                    {active && x.stamp === active
                      ? t("قيد التحضير|Brewing")
                      : t(labels[x.state])}
                  </em>
                </>
              ) : (
                <>
                  <Plus />
                  <em>{t("يوم فارغ|Open day")}</em>
                </>
              )}
            </button>
          );
        })}
      </div>
      <div className="weekActions">
        {active ? (
          <button className="btn resumeWeek" onClick={resume}>
            {t("عد للمؤقت الجاري|Return to active timer")}
          </button>
        ) : current?.state === "planned" ? (
          <button className="btn runDay" onClick={() => start(current)}>
            <Play size={18} />
            {t("حضّر اليوم|Brew today")} · {g(current.r.dose)}
          </button>
        ) : current?.state === "done" ? (
          <button onClick={() => go("/journal")}>
            {t("تم التحضير · الدفتر|Brew logged · Journal")}
          </button>
        ) : !offset && !current ? (
          <button className="btn createDay" onClick={() => open(now)}>
            <CalendarDays size={19} />
            {t("خطّط لليوم|Plan today")}
          </button>
        ) : null}
        <span>
          {t("اختر يومًا لتعديله أو تكراره.|Select a day to edit or repeat it.")}
        </span>
      </div>
      {draft && next && (
        <dialog
          ref={ref}
          className="dayEditor"
          aria-label={t("خطة اليوم|Day plan")}
          onCancel={() => edit(null)}
        >
          <div className="weekHead">
            <h2>
              {new Date(draft.day + "T12:00:00").toLocaleDateString(
                locale(en),
                { weekday: "long", day: "numeric", month: "long" },
              )}
            </h2>
            <button className="under" onClick={() => edit(null)}>
              {t("إغلاق|Close")}
            </button>
          </div>
          <label>
            {t("الوصفة|Recipe")}
            <select
              className="slotRecipe"
              value=""
              onChange={(e) => {
                const source = recipes.find((f) => f.key === e.target.value)!;
                edit(option(source, draft.day));
                input(String(source.r.dose));
              }}
            >
              <option disabled value="">
                {draft.source === "bag"
                  ? t(beans[draft.r.id].name)
                  : draft.source === "winner"
                    ? t("مفضّل التذوق|Tasting favorite")
                    : draft.name}{" "}
                · {t(methods[draft.r.tool])} · 1:{draft.r.ratio}
              </option>
              {recipes.map((f) => (
                <option key={f.key} value={f.key}>
                  {f.name} · {t(beans[f.r.id].name)} · {t(methods[f.r.tool])}
                </option>
              ))}
            </select>
          </label>
          <div className="dayInputs">
            <label>
              {t("الكيس والرصيد الفعلي|Bag and actual stock")}
              <select
                className="slotBag"
                value={draft.uid}
                onChange={(e) => edit({ ...draft, uid: e.target.value })}
              >
                <option value="" disabled>
                  {t("لا يوجد كيس متوافق|No compatible bag")}
                </option>
                {bags
                  .filter((b) => allowed(b, { ...draft.r, dose: 1 }))
                  .map((b) => (
                    <option key={b.uid} value={b.uid}>
                      {number(b.uid)} · {t(beans[b.recipe.id].name)} ·{" "}
                      {g(balance(b))}
                    </option>
                  ))}
              </select>
            </label>
            <label>
              {t("الجرعة (غ)|Dose (g)")}
              <input
                type="number"
                className="dayDose"
                value={dose}
                min={1}
                max={maxDose(draft.r.tool)}
                onChange={(e) => input(e.target.value)}
              />
            </label>
          </div>
          <fieldset>
            <legend>
              {t("كرّر على الأيام المحددة|Repeat on selected days")}
            </legend>
            <div className="repeatDays">
              {days.map((day) => (
                <button
                  key={day}
                  aria-label={date(day, true)}
                  disabled={fixed(day) || day === draft.day}
                  aria-pressed={repeat.includes(day)}
                  onClick={() =>
                    copy(
                      repeat.includes(day)
                        ? repeat.filter((d) => d !== day)
                        : [...repeat, day],
                    )
                  }
                >
                  {new Date(day + "T12:00:00").getDate()}
                </button>
              ))}
            </div>
          </fieldset>
          {repeat.some((d) =>
            slots.some((x) => x.day === d && draft.day !== d),
          ) && (
            <p role="alert">
              {t(
                "ستُستبدل خطط الأيام المحددة عند الحفظ.|Saving replaces plans on selected days.",
              )}
            </p>
          )}
          {!valid ? (
            <p role="alert">
              {!bag
                ? t(
                    "اختر وصفة لها كيس يطابق المحصول والطحنة.|Select a recipe with matching coffee and grind.",
                  )
                : fixed(draft.day)
                  ? t(
                      "تغيّر اليوم. أعد فتح الخطة.|Date changed. Reopen the plan.",
                    )
                  : t("أدخل جرعة صحيحة بين 1 و |Enter whole grams from 1 to ") +
                    maxDose(draft.r.tool)}
            </p>
          ) : (
            change && (
              <div className="dayPreview" role="status">
                <strong>
                  {t("معاينة اليوم|Day preview")} ·{" "}
                  {g(next.r.dose * next.r.ratio)} {t("ماء|water")}
                </strong>
                <p>
                  {t("قبل|Before")} {g(change.before)} · {t("بعد|After")}{" "}
                  {g(change.after)}
                </p>
                {issue && (
                  <b>
                    {t("أول نقص|First shortage")} · {date(issue.day)} ·{" "}
                    {number(issue.uid)} · {t("نقص|Missing")}{" "}
                    {g(issue.r.dose - issue.before)}
                  </b>
                )}
                {change.state === "short" && (
                  <p>
                    {t(
                      "لن تُحجز جرعة هذا اليوم.|This day’s dose will be skipped.",
                    )}
                  </p>
                )}
                {change.state === "short" && (
                  <div className="row">
                    {safeDose > 0 && (
                      <button
                        className="lessDose"
                        onClick={() => input(String(safeDose))}
                      >
                        {t("جرّب|Try")} {g(safeDose)}
                      </button>
                    )}
                    {canCompare && (
                      <button
                        className="compareLots"
                        onClick={() =>
                          go(
                            "/substitute?day=" +
                              savedDay.day +
                              "&offset=" +
                              offset,
                          )
                        }
                      >
                        {t("قارن محاصيل الرف|Compare shelf coffees")}
                      </button>
                    )}
                    {change.alternate ? (
                      <button
                        className="swapBag"
                        onClick={() =>
                          edit({ ...draft, uid: change.alternate!.uid })
                        }
                      >
                        {t("عاين الكيس|Preview bag")}{" "}
                        {number(change.alternate.uid)}
                      </button>
                    ) : !canCompare ? (
                      <span>
                        {t(
                          "احفظ اليوم ثم افتحه لمقارنة المحاصيل.|Save and reopen the day to compare coffees.",
                        )}
                      </span>
                    ) : null}
                  </div>
                )}
              </div>
            )
          )}
          <div className="row">
            <button
              className="btn saveDay"
              disabled={!valid}
              onClick={() => {
                save(proposed);
                inspect(draft.uid);
                edit(null);
              }}
            >
              {t("احفظ الخطة|Save plan")} ({repeat.length})
            </button>
            {slots.some((x) => x.day === draft.day) && (
              <button
                className="under clearDay"
                onClick={() => {
                  save(
                    replaceDays(slots, [draft.day], null, bags, now, active),
                  );
                  edit(null);
                }}
              >
                {t("ألغِ هذا اليوم|Clear this day")}
              </button>
            )}
          </div>
        </dialog>
      )}
    </div>
  );
}
