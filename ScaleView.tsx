import { ChevronDown } from "lucide-react";
import { useState, useRef } from "react";
import { plan, type Recipe } from "./domain";
import {
  type Readings,
  waterSteps,
  grams,
  redistribute,
  delta,
  needed,
  changeReading,
  cleanReadings,
} from "./scale";
import "./scale.css";
type Props = { r: Recipe; t: (v: string) => string; values?: Readings };
const diff = (target: number, n: number, t: Props["t"]) => {
  const d = delta(target, n);
  return d === 0
    ? t("مطابق|On target")
    : Math.abs(d) + t(d > 0 ? " غ فوق الهدف| g over" : " غ دون الهدف| g under");
};
export function ScaleReport({
  r,
  t,
  values,
  edit,
}: Props & { edit?: (i: number) => void }) {
  const rows = waterSteps(r),
    recorded = cleanReadings(r, values);
  const max = Math.max(plan(r).total, ...Object.values(recorded));
  return (
    <div className="scaleReport">
      <div className="meterTitle">
        {t("الميزان · قراءة يدوية|Scale · Manual readings")}{" "}
        <bdi>
          {Object.keys(recorded).length} / {rows.length}
        </bdi>
      </div>
      <div className="scaleKey">
        <span>{t("القراءة|Reading")}</span>
        <span>{t("الهدف|Target")}</span>
      </div>
      {rows.map((s) => {
        const n = recorded[s.i];
        const summary = (
          <>
            <div className="meterText">
              <b>
                {t("صبّة |Pour ")}
                {s.i + 1}
              </b>
              <span>
                {t("الهدف |Target ")}
                {s.target} {t("غ|g")}
              </span>
              <b>
                {n === undefined
                  ? t("غير مسجلة|Unrecorded")
                  : n + t(" غ| g") + " · " + diff(s.target, n, t)}
              </b>
            </div>
            <div aria-hidden="true" className="meterTrack">
              <i style={{ width: ((n ?? 0) / max) * 100 + "%" }} />
              <em
                style={{
                  insetInlineStart:
                    "calc(" + (s.target / max) * 100 + "% - 2px)",
                }}
              />
            </div>
          </>
        );
        return edit ? (
          <button className="meterRow" key={s.i} onClick={() => edit(s.i)}>
            {summary}
          </button>
        ) : (
          <div className="meterRow" key={s.i}>
            {summary}
          </div>
        );
      })}
    </div>
  );
}
export function Scale({
  r,
  t,
  values = {},
  current,
  helping,
  toggle,
  done,
  save,
}: Props & {
  helping: boolean;
  toggle: () => void;
  current: number;
  done: boolean;
  save: (v: Readings) => void;
}) {
  const rows = waterSteps(r).filter((s) => done || s.i <= current);
  const [index, lock] = useState<number | null>(null),
    [raw, type] = useState("");
  const field = useRef<HTMLInputElement>(null);
  const selected = rows.find((s) => s.i === index);
  const latest = rows.filter((s) => values[s.i] !== undefined).at(-1);
  const split = redistribute(r, values);
  const target = selected?.target ?? 0;
  const n = grams(raw);
  const updated =
    selected && n !== null ? changeReading(r, values, selected.i, n) : null;
  function open(i: number) {
    lock(i);
    type(values[i]?.toString() ?? "");
    requestAnimationFrame(() => {
      field.current?.focus();
      field.current?.select();
    });
  }
  function close() {
    lock(null);
    type("");
  }
  function guidance(i: number, v: number) {
    const next = waterSteps(r).find((s) => s.i > i);
    return (
      <div className="measureHint" role="status">
        <b>{diff(plan(r).steps[i].target, v, t)}</b>
        {next ? (
          <span>
            {t("للهدف |To reach ")}
            {next.target} {t("غ أضف |g add ")}
            <strong>
              {needed(next.target, v)} {t("غ|g")}
            </strong>
          </span>
        ) : (
          <span>
            {t("لإجمالي الوصفة يتبقى |Left to recipe total ")}
            {needed(plan(r).total, v)} {t("غ|g")}
          </span>
        )}
        {next && next.target !== plan(r).total && (
          <span className="leftTotal">
            {t("المتبقي للإجمالي |To total ")}
            {needed(plan(r).total, v)} {t("غ|g")}
          </span>
        )}
      </div>
    );
  }
  if (!rows.length) return null;
  return (
    <section className="scalePanel">
      {selected ? (
        <form
          className="meterEdit"
          onSubmit={(e) => {
            e.preventDefault();
            if (updated) {
              save(updated);
              close();
            }
          }}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              e.preventDefault();
              e.stopPropagation();
              close();
            }
          }}
        >
          <div className="meterTitle">
            <label htmlFor="manualReading">
              {t("قراءة الصبّة |Pour reading ")}
              {selected.i + 1} · {t("غ|g")}
            </label>
            <button
              type="button"
              className="useTarget"
              onClick={() => type(String(target))}
            >
              {t("استخدم الهدف |Use target ")}
              {target}
            </button>
          </div>
          <div className="meterField" dir="ltr">
            {[-1, 1].map((v) => (
              <button
                key={v}
                type="button"
                className={v < 0 ? "decrement" : "increment"}
                onClick={() =>
                  type(
                    String(
                      Math.max(
                        0,
                        Math.min(
                          9999.9,
                          Math.round(((n ?? target) + v) * 10) / 10,
                        ),
                      ),
                    ),
                  )
                }
              >
                {v < 0 ? "−1" : "+1"}
              </button>
            ))}
            <input
              id="manualReading"
              inputMode="decimal"
              autoComplete="off"
              value={raw}
              onChange={(e) => type(e.target.value)}
              placeholder={String(target)}
              aria-invalid={!!raw && !updated}
              aria-describedby="measureFeedback"
            />
          </div>
          <div id="measureFeedback">
            {updated && n !== null ? (
              guidance(selected.i, n)
            ) : raw ? (
              <div role="alert">
                {t(
                  n === null
                    ? "أدخل وزنًا من 0 إلى 9999.9 بمنزلة عشرية واحدة.|Use 0 to 9999.9 g with up to one decimal."
                    : "يجب ألا تنخفض القراءات التراكمية. راجع الصبّات المجاورة.|Cumulative readings cannot decrease. Check adjacent pours.",
                )}
              </div>
            ) : (
              t(
                "أدخل الوزن التراكمي من ميزانك|Enter cumulative weight from your scale",
              )
            )}
          </div>
          <div className="meterControls">
            <button disabled={!updated} className="storeReading">
              {t("حفظ القراءة|Save reading")}
            </button>
            {values[selected.i] !== undefined && (
              <button
                type="button"
                className="eraseReading"
                onClick={() => {
                  save(changeReading(r, values, selected.i, null)!);
                  close();
                }}
              >
                {t("مسح|Clear")}
              </button>
            )}
            <button type="button" className="closeReading" onClick={close}>
              {t("رجوع|Back")}
            </button>
          </div>
        </form>
      ) : done ? (
        <>
          <ScaleReport r={r} t={t} values={values} edit={open} />
          <div>
            {t("اضغط على صبّة لتعديل القراءة|Select a pour to edit its reading")}
          </div>
        </>
      ) : (
        <>
          <div className="meterTitle">
            {t("قراءة يدوية · اختيارية|Manual scale · Optional")}
            <span>{t("تراكمي بالغرام|Cumulative grams")}</span>
          </div>
          <div className="meterButtons">
            {rows.map((s) => (
              <button
                className="logPour"
                data-step={s.i}
                aria-current={s.i === current ? "step" : undefined}
                key={s.i}
                onClick={() => open(s.i)}
              >
                <span>
                  {t("صبّة |Pour ")}
                  {s.i + 1}
                </span>
                <b>
                  {values[s.i] === undefined
                    ? t("+ سجّل|+ Log")
                    : values[s.i] + t(" غ| g")}
                </b>
              </button>
            ))}
          </div>
          {latest && (
            <div className="actualSummary">
              <div>
                {t("آخر قراءة مؤكدة · صبّة |Last saved · Pour ")}
                {latest.i + 1}
              </div>
              {!helping && guidance(latest.i, values[latest.i])}
              {split && (
                <>
                  <button
                    type="button"
                    className="splitToggle"
                    aria-expanded={helping}
                    onClick={toggle}
                  >
                    <span>{t("توزيع الماء المتبقي|Redistribute water")}</span>
                    <b>
                      {split.remaining} {t("غ|g")}{" "}
                      <ChevronDown size={20} aria-hidden="true" />
                    </b>
                  </button>
                  {helping && (
                    <div className="splitWater" role="status">
                      {split.remaining === 0 ? (
                        <div>
                          {split.reading === split.total
                            ? t(
                                "بلغت إجمالي الوصفة. لا حاجة لماء إضافي.|Recipe total reached. No more water needed.",
                              )
                            : t("تجاوزت الإجمالي بمقدار |Over total by ") +
                              delta(split.total, split.reading) +
                              t(" غ. لا تضف ماءً.| g. No more water needed.")}
                        </div>
                      ) : !split.pours.length ? (
                        <div>
                          {t(
                            "هذه آخر صبّة. لا توجد صبّات أخرى لتوزيع المتبقي.|Final pour. No later pours to redistribute across.",
                          )}
                        </div>
                      ) : (
                        <>
                          <table
                            aria-label={t(
                              "توزيع مقترح بالغرام|Suggested split in grams",
                            )}
                          >
                            <thead>
                              <tr>
                                <th>{t("الصبّة|Pour")}</th>
                                <th>{t("الأصل|Original")}</th>
                                <th>{t("أضف|Add")}</th>
                                <th>{t("الميزان المقترح|Scale goal")}</th>
                              </tr>
                            </thead>
                            <tbody>
                              {split.pours.map(
                                ({ i, target, amount, scale }) => (
                                  <tr
                                    key={i}
                                    aria-current={
                                      current === i ? "step" : undefined
                                    }
                                  >
                                    <th scope="row">{i + 1}</th>
                                    <td>{target}</td>
                                    <td>{amount}</td>
                                    <td>{scale}</td>
                                  </tr>
                                ),
                              )}
                            </tbody>
                          </table>
                          <div>
                            {current > split.pours[0].i
                              ? t(
                                  "مرّ موعد صبّة دون قراءة. حدّث الميزان قبل متابعة التوزيع.|A pour has passed. Update the reading before using this split.",
                                )
                              : t(
                                  "حسب نسب الصبّات الأصلية · الوصفة ثابتة|Based on original pour sizes · Recipe unchanged",
                                )}
                          </div>
                        </>
                      )}
                    </div>
                  )}
                </>
              )}
            </div>
          )}
        </>
      )}
    </section>
  );
}
