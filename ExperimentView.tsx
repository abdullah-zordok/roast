import { useEffect, useRef, useState } from "react";
import { Coffee, RotateCcw } from "lucide-react";
import {
  beans,
  flavors,
  methods,
  plan,
  type Entry,
  type Recipe,
} from "./domain";
import { examples, timeLabel, type Favorite } from "./comparison";
import type { House } from "./calibration";
import { cupRecipe, type Session } from "./tasting";
import type { Pouch } from "./shelf";
import { limit } from "./batches";
import {
  baseline,
  factors,
  options,
  repeat,
  restoreExperiment,
  sample,
  setup,
  verdict,
  type Axis,
  type Experiment,
  type Taste,
  type Trial,
} from "./experiment";
import "./experiment.css";

type Props = {
  t: (s: string) => string;
  num: (n: number) => string;
  g: (n: number) => string;
  go: (path: string) => void;
  recipe: Recipe;
  favorites: Favorite[];
  houses: House[];
  bags: Pouch[];
  session: Session | null;
  book: Entry[];
  storageKey: string;
};
const labels = {
  dose: "جرعة البن|Coffee dose",
  ratio: "النسبة|Ratio",
  duration: "الوقت|Time",
};
function openLocal(key: string, recipe: Recipe) {
  const data: Experiment = {
    current: setup(limit(recipe) ? recipe : examples[0].r),
  };
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(key);
    return {
      data: raw === null ? data : restoreExperiment(raw),
      raw,
      issue: "",
    };
  } catch {
    return { data, raw, issue: raw === null ? "storage" : "invalid" };
  }
}

