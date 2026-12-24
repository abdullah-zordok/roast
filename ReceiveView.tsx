import { locale } from "./digits";
import { useState, useRef, useEffect } from "react";
import {
  CalendarCheck,
  ChevronLeft,
  ChevronRight,
  Check,
  Undo2,
  ArrowRight,
  ArrowLeft,
} from "lucide-react";
import { beans, grinds } from "./domain";
import { type Pouch, today, balance } from "./shelf";
import { type Slot, shift, allowed } from "./week";
import { Bag } from "./Art";
import {
  review,
  restoreAssignments,
  receive,
  type Reassignment,
  type Active,
  type Unit,
  type Pin,
} from "./receiving";
import "./receive.css";
type Props = {
  items: Unit[];
  bags: Pouch[];
  slots: Slot[];
  active: Active;
  historyLog: Reassignment[];
  t: (s: string) => string;
  en: boolean;
  g: (n: number) => string;
  go: (s: string) => void;
  commit: (
    b: Pouch[],
    s: Slot[],
    h: Reassignment[],
    day: string,
  ) => Promise<boolean>;
};
export function ReceiveView({
  items,
  bags,
  slots,
  active,
  historyLog,
  t,
  en,
  g,
  go,
  commit,
}: Props) {
  const [now, clock] = useState(today);
  const [offset, move] = useState(() =>
    Math.min(
      52,
      Math.max(
        0,
        Math.trunc(
          Number(new URLSearchParams(location.search).get("offset")) || 0,
        ),
      ),
    ),
  );
  const [maximize, mode] = useState(() => {
    try {
      return sessionStorage.getItem("roast.max") === "yes";
    } catch {
      return false;
    }
  });
  const [pins, setPins] = useState<Pin[]>(() => {
    try {
      const raw = JSON.parse(sessionStorage.getItem("roast.pins") || "[]");
      return Array.isArray(raw)
        ? raw.filter(
            (p) =>
              typeof p?.uid === "string" &&
              typeof p.day === "string" &&
              p.day >= today(),
          )
        : [];
    } catch {
      return [];
    }
  });
  useEffect(() => {
    try {
      sessionStorage.setItem("roast.max", maximize ? "yes" : "no");
      sessionStorage.setItem("roast.pins", JSON.stringify(pins));
    } catch {
      notify(
        "تعذّر حفظ تفضيلات التوزيع|Allocation preferences could not be saved",
      );
    }
  }, [pins, maximize]);
  const [chosen, pick] = useState<string[] | null>(null),
    [skip, exclude] = useState<string[]>([]);
  const [message, notify] = useState(""),
    [busy, wait] = useState(false),
    [snapshot, remember] = useState("");
  const ref = useRef<HTMLDialogElement>(null),
    guard = useRef(false);
  useEffect(() => {
    const update = () => clock(today());
    const id = setInterval(update, 1000);
    window.addEventListener("focus", update);
    return () => {
      clearInterval(id);
      window.removeEventListener("focus", update);
    };
  }, []);
  const first = shift(now, offset * 7),
    last = shift(first, 6);
  const date = (day: string) =>
    new Date(day + "T12:00:00").toLocaleDateString(locale(en), {
      day: "numeric",
      month: "short",
    });
  const onShelf = (item: Unit) => bags.find((b) => b.source === item.source);
  const original = review(slots, bags, now, offset, active);
  const matches = (u: Unit) =>
    original.shortages.some(
      (x) => x.r.id === u.r.id && (!u.grind || x.r.tool + 1 === u.grind),
    );
  const pending = items.filter((u) => !onShelf(u));
  const selected = pending
    .filter((u) => (chosen ? chosen.includes(u.source) : matches(u)))
    .map((u) => u.source);
  const staged = receive(bags, items, selected, now);
  const preview = review(
    slots,
    staged,
    now,
    offset,
    active,
    skip,
    pins,
    maximize,
  );
  const { shortages, changes, week, jump } = preview;
  const { chronological, maximum, available, remaining, invalid } = preview;
  const difference = (list: Reassignment[], other: Reassignment[]) =>
    list
      .filter((c) => !other.some((d) => d.before.day === c.before.day))
      .map((c) => date(c.before.day))
      .join(en ? ", " : "، ");
  const gained = difference(maximum, chronological),
    lost = difference(chronological, maximum);
  const undo = restoreAssignments(slots, bags, historyLog, now, active);
  const signature = JSON.stringify([now, active.stamp, changes, slots, bags]);
  const stale = !!snapshot && snapshot !== signature;
  const label = (b: Pouch) => {
    const index = items.findIndex((x) => x.source === b.source);
    return index >= 0
      ? t("الإيصال |Receipt ") + (index + 1)
      : t("الرف |Shelf ") + (bags.findIndex((x) => x.uid === b.uid) + 1);
  };
  const destination = (x: Reassignment) =>
    staged.find((b) => b.uid === x.after.uid)!;
  function navigate(n: number) {
    pick(null);
    exclude([]);
    move(n);
    notify("");
    history.replaceState(null, "", "/receive?offset=" + n);
  }
  async function save(kind: "import" | "apply" | "undo") {
    if (
      guard.current ||
      today() !== now ||
      stale ||
      (kind === "apply" &&
        (invalid.length || selected.length || !changes.length)) ||
      (kind === "undo" && !undo.count)
    )
      return;
    guard.current = true;
    wait(true);
    try {
      const ok = await commit(
        kind === "import" ? staged : bags,
        kind === "apply"
          ? preview.updated
          : kind === "undo"
            ? undo.updated
            : slots,
        kind === "apply" ? changes : kind === "undo" ? [] : historyLog,
        now,
      );
      if (!ok) throw Error();
      if (kind === "import") pick([]);
      if (kind === "apply")
        setPins(
          pins.filter((p) => !changes.some((c) => c.after.day === p.day)),
        );
      exclude([]);
      notify(
        kind === "import"
          ? "أضيفت الأكياس. راجع الإسناد قبل اعتماده.|Bags stocked. Review the assignments before applying."
          : kind === "apply"
            ? "تم تحديث الجدول دون خصم البن.|Schedule updated. No beans deducted."
            : "أُعيد الإسناد السابق. بقيت الأكياس على الرف.|Assignments restored. Bags remain on the shelf.",
      );
    } catch {
      notify(
        "تعذّر الحفظ. راجع البيانات وأعد المحاولة.|Couldn’t save. Check your data and try again.",
      );
    } finally {
      ref.current?.close();
      remember("");
      wait(false);
      guard.current = false;
    }
  }
  const covered = week.length - shortages.length;
  const arrow = en ? <ArrowRight size={16} /> : <ArrowLeft size={16} />;
  return (
    <div className="receive">
      <div className="receiveHeading">
        <div>
          <small>ROAST / 07 DAYS</small>
          <h1>{t("تغطية الأسبوع|Week coverage")}</h1>
        </div>
        <button
          className="under toSupply"
          onClick={() => go("/supply?offset=" + offset)}
        >
          {t("قائمة بن الأسبوع|Weekly coffee list")}
        </button>
      </div>
      <div className="receiveNav">
        <button
          disabled={!offset}
          aria-label={t("السابق|Previous")}
          onClick={() => navigate(offset - 1)}
        >
          {en ? <ChevronLeft /> : <ChevronRight />}
        </button>
        <strong>
          {date(first)} – {date(last)}
        </strong>
        <button
          disabled={offset >= 52}
          aria-label={t("التالي|Next")}
          onClick={() => navigate(offset + 1)}
        >
          {en ? <ChevronRight /> : <ChevronLeft />}
        </button>
        {jump !== null && jump <= 52 && (
          <button className="jumpGap" onClick={() => navigate(jump)}>
            {t("النقص التالي|Next shortage")} · {date(preview.nextDay!)}
          </button>
        )}
      </div>
      {shortages.length > 0 && (
        <div
          className="strategy"
          role="group"
          aria-label={t("توزيع الأكياس|Bag allocation")}
        >
          {[false, true].map((best) => (
            <button
              key={String(best)}
              className={best ? "maximize" : "earliest"}
              aria-pressed={maximize === best}
              onClick={() => {
                mode(best);
                notify("");
              }}
            >
              {t(best ? "أكبر تغطية|Most brews" : "حسب التاريخ|Earliest first")}{" "}
              <b dir="ltr">
                {covered + (best ? maximum : chronological).length}/
                {week.length}
              </b>
            </button>
          ))}
        </div>
      )}
      <div className="impact">
        <div>
          <b>{t("أيام مغطاة|Days covered")}</b>
          <div className="impactCount" dir="ltr">
            {covered} <ArrowRight /> <strong>{covered + changes.length}</strong>{" "}
            / {week.length}
          </div>
          <span>{t("بعد اعتماد الإسناد|After approval")}</span>
        </div>
        <div className="impactDays">
          {Array.from({ length: 7 }, (_, i) => {
            const day = shift(first, i),
              x = week.find((x) => x.day === day),
              proposed = changes.some((c) => c.before.day === day);
            const status = !x
              ? "empty"
              : active.stamp && x.stamp === active.stamp
                ? "active"
                : x.state === "done"
                  ? "done"
                  : proposed
                    ? "proposed"
                    : x.state === "short"
                      ? "short"
                      : "planned";
            const names = {
              empty: "فارغ|Open",
              active: "جارٍ|Active",
              done: "مكتمل|Done",
              proposed: "مقترح|Swap",
              short: "ناقص|Short",
              planned: "مغطّى|Ready",
            };
            return (
              <div key={day} className={"impactDay " + status}>
                <b>{new Date(day + "T12:00:00").getDate()}</b>
                <span>{t(names[status])}</span>
              </div>
            );
          })}
        </div>
      </div>
      {gained && (
        <div className="trade" aria-live="polite">
          <strong>
            {t(
              "أكبر تغطية مقارنة بالترتيب الزمني|Most brews vs earliest first",
            )}
          </strong>
          <span>
            {t("أيام إضافية · |Gained · ")}
            {gained}
          </span>
          {lost && (
            <span>
              {t("أيام تفقد التغطية · |Lost · ")}
              {lost}
            </span>
          )}
        </div>
      )}
      <div className="reviewInfo">
        <span role="status">
          {message
            ? t(message)
            : t(
                "المعاينة لا تغيّر الرف أو الجدول.|Preview only. Shelf and schedule are unchanged.",
              )}
        </span>
        {historyLog.length > 0 && (
          <button
            className="undoAssignments"
            disabled={busy || !undo.count}
            onClick={() => save("undo")}
          >
            <Undo2 size={18} />
            {undo.count
              ? t("تراجع عن الإسناد|Undo assignments") + " (" + undo.count + ")"
              : t("التراجع غير متاح|Undo unavailable")}
          </button>
        )}
      </div>
      <div className="receiveGrid">
        <section>
          {shortages.length > 0 && (
            <div className="reserveList">
              <h2>{t("الرصيد المتوقع|Projected balance")}</h2>
              <p>
                {t(
                  "المتاح بعد حجز الجرعات المجدولة، ثم المتبقي بعد التوزيع المقترح.|Free after scheduled doses, then left after the proposed swaps.",
                )}
              </p>
              {staged
                .filter((b) => shortages.some((x) => x.r.id === b.recipe.id))
                .map((b) => {
                  const fits = shortages.some((x) => allowed(b, x.r));
                  const start = Math.max(0, available.get(b.uid)!),
                    end = Math.max(0, remaining.get(b.uid)!);
                  return (
                    <div
                      key={b.uid}
                      className={"projection" + (start > end ? " used" : "")}
                    >
                      <Bag id={b.recipe.id} weight={b.weight} />
                      <div>
                        <strong>
                          {label(b)} · {t(beans[b.recipe.id].name)}
                        </strong>
                        <div>
                          {t(grinds[b.grind])}
                          {!fits && " · " + t("طحنة مختلفة|Different grind")}
                        </div>
                      </div>
                      <b>
                        {g(start)} {arrow} {g(end)}
                      </b>
                    </div>
                  );
                })}
            </div>
          )}
          {(items.length > 0 || !shortages.length) && (
            <>
              <div className="receiveTools">
                <h2>{t("أكياس الإيصال|Receipt bags")}</h2>
                {pending.some(matches) && (
                  <button
                    className="under shelfOnly"
                    disabled={busy}
                    onClick={() => {
                      notify("");
                      exclude([]);
                      pick(selected.length ? [] : null);
                    }}
                  >
                    {t(
                      selected.length
                        ? "الرف فقط|Shelf only"
                        : "اختر المتوافق|Select matches",
                    )}
                  </button>
                )}
              </div>
              {!items.length && (
                <p>
                  {t(
                    "لا توجد أكياس في آخر إيصال. يمكنك مراجعة أكياس الرف أدناه.|No coffee in the latest receipt. Review existing shelf bags here.",
                  )}
                </p>
              )}
              {items.map((u, i) => {
                const b = onShelf(u),
                  on = selected.includes(u.source);
                const status = b
                  ? "على الرف|On shelf"
                  : matches(u)
                    ? "متوافق|Matches"
                    : shortages.some((x) => x.r.id === u.r.id)
                      ? "طحنة مختلفة|Different grind"
                      : "خارج النقص|Not needed";
                return (
                  <label
                    key={u.source}
                    className={"unit " + (on ? "picked" : "")}
                  >
                    <input
                      type="checkbox"
                      disabled={!!b || busy}
                      checked={!!b || on}
                      onChange={() => {
                        notify("");
                        pick(
                          on
                            ? selected.filter((x) => x !== u.source)
                            : [...selected, u.source],
                        );
                      }}
                    />
                    <Bag id={u.r.id} weight={u.weight} />
                    <span>
                      <strong>
                        {i + 1} · {t(beans[u.r.id].name)}
                      </strong>
                      <span>
                        {t(grinds[u.grind])} · {g(b ? balance(b) : u.weight)}
                      </span>
                    </span>
                    <b>{t(status)}</b>
                  </label>
                );
              })}
              {pending.length > 0 && (
                <>
                  <p>
                    {t(
                      "حدّد ما استلمته فقط. تُضاف العبوات بكامل وزنها بتاريخ اليوم.|Select only bags received. Imported at full weight with today’s date.",
                    )}
                  </p>
                  <button
                    className="btn importUnits"
                    disabled={busy || !selected.length}
                    onClick={() => save("import")}
                  >
                    {t("أضف المحدد للرف|Stock selected bags")} (
                    {selected.length})
                  </button>
                </>
              )}
              {items.length > 0 && (
                <button
                  className="under originalReceipt"
                  onClick={() => go("/receipt")}
                >
                  {t("الإيصال والإضافة الفردية|Receipt and individual entry")}
                </button>
              )}
            </>
          )}
        </section>
        <section>
          <h2>{t("الأيام الناقصة|Short days")}</h2>
          {!shortages.length ? (
            <div className="noGaps">
              <CalendarCheck size={36} />
              <strong>
                {week.length
                  ? t("كل أيام الخطة مغطاة|All planned days are covered")
                  : t("لا تحضيرات مجدولة|No brews scheduled")}
              </strong>
            </div>
          ) : (
            shortages.map((x) => {
              const change = changes.find((c) => c.before.day === x.day);
              const pinned = pins.some((p) => p.day === x.day);
              const omitted = skip.includes(x.day);
              return (
                <div className="moveRow" key={x.day}>
                  <div>
                    <strong>
                      {date(x.day)} · {t(beans[x.r.id].name)}
                    </strong>
                    <b>{g(x.r.dose)}</b>
                  </div>
                  <div>
                    <span>
                      {label(x.bag)} · {g(x.before)}
                    </span>
                    {arrow}
                    {change ? (
                      <b>{label(destination(change))}</b>
                    ) : (
                      <span>
                        {t(
                          omitted
                            ? "مستبعد|Skipped"
                            : pinned
                              ? "التثبيت غير متاح|Pin unavailable"
                              : chronological.some(
                                    (c) => c.before.day === x.day,
                                  ) ||
                                  maximum.some((c) => c.before.day === x.day)
                                ? "مغطى بالخيار الآخر|Other mode covers it"
                                : "الكمية غير كافية|No single bag fits",
                        )}
                      </span>
                    )}
                  </div>
                  <span className="dayActions">
                    {(change || pinned) && (
                      <button
                        className="pinDay"
                        aria-pressed={pinned}
                        aria-label={
                          date(x.day) + " · " + t("تثبيت الكيس|Pin bag")
                        }
                        onClick={() => {
                          notify("");
                          setPins(
                            pinned
                              ? pins.filter((p) => p.day !== x.day)
                              : [
                                  ...pins,
                                  { day: x.day, uid: change!.after.uid },
                                ],
                          );
                        }}
                      >
                        {t(pinned ? "فك التثبيت|Unpin" : "ثبّت|Pin")}
                      </button>
                    )}
                    {!pinned && (change || omitted) && (
                      <button
                        className="under skipDay"
                        onClick={() => {
                          notify("");
                          exclude(
                            omitted
                              ? skip.filter((d) => d !== x.day)
                              : [...skip, x.day],
                          );
                        }}
                      >
                        {t(
                          omitted
                            ? "ضمّ اليوم|Include day"
                            : "استبعد اليوم|Skip day",
                        )}
                      </button>
                    )}
                  </span>
                </div>
              );
            })
          )}
          {!!shortages.length && (
            <p>
              {t(
                "نحمي جرعات الأيام المغطاة والمؤقت الجاري. يحتاج كل تحضير إلى كيس واحد يكفيه.|Scheduled doses and the active timer are protected. Each brew needs one bag with enough coffee.",
              )}
            </p>
          )}
          {invalid.length > 0 && (
            <p role="alert">
              {t(
                "فك التثبيت غير المتاح أو أعد اختيار الكيس.|Release unavailable pins or reselect the bag.",
              )}
            </p>
          )}
          {changes.length > 0 && (
            <button
              className="btn reviewAssignments"
              disabled={busy || !!selected.length || !!invalid.length}
              onClick={() => {
                remember(signature);
                ref.current?.showModal();
              }}
            >
              {selected.length
                ? t("أضف الأكياس المحددة أولًا|Stock selected bags first")
                : t("راجع الإسناد|Review assignments") +
                  " (" +
                  changes.length +
                  ")"}
            </button>
          )}
          <button
            className="under viewWeek"
            onClick={() => go("/week?offset=" + offset)}
          >
            {t("عرض الجدول|View schedule")}
          </button>
        </section>
      </div>
      <dialog
        ref={ref}
        className="assignmentDialog"
        onCancel={() => remember("")}
        aria-label={t("اعتماد الإسناد|Apply assignments")}
      >
        <small>ROAST / 07 DAYS</small>
        <h2>{t("اعتماد الإسناد|Apply assignments")}</h2>
        {stale ? (
          <p role="alert">
            {t(
              "تغيّرت الخطة. أغلق المعاينة وراجعها.|Plan changed. Close and review again.",
            )}
          </p>
        ) : (
          <>
            {changes.map((c) => (
              <div className="assignmentLine" key={c.before.day}>
                <span>
                  {date(c.before.day)} · {t(beans[c.after.r.id].name)}
                </span>
                {arrow}
                <b>{label(destination(c))}</b>
              </div>
            ))}
            <p>
              {t(
                "تتغير الأكياس فقط. يمكنك التراجع عن آخر دفعة ما دامت الأيام دون تعديل أو تحضير.|Only bag assignments change. You can undo the latest batch for unchanged, unbrewed days.",
              )}
            </p>
            <button
              className="btn applyAssignments"
              disabled={busy}
              onClick={() => save("apply")}
            >
              <Check />
              {t("اعتمد التغييرات|Apply changes")}
            </button>
          </>
        )}
        <button
          className="under"
          disabled={busy}
          onClick={() => {
            ref.current?.close();
            remember("");
          }}
        >
          {t("رجوع|Back")}
        </button>
      </dialog>
    </div>
  );
}
