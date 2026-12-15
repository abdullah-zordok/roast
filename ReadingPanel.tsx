import { useState } from "react";
import { methods } from "./domain";
import type { Choice } from "./comparison";
import { compareReadings } from "./readingComparison";
import "./readings.css";
type Props = { a: Choice; b: Choice; t: (s: string) => string };
export function ReadingPanel({ a, b, t }: Props) {
  const { paths, gaps, aligned, largest, max } = compareReadings(a, b);
  const [selected, setSelected] = useState<number | null>(null);
  const focus =
    gaps.find((x) => x.pour === selected) ??
    gaps.find((x) => x.pour === largest[0]);
  const side = [a, b];
  const limit = Math.max(1, ...paths.map((p) => p.peak));
  const unit = t(" غ| g");
  const missing = t("غير مسجلة|Missing");
  const pours = (arr: number[]) => arr.join(t("، |, "));
  const incomplete = paths.some((p) => p.rows.length !== p.count);
  return (
    <section className="readingPanel">
      <div className="readingLead" aria-live="polite">
        <div>
          <h2>{t("قراءات الميزان|Scale readings")}</h2>
          <p>
            {t(
              "قراءات تراكمية يدوية حسب الصبّة. لم يُسجّل وقت القياس.|Manual cumulative weights by pour. Measurement times weren’t recorded.",
            )}
          </p>
        </div>
        <div className="gapSummary">
          {!aligned ? (
            <strong>
              {t(
                "مساران مستقلان لاختلاف الأداة أو أهداف الصبّات|Separate paths · Different brewer or pour targets",
              )}
            </strong>
          ) : !gaps.length ? (
            <strong>
              {t("لا قراءات مشتركة للمقارنة|No shared readings to compare")}
            </strong>
          ) : (
            <>
              <strong>
                {max
                  ? t("أكبر فرق بين القراءات · صبّة |Largest gap · Pour ") +
                    pours(largest)
                  : t("القراءات المشتركة متطابقة|Shared readings match")}
              </strong>
              <bdi>
                {max}
                {unit}
              </bdi>
            </>
          )}
          {incomplete && (
            <span>
              {t(
                "المقارنة تقتصر على القراءات المتاحة.|Only recorded values are included.",
              )}
            </span>
          )}
        </div>
      </div>
      {focus && (
        <div className="jointPour">
          <div role="group" aria-label={t("قارن صبّة|Inspect pour")}>
            {gaps.map((x) => (
              <button
                key={x.pour}
                className="pickPour"
                aria-pressed={focus.pour === x.pour}
                onClick={() => setSelected(x.pour)}
              >
                {t("صبّة |Pour ")}
                {x.pour}
              </button>
            ))}
          </div>
          <div className="jointData" aria-live="polite">
            {[t("الهدف|Target"), "A", "B", t("الفرق المطلق|Absolute gap")].map(
              (name, i) => (
                <div key={i}>
                  <span>{name}</span>
                  <bdi>
                    {i === 3
                      ? focus.grams
                      : i === 0
                        ? paths[0].rows.find((s) => s.i + 1 === focus.pour)!
                            .target
                        : paths[i - 1].rows.find((s) => s.i + 1 === focus.pour)!
                            .actual}
                    {unit}
                  </bdi>
                </div>
              ),
            )}
          </div>
        </div>
      )}
      <div className="dualReadings">
        {paths.map((p, j) => {
          const source = side[j],
            label = j ? "B" : "A";
          const bound = aligned ? limit : Math.max(1, p.peak);
          const last = p.rows.filter((s) => s.actual !== undefined).at(-1);
          return (
            <article key={label} className="pathPanel">
              <div className="pathHeading">
                <b>{label}</b>
                <strong>{t(methods[source.r.tool])}</strong>
                <span>
                  {t("التغطية|Coverage")}{" "}
                  <bdi dir="ltr">
                    {p.count}/{p.rows.length} · {p.coverage}%
                  </bdi>
                </span>
              </div>
              <dl>
                {[
                  [t("جرعة البن|Coffee dose"), source.r.dose],
                  [t("الماء المستهدف|Water target"), p.total],
                  [t("قراءة آخر صبّة|Final reading"), p.final],
                ].map(([name, v]) => (
                  <div key={name}>
                    <dt>{name}</dt>
                    <dd>
                      {v === undefined ? (
                        missing
                      ) : (
                        <bdi>
                          {v}
                          {unit}
                        </bdi>
                      )}
                    </dd>
                  </div>
                ))}
              </dl>
              <table>
                <caption>
                  {label} ·{" "}
                  {t(
                    "القراءة ناقص الهدف بالغرام|Reading minus target in grams",
                  )}
                </caption>
                <thead>
                  <tr>
                    {[
                      t("صبّة|Pour"),
                      t("الهدف|Target"),
                      t("القراءة|Reading"),
                      t("الفرق|Delta"),
                    ].map((name) => (
                      <th key={name} scope="col">
                        {name}
                      </th>
                    ))}
                    <th className="barHead" dir="ltr">
                      <span>−</span>
                      <span>0</span>
                      <span>+</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {p.rows.map((s) => (
                    <tr
                      key={s.i}
                      className={
                        s.error === null
                          ? "absent"
                          : p.peak && Math.abs(s.error) === p.peak
                            ? "peak"
                            : ""
                      }
                    >
                      <th scope="row">{s.i + 1}</th>
                      <td>{s.target}</td>
                      <td>{s.actual ?? missing}</td>
                      <td>
                        <bdi dir="ltr">
                          {s.error === null
                            ? "—"
                            : (s.error > 0 ? "+" : "") + s.error}
                        </bdi>
                      </td>
                      <td aria-hidden="true">
                        <div className="balanceLine" dir="ltr">
                          {s.error !== null && (
                            <i
                              style={{
                                left:
                                  50 +
                                  (Math.min(0, s.error) / bound) * 48 +
                                  "%",
                                width: (Math.abs(s.error) / bound) * 48 + "%",
                              }}
                            />
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {p.final === undefined && p.count > 0 && (
                <p className="lastSeen">
                  {t("آخر قراءة متاحة · صبّة |Last recorded · Pour ")}
                  {last!.i + 1} ·{" "}
                  <bdi>
                    {last!.actual}
                    {unit}
                  </bdi>
                </p>
              )}
              <p className="peakText">
                {!source.entry ? (
                  t("وصفة دون محاولة مسجّلة|Recipe only · No logged brew")
                ) : !p.count ? (
                  t(
                    "لا قراءات يدوية لهذه المحاولة|No manual readings for this brew",
                  )
                ) : p.peak ? (
                  <>
                    {t("أكبر انحراف · صبّة |Largest deviation · Pour ")}
                    {pours(p.largest)} ·{" "}
                    <bdi>
                      {p.peak}
                      {unit}
                    </bdi>
                  </>
                ) : (
                  t(
                    "كل قراءة مسجّلة تطابق هدفها|All recorded values match their targets",
                  )
                )}
              </p>
            </article>
          );
        })}
      </div>
      {gaps.length > 0 && (
        <div className="sharedGaps">
          <strong>
            {t("الفرق المطلق بين القراءتين|Absolute gap between readings")}
          </strong>
          {gaps.map((x) => (
            <span key={x.pour}>
              {t("صبّة |Pour ")}
              {x.pour} ·{" "}
              <bdi>
                {x.grams}
                {unit}
              </bdi>
            </span>
          ))}
        </div>
      )}
    </section>
  );
}