export function ExperimentView({
  t,
  num,
  g,
  go,
  recipe,
  favorites,
  houses,
  bags,
  session,
  book,
  storageKey,
}: Props) {
  const [state, set] = useState(() => openLocal(storageKey, recipe));
  const { data, raw, issue } = state;
  const { current: x, last } = data;
  const { base: a, axis, phase, cups } = x;
  const b = sample(a, axis, x.value)!;
  const result = verdict(cups);
  const locked = issue === "stale" || issue === "invalid";
  const heading = useRef<HTMLHeadingElement>(null);
  const alert = useRef<HTMLDivElement>(null);
  const previous = useRef(phase);
  useEffect(() => {
    if (previous.current !== phase) {
      previous.current = phase;
      heading.current?.focus();
    }
    if (issue) alert.current?.scrollIntoView({ block: "nearest" });
  }, [phase, issue]);
  useEffect(() => {
    const sync = (e: StorageEvent) => {
      if (e.key === storageKey || e.key === null)
        set((old) => ({ ...old, issue: "stale" }));
    };
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, [storageKey]);
  function save(next: Experiment) {
    try {
      if (localStorage.getItem(storageKey) !== raw) {
        set({ ...state, issue: "stale" });
        return;
      }
      const value = JSON.stringify(next);
      localStorage.setItem(storageKey, value);
      set({ data: next, raw: value, issue: "" });
    } catch {
      set({ data: next, raw, issue: "storage" });
    }
  }
  const update = (current: Trial) =>
    save({ ...data, current: x.source ? { source: x.source, ...current } : current });
  function rate(i: number, change: Partial<Taste>) {
    const cups: [Taste, Taste] = [...x.cups];
    cups[i] = { ...cups[i], ...change };
    update({ ...x, cups });
  }
  const format = (axis: Axis, v: number) =>
    axis === "duration" ? timeLabel(v) : axis === "dose" ? g(v) : "1:" + v;
  const describe = (r: Recipe) =>
    [t(beans[r.id].name), g(r.dose), "1:" + r.ratio].join(" · ");
  const sources = [
    { key: "guide", label: t("الدليل|Guide"), r: recipe },
    ...(session?.cups.flatMap((cup, i) => {
      const bag = bags.find((b) => b.uid === cup.uid);
      return bag
        ? [
            {
              key: "cup-" + i,
              label:
                t("جلسة التذوق|Tasting") +
                " " +
                num(i + 1) +
                (session.winner === i ? " ★" : ""),
              r: cupRecipe(session, bag),
            },
          ]
        : [];
    }) ?? []),
    ...houses.map((h) => ({
      key: "house-" + h.key,
      label: h.name + " · v" + h.version,
      r: h.origin.r,
    })),
    ...favorites.map((f) => ({ key: f.key, label: f.name, r: f.r })),
    ...book
      .slice(0, 10)
      .map((entry, i) => ({
        key: "entry-" + entry.stamp,
        label: t("الدفتر|Journal") + " " + num(i + 1),
        r: entry.r,
      })),
    ...examples.map((s) => ({ key: s.key, label: t(s.name), r: s.r })),
  ];
  const selected = sources.findIndex(
    ({ r, key }) =>
      (!x.source || key === x.source) &&
      JSON.stringify(r) === JSON.stringify(a),
  );
  const old = baseline(a, axis);
  const difference = (value: number) =>
    t(value > 0 ? "زيادة|Increase" : "نقص|Decrease") + " " + g(Math.abs(value));
  const reset = () => {
    if (
      !cups.some((c) => c.score || c.notes.length) ||
      confirm(
        t(
          "مسح تقييمات هذه الجولة لتعديل الوصفة؟|Clear this round’s ratings to edit the recipe?",
        ),
      )
    )
      update(setup(a, axis, x.value));
  };
  return (
    <section className="experiment" data-testid="brew-experiment">
      <div className="expHead">
        <h1 ref={heading} tabIndex={-1}>
          {t("تجربة التحضير|Brew experiment")} <bdi>A/B</bdi>
        </h1>
        <button className="under" onClick={() => go("/brew")}>
          {t("دليل التحضير|Brew guide")}
        </button>
      </div>
      <ol className="expSteps">
        {(["setup", "taste", "result"] as const).map((stage, i) => (
          <li key={stage} aria-current={stage === phase ? "step" : undefined}>
            {num(i + 1)} ·{" "}
            {t(["الوصفة|Recipe", "التذوّق|Taste", "النتيجة|Result"][i])}
          </li>
        ))}
      </ol>
      {issue && (
        <div className="expAlert" role="alert" ref={alert}>
          {issue === "stale" ? (
            <>
              {t(
                "تغيّرت التجربة في نافذة أخرى.|Another tab changed this experiment.",
              )}
              <button onClick={() => location.reload()}>
                {t("حمّل آخر نسخة|Load latest")}
              </button>
            </>
          ) : issue === "invalid" ? (
            <>
              {t("تعذّرت قراءة التجربة المحفوظة.|Saved experiment unreadable.")}
              <button onClick={() => save(data)}>
                {t("استبدل النسخة التالفة|Replace damaged copy")}
              </button>
            </>
          ) : (
            <>
              {t(
                "تعذّر الحفظ. قد تضيع تغييراتك عند المغادرة.|Not saved. Leaving may discard your changes.",
              )}
              <button onClick={() => save(data)}>
                {t("أعد الحفظ|Retry save")}
              </button>
            </>
          )}
        </div>
      )}
      <fieldset className="expBody" disabled={locked}>
        {phase === "setup" && (
          <div className="expSetup">
            <div>
              <label>
                {t("وصفة العينة A|Recipe for A")}
                <select
                  name="base"
                  value={selected}
                  onChange={(e) => {
                    const s = sources[+e.target.value];
                    update({ ...setup(s.r), source: s.key });
                  }}
                >
                  {selected < 0 && (
                    <option value="-1">
                      {t("نسخة محفوظة|Saved copy")} · {describe(a)}
                    </option>
                  )}
                  {sources.map(({ label, r }, i) => (
                    <option key={i} value={i} disabled={!limit(r)}>
                      {label} · {describe(r)}
                      {!limit(r) && t(" · تتجاوز السعة| · Over capacity")}
                    </option>
                  ))}
                </select>
              </label>
              <p>
                {t(
                  "ثبّت المحصول والأداة والطحنة، وغيّر عاملًا واحدًا.|Keep the coffee, brewer and grind fixed. Change just one factor in B.",
                )}
              </p>
            </div>
            <div>
              <div
                className="expAxes"
                role="group"
                aria-label={t("عامل المقارنة|Variable")}
              >
                {factors.map((f) => (
                  <button
                    key={f}
                    data-axis={f}
                    aria-pressed={axis === f}
                    disabled={!options(a, f).length}
                    onClick={() => update(setup(a, f))}
                  >
                    {t(labels[f])}
                  </button>
                ))}
              </div>
              <label>
                {t(labels[axis])} · B
                <select
                  name="variation"
                  dir="ltr"
                  value={x.value}
                  onChange={(e) => update(setup(a, axis, +e.target.value))}
                >
                  {options(a, axis).map((n) => (
                    <option key={n} value={n}>
                      {format(axis, n)}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </div>
        )}
        {phase === "result" && result && (
          <div
            className="expResult"
            data-testid="experiment-result"
            role="status"
          >
            <div>
              <h2>
                {result.pick === "tie"
                  ? t("تعادل العينتين|Equal ratings")
                  : t("الأعلى تقييمًا|Higher rated") + " · " + result.pick}
              </h2>
              <p>
                {t("فارق النكهة من ٥|Flavor score gap out of 5")} ·{" "}
                {num(result.gap)}
              </p>
            </div>
            <div>
              <strong>
                {t("التغيير من A إلى B|Change from A to B")} · {t(labels[axis])}
              </strong>
              <div>
                <bdi dir="ltr">
                  {format(axis, old)} → {format(axis, x.value)}
                </bdi>
              </div>
              {axis !== "duration" && (
                <div>
                  {t("فرق الماء|Water difference")} ·{" "}
                  {difference(plan(b).total - plan(a).total)}
                </div>
              )}
            </div>
          </div>
        )}
        <div className="expCoffee">
          <strong>
            {t(beans[a.id].name)} · {t(methods[a.tool])}
          </strong>
          {phase === "taste"
            ? t(
                "قيّم النكهة من ١ إلى ٥. الأوصاف اختيارية.|Rate flavor from 1 to 5. Descriptors are optional.",
              )
            : t(
                axis === "duration"
                  ? "تتوزع مواعيد الصب بنسبة الوقت.|Pour times scale with duration."
                  : "تُحسب كمية الماء من الجرعة والنسبة.|Water follows dose and ratio.",
              )}
        </div>
        <div
          className="expPair"
          aria-live={phase === "setup" ? "polite" : undefined}
        >
          {[a, b].map((r, i) => {
            const cup = cups[i],
              letter = i ? "B" : "A";
            return (
              <article key={i} data-cup={letter}>
                <h3>
                  <Coffee aria-hidden="true" size={25} />
                  <bdi>{letter}</bdi>{" "}
                  {t(i ? "المعدّلة|Variation" : "الأصلية|Original")}
                </h3>
                <dl>
                  {factors.map((f) => (
                    <div key={f} className={axis === f ? "expChanged" : ""}>
                      <dt>{t(labels[f])}</dt>
                      <dd>
                        <bdi dir="ltr">{format(f, baseline(r, f))}</bdi>
                      </dd>
                    </div>
                  ))}
                  <div>
                    <dt>{t("الماء|Water")}</dt>
                    <dd>{g(plan(r).total)}</dd>
                  </div>
                </dl>
                {phase === "taste" && (
                  <>
                    <div
                      className="expScores"
                      role="group"
                      aria-label={t("تقييم النكهة|Flavor score") + " " + letter}
                    >
                      {[1, 2, 3, 4, 5].map((score) => (
                        <button
                          key={score}
                          data-score={score}
                          aria-label={
                            letter + " · " + num(score) + " / " + num(5)
                          }
                          aria-pressed={cup.score === score}
                          onClick={() => rate(i, { score })}
                        >
                          {num(score)}
                        </button>
                      ))}
                    </div>
                    <div
                      className="expNotes"
                      role="group"
                      aria-label={t("أوصاف النكهة|Flavor notes") + " " + letter}
                    >
                      {flavors.map((f, n) => (
                        <button
                          key={n}
                          aria-pressed={cup.notes.includes(n)}
                          onClick={() =>
                            rate(i, {
                              notes: cup.notes.includes(n)
                                ? cup.notes.filter((note) => note !== n)
                                : [...cup.notes, n],
                            })
                          }
                        >
                          {t(f)}
                        </button>
                      ))}
                    </div>
                  </>
                )}
                {phase === "result" && (
                  <div className="expScore">
                    <strong>
                      {t("النكهة|Flavor")}{" "}
                      <bdi dir="ltr">
                        {num(cup.score)} / {num(5)}
                      </bdi>
                    </strong>
                    <div>
                      {cup.notes.map((n) => t(flavors[n])).join(" · ") ||
                        t("دون أوصاف|No descriptors")}
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
        <div className="expFoot">
          <p>
            {t(
              phase === "setup"
                ? "حضّر الكوبين A وB يدويًا دون مؤقت أو خصم بن.|Brew by hand and label the cups A and B. No timer or inventory changes."
                : phase === "taste"
                  ? "سجّل تقييمًا لكل عينة لكشف الاختيار. يُحفظ تقدمك على هذا الجهاز.|Score both samples to reveal your pick. Progress saves on this device."
                  : "هذه النتيجة تعكس ذوقك في هذه الجولة فقط. تحتفظ الإعادة بآخر نتيجة على هذا الجهاز.|This reflects your taste in this round. Repeating keeps the last result on this device.",
            )}
          </p>
          <div className="row">
            {phase === "setup" && (
              <button
                className="orange"
                data-testid="experiment-start"
                onClick={() => update({ ...x, phase: "taste" })}
              >
                {t("انتقل للتذوّق|Taste samples")}
              </button>
            )}
            {phase === "taste" && (
              <>
                <button onClick={reset}>{t("تعديل الوصفة|Edit recipe")}</button>
                <button
                  className="orange"
                  data-testid="experiment-reveal"
                  disabled={!result}
                  onClick={() => update({ ...x, phase: "result" })}
                >
                  {t("اكشف النتيجة|Reveal result")}
                </button>
              </>
            )}
            {phase === "result" && (
              <button
                className="orange"
                data-testid="experiment-repeat"
                onClick={() => save(repeat(x))}
              >
                <RotateCcw size={18} aria-hidden="true" />
                {t("أعد التجربة|Repeat experiment")}
              </button>
            )}
            {phase !== "result" && last && (
              <button
                className="under"
                data-testid="experiment-last"
                onClick={() => {
                  if (
                    phase === "setup" ||
                    confirm(
                      t(
                        "استبدال التقييمات الحالية بالنتيجة السابقة؟|Replace current ratings with the last result?",
                      ),
                    )
                  )
                    save({ current: last });
                }}
              >
                {t("استعد آخر نتيجة|Restore last result")}
              </button>
            )}
          </div>
        </div>
      </fieldset>
    </section>
  );
}
