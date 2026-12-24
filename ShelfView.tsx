import { locale } from "./digits";
import { useState, useId, useRef } from "react";
import { Plus, RotateCcw, ShoppingBag, Timer, Check } from "lucide-react";
import {
  beans,
  grinds,
  methods,
  weights,
  type Recipe,
  type Line,
} from "./domain";
import {
  balance,
  portions,
  goodPouch,
  defaultRecipe,
  addBag,
  today,
  reverse,
  reorder,
  type Pouch,
} from "./shelf";
import { Bag } from "./Art";

type Text = (x: string) => string;
type Shared = {
  t: Text;
  num: (n: number) => string;
  bags: Pouch[];
  save: (list: Pouch[]) => void;
  go: (path: string) => void;
};
type Product = { r: Recipe; weight: number; grind: number; source: string };
export function AddPouch({
  t,
  num,
  bags,
  save,
  go,
  items,
}: { items?: Product[] } & Shared) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [id, bean] = useState(0),
    [weight, weigh] = useState(250),
    [initial, setInitial] = useState("250"),
    [grind, mill] = useState(0),
    [date, open] = useState(today),
    [source, choose] = useState("");
  const options = items?.filter(
    (x) => !bags.some((b) => b.source === x.source),
  );
  const selected = options?.find((x) => x.source === source);
  function fill(x: Product) {
    choose(x.source);
    bean(x.r.id);
    weigh(x.weight);
    mill(x.grind);
    setInitial(String(x.weight));
  }
  const draft: Pouch = {
    uid: "draft",
    recipe: selected?.r ?? defaultRecipe(id, grind),
    initial: Number(initial),
    opened: date,
    source,
    weight,
    grind,
    uses: [],
  };
  const ok = goodPouch(draft) && (!items || !!selected);
  if (items && !items.length) return null;
  if (options && !options.length)
    return (
      <button className="onShelf" onClick={() => go("/shelf")}>
        <Check />
        {t("أُضيف للرف · عرض|On shelf · View")}
      </button>
    );
  return (
    <>
      <button
        className={items ? "fromReceipt" : "btn newPouch"}
        onClick={() => {
          if (options) fill(options[0]);
          open(today());
          dialog.current?.showModal();
        }}
      >
        <Plus />
        {items
          ? t("أضف من الإيصال إلى رف البن|Add from receipt to shelf")
          : t("أضف كيسًا|Add bag")}
      </button>
      <dialog
        ref={dialog}
        className="bagForm"
        aria-label={t("إضافة كيس|Add bag")}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!ok) return;
            save(addBag(bags, { ...draft, uid: crypto.randomUUID() }));
            dialog.current?.close();
            if (items) go("/shelf");
          }}
        >
          <small>ROAST / HOME STOCK</small>
          <h2>{t("أضف كيسًا للرف|Add a bag")}</h2>
          {options ? (
            <>
              <label>
                {t("من الإيصال|From receipt")}
                <select
                  value={source}
                  onChange={(e) =>
                    fill(options.find((x) => x.source === e.target.value)!)
                  }
                >
                  {options.map((x, i) => (
                    <option key={x.source} value={x.source}>
                      {num(i + 1)} · {t(beans[x.r.id].name)} · {num(x.weight)}{" "}
                      {t("غ|g")} · {t(grinds[x.grind])}
                    </option>
                  ))}
                </select>
              </label>
            </>
          ) : (
            <>
              <label>
                {t("المحصول|Coffee")}
                <select
                  className="beanId"
                  value={id}
                  onChange={(e) => bean(+e.target.value)}
                >
                  {beans.map((x, i) => (
                    <option key={i} value={i}>
                      {t(x.country)} / {t(x.name)}
                    </option>
                  ))}
                </select>
              </label>
              <div className="pair">
                <label>
                  {t("وزن الكيس|Bag size")}
                  <select
                    className="bagWeight"
                    value={weight}
                    onChange={(e) => {
                      weigh(+e.target.value);
                      setInitial(e.target.value);
                    }}
                  >
                    {weights.map((w) => (
                      <option key={w} value={w}>
                        {num(w)} {t("غ|g")}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  {t("الطحنة|Grind")}
                  <select
                    className="bagGrind"
                    value={grind}
                    onChange={(e) => mill(+e.target.value)}
                  >
                    {grinds.map((x, i) => (
                      <option key={x} value={i}>
                        {t(x)}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            </>
          )}
          <label>
            {t("تاريخ الفتح|Opened on")}
            <input
              className="opened"
              type="date"
              required
              value={date}
              max={today()}
              onChange={(e) => open(e.target.value)}
            />
          </label>
          <label>
            {t("الكمية المتبقية بالجرام|Remaining grams")}
            <input
              className="remaining"
              type="number"
              required
              min={1}
              max={weight}
              value={initial}
              onChange={(e) => setInitial(e.target.value)}
            />
          </label>
          {!ok && (
            <p role="alert">
              {t(
                "اختر تاريخ فتح غير مستقبلي ووزنًا صحيحًا من 1 حتى وزن الكيس.|Use today or an earlier date and whole grams from 1 to bag size.",
              )}
            </p>
          )}
          <div className="row">
            <button disabled={!ok} className="btn">
              {t("حفظ الكيس|Save bag")}
            </button>
            <button type="button" onClick={() => dialog.current?.close()}>
              {t("إلغاء|Cancel")}
            </button>
          </div>
        </form>
      </dialog>
    </>
  );
}
function Gauge({ b }: { b: Pouch }) {
  const uid = useId(),
    pct = balance(b) / b.weight,
    level = 396 - pct * 307;
  return (
    <svg
      className="gauge"
      viewBox="0 0 490 465"
      aria-hidden="true"
      direction="ltr"
    >
      <defs>
        <linearGradient id={uid + "foil"}>
          <stop stopColor="#060606" />
          <stop offset=".08" stopColor="#3e403f" />
          <stop offset=".16" stopColor="#161716" />
          <stop offset=".28" stopColor="#383837" />
          <stop offset=".8" stopColor="#0e0f0e" />
          <stop offset=".94" stopColor="#303230" />
          <stop offset="1" stopColor="#111" />
        </linearGradient>
        <linearGradient id={uid + "gloss"}>
          <stop stopColor="#0007" />
          <stop offset=".1" stopColor="#0001" />
          <stop offset=".25" stopColor="#fff2" />
          <stop offset=".5" stopColor="#fff0" />
          <stop offset=".87" stopColor="#0002" />
          <stop offset=".95" stopColor="#fff2" />
          <stop offset="1" stopColor="#0005" />
        </linearGradient>
        <clipPath id={uid + "bag"}>
          <path d="M112 28Q245 20 378 28L374 92 390 409Q251 435 100 409L116 92Z" />
        </clipPath>
        <pattern
          id={uid + "seeds"}
          width="54"
          height="40"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(-27)"
        >
          {[0, 1].map((n) => (
            <g
              key={n}
              transform={
                "translate(" +
                (n ? 40 : 13) +
                " " +
                (n ? 30 : 10) +
                ") rotate(" +
                (n ? 25 : -10) +
                ")"
              }
            >
              <ellipse rx="12" ry="8" fill="#171614" />
              <path d="M-11 -1Q-6 2 0 0T11 0" stroke="#ff5900" fill="none" />
            </g>
          ))}
        </pattern>
      </defs>
      <ellipse cx="245" cy="422" rx="153" ry="13" opacity=".36" />
      <g clipPath={"url(#" + uid + "bag)"}>
        <rect x="95" width="300" height="430" fill={"url(#" + uid + "foil)"} />
        <rect x="115" y="89" width="260" height="307" fill="#101110" />
        <rect
          x="115"
          y="89"
          width="260"
          height="307"
          fill={"url(#" + uid + "seeds)"}
          opacity=".13"
        />
        {pct > 0 && (
          <>
            <rect
              x="115"
              width="260"
              y={level}
              height={396 - level}
              fill="#ff5900"
            />
            <rect
              x="115"
              width="260"
              y={level}
              height={396 - level}
              fill={"url(#" + uid + "seeds)"}
              opacity=".53"
            />
          </>
        )}
        <rect x="95" width="300" height="430" fill={"url(#" + uid + "gloss)"} />
        {[32, 36, 40, 44, 48, 52, 64, 70, 402, 408].map((y) => (
          <path
            key={y}
            d={"M100 " + y + "q145 " + (y > 400 ? 24 : -6) + " 290 0"}
            fill="none"
            stroke="#fff"
            opacity=".23"
            strokeWidth="2"
          />
        ))}
        <path
          d="M113 73L163 84 126 84 111 226ZM375 71L351 89 372 208ZM101 407L146 381 121 405 188 422Z"
          fill="#fff"
          opacity=".15"
        />
        <rect
          x="148"
          y="166"
          width="194"
          height="111"
          fill="white"
          stroke="#171614"
          strokeWidth="2"
        />
        <image href="/brand/mark.svg" x="157" y="195" width="41" height="41" />
        <text x="266" y="235" textAnchor="middle" fontSize="52">
          ROAST
        </text>
        <path d="M165 244H325" stroke="#171614" />
        <text
          x="245"
          y="265"
          textAnchor="middle"
          fontSize="16"
          letterSpacing="1.5"
        >
          {beans[b.recipe.id].country.split("|")[1].toUpperCase()} / 0
          {b.recipe.id + 1}
        </text>
      </g>
      {Array.from({ length: 21 }, (_, n) => (
        <path
          key={n}
          d={"M404 " + (89 + n * 15.35) + "h" + (n % 5 ? 9 : 19)}
          stroke="white"
          opacity=".72"
          strokeWidth="2"
        />
      ))}
      <path d={"M397 " + level + "l16 -9v18Z"} fill="#ff5900" />
      <text x="425" y={level + 6} fontSize="21" fill="white">
        {Math.round(pct * 100)}%
      </text>
    </svg>
  );
}

type Refill = { lines: Line[]; buy: (l: Line) => void };
export function Again({ b, t, lines, buy }: Refill & { b: Pouch; t: Text }) {
  if (b.weight < 250)
    return (
      <a className="reorder" href="/box">
        {t("صندوق التذوّق|Tasting box")}
      </a>
    );
  const l = reorder(b);
  const full = lines.some(
    (x) =>
      x.id === b.recipe.id &&
      x.weight === b.weight &&
      x.grind === b.grind &&
      x.qty >= 99,
  );
  return (
    <button
      className="reorder"
      disabled={!l || full}
      onClick={() => {
        if (l) buy(l);
      }}
    >
      <ShoppingBag size={18} />
      {t(
        !l
          ? "غير متاح للطلب|Unavailable to reorder"
          : full
            ? "بلغت حد السلة|Cart limit reached"
            : "أعد الطلب|Reorder",
      )}
    </button>
  );
}
export function Shelf(
  props: Shared &
    Refill & {
      favorites: import("./comparison").Favorite[];
      brew: (r: Recipe, uid: string, key?: string) => void;
      en: boolean;
      active: string;
    },
) {
  const { bags, t, num, save, brew, en, active } = props;
  const [chosenRecipe, chooseRecipe] = useState("");
  const [chosen, select] = useState(""),
    [dose, input] = useState<string | null>(null);
  const b = bags.find((x) => x.uid === chosen) ?? bags[0];
  const pretty = (x: number) => num(x) + t(" غ| g");
  const date = (d: string | number) =>
    new Date(typeof d === "number" ? d : d + "T12:00:00").toLocaleString(
      locale(en),
      {
        day: "numeric",
        month: "short",
        year: "numeric",
        ...(typeof d === "number"
          ? { hour: "2-digit", minute: "2-digit" }
          : {}),
      },
    );
  const head = (
    <div className="shelfHead">
      <h1>{t("رف البن|Bean shelf")}</h1>
      <AddPouch
        {...props}
        save={(list) => {
          save(list);
          select("");
          input(null);
          chooseRecipe("");
        }}
      />
    </div>
  );
  if (!b)
    return (
      <div className="shelf">
        {head}
        <div className="shelfEmpty">
          <div>
            <small>ROAST / 00</small>
            <h2>{t("ما على الرف أكياس بعد.|Your shelf is empty.")}</h2>
            <p>
              {t(
                "أضف كيسًا يدويًا أو افتح آخر إيصال. اختره عند التحضير لنخصم الجرعة بعد اكتمال المؤقت.|Add a bag or open your last receipt. Select it when brewing to deduct your dose once the timer finishes.",
              )}
            </p>
            <button onClick={() => props.go("/receipt")}>
              {t("آخر إيصال|Last receipt")}
            </button>
          </div>
          <Bag id={6} />
        </div>
      </div>
    );
  const compatible = props.favorites.filter((f) => f.r.id === b.recipe.id),
    favorite = compatible.find((f) => f.key === chosenRecipe);
  const n = balance(b),
    r = favorite?.r ?? b.recipe,
    d = dose === null ? r.dose : Number(dose),
    ok = Number.isInteger(d) && d >= 1 && d <= 80;
  return (
    <div className="shelf">
      {head}
      {bags.length > 1 && (
        <div className="shelfTabs">
          {bags.map((x, i) => (
            <button
              aria-pressed={x === b}
              key={x.uid}
              onClick={() => {
                select(x.uid);
                input(null);
                chooseRecipe("");
              }}
            >
              {num(bags.length - i)} · {t(beans[x.recipe.id].name)} ·{" "}
              {pretty(balance(x))}
            </button>
          ))}
        </div>
      )}
      <div className="shelfPanel">
        <div className="silo">
          <div className="stampRow">
            <b>ROAST / RESERVE</b>
            <span>LOT / 0{r.id + 1}</span>
          </div>
          <Gauge b={b} />
          <div className="siloFooter">
            <span>
              {t("فُتح في |Opened ")}
              {date(b.opened)}
            </span>
            <b>{t(grinds[b.grind])}</b>
          </div>
        </div>
        <div className="shelfDetail">
          <small>HOME STOCK / 0{r.id + 1}</small>
          <h2>
            {t(beans[r.id].name)} <span>{t(beans[r.id].country)}</span>
          </h2>
          <p>{t(beans[r.id].notes)}</p>
          <div className="totals">
            <div>
              <span>{t("المتبقي في الكيس|Coffee left")}</span>
              <strong className="grams">{pretty(n)}</strong>
            </div>
            <div>
              <span>{t("تحضيرات كاملة|Full brews")}</span>
              <strong className="servings">
                {ok ? num(portions(b, d)) : "—"}
              </strong>
            </div>
          </div>
          <meter
            value={n}
            min={0}
            max={b.weight}
            aria-label={t("رصيد الكيس|Bag balance")}
          />
          <div className="shelfRow">
            <span>
              {t("وزن الكيس|Bag size")} · {pretty(b.weight)}
            </span>
            <span>
              {t("استهلاك مسجّل|Logged use")} · {pretty(b.initial - n)}
            </span>
          </div>
          {compatible.length > 0 && (
            <label className="shelfRecipe">
              {t("وصفة التحضير|Brew recipe")}
              <select
                value={chosenRecipe}
                onChange={(e) => {
                  chooseRecipe(e.target.value);
                  input(null);
                }}
              >
                <option value="">{t("وصفة الكيس|Bag recipe")}</option>
                {compatible.map((f) => (
                  <option key={f.key} value={f.key}>
                    ★ {f.name}
                  </option>
                ))}
              </select>
            </label>
          )}
          <div className="doseBox">
            <label>
              {t("الجرعة بالجرام|Dose in grams")}
              <input
                type="number"
                min="1"
                max="80"
                value={dose ?? r.dose}
                onChange={(e) => input(e.target.value)}
              />
            </label>
            <div>
              <strong>{t(methods[r.tool])}</strong>
              <br />
              {ok && n >= d
                ? t("بعد التحضير |After brew ") + pretty(n - d)
                : t("اختر جرعة متاحة|Choose an available dose")}
            </div>
          </div>
          {!ok ? (
            <p role="alert">
              {t("أدخل عددًا صحيحًا من 1 إلى 80|Enter 1–80 whole grams")}
            </p>
          ) : (
            n < d && (
              <div className="shortage">
                {n ? (
                  <>
                    <span>
                      {t(
                        "لا تكفي الكمية للجرعة المختارة.|Not enough for this dose.",
                      )}
                    </span>
                    <button
                      className="useLast"
                      onClick={() => input(String(n))}
                    >
                      {t("استخدم المتبقي |Use last ")}
                      {pretty(n)}
                    </button>
                  </>
                ) : (
                  t("انتهى الكيس.|This bag is empty.")
                )}
              </div>
            )
          )}
          <div className="row">
            <button
              className="btn startBag"
              disabled={active !== b.uid && (!ok || d > n)}
              onClick={() =>
                active === b.uid
                  ? props.go("/brew")
                  : brew({ ...r, dose: d }, b.uid, favorite?.key)
              }
            >
              <Timer />
              {t(
                active === b.uid
                  ? "العودة للمؤقت|Return to timer"
                  : "حضّر من الكيس|Brew from bag",
              )}
            </button>
            <Again {...props} b={b} />
          </div>
        </div>
      </div>
      <div className="shelfRow logHead">
        <button className="under" onClick={() => props.go("/compare")}>
          {t("المقارنة والمفضلة|Compare & favorites")}
        </button>
        <h3>{t("سجل الكيس|Bag history")}</h3>
        <button className="under" onClick={() => props.go("/journal")}>
          {t("دفتر التحضير|Journal")}
        </button>
      </div>
      {b.uses.map((u) => (
        <div className="useRow" key={u.stamp}>
          <div>
            <strong>
              {t("استهلاك |Used ")}
              {pretty(u.grams)}
            </strong>
            <span>{date(u.at)}</span>
          </div>
          {u.undo ? (
            <b className="reversed">
              {t("أُعيد للرصيد |Restored ")}
              {date(u.undo)}
            </b>
          ) : (
            <button
              className="reverse"
              onClick={() => {
                if (
                  confirm(
                    t(
                      "إعادة الجرعة للرصيد مع إبقاء سجل التحضير؟|Return dose to balance and keep journal entry?",
                    ),
                  )
                )
                  save(reverse(bags, b.uid, u.stamp, Date.now()));
              }}
            >
              <RotateCcw size={16} />
              {t("تراجع عن الخصم|Undo deduction")}
            </button>
          )}
        </div>
      ))}
      <div className="useRow">
        <b>{t("رصيد البداية|Starting balance")}</b>
        {pretty(b.initial)}
      </div>
    </div>
  );
}
