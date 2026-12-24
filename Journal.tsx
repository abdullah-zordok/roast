import { locale } from "./digits";
import { BookOpen } from "lucide-react";
import { matchingBrew } from "./readingComparison";
import { ScaleReport } from "./ScaleView";
import { useState, useLayoutEffect, useRef } from "react";
import {
  beans,
  methods,
  defaults,
  validSchedule,
  plan,
  type Recipe,
  type Entry,
} from "./domain";
type Translate = (s: string) => string;
export function Schedule({
  r,
  t,
  save,
  close,
}: {
  r: Recipe;
  t: Translate;
  save: (r: Recipe) => void;
  close: () => void;
}) {
  const [draft, set] = useState((r.schedule ?? defaults[r.tool]).map(String));
  const a = draft.map((x) => (x === "" ? NaN : Number(x)));
  const ok = validSchedule(r.tool, a);
  const field = (i: number, locked = false) => (
    <input
      type="number"
      dir="ltr"
      min={i ? 1 : 0}
      max={i % 2 ? 100 : 3600}
      disabled={locked}
      value={draft[i]}
      onChange={(e) => set(draft.map((x, j) => (j === i ? e.target.value : x)))}
    />
  );
  return (
    <div className="editor">
      <h3>{t("تخصيص الصبّات|Customize pours")}</h3>
      <p>
        {t(
          "أدخل الوقت من بداية التحضير بالثواني ونسبة الماء التراكمية. آخر هدف 100%.|Enter seconds from start and cumulative water percentages. The final target is 100%.",
        )}
      </p>
      {plan(r).steps.map((_, i) => (
        <div className="row" key={i}>
          <label>
            {t("بدء|Start")} {i + 1} · {t("ث|s")}
            {field(i * 2, i === 0)}
          </label>
          <label>
            {t("التراكمي|Cumulative")} %
            {field(i * 2 + 1, r.tool === 2 && i === 2)}
          </label>
          <bdi>
            {Number.isFinite(a[2 * i + 1])
              ? Math.round((r.dose * r.ratio * a[2 * i + 1]) / 100)
              : "—"}{" "}
            {t("غ|g")}
          </bdi>
        </div>
      ))}
      <label>
        {t("نهاية التحضير بالثواني|Finish in seconds")}
        {field(draft.length - 1)}
      </label>
      {!ok && (
        <p role="alert">
          {t(
            "رتّب المواعيد تصاعديًا حتى 3600 ثانية، وزد النسب حتى 100% بأعداد صحيحة. أكمل ماء الإيروبرس قبل الضغط.|Use increasing whole seconds up to 3600 and increasing whole percentages ending at 100%. Fill AeroPress before pressing.",
          )}
        </p>
      )}
      <div className="row">
        <button
          className="btn"
          disabled={!ok}
          onClick={() => save({ ...r, schedule: a })}
        >
          {t("حفظ الخطوات|Save steps")}
        </button>
        <button onClick={() => set(defaults[r.tool].map(String))}>
          {t("الافتراضي|Defaults")}
        </button>
        <button onClick={close}>{t("إلغاء|Cancel")}</button>
      </div>
    </div>
  );
}
export function Journal({
  compare,
  bags,
  list,
  set,
  t,
  repeat,
  en,
}: {
  compare: (stamp?: number, readings?: boolean, other?: number) => void;
  bags: import("./shelf").Pouch[];
  list: Entry[];
  set: (v: Entry[]) => void;
  t: Translate;
  repeat: (r: Recipe) => void;
  en: boolean;
}) {
  const [removed, undo] = useState<Entry | null>(null);
  const [removedIndex, rememberIndex] = useState(0);
  const [ratedStamp, notifyRated] = useState(0);
  const pendingFocus = useRef<number | null>(null);
  useLayoutEffect(() => {
    if (pendingFocus.current === null) return;
    document.getElementById("rate-" + pendingFocus.current)?.focus();
    pendingFocus.current = null;
  });
  function focusRating(id: number) {
    pendingFocus.current = id;
  }
  function closeRating(id: number) {
    edit(null);
    focusRating(id);
  }
  const [editing, edit] = useState<Entry | null>(null);
  return (
    <section className="journal">
      <div className="compareHead">
        <h1>{t("دفتر التحضير|Brew journal")}</h1>
        <button className="openLab" onClick={() => compare()}>
          {t("قارن التحضيرات والمفضلة|Compare brews & favorites")}
        </button>
      </div>
      <p>
        {t(
          "تُضاف التحضيرات المكتملة تلقائيًا. آخر 100 محاولة على هذا الجهاز فقط.|Completed brews appear automatically. Last 100 on this device only.",
        )}
      </p>
      {!list.length && (
        <h3 className="collectionEmpty">
          <BookOpen aria-hidden="true" />
          {t("لم تُكمل تحضيرًا بعد.|No finished brews yet.")}
        </h3>
      )}
      {removed && (
        <div className="restoreBar" key={removed.stamp}>
          <span role="status">
            {t("حُذفت المحاولة|Brew removed")} · {t(beans[removed.r.id].name)} ·{" "}
            {new Date(removed.stamp).toLocaleString(locale(en))}
          </span>
          <button
            autoFocus
            onClick={() => {
              if (!list.some((x) => x.stamp === removed.stamp)) {
                const next = [...list];
                next.splice(removedIndex, 0, removed);
                set(next.slice(0, 100));
              }
              undo(null);
              focusRating(removed.stamp);
            }}
          >
            {t("تراجع عن الحذف|Undo deletion")}
          </button>
        </div>
      )}
      {list.map((e) => {
        const r = e.r;
        const matching = e.readings ? matchingBrew(e, list) : undefined;
        const usage = bags
          .find((b) => b.uses.some((u) => u.stamp === e.stamp))
          ?.uses.find((u) => u.stamp === e.stamp);
        return (
          <article key={e.stamp}>
            <div>
              <small>
                {new Date(e.stamp).toLocaleString(locale(en))}
              </small>
              <h3>
                {t(beans[r.id].country)} / {t(beans[r.id].name)}
              </h3>
              <p>
                <bdi>{t(methods[r.tool])}</bdi> ·{" "}
                <bdi>
                  {r.dose} {t("غ|g")}
                </bdi>{" "}
                · <bdi dir="ltr">1 : {r.ratio}</bdi> ·{" "}
                <bdi>
                  {plan(r).total} {t("غ ماء|g water")}
                </bdi>
              </p>
              {usage && (
                <p className="shelfState">
                  {t(
                    usage.undo
                      ? "أُعيدت الجرعة لرف البن|Dose returned to shelf"
                      : "خُصمت الجرعة من رف البن|Dose deducted from shelf",
                  )}
                </p>
              )}
              <button
                className="under journalCompare"
                onClick={() => compare(e.stamp)}
              >
                {t("قارن هذا التحضير|Compare this brew")}
              </button>
              <br />
              <button className="btn" onClick={() => repeat(r)}>
                {t("كرّر أو عدّل الوصفة|Repeat or adjust")}
              </button>
            </div>
            <div className="entryRating">
              {editing?.stamp === e.stamp ? (
                <form
                  onKeyDown={(ev) => {
                    if (ev.key === "Escape" && !ev.nativeEvent.isComposing) {
                      ev.preventDefault();
                      closeRating(e.stamp);
                    }
                  }}
                  onSubmit={(ev) => {
                    ev.preventDefault();
                    set(list.map((x) => (x === e ? editing : x)));
                    notifyRated(e.stamp);
                    closeRating(e.stamp);
                  }}
                >
                  <label>
                    {t("تقييم الكوب|Cup rating")}
                    <select
                      autoFocus
                      dir="ltr"
                      value={editing.score}
                      onChange={(ev) =>
                        edit({ ...editing, score: +ev.target.value })
                      }
                    >
                      {[0, 1, 2, 3, 4, 5].map((n) => (
                        <option key={n} value={n}>
                          {n ? n + " / 5" : t("بلا تقييم|Unrated")}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    {t("ملاحظات التذوّق|Tasting notes")}
                    <textarea
                      dir="auto"
                      maxLength={500}
                      aria-describedby="noteCount"
                      rows={3}
                      value={editing.notes}
                      onChange={(ev) =>
                        edit({ ...editing, notes: ev.target.value })
                      }
                    />
                  </label>
                  <div id="noteCount">
                    <bdi dir="ltr">{editing.notes.length} / 500</bdi>
                  </div>
                  <div className="row">
                    <button className="green">
                      {t("حفظ التقييم|Save rating")}
                    </button>
                    <button type="button" onClick={() => closeRating(e.stamp)}>
                      {t("إلغاء|Cancel")}
                    </button>
                  </div>
                </form>
              ) : (
                <>
                  <strong dir="ltr">
                    {e.score ? "★ " + e.score + " / 5" : t("بلا تقييم|Unrated")}
                  </strong>
                  {ratedStamp === e.stamp && (
                    <span className="ratingSaved" role="status">
                      {t("تم تحديث التقييم|Rating updated")}
                    </span>
                  )}
                  <p dir="auto">{e.notes}</p>
                  <div className="row">
                    <button
                      id={"rate-" + e.stamp}
                      onClick={() => {
                        notifyRated(0);
                        edit(e);
                      }}
                    >
                      {t("التقييم والملاحظات|Rating and notes")}
                    </button>
                    <button
                      onClick={() => {
                        rememberIndex(list.indexOf(e));
                        notifyRated(0);
                        undo(e);
                        set(list.filter((x) => x !== e));
                      }}
                    >
                      {t("حذف|Delete")}
                    </button>
                  </div>
                </>
              )}
            </div>
            {e.readings && (
              <div className="entryReadings">
                <ScaleReport r={r} values={e.readings} t={t} />
                {e.readings && Object.keys(e.readings).length > 0 && (
                  <button
                    className="compareManual"
                    onClick={() => compare(e.stamp, true, matching?.stamp)}
                  >
                    {t(
                      matching
                        ? "قارن قراءات بنفس الأهداف|Compare readings with matching targets"
                        : "قارن قراءات الميزان|Compare scale readings",
                    )}
                  </button>
                )}
              </div>
            )}
          </article>
        );
      })}
    </section>
  );
}
