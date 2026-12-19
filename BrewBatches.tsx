import { useEffect, useMemo, useRef, useState } from "react";
import { Check, Coffee, RotateCcw, Timer } from "lucide-react";
import { beans, grinds, methods, plan, type Recipe } from "./domain";
import { examples, timeLabel, type Favorite } from "./comparison";
import type { House } from "./calibration";
import type { SupplyInput } from "./supply";
import { today } from "./shelf";
import {
  batches,
  coverage,
  limit,
  maxCups,
  maxGuests,
  readBatches,
  type BatchHistory,
  type BatchPlan,
  type Source,
} from "./batches";
import "./batches.css";

type Props = {
  t: (s: string) => string;
  g: (n: number) => string;
  num: (n: number) => string;
  current: Recipe;
  favorites: Favorite[];
  houses: House[];
  input: SupplyInput;
  ongoing: boolean;
  brew: (recipe: Recipe) => void;
  go: (path: string) => void;
  storageKey: string;
};

function initial(key: string, source: Source) {
  const history: BatchHistory = {
    current: { source, guests: 5, cups: 1, size: limit(source.r), served: [] },
  };
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(key);
    return {
      raw,
      history: raw === null ? history : readBatches(raw),
      issue: "",
    };
  } catch {
    return { raw, history, issue: raw === null ? "storage" : "invalid" };
  }
}

