import { locale } from "./digits";
import { ReadingPanel } from "./ReadingPanel";
import { useRef, useState } from "react";
import { ArrowLeftRight, Copy, Star, Timer, Trash2 } from "lucide-react";
import { beans, methods, plan, valid, type Recipe, type Entry } from "./domain";
import { balance, type Pouch } from "./shelf";
import {
  examples,
  points,
  selectedPair,
  timeLabel,
  variant,
  type Favorite,
  type Choice,
} from "./comparison";
type T = (s: string) => string;
type Props = {
  en: boolean;
  t: T;
  num: (n: number) => string;
  book: Entry[];
  bags: Pouch[];
  favorites: Favorite[];
  save: (list: Favorite[]) => void;
  pair: string[];
  pick: (keys: string[]) => void;
  brew: (r: Recipe, uid: string, ref: string) => void;
  go: (path: string) => void;
  current: Recipe;
};
function Plot({ items, t, num }: { items: Recipe[]; t: T; num: Props["num"] }) {
  const plans = items.map(plan),
    end = Math.max(...plans.map((x) => x.end)),
    total = Math.max(...plans.map((x) => x.total));
  const ceiling = Math.ceil(total / 4) * 4;
  const x = (v: number) => 54 + (v / end) * 518,
    y = (v: number) => 265 - (v / ceiling) * 232;
  const summary = plans.map((p, i) =>
    [
      i ? "B" : "A",
      ...p.steps.map(
        (s) => timeLabel(s.at) + " → " + num(s.target) + t(" غ| g"),
      ),
      t("النهاية |Finish ") + timeLabel(p.end),
    ].join(" · "),
  );
  const [pos, move] = useState(0);
  const at = Math.min(pos, end);
  return (
    <section className="plot">
      <div className="plotTop">
        <h2>{t("الماء التراكمي|Cumulative water")}</h2>
        <span>ROAST / A+B</span>
      </div>
      <div className="curveKey" dir="ltr">
        {plans.map((p, i) => (
          <span key={i}>
            <i /> {i ? "B" : "A"} ·{" "}
            <bdi>
              {p.total} {t("غ|g")}
            </bdi>{" "}
            · <bdi dir="ltr">{timeLabel(p.end)}</bdi>
          </span>
        ))}
      </div>
      <svg
        direction="ltr"
        role="img"
        aria-label={summary.join(" / ")}
        viewBox="0 0 610 310"
      >
        {[0, 1, 2, 3, 4].map((i) => {
          const v = (ceiling * i) / 4,
            s = Math.round((end * i) / 4);
          return (
            <g key={i} fill="white" fontSize="18" fontFamily="Arial">
              <path
                d={"M54 " + y(v) + "H572M" + x(s) + " 33V265"}
                stroke="white"
                opacity=".22"
                strokeDasharray={i ? "4 5" : "0"}
              />
              <text x="42" textAnchor="end" y={y(v) + 6}>
                {v}
              </text>
              <text x={x(s)} y="296" textAnchor="middle">
                {timeLabel(s)}
              </text>
            </g>
          );
        })}
        {items.map((r, i) => (
          <g
            key={i}
            fill={i ? "white" : "#ff762e"}
            stroke={i ? "white" : "#ff762e"}
          >
            <polyline
              points={points(r)
                .map((v) => x(v.at) + "," + y(v.target))
                .join(" ")}
              fill="none"
              strokeWidth={i ? 4 : 6}
              strokeDasharray={i ? "10 7" : "0"}
              strokeLinejoin="round"
            />
            {plans[i].steps.map((s) =>
              i ? (
                <rect
                  key={s.at}
                  x={x(s.at) - 5}
                  y={y(s.target) - 5}
                  width="10"
                  height="10"
                />
              ) : (
                <circle key={s.at} cx={x(s.at)} cy={y(s.target)} r="7" />
              ),
            )}
          </g>
        ))}
        <path
          d={"M" + x(at) + " 20V265"}
          stroke="white"
          strokeWidth="1.5"
          opacity=".7"
        />
      </svg>
      <label className="seek">
        {t("استكشف الزمن|Explore time")} <bdi>{timeLabel(at)}</bdi>
        <input
          dir="ltr"
          aria-label={t("الزمن بالثواني|Time in seconds")}
          type="range"
          min="0"
          max={end}
          value={at}
          onChange={(e) => move(+e.target.value)}
        />
      </label>
      <div className="readAt" dir="ltr">
        {plans.map((p, i) => (
          <span key={i}>
            {i ? "B" : "A"} · {p.steps.filter((s) => s.at <= at).at(-1)!.target}{" "}
            {t("غ|g")} {at >= p.end ? "✓" : ""}
          </span>
        ))}
      </div>
      <details className="accessible">
        <summary>
          {t("أهداف الصبّات بالنص|Text version of pour targets")}
        </summary>
        {summary.map((s, i) => (
          <p dir="ltr" key={i}>
            {s}
          </p>
        ))}
      </details>
    </section>
  );
}
export function Compare({
  en,
  t,
  num,
  book,
  bags,
  favorites,
  save,
  pair,
  pick,
  brew,
  go,
  current,
}: Props) {
  const [manual, setManual] = useState(
    () => new URLSearchParams(location.search).get("view") === "readings",
  );
  function view(value: boolean) {
    setManual(value);
    history.replaceState(
      null,
      "",
      value ? "/compare?view=readings" : "/compare",
    );
  }
  const list: Choice[] = book.map((e) => ({
    key: "j" + e.stamp,
    entry: e,
    r: e.r,
    name:
      t(beans[e.r.id].name) +
      " · " +
      new Date(e.stamp).toLocaleString(locale(en), {
        day: "numeric",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hourCycle: "h23",
      }),
  }));
  const starts = examples.map((x) => ({ ...x, name: t(x.name) }));
  const pool = [
    ...list,
    ...favorites,
    ...starts,
    {
      key: "current",
      name: t("وصفة الدليل الحالية|Current guide recipe"),
      r: current,
    },
  ];
  const [a, b] = selectedPair(pool, pair),
    rows = [a, b];
  const [side, setSide] = useState(1),
    [uid, choose] = useState(""),
    [name, rename] = useState(""),
    [draft, edit] = useState({ dose: "", ratio: "", duration: "" });
  const editor = useRef<HTMLDialogElement>(null);
  const selected = rows[side],
    r = selected.r;
  const next = variant(r, +draft.dose, +draft.ratio, +draft.duration);
  const allowed = valid(next) && Number.isInteger(+draft.duration);
  const duplicate = favorites.some(
    (x) => x.name.toLowerCase() === name.trim().toLowerCase(),
  );
  const matches = bags.filter((x) => x.recipe.id === r.id);
  const bag = matches.find((x) => x.uid === uid),
    low = !!bag && balance(bag) < r.dose;
  const units = (n: number) => num(n) + t(" غ| g");
  const setPair = (arr: string[]) => {
    pick(arr);
    choose("");
  };
  function openEditor() {
    rename("");
    edit({
      dose: String(r.dose),
      ratio: String(r.ratio),
      duration: String(plan(r).end),
    });
    editor.current?.showModal();
  }
  const options = [
    [t("محاولاتي|My brews"), list],
    [t("المفضلة|Favorites"), favorites],
    [t("بدايات تجريبية|Demo starters"), starts],
    [t("الدليل|Guide"), [pool.at(-1)!]],
  ] as [string, Choice[]][];
  return (
    <div className="compare">
      <div className="compareHead">
        <h1>{t("قارن تحضيرين|Compare brews")}</h1>
        <button className="under" onClick={() => go("/journal")}>
          {t("دفتر التحضير|Brew journal")}
        </button>
      </div>
      <div className="selectors">
        {rows.map((item, i) => (
          <label key={i}>
            <b dir="ltr">{i ? "B" : "A"}</b>
            <select
              className={"source" + i}
              aria-label={i ? "B" : "A"}
              value={item.key}
              onChange={(e) => {
                const keys = [a.key, b.key];
                keys[i] = e.target.value;
                setPair(keys);
                setSide(i);
              }}
            >
              {options.map(([title, choices]) =>
                choices.length ? (
                  <optgroup key={title} label={title}>
                    {choices.map((x) => (
                      <option
                        key={x.key}
                        disabled={rows[1 - i] === x}
                        value={x.key}
                      >
                        {x.key.startsWith("s")
                          ? t("تجريبي · |Demo · ")
                          : x.key.startsWith("f")
                            ? "★ "
                            : ""}
                        {x.name}
                      </option>
                    ))}
                  </optgroup>
                ) : null,
              )}
            </select>
          </label>
        ))}
        <button
          className="swap"
          aria-label={t("تبديل الطرفين|Swap brews")}
          onClick={() => {
            setPair([b.key, a.key]);
            setSide(1 - side);
          }}
        >
          <ArrowLeftRight />
        </button>
      </div>
      {!list.length && (
        <p className="emptyNote">
          {t(
            "دفترك فارغ. جرّب وصفات البداية دون إضافة محاولات أو استهلاك البن.|Your journal is empty. Preview starters without logging a brew or using beans.",
          )}
        </p>
      )}
      <div
        className="readMode"
        role="group"
        aria-label={t("عرض المقارنة|Comparison view")}
      >
        <button
          className="targetsMode"
          aria-pressed={!manual}
          onClick={() => view(false)}
        >
          {t("أهداف الصبّات|Pour targets")}
        </button>
        <button
          className="manualMode"
          aria-pressed={manual}
          onClick={() => view(true)}
        >
          {t("قراءات الميزان|Scale readings")}
        </button>
      </div>
      {manual && <ReadingPanel a={a} b={b} t={t} />}
      <div className={"compareGrid" + (manual ? " manualDetails" : "")}>
        {!manual && <Plot items={[a.r, b.r]} t={t} num={num} />}
        <div className="values">
          <h2>{t("تفاصيل التحضير|Brew details")}</h2>
          <table>
            <thead>
              <tr>
                <th>{t("المتغيّر|Variable")}</th>
                <th>A</th>
                <th>B</th>
              </tr>
            </thead>
            <tbody>
              {[
                [
                  t("المحصول|Coffee"),
                  ...rows.map((x) => t(beans[x.r.id].name)),
                ],
                [t("الأداة|Method"), ...rows.map((x) => t(methods[x.r.tool]))],
                [t("الجرعة|Dose"), ...rows.map((x) => units(x.r.dose))],
                [t("النسبة|Ratio"), ...rows.map((x) => "1 : " + x.r.ratio)],
                [
                  t("الماء المستهدف|Water target"),
                  ...rows.map((x) => units(plan(x.r).total)),
                ],
                [t("المدة|Time"), ...rows.map((x) => timeLabel(plan(x.r).end))],
                [
                  t("التقييم|Rating"),
                  ...rows.map((x) =>
                    x.entry?.score
                      ? x.entry.score + " / 5"
                      : t("بلا تقييم|Unrated"),
                  ),
                ],
                [t("ملاحظات|Notes"), ...rows.map((x) => x.entry?.notes || "—")],
              ].map(([label, v1, v2], i) => (
                <tr key={label} className={i < 6 && v1 !== v2 ? "changed" : ""}>
                  <th scope="row">{label}</th>
                  <td>
                    <bdi>{v1}</bdi>
                  </td>
                  <td>
                    <bdi>{v2}</bdi>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="chooseSide">
            <span>{t("طوّر أو حضّر|Use recipe")}</span>
            {["A", "B"].map((v, i) => (
              <button
                key={i}
                aria-pressed={side === i}
                onClick={() => {
                  setSide(i);
                  choose("");
                }}
              >
                {v}
              </button>
            ))}
            <button className="fork" onClick={openEditor}>
              <Copy size={18} />
              {t("احفظ نسخة|Save a copy")}
            </button>
          </div>
          <div className="runCompare">
            {matches.length ? (
              <label>
                {t("كيس الرف|Shelf bag")}
                <select
                  className="compareBag"
                  value={bag?.uid ?? ""}
                  onChange={(e) => choose(e.target.value)}
                >
                  <option value="">{t("بدون خصم|No deduction")}</option>
                  {matches.map((x, i) => (
                    <option key={x.uid} value={x.uid}>
                      {num(i + 1)} · {t(beans[r.id].name)} · {units(balance(x))}
                    </option>
                  ))}
                </select>
              </label>
            ) : (
              <button className="under" onClick={() => go("/shelf")}>
                {t("أضف كيسًا للرف|Add a shelf bag")}
              </button>
            )}
            <button
              className="btn launch"
              disabled={low}
              onClick={() => brew(r, bag?.uid ?? "", rows[1 - side].key)}
            >
              <Timer size={18} />
              {t("افتح الدليل|Open guide")} {side ? "B" : "A"}
            </button>
          </div>
          {low && (
            <p role="alert">
              {t(
                "الكمية لا تكفي. احفظ نسخة بجرعة أصغر أو اختر كيسًا آخر.|Not enough beans. Save a smaller dose or choose another bag.",
              )}
            </p>
          )}
        </div>
      </div>

      <section className="savedRecipes">
        <h2>
          <Star /> {t("وصفاتي المفضلة|My favorites")}
        </h2>
        {!favorites.length && (
          <p>
            {t(
              "اختر A أو B ثم احفظ نسخة باسمك لتعود إليها هنا.|Choose A or B and save a named copy to find it here.",
            )}
          </p>
        )}
        {favorites.map((f) => (
          <div className="favRow" key={f.key}>
            <strong dir="auto">{f.name}</strong>
            <span>
              {t(beans[f.r.id].name)} · {units(f.r.dose)} ·{" "}
              <bdi dir="ltr">1 : {f.r.ratio}</bdi>
            </span>
            <button
              onClick={() => {
                setPair([a.key === f.key ? b.key : a.key, f.key]);
                setSide(1);
                document.querySelector<HTMLSelectElement>(".source1")?.focus();
              }}
            >
              {t("قارن|Compare")}
            </button>
            <button
              onClick={() => go("/week?source=" + encodeURIComponent(f.key))}
            >
              {t("خطّط|Plan")}
            </button>
            <button
              aria-label={t("حذف |Delete ") + f.name}
              onClick={() => {
                if (
                  confirm(
                    t("حذف النسخة المحفوظة فقط؟|Delete this saved copy only?"),
                  )
                )
                  save(favorites.filter((x) => x.key !== f.key));
              }}
            >
              <Trash2 size={18} />
            </button>
          </div>
        ))}
      </section>
      <dialog
        ref={editor}
        className="variantDialog"
        aria-label={t("نسخة جديدة|New copy")}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!allowed || !name.trim() || duplicate) return;
            const key = "f" + crypto.randomUUID();
            save([{ key, name: name.trim(), r: next }, ...favorites]);
            setPair([selected.key, key]);
            setSide(1);
            editor.current?.close();
          }}
        >
          <small>ROAST / RECIPE LAB</small>
          <h2>{t("نسخة مستقلة|New recipe")}</h2>
          <p>
            {t("الأصل|Original")} · <bdi>{selected.name}</bdi>
          </p>
          <label>
            {t("اسم النسخة|Recipe name")}
            <input
              className="copyName"
              autoFocus
              required
              maxLength={45}
              value={name}
              onChange={(e) => rename(e.target.value)}
            />
          </label>
          <div className="editFields">
            {(["dose", "ratio", "duration"] as const).map((k, i) => (
              <label key={k}>
                {t(
                  [
                    "الجرعة (غ)|Dose (g)",
                    "النسبة 1 إلى|Ratio 1 to",
                    "الوقت (ث)|Time (s)",
                  ][i],
                )}
                <input
                  className={"field-" + k}
                  type="number"
                  required
                  min={[1, 10, 1][i]}
                  max={[80, 20, 3600][i]}
                  value={draft[k]}
                  onChange={(e) => edit({ ...draft, [k]: e.target.value })}
                />
              </label>
            ))}
          </div>
          <p>
            {t(
              "تغيير الوقت يوزّع الصبّات على المدة الجديدة بنفس الترتيب.|Changing duration scales pour times in order.",
            )}
          </p>
          {allowed ? (
            <div className="delta" aria-live="polite">
              <b>{t("إجمالي الماء|Total water")}</b>{" "}
              <span dir="ltr">
                {plan(r).total} → {plan(next).total} {t("غ|g")}
              </span>
            </div>
          ) : (
            <p role="alert">
              {t(
                "راجع الجرعة 1–80 والنسبة 10–20 ومدة تسمح بفصل الصبّات حتى ساعة.|Use whole grams 1–80, ratio 10–20 and enough time for distinct pours, up to 1 hour.",
              )}
            </p>
          )}
          {duplicate && (
            <p role="alert">{t("هذا الاسم مستخدم.|Name already used.")}</p>
          )}
          <div className="row">
            <button
              className="btn"
              disabled={!allowed || !name.trim() || duplicate}
            >
              <Star size={19} />
              {t("حفظ ومقارنة|Save and compare")}
            </button>
            <button type="button" onClick={() => editor.current?.close()}>
              {t("إلغاء|Cancel")}
            </button>
          </div>
        </form>
      </dialog>
    </div>
  );
}
