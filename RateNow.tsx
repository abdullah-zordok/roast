import { useId } from "react";
import { Star } from "lucide-react";
import type { Entry } from "./domain";

/** Asks about the cup on the finished timer. Every change goes to the journal. */
export function RateNow({
  entry,
  save,
  t,
}: {
  entry: Entry;
  save: (patch: Partial<Pick<Entry, "score" | "notes">>) => void;
  t: (s: string) => string;
}) {
  const id = useId();
  return (
    <section className="rateNow" aria-labelledby={id}>
      <h3 id={id}>{t("كيف كان الكوب؟|How was the cup?")}</h3>
      <div
        className="stars"
        role="group"
        aria-label={t("تقييم الكوب من 5|Cup rating out of 5")}
      >
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            aria-label={n + " / 5"}
            aria-pressed={entry.score === n}
            className={n <= entry.score ? "lit" : ""}
            onClick={() => save({ score: entry.score === n ? 0 : n })}
          >
            <Star aria-hidden="true" />
          </button>
        ))}
      </div>
      <label>
        {t("ملاحظات التذوّق|Tasting notes")}
        <textarea
          dir="auto"
          rows={2}
          maxLength={500}
          value={entry.notes}
          placeholder={t(
            "مثلًا: حلاوة أوضح بعد ما برد|For example: sweeter as it cooled",
          )}
          onChange={(e) => save({ notes: e.target.value })}
        />
      </label>
      <p role="status">
        {t(
          entry.score || entry.notes
            ? "انحفظ في دفتر التحضير|Saved in your journal"
            : "التحضير في دفترك، وتقييمك ينحفظ تلقائيًا|This brew is in your journal. Your rating saves automatically",
        )}
      </p>
    </section>
  );
}