export function BrewBatches({
  t,
  num,
  g,
  current,
  favorites,
  houses,
  input,
  ongoing,
  brew,
  go,
  storageKey,
}: Props) {
  const guide = {
    name: "وصفة الدليل|Guide recipe",
    translated: true,
    r: current,
  };
  const starters = examples.map(({ name, r }) => ({
    name,
    r,
    translated: true,
  }));
  const groups: [string, Source[]][] = [
    ["دليل التحضير|Brew guide", [guide]],
    [
      "وصفات البيت|House recipes",
      houses.map((h) => ({
        name: h.name + " · v" + h.version,
        r: h.origin.r,
        grind: h.grind,
        translated: false,
      })),
    ],
    [
      "المفضلة|Favorites",
      favorites.map(({ name, r }) => ({ name, r, translated: false })),
    ],
    ["وصفات البداية|Starter recipes", starters],
  ];
  const [state, set] = useState(() =>
    initial(storageKey, limit(current) ? guide : starters[0]),
  );
  const { history, raw, issue } = state;
  const p = history.current,
    { source } = p,
    { r } = source;
  const choices = groups.flatMap(([, list]) => list);
  const selected = choices.findIndex(
    (s) => JSON.stringify(s) === JSON.stringify(source),
  );
  const result = useMemo(() => batches(p), [p]);
  const day = today();
  const stock = useMemo(
    () => coverage(p, input, day),
    [
      p,
      day,
      input.bags,
      input.slots,
      input.active?.stamp,
      input.active?.uid,
      input.active?.dose,
    ],
  );
  const single = plan(r);
  const title = (s: Source) => (s.translated ? t(s.name) : s.name);
  const blocked = issue === "invalid" || issue === "stale";
  const warning = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (issue) warning.current?.scrollIntoView({ block: "nearest" });
  }, [issue]);
  useEffect(() => {
    const sync = (event: StorageEvent) => {
      if (event.key === storageKey || event.key === null)
        set((old) => ({ ...old, issue: "stale" }));
    };
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, [storageKey]);

  function save(next: BatchHistory) {
    try {
      if (localStorage.getItem(storageKey) !== raw) {
        set({ ...state, issue: "stale" });
        return false;
      }
      const value = JSON.stringify(next);
      localStorage.setItem(storageKey, value);
      set({ history: next, raw: value, issue: "" });
      return true;
    } catch {
      set({ history: next, raw, issue: "storage" });
      return false;
    }
  }
  function update(changes: Partial<BatchPlan>) {
    if (
      !changes.served &&
      p.served.length &&
      !confirm(
        t(
          "تعديل الخطة يمسح علامات التقديم. متابعة؟|Editing clears serving marks. Continue?",
        ),
      )
    )
      return;
    save({ previous: p, current: { ...p, served: [], ...changes } });
  }
  function count(
    field: "guests" | "cups" | "size",
    label: string,
    high: number,
  ) {
    return (
      <label>
        {t(label)}
        <select
          name={field}
          value={p[field]}
          onChange={(e) => update({ [field]: +e.target.value })}
        >
          {Array.from({ length: high }, (_, i) => (
            <option key={i} value={i + 1}>
              {num(i + 1)}
            </option>
          ))}
        </select>
      </label>
    );
  }
  let idx = 0;
  return (
    <div className="batchPage">
      <div className="batchHead">
        <h1>{t("دفعات الضيافة|Brew for guests")}</h1>
        <button className="under" onClick={() => go("/brew")}>
          {t("دليل التحضير|Brew guide")}
        </button>
      </div>
      {issue && (
        <div className="batchWarning" ref={warning} role="alert">
          {issue === "invalid" ? (
            <>
              {t(
                "تعذّرت قراءة الخطة المحفوظة. هذه معاينة لخطة جديدة.|Saved plan unreadable. Previewing a new plan.",
              )}
              <button onClick={() => save({ current: p })}>
                {t("استبدل الخطة التالفة|Replace damaged plan")}
              </button>
            </>
          ) : issue === "stale" ? (
            <>
              {t("تغيّرت الخطة في نافذة أخرى.|Plan changed in another tab.")}
              <button onClick={() => location.reload()}>
                {t("حمّل آخر نسخة|Load latest")}
              </button>
            </>
          ) : (
            <>
              {t(
                "لم تُحفظ التعديلات. ستفقدها عند المغادرة.|Changes unsaved. Leaving will discard them.",
              )}
              <button onClick={() => save(history)}>
                {t("أعد الحفظ|Retry save")}
              </button>
            </>
          )}
        </div>
      )}
      <div className="batchGrid">
        <fieldset disabled={blocked} className="batchControls">
          <legend>{t("وصفة الكوب الواحد|Single-cup recipe")}</legend>
          {!limit(current) && (
            <p>
              {t(
                "استُبعدت وصفة الدليل لتجاوز سعة الأداة.|Guide recipe unavailable because it exceeds brewer capacity.",
              )}
            </p>
          )}
          <select
            name="source"
            aria-label={t("الوصفة|Recipe")}
            value={selected}
            onChange={(e) => {
              const s = choices[+e.target.value];
              update({ source: s, size: Math.min(p.size, limit(s.r)) });
            }}
          >
            {selected < 0 && (
              <option value="-1">
                {t("نسخة محفوظة|Saved copy")} · {title(source)}
              </option>
            )}
            {groups.map(
              ([group, list]) =>
                list.length > 0 && (
                  <optgroup key={group} label={t(group)}>
                    {list.map((s) => (
                      <option key={idx} value={idx++} disabled={!limit(s.r)}>
                        {title(s)} · {t(beans[s.r.id].name)} · {g(s.r.dose)}
                        {!limit(s.r) && t(" · يتجاوز السعة| · Over capacity")}
                      </option>
                    ))}
                  </optgroup>
                ),
            )}
          </select>
          <div className="batchRecipe">
            <strong>
              {t(beans[r.id].name)} · {t(methods[r.tool])}
            </strong>
            <span>
              {g(r.dose)} {t("بن|coffee")} · <bdi dir="ltr">1:{r.ratio}</bdi> ·{" "}
              {g(single.total)} {t("ماء|water")} ·{" "}
              <bdi dir="ltr">{timeLabel(single.end)}</bdi>
            </span>
            {source.grind && <span>{t(grinds[source.grind])}</span>}
          </div>
          <div className="batchFields">
            {count("guests", "الضيوف|Guests", maxGuests)}
            {count("cups", "لكل ضيف|Cups each", maxCups)}
            {count("size", "لكل دفعة|Cups/batch", limit(r))}
          </div>
          <p>
            {t(
              "السعة بالأكواب حسب الأداة والجرعة. تُحفظ التعديلات على هذا الجهاز.|Cup capacity follows the brewer and dose. Edits save on this device.",
            )}
          </p>
        </fieldset>

        <section
          className="batchTicket"
          data-testid="batch-summary"
          aria-live="polite"
        >
          <h2>
            <Coffee size={30} aria-hidden="true" /> {t("الأكواب|Cups")}{" "}
            {num(result.cups)} · {t("الدفعات|Batches")}{" "}
            {num(result.rows.length)}
          </h2>
          <dl>
            <div>
              <dt>{t("البن|Coffee")}</dt>
              <dd>{g(result.coffee)}</dd>
            </div>
            <div>
              <dt>{t("الماء|Water")}</dt>
              <dd>{g(result.water)}</dd>
            </div>
            <div>
              <dt>{t("الوقت (د:ث)|Time (m:s)")}</dt>
              <dd>
                <bdi dir="ltr">{timeLabel(result.seconds)}</bdi>
              </dd>
            </div>
          </dl>
          <p>
            {t(
              "زمن الدفعات بالتتابع دون وقت التجهيز.|Sequential brew time, excluding setup.",
            )}
          </p>
          <div className="batchStock">
            <strong>
              {t(
                "المتاح على الرف بعد الحجوزات|Free on shelf after reservations",
              )}{" "}
              · {g(stock.available)}
            </strong>
            {stock.remaining > 0 && (
              <span>
                {t(
                  "تغطية المتبقي بكيس لكل دفعة|Batches left covered by one bag each",
                )}{" "}
                ·{" "}
                <bdi dir="ltr">
                  {num(stock.covered)} / {num(stock.remaining)}
                </bdi>
              </span>
            )}
            {stock.covered < stock.remaining && (
              <button className="under" onClick={() => go("/shelf")}>
                {t("راجع الأكياس والطحنة|Check bags and grind")}
              </button>
            )}
          </div>
        </section>
      </div>

      <div className="batchProgress">
        <h2 aria-live="polite">
          {t("تمّ التقديم|Served")}{" "}
          <bdi dir="ltr">
            {num(p.served.length)} / {num(result.rows.length)}
          </bdi>
        </h2>
        <button
          disabled={blocked || !history.previous}
          onClick={() => save({ current: history.previous! })}
          data-testid="batch-undo"
        >
          <RotateCcw size={17} aria-hidden="true" />
          {t("تراجع|Undo")}
        </button>
      </div>
      <progress
        value={p.served.length}
        max={result.rows.length}
        aria-label={t("تقدّم التقديم|Serving progress")}
      />
      <p>
        {t(
          "علامة التقديم لا تخصم البن. يفتح الدليل دون كيس، ويُخصم البن فقط عند إتمام التحضير بكيس تختاره.|Serving marks never deduct beans. The guide opens without a bag. Only completing a brew with a selected bag deducts coffee.",
        )}
      </p>
      {ongoing && (
        <p role="status">
          {t(
            "أنهِ المؤقت الحالي قبل فتح دفعة أخرى.|Finish the current timer before opening another batch.",
          )}
        </p>
      )}
      <ol className="batchList">
        {result.rows.map((row, i) => {
          const label = t("الدفعة|Batch") + " " + num(i + 1);
          const mark = row.served
            ? t("تمّ التقديم|Served")
            : t("سجّل التقديم|Mark served");
          const open = t("افتح الدليل|Open guide");
          return (
            <li key={i} className={row.served ? "isServed" : ""}>
              <div className="batchCount">
                <strong>{label}</strong>
                <span>
                  {t("الأكواب|Cups")} · {num(row.cups)}
                </span>
              </div>
              <div className="batchAmounts">
                <span>{g(row.recipe.dose)} {t("بن|coffee")}</span>
                <span>{g(row.water)} {t("ماء|water")}</span>
              </div>
              <button
                disabled={blocked || ongoing || row.served}
                aria-label={open + " · " + label}
                onClick={() => {
                  if (save(history)) brew(row.recipe);
                }}
              >
                <Timer size={18} aria-hidden="true" />
                {open}
              </button>
              <button
                className="batchMark"
                disabled={blocked}
                aria-label={mark + " · " + label}
                aria-pressed={row.served}
                onClick={() =>
                  update({
                    served: row.served
                      ? p.served.filter((n) => n !== i)
                      : [...p.served, i],
                  })
                }
              >
                {row.served && <Check size={18} aria-hidden="true" />}
                {mark}
              </button>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
