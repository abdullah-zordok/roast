import { useState } from "react";
import { beans, available, roasts } from "./domain";
import { Bag } from "./Art";
import { flights, readBox, totals, type Trio } from "./box";
type Props = {
  t: (s: string) => string;
  num: (n: number) => string;
  money: (n: number) => string;
  g: (n: number) => string;
  box: Trio | null;
  commit: (v: Trio | null) => void;
  go: (s: string) => void;
};
export function BoxView({ t, num, money, g, box, commit, go }: Props) {
  const [draft, update] = useState<Trio>(
    box ?? { ids: flights[0], weight: 60 },
  );
  const { ids, weight } = draft,
    { cost, grams, cups } = totals(draft);
  return (
    <div className="trio">
      <div className="trioTitle">
        <small>ROAST / FLIGHT 03</small>
        <h1>{t("صندوق التذوّق|Tasting box")}</h1>
      </div>
      <div className="crate" aria-hidden="true">
        <div className="stampLine" dir="ltr">
          <img src="/brand/inverse.svg" alt="" /> ROAST{" "}
          <span>3 × {weight} G</span>
        </div>
        <div className="pouches">
          {ids.map((id, i) => (
            <div key={i}>
              <Bag key={id} id={id} weight={weight} />
              <b dir="ltr">0{i + 1}</b>
            </div>
          ))}
        </div>
        <div className="crateEdge" dir="ltr">
          SINGLE ORIGIN <span>◆ ◆ ◆</span> TASTING SERIES
        </div>
      </div>
      <div className="trioPicker">
        <div className="choices">
          {flights.map((group, i) => (
            <button
              key={i}
              aria-pressed={group.join() === ids.join()}
              onClick={() => update({ ...draft, ids: group })}
            >
              {t(
                i
                  ? "فاكهية متقاربة|Fruit forward"
                  : "من الفاتح للداكن|Light to dark",
              )}
            </button>
          ))}
        </div>
        {ids.map((id, i) => (
          <label className="slot" key={i}>
            <b dir="ltr">0{i + 1}</b>
            <select
              aria-label={t("المحصول |Coffee ") + num(i + 1)}
              value={id}
              onChange={(e) =>
                update({
                  ...draft,
                  ids: ids.map((x, j) =>
                    i === j ? Number(e.target.value) : x,
                  ),
                })
              }
            >
              {beans.map((b, j) => (
                <option
                  value={j}
                  key={j}
                  disabled={
                    !available(j, weight) || (j !== id && ids.includes(j))
                  }
                >
                  {t(b.country)} · {t(b.name)}
                  {!available(j, weight) ? t(" (نفد)| (sold out)") : ""}
                </option>
              ))}
            </select>
            <span>
              {t(roasts[beans[id].roast])} · {t(beans[id].notes)}
            </span>
          </label>
        ))}
        <div className="sampleSize">
          <strong>{t("وزن كل كيس|Per bag")}</strong>
          {[60, 100].map((w) => (
            <button
              key={w}
              aria-pressed={weight === w}
              onClick={() => update({ ...draft, weight: w })}
            >
              {g(w)}
            </button>
          ))}
        </div>
        <div className="trioSummary" role="status">
          <strong>{money(cost)}</strong>
          <span>
            {g(grams)} · {num(cups)} {t("جرعات × |brews × ")}
            {g(20)}
          </span>
        </div>
        <button
          className="btn addTrio"
          disabled={!readBox(draft)}
          onClick={() => {
            commit(draft);
            go("/cart");
          }}
        >
          {t(
            box
              ? "حدّث الصندوق في السلة|Update box in cart"
              : "أضف الصندوق للسلة|Add box to cart",
          )}
        </button>
        <p>
          {t(
            "حبوب كاملة · صندوق تجريبي واحد لكل طلب|Whole beans · One sample box per order",
          )}
        </p>
      </div>
    </div>
  );
}
export function BoxLine({
  box,
  t,
  g,
  money,
  editing,
  go,
  commit,
}: { editing: boolean } & Props) {
  if (!box) return null;
  return (
    <article className="boxLine">
      <div className="miniFlight">
        {box.ids.map((id) => (
          <Bag key={id} id={id} weight={box.weight} />
        ))}
      </div>
      <div>
        <h3>
          {t("صندوق التذوّق|Tasting box")} · {money(totals(box).cost)}
        </h3>
        {box.ids.map((id) => t(beans[id].name)).join(" / ")}
        <br />
        {t("حبوب كاملة|Whole beans")} · 3 × {g(box.weight)}
        {editing && (
          <div className="row">
            <button onClick={() => go("/box")}>
              {t("عدّل الصندوق|Edit box")}
            </button>
            <button className="under" onClick={() => commit(null)}>
              {t("حذف|Remove")}
            </button>
          </div>
        )}
      </div>
    </article>
  );
}
