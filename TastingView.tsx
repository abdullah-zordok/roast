import { useId } from "react";
import "./tasting.css";
import { beans, flavors, methods, type Recipe } from "./domain";
import { type Pouch, balance } from "./shelf";
import {
  cupRecipe,
  cupState,
  rated,
  blankCup,
  startSession,
  updateCup,
  type Session,
} from "./tasting";
import { Play, Check, Heart } from "lucide-react";
function CupArt({ i }: { i: number }) {
  const id = useId();
  return (
    <svg aria-hidden="true" className="ceramic" viewBox="0 0 260 206">
      <defs>
        <radialGradient id={id + "c"} cx=".6" cy=".35">
          <stop stopColor={["#803311", "#60240b", "#441a08"][i]} />
          <stop offset=".9" stopColor="#281208" />
          <stop offset="1" stopColor="#b85214" />
        </radialGradient>
        <linearGradient id={id + "s"} x2=".6" y2="1">
          <stop stopColor="#fff" />
          <stop offset="1" stopColor="#b5c7c4" />
        </linearGradient>
      </defs>
      <ellipse cx="123" cy="111" rx="94" ry="89" fill="#0003" />
      <circle
        cx="116"
        cy="102"
        r="93"
        fill={"url(#" + id + "s)"}
        stroke="#191919"
        strokeWidth="2"
      />
      <circle
        cx="116"
        cy="102"
        r="83"
        stroke={["#ed4b00", "#084535", "#171614"][i]}
        strokeDasharray={["1 0", "6 5", "2 6"][i]}
        strokeWidth="5"
        fill="none"
      />
      <g transform={"rotate(" + [-23, 6, 27][i] + " 116 102)"}>
        <path
          d="M176 78H210a24 24 0 0 1 0 48H176V110H209a8 8 0 0 0 0-16H176Z"
          fill="white"
          stroke="#171614"
          strokeWidth="2"
        />
        <circle cx="118" cy="108" r="70" fill="#0003" />
        <circle
          cx="116"
          cy="102"
          r="69"
          fill="white"
          stroke="#171614"
          strokeWidth="2"
        />
        <circle
          cx="116"
          cy="102"
          r="60"
          fill={"url(#" + id + "c)"}
          stroke="#bcc9c7"
          strokeWidth="4"
        />
        <path
          d="M68 97Q74 58 111 55"
          stroke="white"
          opacity=".76"
          strokeWidth="5"
          fill="none"
          strokeLinecap="round"
        />
        {Array.from({ length: 19 }, (_, j) => (
          <circle
            key={j}
            transform={"rotate(" + (j * 7 + i * 20) + " 116 102)"}
            cx="166"
            cy={102 - (j % 3) * 3}
            r={1 + (j % 4) * 0.67}
            fill="#df8d42"
            opacity=".81"
          />
        ))}
      </g>
    </svg>
  );
}
type Props = {
  bags: Pouch[];
  state: Session | null;
  set: (s: Session | null) => void;
  t: (s: string) => string;
  num: (n: number) => string;
  g: (n: number) => string;
  go: (s: string) => void;
  runCup: (s: Session, b: Pouch) => void;
  active: boolean;
  resume: () => void;
  repeat: (r: Recipe, uid: string) => void;
};
export function Tasting({
  bags,
  state,
  set,
  t,
  num,
  g,
  go,
  runCup,
  active,
  resume,
  repeat,
}: Props) {
  const s = state ?? startSession(bags);
  const { cups, index, winner, dose, tool } = s;
  const selected = cups.map((c) => bags.find((b) => b.uid === c.uid)!);
  const count = cups.filter(rated).length;
  const finished = count === 3;
  const patch = (p: Partial<Session>) => set({ ...s, ...p });
  const locked =
    cups.some(
      (c, i) =>
        cupState(c, selected[i], dose) === "done" ||
        c.notes.length ||
        c.balance ||
        c.score,
    ) || active;
  const title = (
    <div className="flightTitle">
      <div>
        <small>ROAST / CUPPING</small>
        <h1>{t("جلسة التذوّق|Tasting session")}</h1>
        <button className="under" onClick={() => go("/brew-notes/experiment")}>
          {t("تجربة وصفة A/B|A/B recipe experiment")}
        </button>
      </div>
      <div className="flightProgress" role="status">
        {t("تقييم الأكواب|Cups rated")} <bdi>{count} / 3</bdi>
        <progress max="3" value={count} />
      </div>
    </div>
  );
  if (cups.length < 3)
    return (
      <div className="cupping">
        {title}
        <div className="flightEmpty">
          <CupArt i={0} />
          <h2>
            {t("اختر ثلاثة محاصيل مختلفة|You need three distinct coffees")}
          </h2>
          <p>
            {t(
              "أضف أكياسًا للرف يدويًا أو انقلها من إيصال صندوق التذوّق.|Add bags to your shelf or transfer them from a tasting box receipt.",
            )}
          </p>
          <div className="row">
            <button className="btn" onClick={() => go("/shelf")}>
              {t("رف البن|Bean shelf")}
            </button>
            <button onClick={() => go("/box")}>
              {t("صندوق التذوّق|Tasting box")}
            </button>
          </div>
        </div>
      </div>
    );
  const c = cups[index],
    bag = selected[index],
    status = cupState(c, bag, dose);
  const edit = (values: Partial<typeof c>) =>
    set({ ...updateCup(s, values), winner: -1 });
  const labels = ["التوازن|Balance", "التفضيل|Preference"];
  const best = selected[winner];
  return (
    <div className="cupping">
      {title}
      <div className="tastingGrid">
        <div className="tastingBench">
          <div className="flightCups">
            {cups.map((item, i) => {
              const b = selected[i],
                bean = beans[b.recipe.id];
              return (
                <button
                  key={i}
                  className="cupChoice"
                  aria-pressed={index === i}
                  onClick={() => patch({ index: i, winner: -1 })}
                >
                  <span dir="ltr">
                    0{i + 1}{" "}
                    {winner === i ? (
                      <Heart size={17} fill="currentColor" />
                    ) : rated(item) ? (
                      <Check size={17} />
                    ) : null}
                  </span>
                  <CupArt i={i} />
                  <strong>{t(bean.name)}</strong>
                  <em>{t(bean.country)}</em>
                  <b>
                    {cupState(item, b, dose) === "done"
                      ? t("تم التحضير|Brewed")
                      : g(balance(b))}
                  </b>
                </button>
              );
            })}
          </div>
          <div className="sharedBrew">
            <label>
              {t("طريقة موحّدة|Shared method")}
              <select
                disabled={locked}
                value={tool}
                onChange={(e) => patch({ tool: Number(e.target.value) })}
              >
                {methods.map((m, i) => (
                  <option key={i} value={i}>
                    {t(m)}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {t("لكل كوب|Per cup")}
              <select
                disabled={locked}
                value={dose}
                onChange={(e) => patch({ dose: Number(e.target.value) })}
              >
                {[10, 15, 20].map((d) => (
                  <option key={d} value={d}>
                    {g(d)}
                  </option>
                ))}
              </select>
            </label>
            <div>
              {t("الماء|Water")}
              <strong>{g(dose * cupRecipe(s, bag).ratio)}</strong>
            </div>
          </div>
        </div>
        <div className="cupPanel" tabIndex={-1}>
          {finished && winner >= 0 ? (
            <div className="winner">
              <Heart fill="#ff5900" size={42} />
              <h2>{t("الكوب المفضّل|Favorite cup")}</h2>
              <h3>
                {t(beans[best.recipe.id].name)} ·{" "}
                <bdi>{cups[winner].score}/5</bdi>
              </h3>
              <p>{cups[winner].notes.map((n) => t(flavors[n])).join(" · ")}</p>
              {balance(best) < dose && (
                <p role="status">
                  {t("المتبقي أقل من الجرعة|Not enough coffee left")}
                </p>
              )}
              <button
                className="btn repeatCup"
                disabled={active || balance(best) < dose}
                onClick={() => repeat(cupRecipe(s, best), best.uid)}
              >
                {t("كرّر وصفة المفضّل|Repeat favorite recipe")}
              </button>
              <button
                className="planWinner"
                onClick={() => go("/week?source=winner")}
              >
                {t("أسبوع التحضير|Brew week")}
              </button>
              <button onClick={() => go("/beans/" + best.recipe.id)}>
                {t("افتح المحصول|View coffee")}
              </button>
              <button className="under" onClick={() => patch({ winner: -1 })}>
                {t("عدّل التقييم أو الاختيار|Edit ratings or favorite")}
              </button>
            </div>
          ) : (
            <>
              <label>
                {t("الكوب |Cup ")}
                <bdi>0{index + 1}</bdi>
                <select
                  className="cupSource"
                  value={bag.uid}
                  disabled={active || status === "done" || rated(c)}
                  onChange={(e) => edit(blankCup(e.target.value))}
                >
                  {bags.map((b, i) => (
                    <option
                      value={b.uid}
                      key={b.uid}
                      disabled={selected.some(
                        (x, j) => j !== index && x.recipe.id === b.recipe.id,
                      )}
                    >
                      {t(beans[b.recipe.id].name)} · {g(balance(b))} · #{i + 1}
                    </option>
                  ))}
                </select>
              </label>
              {active ? (
                <button className="btn resumeCup" onClick={resume}>
                  {t("ارجع للمؤقت|Return to timer")}
                </button>
              ) : status === "short" ? (
                <p role="alert">
                  {t(
                    "البن لا يكفي لهذه الجرعة. يمكنك تقييم كوب جاهز أو بدء جلسة بجرعة أصغر.|Not enough coffee. Rate a prepared cup or start a new session with a smaller dose.",
                  )}
                </p>
              ) : status === "done" ? (
                <button className="under" onClick={() => go("/journal")}>
                  ✓ {t("سُجّل التحضير · الدفتر|Brew logged · Journal")}
                </button>
              ) : (
                <button className="btn heatCup" onClick={() => runCup(s, bag)}>
                  <Play size={17} />
                  {t("ابدأ تحضير الكوب|Start brewing cup")} · {g(dose)}
                </button>
              )}
              <p>
                {t(
                  status === "done"
                    ? "حُسمت الجرعة مرة واحدة. لن يتغيّر الرصيد بالتقييم.|Dose deducted once. Rating won’t change your stock."
                    : "يمكنك تقييم كوب جاهز دون خصم أي بن.|Rate an existing cup without using shelf stock.",
                )}
              </p>
              <strong>{t("ماذا تذوّقت؟|What did you taste?")}</strong>
              <div className="tasteNotes">
                {flavors.map((f, i) => (
                  <button
                    key={i}
                    aria-pressed={c.notes.includes(i)}
                    onClick={() =>
                      edit({
                        notes: c.notes.includes(i)
                          ? c.notes.filter((x) => x !== i)
                          : [...c.notes, i],
                      })
                    }
                  >
                    {t(f)}
                  </button>
                ))}
              </div>
              {(["balance", "score"] as const).map((key, i) => (
                <div
                  className={"rating " + key}
                  role="group"
                  aria-label={t(labels[i])}
                  key={key}
                >
                  <strong>{t(labels[i])}</strong>
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      key={n}
                      aria-pressed={c[key] === n}
                      onClick={() => edit({ [key]: n })}
                    >
                      {num(n)}
                    </button>
                  ))}
                </div>
              ))}
              {!finished ? (
                <button
                  className="btn nextCup"
                  disabled={!rated(c)}
                  onClick={() => {
                    patch({ index: cups.findIndex((x) => !rated(x)) });
                    document.querySelector<HTMLElement>(".cupPanel")?.focus();
                  }}
                >
                  {t("الكوب التالي|Next cup")}
                </button>
              ) : (
                <button
                  className="btn chooseCup"
                  onClick={() => {
                    patch({ winner: index });
                    document.querySelector<HTMLElement>(".cupPanel")?.focus();
                  }}
                >
                  <Heart size={18} />
                  {t("اختر هذا الكوب مفضّلًا|Choose this favorite")}
                </button>
              )}
            </>
          )}
        </div>
      </div>
      {finished && (
        <section className="fullScores">
          <h2>{t("نتيجة التذوّق|Tasting results")}</h2>
          <p>
            {t(
              "اختر كوبًا ثم أكّد المفضّل. الدرجات من خمسة.|Select a cup, then confirm your favorite. Scores out of five.",
            )}
          </p>
          {cups.map((x, i) => (
            <button
              key={i}
              aria-pressed={winner === i}
              onClick={() => {
                patch({ index: i, winner: -1 });
                document.querySelector<HTMLElement>(".cupPanel")?.focus();
                document
                  .querySelector(".cupPanel")
                  ?.scrollIntoView({ block: "center" });
              }}
            >
              <strong>
                {winner === i ? "★ " : ""}
                {t(beans[selected[i].recipe.id].name)}
              </strong>
              <span>{x.notes.map((n) => t(flavors[n])).join(" · ")}</span>
              {[x.balance, x.score].map((score, j) => (
                <span key={j}>
                  {t(labels[j])} <bdi>{score}/5</bdi>
                  <i aria-hidden="true">
                    <i style={{ width: score * 20 + "%" }} />
                  </i>
                </span>
              ))}
            </button>
          ))}
        </section>
      )}
      <div className="row sessionLinks">
        <button className="under" onClick={() => go("/shelf")}>
          {t("رف البن|Bean shelf")}
        </button>
        {state && (
          <button
            className="under"
            disabled={active}
            onClick={() => {
              if (
                confirm(
                  t(
                    "مسح تقييمات الجلسة الحالية فقط؟ ستبقى التحضيرات في الدفتر.|Clear this session’s ratings? Logged brews will remain.",
                  ),
                )
              )
                set(null);
            }}
          >
            {t("جلسة جديدة|New session")}
          </button>
        )}
      </div>
    </div>
  );
}
