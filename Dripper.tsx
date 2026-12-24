import { useId, useSyncExternalStore } from "react";
import { levels, still } from "./brewmode";
import { plan, type Recipe } from "./domain";

const query = "(prefers-reduced-motion: reduce)";
function watch(changed: () => void) {
  const media = matchMedia(query);
  media.addEventListener("change", changed);
  return () => media.removeEventListener("change", changed);
}
const shapes = [
  {
    // V60 over a glass server.
    brewer: "M14 12H106L68 74H52Z",
    top: 18,
    bottom: 74,
    server: "M44 86H76V94Q104 114 104 152Q104 182 86 182H34Q16 182 16 152Q16 114 44 94Z",
    from: 182,
    to: 112,
  },
  {
    // French press.
    brewer: "M24 34H96V176Q96 182 90 182H30Q24 182 24 176Z",
    top: 54,
    bottom: 182,
    server: "",
    from: 0,
    to: 0,
  },
  {
    // AeroPress on a cup.
    brewer: "M38 26H82V112H38Z",
    top: 40,
    bottom: 112,
    server: "M26 128H94L88 176Q87 182 81 182H39Q33 182 32 176Z",
    from: 182,
    to: 138,
  },
];
/** Decorative: the numbers beside it carry the same information as text. */
export function Dripper({
  r,
  seconds,
  step,
  started,
  done,
}: {
  r: Recipe;
  seconds: number;
  step: number;
  started: boolean;
  done: boolean;
}) {
  const id = useId();
  const calm = useSyncExternalStore(watch, () => matchMedia(query).matches);
  const total = plan(r).total,
    x = shapes[r.tool];
  const now = !started && !done
    ? { water: 0, coffee: 0, plunger: 0, pouring: false }
    : calm
      ? still(r, step, done)
      : levels(r, seconds);
  // The V60 cone never holds the full recipe, so its scale is shorter.
  const room = r.tool === 0 ? total * 0.42 : total,
    share = Math.min(1, now.water / room),
    // A cone fills by volume: height grows with the cube root.
    level = r.tool === 0 ? Math.cbrt(share) : share,
    surface = x.bottom - (x.bottom - x.top) * level,
    cup = x.from - (x.from - x.to) * Math.min(1, now.coffee / total);
  const press =
    r.tool === 1
      ? now.plunger
        ? 150
        : 40
      : 40 + (x.bottom - 46) * now.plunger;
  const bed = r.tool === 0 ? 58 : r.tool === 1 ? 170 : 103;
  return (
    <svg
      className="dripper"
      viewBox="0 0 120 190"
      aria-hidden="true"
      data-level={Math.round((now.coffee / total) * 100)}
      data-motion={calm ? "still" : "live"}
    >
      <defs>
        <clipPath id={id + "a"}>
          <path d={x.brewer} />
        </clipPath>
        {x.server && (
          <clipPath id={id + "b"}>
            <path d={x.server} />
          </clipPath>
        )}
      </defs>
      <path d={x.brewer} fill="#ffffff12" />
      <g clipPath={`url(#${id}a)`}>
        {r.tool === 2 && now.plunger > 0 ? (
          <rect x="0" width="120" y={press} height={x.bottom - press} fill="#a25a2b" />
        ) : (
          <rect x="0" width="120" y={surface} height={190 - surface} fill="#a25a2b" />
        )}
        <rect x="0" width="120" y={bed} height="190" fill="#4a2817" />
      </g>
      {now.pouring && (
        <path
          className="stream"
          d={`M60 0V${surface}`}
          stroke="#cfe6ee"
          strokeWidth="3.5"
          strokeLinecap="round"
        />
      )}
      {x.server && (
        <>
          <path d={x.server} fill="#ffffff12" />
          <g clipPath={`url(#${id}b)`}>
            <rect x="0" width="120" y={cup} height={190 - cup} fill="#8a4319" />
            {now.coffee > 0 && (
              <rect x="0" width="120" y={cup} height="2.5" fill="#e08a4d" />
            )}
          </g>
          {now.coffee > 0 && !done && (
            <path
              d={`M60 ${r.tool === 0 ? 78 : 116}V${cup}`}
              stroke="#c06a35"
              strokeWidth="2"
              strokeDasharray="5 5"
            />
          )}
        </>
      )}
      <g
        fill="none"
        stroke="#e9e5e1"
        strokeWidth="3"
        strokeLinejoin="round"
        strokeLinecap="round"
      >
        {r.tool === 0 && (
          <path d="M6 12H114M14 12L52 74H68L106 12M36 78H84M103 20Q120 22 112 38L95 40M38 18L56 68M82 18L64 68" />
        )}
        {r.tool === 1 && (
          <>
            <path d="M24 34V176Q24 182 30 182H90Q96 182 96 176V34M18 34H102M20 26H100M96 62H114V142H96" />
            <path
              d={`M60 ${press - 34 < 8 ? 8 : press - 62}V${press}M30 ${press}H90`}
            />
          </>
        )}
        {r.tool === 2 && (
          <>
            <path d="M38 26V112H82V26M30 30H90M30 118H90M94 138H108V162H91" />
            <path d={`M46 ${press - 32}V${press}H74V${press - 32}M40 ${press - 32}H80`} />
          </>
        )}
        {x.server && <path d={x.server} />}
        {r.tool === 0 && <path d="M100 126Q118 128 116 146Q114 164 101 168" />}
      </g>
    </svg>
  );
}
