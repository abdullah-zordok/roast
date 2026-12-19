import { useState, type Dispatch, type SetStateAction } from "react";
import {
  beans,
  methods,
  grinds,
  plan,
  type Entry,
  type Recipe,
} from "./domain";
import { timeLabel } from "./comparison";
import { scalePath } from "./readingComparison";
import { reverse, type Pouch } from "./shelf";
import type { Slot } from "./week";
import {
  makeFlight,
  type House,
  type Verdict,
  stock,
  changeOne,
  copyEntry,
  type Trial,
  type Factor,
  type Lab,
} from "./calibration";
import "./attempts.css";
type Props = {
  book: Entry[];
  bags: Pouch[];
  slots: Slot[];
  lab: Lab;
  setLab: Dispatch<SetStateAction<Lab>>;
  save: Dispatch<SetStateAction<Pouch[]>>;
  t: (v: string) => string;
  en: boolean;
  go: (s: string) => void;
  path: string;
  busy: boolean;
  start: (r: Recipe, x: Omit<Trial, "stamp">) => void;
};
const factors = {
  repeat: "إعادة مطابقة|Repeat",
  dose: "جرعة البن (غ)|Dose (g)",
  ratio: "النسبة|Ratio",
  duration: "المدة (ث)|Time (s)",
  grind: "الطحنة|Grind",
};
export function Attempts(props: Props) {
  const { t, en, lab, setLab, book, bags, go, path, save, busy } = props;
  const pool = Array.from(
    new Map(
      [...book, ...lab.runs.flatMap((x) => [x.entry, x.base])]
        .reverse()
        .map((e) => [e.stamp, e]),
    ).values(),
  ).sort((a, b) => b.stamp - a.stamp);
  const params = new URLSearchParams(location.search);
  const [stamp, pick] = useState(Number(params.get("from")));
  const [other, select] = useState(0);
  const a = pool.find((e) => e.stamp === stamp) ?? pool[0];
  const peers = pool.filter((e) => e !== a && e.r.id === a.r.id);
  const b = peers.find((e) => e.stamp === other) ?? peers[0];
  const grind = (e: Entry) =>
    lab.runs.find((x) => x.stamp === e.stamp)?.grind ||
    bags.find((b) => b.uses.some((u) => u.stamp === e.stamp))?.grind ||
    0;
  const name = (e: Entry) =>
    e.r.dose +
    t(" غ| g") +
    " · " +
    new Date(e.stamp).toLocaleString(en ? "en-GB" : "ar-EG", {
      dateStyle: "short",
      timeStyle: "medium",
    });
  const dial = (e: Entry) => go("/dial-in?from=" + e.stamp);
  const link = (url: string, label: string) => (
    <button className="under" onClick={() => go(url)}>
      {t(label)}
    </button>
  );
  if (path === "/house-recipes")
    return <Houses {...props} pool={pool} grind={grind} />;
  if (path === "/flight") return <Blind {...props} pool={pool} />;
  const dialMode = path === "/dial-in";
  return (
    <section className="attempts-page">
      <div className="row">
        {link("/journal", "دفتر التحضير|Brew journal")}
        {link("/flight", "تذوّق كوبين|Blind tasting")}
        {link("/brew-notes/experiment", "تجربة وصفة A/B|A/B recipe experiment")}
        {link("/house-recipes", "وصفات البيت|House recipes")}
        {dialMode && link("/attempts", "المحاولات|Attempts")}
      </div>
      <h1>
        {dialMode
          ? t("معايرة الوصفة|Dial in")
          : t("محاولات المحصول|Coffee attempts")}
      </h1>
      {dialMode && stamp && stamp !== a?.stamp ? (
        <div>
          {t("لم تعد المحاولة متاحة.|Attempt unavailable.")}{" "}
          {link("/attempts", "المحاولات|Attempts")}
        </div>
      ) : !a ? (
        <div>
          {t("أكمل تحضيرًا في الدليل لتبدأ.|Finish a brew to get started.")}{" "}
          {link("/brew", "دليل التحضير|Brew guide")}
        </div>
      ) : (
        <>
          <label>
            {t("المحاولة الأصلية|Original attempt")}
            <select
              className="sourceRun"
              value={a.stamp}
              onChange={(e) => {
                if (dialMode)
                  history.replaceState(
                    null,
                    "",
                    "/dial-in?from=" + e.target.value,
                  );
                pick(+e.target.value);
                select(0);
              }}
            >
              {pool.map((e) => (
                <option key={e.stamp} value={e.stamp}>
                  {t(beans[e.r.id].name)} · {name(e)}
                </option>
              ))}
            </select>
          </label>
          {dialMode ? (
            <Dial key={a.stamp} {...props} base={a} original={grind(a)} />
          ) : (
            <>
              <div className="row dialActions">
                <button className="orange dialA" onClick={() => dial(a)}>
                  {t("معايرة|Dial in")} A
                </button>
                {b && (
                  <button onClick={() => dial(b)}>
                    {t("معايرة|Dial in")} B
                  </button>
                )}
              </div>
              {b && a.r.tool === b.r.tool && (
                <button
                  className="flightLink"
                  onClick={() => go("/flight?a=" + a.stamp + "&b=" + b.stamp)}
                >
                  {t("تذوق هاتين المحاولتين|Taste these attempts")}
                </button>
              )}
              <button
                className="pinA"
                onClick={() => go("/house-recipes?from=" + a.stamp)}
              >
                {t("ثبّت A كوصفة بيت|Pin A as house recipe")}
              </button>
              {!b ? (
                <p>
                  {t(
                    "أكمل محاولة أخرى لنفس المحصول للمقارنة.|Finish another brew of this coffee to compare.",
                  )}
                </p>
              ) : (
                <>
                  <label>
                    B · {t("نفس المحصول|Same coffee")}
                    <select
                      value={b.stamp}
                      onChange={(e) => select(+e.target.value)}
                    >
                      {peers.map((e) => (
                        <option key={e.stamp} value={e.stamp}>
                          {name(e)}
                        </option>
                      ))}
                    </select>
                  </label>
                  <div className="values">
                    <table>
                      <thead>
                        <tr>
                          <th>{t("المتغير|Variable")}</th>
                          <th>A</th>
                          <th>B</th>
                        </tr>
                      </thead>
                      <tbody>
                        {[
                          [
                            t("الماء المستهدف|Water target"),
                            (e: Entry) => plan(e.r).total + " g",
                          ],
                          [
                            t("آخر صبّة · قياس|Final pour · measured"),
                            (e: Entry) => {
                              const v = scalePath({
                                key: "",
                                name: "",
                                r: e.r,
                                entry: e,
                              }).final;
                              return v === undefined ? "—" : v + " g";
                            },
                          ],
                          [
                            t("الوقت المقاس|Measured time"),
                            (e: Entry) =>
                              lab.seconds[e.stamp]
                                ? timeLabel(lab.seconds[e.stamp])
                                : "—",
                          ],
                          [t("الجرعة|Dose"), (e: Entry) => e.r.dose + " g"],
                          [
                            t("الطحنة|Grind"),
                            (e: Entry) => {
                              return grind(e)
                                ? t(grinds[grind(e)])
                                : t("غير مسجلة|Unrecorded");
                            },
                          ],
                          [
                            t("الأداة|Method"),
                            (e: Entry) => t(methods[e.r.tool]),
                          ],
                          [t("النسبة|Ratio"), (e: Entry) => "1 : " + e.r.ratio],
                          [
                            t("المدة المخططة|Planned duration"),
                            (e: Entry) => timeLabel(plan(e.r).end),
                          ],
                          [
                            t("التقييم|Rating"),
                            (e: Entry) => (e.score ? e.score + " / 5" : "—"),
                          ],
                        ].map(([label, render]) => (
                          <tr key={String(label)}>
                            <th>{String(label)}</th>
                            {[a, b].map((e) => (
                              <td dir="auto" key={e.stamp}>
                                <bdi
                                  dir={
                                    label === t("الأداة|Method") ||
                                    label === t("الطحنة|Grind")
                                      ? "auto"
                                      : "ltr"
                                  }
                                >
                                  {(render as (e: Entry) => string)(e)}
                                </bdi>
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
              {lab.runs.map((x) => {
                const use = bags
                  .find((b) => b.uid === x.uid)
                  ?.uses.find((u) => u.stamp === x.stamp);
                return (
                  <article className="attempt-draft" key={x.stamp}>
                    <b>
                      {t(beans[x.entry.r.id].name)} · {t(factors[x.factor])}
                    </b>
                    <span>
                      {name(x.entry)} · {t(grinds[x.grind])}
                    </span>
                    {use && !use.undo ? (
                      <button
                        disabled={busy}
                        onClick={() =>
                          save((list) =>
                            reverse(list, x.uid, x.stamp, Date.now()),
                          )
                        }
                      >
                        {t("تراجع عن الخصم|Undo deduction")} · {use.grams} g
                      </button>
                    ) : use ? (
                      <span>{t("أعيدت الجرعة|Dose returned")}</span>
                    ) : null}
                  </article>
                );
              })}
            </>
          )}
        </>
      )}
    </section>
  );
}
function Measured({ e, t, lab, setLab }: Props & { e: Entry }) {
  const saved = lab.seconds[e.stamp];
  const [value, change] = useState(saved ? String(saved) : "");
  return (
    <form
      className="row"
      onSubmit={(event) => {
        event.preventDefault();
        if (value && (!Number.isInteger(+value) || +value < 1 || +value > 7200))
          return;
        setLab((old) => {
          const seconds = { ...old.seconds };
          if (value) seconds[e.stamp] = +value;
          else delete seconds[e.stamp];
          return { ...old, seconds };
        });
      }}
    >
      <label>
        {t("الزمن المقاس يدويًا بالثواني|Measured seconds")}
        <input
          className="actualSeconds"
          type="number"
          min="1"
          max="7200"
          value={value}
          placeholder="—"
          onChange={(e) => change(e.target.value)}
        />
      </label>
      <button type="submit" disabled={value === (saved ? String(saved) : "")}>
        {value ? t("حفظ|Save") : t("مسح|Clear")}
      </button>
    </form>
  );
}
function Houses(props: Props & { pool: Entry[]; grind: (e: Entry) => number }) {
  const { t, lab, setLab, bags, book, go, pool, grind, en, busy } = props;
  const [id, pick] = useState(
    Number(new URLSearchParams(location.search).get("from")),
  );
  const source = pool.find((e) => e.stamp === id) ?? pool[0];
  const [key, open] = useState("");
  const current = lab.houses.find((h) => h.key === key) ?? lab.houses[0];
  const [name, setName] = useState("");
  const label = name.trim();
  const versions = lab.houses.filter((h) => h.name === label);
  const latest = versions[0];
  const canSave =
    source &&
    label &&
    !busy &&
    (!latest ||
      (latest.origin.stamp !== source.stamp &&
        latest.origin.r.id === source.r.id &&
        latest.origin.r.tool === source.r.tool));
  const pin = () => {
    if (!canSave) return;
    const h: House = {
      key: crypto.randomUUID(),
      version: (latest?.version ?? 0) + 1,
      name: label,
      origin: copyEntry(source),
      grind: grind(source) || source.r.tool + 1,
      uid: bags.find((b) => b.uses.some((u) => u.stamp === source.stamp))?.uid,
    };
    setLab((old) =>
      old.houses.find((x) => x.name === label)?.key === latest?.key
        ? { ...old, houses: [h, ...old.houses] }
        : old,
    );
    open(h.key);
    setName("");
  };
  const logs = lab.runs.filter((x) => x.house === current?.key && !!current);
  const diff = (v?: number, n?: number) =>
    !v || !n ? "—" : (v > n ? "+" : "") + (v - n);
  const when = (e: Entry) =>
    new Date(e.stamp).toLocaleString(en ? "en-GB" : "ar-EG");
  return (
    <section className="attempts-page">
      <button className="under" onClick={() => go("/attempts")}>
        {t("المحاولات|Attempts")}
      </button>
      <h1>{t("وصفات البيت|House recipes")}</h1>
      <p>
        {t(
          "محلي على هذا الجهاز. استخدم الاسم نفسه لحفظ إصدار جديد لنفس المحصول والأداة.|Local to this device. Reuse a name to version the same coffee and method.",
        )}
      </p>
      {source ? (
        <details open={!current || !!id}>
          <summary>{t("تثبيت وصفة من محاولة|Pin a brew")}</summary>
          <div className="attempt-draft">
            <label>
              {t("الأصل|Source")}
              <select
                className="pinSource"
                value={source.stamp}
                onChange={(e) => pick(+e.target.value)}
              >
                {pool.map((e) => (
                  <option key={e.stamp} value={e.stamp}>
                    {t(beans[e.r.id].name)} · {t(methods[e.r.tool])} ·{" "}
                    {e.r.dose} g · {when(e)}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {t("اسم وصفة البيت|House name")}
              <input
                className="houseName"
                value={name}
                maxLength={48}
                onChange={(e) => setName(e.target.value)}
              />
            </label>
            {latest && !canSave && (
              <span>
                {t(
                  "اختر محاولة أخرى لنفس المحصول والأداة أو غيّر الاسم.|Choose a different brew of the same coffee and method or rename.",
                )}
              </span>
            )}
            <button className="orange pin" disabled={!canSave} onClick={pin}>
              {t("تثبيت الإصدار|Pin version")} {(latest?.version ?? 0) + 1}
            </button>
          </div>
        </details>
      ) : (
        !current && (
          <button onClick={() => go("/brew")}>
            {t("حضّر أول كوب|Brew your first cup")}
          </button>
        )
      )}
      {current && (
        <>
          <label>
            {t("الإصدارات المحلية|Local versions")}
            <select
              className="versions"
              value={current.key}
              onChange={(e) => open(e.target.value)}
            >
              {lab.houses.map((h) => (
                <option key={h.key} value={h.key}>
                  {h.name} · V{h.version} · {h.origin.r.dose} g
                </option>
              ))}
            </select>
          </label>
          {!logs.length &&
            lab.houses.find((x) => x.name === current.name) === current && (
              <button
                disabled={busy}
                className="under"
                onClick={() => {
                  if (confirm(t("إزالة هذا الإصدار؟|Remove this version?")))
                    setLab((old) => ({
                      ...old,
                      houses: old.houses.filter((h) => h.key !== current.key),
                    }));
                }}
              >
                {t("تراجع عن التثبيت|Undo pin")}
              </button>
            )}
          <Dial
            key={current.key}
            {...props}
            house={current}
            base={current.origin}
            original={current.grind}
          />
          <h2>{t("التغيّر عن الأصل|Change from original")}</h2>
          <p>
            {t(
              "الفرق بالثواني والنقاط. الشرطة تعني غياب القياس. الوقت المخطط لا يُعدّ قياسًا.|Differences in seconds and rating points. A dash means missing data. Planned time is excluded.",
            )}
          </p>
          {[{ entry: current.origin, uid: current.uid }, ...logs].map(
            ({ entry, uid }, i) => {
              const index = bags.findIndex((b) => b.uid === uid);
              const e = i
                ? (book.find((b) => b.stamp === entry.stamp) ?? entry)
                : entry;
              const seconds = lab.seconds[e.stamp];
              return (
                <article key={e.stamp} className="attempt-draft">
                  <b>
                    {i ? t("إعادة|Repeat") : t("الأصل|Original")} · {when(e)} ·{" "}
                    {index < 0 ? (
                      t("كيس غير متاح|Bag unavailable")
                    ) : (
                      <bdi dir="ltr">
                        #{index + 1} · {bags[index].opened}
                      </bdi>
                    )}
                  </b>
                  <span>
                    {t("الزمن|Time")}{" "}
                    <bdi dir="ltr">
                      {seconds ? timeLabel(seconds) : "—"} (
                      {diff(seconds, lab.seconds[current.origin.stamp])} s)
                    </bdi>{" "}
                    · {t("التقييم|Rating")}{" "}
                    <bdi dir="ltr">
                      {e.score || "—"} / 5 (
                      {diff(e.score, current.origin.score)})
                    </bdi>
                  </span>
                  <Measured {...props} e={e} />
                </article>
              );
            },
          )}
        </>
      )}
    </section>
  );
}
function Blind({
  pool,
  lab,
  setLab,
  go,
  t,
  en,
  busy,
}: Props & { pool: Entry[] }) {
  const params = new URLSearchParams(location.search);
  const [one, choose] = useState(Number(params.get("a"))),
    [two, other] = useState(Number(params.get("b")));
  const a = pool.find((e) => e.stamp === one) ?? pool[0];
  const options = pool.filter(
    (e) => e !== a && e.r.id === a.r.id && e.r.tool === a.r.tool,
  );
  const b = options.find((e) => e.stamp === two) ?? options[0];
  const [choice, decide] = useState<Verdict>();
  const [history, show] = useState(false);
  const f = lab.flights[0];
  const names = {
    X: "X",
    Y: "Y",
    tie: t("تعادل|Tie"),
    unsure: t("غير محسوم|Inconclusive"),
  };
  const title = (e: Entry) =>
    t(beans[e.r.id].name) +
    " · " +
    t(methods[e.r.tool]) +
    " · " +
    new Date(e.stamp).toLocaleString(en ? "en-GB" : "ar-EG") +
    " · " +
    "\u2066" + e.r.dose + " g · 1 : " + e.r.ratio + "\u2069";
  const update = (next: typeof f | null) =>
    setLab((old) =>
      old.flights[0]?.id === f.id
        ? {
            ...old,
            flights: [...(next ? [next] : []), ...old.flights.slice(1)],
          }
        : old,
    );
  const result = (x: typeof f) => (
    <article className="attempt-draft" key={x.id}>
      <h2>
        {t("النتيجة|Outcome")} · {names[x.choice!]}
      </h2>
      {x.cups.map((e, i) => (
        <span key={e.stamp}>
          {i ? "Y" : "X"} · {title(e)} · {timeLabel(plan(e.r).end)}
        </span>
      ))}
    </article>
  );
  return (
    <section className="attempts-page">
      <button className="under" onClick={() => go("/attempts")}>
        {t("المحاولات|Attempts")}
      </button>
      <h1>{t("تذوّق كوبين|Blind tasting")}</h1>
      <p>
        {t(
          "جلسة محلية لكوبين محضّرين مسبقًا. يتطلب إخفاء الهوية شخصًا آخر. اختلاف الحرارة أو عمر القهوة قد يؤثر في التفضيل.|Use two already brewed cups. Ask a helper to mask them. Temperature and coffee age may affect preference.",
        )}
      </p>
      {f && !f.choice ? (
        <article className="attempt-draft">
          {!f.sealed ? (
            <>
              <h2>{t("للمساعد فقط|Helper only")}</h2>
              <p>
                {t(
                  "اكتب الرمز أسفل كل كوب متماثل، وأبعد الأكياس. أخفِ المفتاح قبل تسليم الهاتف.|Mark the matching cups underneath, remove bags and hide this key before handing over.",
                )}
              </p>
              {f.cups.map((e, i) => (
                <b key={e.stamp}>
                  {i ? "Y" : "X"} · {title(e)}
                </b>
              ))}
              <button
                className="orange seal"
                disabled={busy}
                onClick={() => update({ ...f, sealed: true })}
              >
                {t("إخفاء المفتاح|Hide key")}
              </button>
            </>
          ) : (
            <>
              <h2>{t("أي كوب تفضّل؟|Which cup do you prefer?")}</h2>
              <div className="blindChoices">
                {(["X", "Y", "tie", "unsure"] as const).map((k) => (
                  <button
                    key={k}
                    className={"vote-" + k}
                    aria-pressed={choice === k}
                    onClick={() => decide(k)}
                  >
                    {names[k]}
                  </button>
                ))}
              </div>
              <button
                className="orange reveal"
                disabled={!choice || busy}
                onClick={() => {
                  if (choice) update({ ...f, choice });
                  decide(undefined);
                }}
              >
                {t("سجّل واكشف|Record & reveal")}
              </button>
            </>
          )}
          <button
            className="under"
            onClick={() => {
              if (confirm(t("إلغاء التذوق؟|Discard tasting?"))) {
                update(null);
                decide(undefined);
              }
            }}
          >
            {t("إلغاء|Cancel")}
          </button>
        </article>
      ) : (
        <>
          {f && result(f)}
          {a && (
            <label>
              {t("الأولى|First attempt")}
              <select value={a.stamp} onChange={(e) => choose(+e.target.value)}>
                {pool.map((e) => (
                  <option key={e.stamp} value={e.stamp}>
                    {title(e)}
                  </option>
                ))}
              </select>
            </label>
          )}
          {b ? (
            <>
              <label>
                {t("الثانية|Second attempt")}
                <select
                  value={b.stamp}
                  onChange={(e) => other(+e.target.value)}
                >
                  {options.map((e) => (
                    <option key={e.stamp} value={e.stamp}>
                      {title(e)}
                    </option>
                  ))}
                </select>
              </label>
              <button
                disabled={busy}
                className="orange createFlight"
                onClick={() => {
                  const x = makeFlight(a, b);
                  setLab((old) =>
                    old.flights[0] && !old.flights[0].choice
                      ? old
                      : { ...old, flights: [x, ...old.flights] },
                  );
                }}
              >
                {t("ترميز الكوبين للمساعد|Assign codes for helper")}
              </button>
            </>
          ) : (
            <p>
              {t(
                "اختر محاولتين بنفس المحصول والأداة.|Select two attempts with the same coffee and method.",
              )}
            </p>
          )}
          {lab.flights.length > 1 && (
            <button onClick={() => show(!history)}>
              {t("نتائج سابقة|Earlier results")}
            </button>
          )}
          {history && lab.flights.slice(1).map(result)}
        </>
      )}
      {busy && <p>{t("راجع الحفظ أو المؤقت.|Check storage or timer.")}</p>}
    </section>
  );
}
function Dial({
  base,
  original,
  bags,
  slots,
  t,
  start,
  busy,
  go,
  house,
}: Props & { base: Entry; original: number; house?: House }) {
  const r = base.r;
  const [factor, set] = useState<Factor>("repeat"),
    [input, edit] = useState(""),
    [uid, choose] = useState("");
  const originalValue = {
    dose: r.dose,
    ratio: r.ratio,
    duration: plan(r).end,
    repeat: 0,
    grind: original,
  }[factor];
  const grind = factor === "grind" ? +input : original || r.tool + 1;
  const next = changeOne(r, factor, +input);
  const ready =
    next && (factor === "repeat" || (input !== "" && +input !== originalValue));
  const rows = stock(bags, slots, next ?? r, grind);
  const bag = rows.find((x) => x.ok && x.b.uid === uid);
  return (
    <article className="attempt-draft">
      <h2>
        {t(beans[r.id].name)} · {t(methods[r.tool])}
      </h2>
      <div className="runSummary">
        <bdi dir="ltr">
          {r.dose} g · 1 : {r.ratio} · {timeLabel(plan(r).end)}
        </bdi>{" "}
        · {t(grinds[original || r.tool + 1])}
      </div>
      {!original && (
        <span>
          {t(
            "الطحنة السابقة غير مسجلة. نستخدم توصية الأداة.|Original grind unknown. Using the method recommendation.",
          )}
        </span>
      )}
      {!house && (
        <label>
          {t("التغيير الوحيد|Single change")}
          <select
            className="factor"
            value={factor}
            onChange={(e) => {
              set(e.target.value as Factor);
              edit("");
              choose("");
            }}
          >
            {Object.entries(factors).map(([k, v]) => (
              <option key={k} value={k} disabled={k === "grind" && !original}>
                {t(v)}
              </option>
            ))}
          </select>
        </label>
      )}
      {factor !== "repeat" && (
        <label>
          {t(factors[factor])} · {t("الأصل|Original")}{" "}
          {factor === "grind" ? t(grinds[original]) : originalValue}
          {factor === "grind" ? (
            <select
              value={input}
              onChange={(e) => {
                edit(e.target.value);
                choose("");
              }}
            >
              <option value="">—</option>
              {grinds.map((g, i) =>
                i && i !== original ? (
                  <option key={i} value={i}>
                    {t(g)}
                  </option>
                ) : null,
              )}
            </select>
          ) : (
            <input
              type="number"
              value={input}
              onChange={(e) => edit(e.target.value)}
            />
          )}
        </label>
      )}
      <div role="status">
        {ready && next ? (
          <b>
            {t("الهدف|Target")} ·{" "}
            <bdi dir="ltr">
              {next.dose} g · 1 : {next.ratio} · {plan(next).total} g ·{" "}
              {timeLabel(plan(next).end)}
            </bdi>
            {factor === "grind" && " · " + t(grinds[grind])}
          </b>
        ) : (
          t("اختر قيمة صالحة مختلفة.|Choose a different valid value.")
        )}
      </div>
      <label>
        {t("كيس واحد · المتاح بعد الحجوزات|One bag · free after reservations")}
        <select
          className="trialBag"
          value={bag?.b.uid ?? ""}
          onChange={(e) => choose(e.target.value)}
        >
          <option value="">—</option>
          {rows.map(({ b, grams, ok, compatible }, i) => (
            <option key={b.uid} disabled={!ok} value={b.uid}>
              #{i + 1} · {grams}
              {t(" غ| g")} · {t(grinds[b.grind])}{" "}
              {!compatible ? t("غير متوافق|Incompatible") : ""}
            </option>
          ))}
        </select>
      </label>
      {bag && ready && next && (
        <span className="afterDose" role="status">
          {t("المتاح بعد التحضير|Free after brew")} · <bdi dir="ltr">{bag.grams - next.dose} g</bdi>
          {" · "}{t("فُتح|Opened")} <bdi dir="ltr">{bag.b.opened}</bdi>
        </span>
      )}
      {!rows.some((x) => x.ok) && (
        <div>
          {t(
            "لا يكفي كيس متوافق واحد.|No single compatible bag covers this dose.",
          )}{" "}
          <button className="under" onClick={() => go("/shelf")}>
            {t("رف البن|Bean shelf")}
          </button>
        </div>
      )}
      {busy && (
        <p>
          {t("راجع المؤقت أو حالة الحفظ أولًا.|Check timer or storage first.")}
        </p>
      )}
      <button
        className="orange startTrial"
        disabled={!ready || !bag || busy}
        onClick={() =>
          next &&
          bag &&
          start(next, {
            base: copyEntry(base),
            uid: bag.b.uid,
            grind,
            factor,
            house: house?.key,
          })
        }
      >
        {t("ابدأ المؤقت|Start timer")}
      </button>
    </article>
  );
}
