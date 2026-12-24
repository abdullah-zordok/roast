import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { base, beans, plan, price, roasts } from "../domain";
import { poured } from "../brewmode";
import { ArrowDown, Volume2, VolumeX } from "lucide-react";
import { at, crack, degrees, heatAt, levelOf, onGauge, placeOf, targets } from "./timeline";
import { coffeeFor, ofLevel } from "./match";
import type { RoastFilm } from "./scene";
import { createSound } from "./sound";
import "./film.css";

type Props = {
  en: boolean;
  t: (label: string) => string;
  money: (halalas: number) => string;
  link: (to: string, title: string, cls?: string) => ReactNode;
  add: (id: number) => void;
  inCart: (id: number) => number;
  /** Tells the shop which roast level the visitor ended up with. */
  onRoast: (level: number) => void;
};

const stages: [number, string][] = [
  [0.04, "حبّة خضراء|Green bean"],
  [0.25, "تجفّ وتصفرّ|Drying"],
  [crack, "تتحمّر|Browning"],
  [0.68, "فاتح|Light"],
  [0.86, "متوسط|Medium"],
  [2, "داكن|Dark"],
];
/** When each piece of text is on screen: [in, fully in, starts leaving, gone]. */
const cues: Record<string, number[]> = {
  open: [-2, -1, at.hero - 0.005, at.hero + 0.025],
  tools: [at.hero, at.hero + 0.03, at.tasted, at.tasted + 0.02],
  roast: [at.hero + 0.025, at.hero + 0.05, at.roasted, at.roasted + 0.02],
  grind: [at.grind - 0.02, at.grind, at.ground - 0.01, at.ground + 0.01],
  pour: [at.pour - 0.005, at.pour + 0.012, at.poured - 0.005, at.poured + 0.01],
  taste: [at.taste - 0.005, at.taste + 0.012, at.tasted - 0.005, at.tasted + 0.01],
  serve: [at.serve - 0.03, at.serve - 0.01, 2, 3],
};
type RGB = [number, number, number];
const rgb = (hex: string) =>
  [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as RGB;
const orange = rgb("#ff5900"),
  ink = rgb("#171614");
const blend = (a: RGB, b: RGB, from: number, to: number, x: number) => {
  const k = Math.min(1, Math.max(0, (x - from) / (to - from)));
  return a.map((v, i) => v + (b[i] - v) * k) as RGB;
};
const paper = "#f3f1ee";
/** The backdrop darkens as the bean does, then follows the coffee: grinder, paper, cup, shelf. */
function backdrop(p: number, heat: number) {
  let c = blend(orange, rgb("#c23a00"), 0.05, 0.4, heat);
  c = blend(c, rgb("#7a2200"), 0.4, 0.75, heat);
  c = blend(c, rgb("#3b1105"), 0.75, 1, heat);
  c = blend(c, ink, at.roasted, at.swarm, p);
  // The dark falls away upwards as the grounds drop into the daylight over the dripper.
  const line = 1 - (p - 0.572) / 0.03;
  if (line < 1 && line > 0) {
    const y = (line * 100).toFixed(1) + "%";
    return `linear-gradient(#171614 ${y}, ${paper} ${y})`;
  }
  if (line <= 0) c = rgb(paper);
  c = blend(c, rgb("#1c0a04"), at.poured + 0.008, at.dive, p);
  c = blend(c, orange, at.tasted + 0.012, at.serve - 0.022, p);
  return `rgb(${c.map(Math.round).join()})`;
}
/** Rises from a to b, falls from c to d. */
const span = (a: number, b: number, c: number, d: number, x: number) =>
  Math.max(0, Math.min(1, (x - a) / (b - a), (d - x) / (d - c)));
const clock = (s: number) => Math.floor(s / 60) + ":" + String(Math.floor(s % 60)).padStart(2, "0");

export function Film({ en, t, money, link, add, inCart, onRoast }: Props) {
  const root = useRef<HTMLElement>(null),
    canvas = useRef<HTMLCanvasElement>(null),
    number = useRef<HTMLSpanElement>(null),
    time = useRef<HTMLSpanElement>(null),
    grams = useRef<HTMLSpanElement>(null),
    needle = useRef<HTMLElement>(null);
  // null keeps following the scroll. A number is the heat the visitor stopped at.
  const [stop, setStop] = useState<number | null>(null),
    [stage, setStage] = useState(0),
    [id, setId] = useState(() => coffeeFor(0.77)),
    [still, setStill] = useState(false),
    // The fire has reached the chosen stop, and the bean has left the fire.
    [held, setHeld] = useState(false),
    [roasted, setRoasted] = useState(false),
    [loud, setLoud] = useState(false),
    [drawn, setDrawn] = useState(false);
  const live = useRef({ stop, en, id, heat: 0, film: null as RoastFilm | null, loud, added: -9, time: 0, ctx: null as AudioContext | null, play: null as ReturnType<typeof createSound> | null });
  Object.assign(live.current, { stop, en, id, loud });
  const recipe = useMemo(() => plan(base), []);

  useLayoutEffect(() => {
    const calm = matchMedia("(prefers-reduced-motion: reduce)");
    const check = () => setStill(calm.matches);
    check();
    calm.addEventListener("change", check);
    return () => calm.removeEventListener("change", check);
  }, []);

  function label() {
    const { film, id } = live.current,
      b = beans[id];
    const print = () =>
      film?.label({
        id,
        country: b.country.split("|")[1].toUpperCase(),
        name: b.name.split("|")[1].toUpperCase(),
        weight: "250 G",
      });
    document.fonts.load('800 40px "Barlow Condensed"').then(print, print);
  }
  useEffect(label, [id]);
  useEffect(() => {
    if (held || roasted) onRoast(beans[id].roast);
  }, [held, roasted, id]);
  useEffect(
    () => () => {
      void live.current.ctx?.close().catch(() => {});
      live.current.ctx = live.current.play = null;
    },
    [],
  );

  useEffect(() => {
    const section = root.current!;
    if (still) {
      section.removeAttribute("style");
      section.querySelectorAll<HTMLElement>("[data-cue]").forEach((el) => {
        el.removeAttribute("style");
        el.inert = false;
      });
      setDrawn(false);
      const heat = (live.current.heat = live.current.stop ?? 0.77);
      needle.current!.style.setProperty("--at", String(onGauge(heat)));
      void live.current.ctx?.suspend();
      setLoud(false);
      setStage(stages.findIndex(([to]) => heat < to));
      setId(coffeeFor(heat));
      return;
    }
    const c = canvas.current!,
      parts = [...section.querySelectorAll<HTMLElement>("[data-cue]")],
      pointer = { x: 0, y: 0, tx: 0, ty: 0 };
    let film: RoastFilm | null = null,
      ready = false,
      near = false,
      gone = false,
      frame = 0,
      last = 0,
      clockTime = 0,
      p = -1,
      slow = 0,
      sharp = 1.75;

    function draw(now: number) {
      frame = 0;
      if (gone) return;
      const dt = Math.min(0.1, (now - last) / 1000 || 0.016);
      last = now;
      const box = section.getBoundingClientRect(),
        view = c.parentElement!.clientHeight,
        target = Math.min(1, Math.max(0, -box.top / (box.height - view)));
      p = p < 0 || Math.abs(target - p) > 0.35 ? target : p + (target - p) * (1 - Math.exp(-dt * 9));
      const { stop, en } = live.current,
        fire = heatAt(p),
        heat = stop === null ? fire : Math.min(fire, stop);
      live.current.heat = heat;
      section.style.setProperty("--back", backdrop(p, heat));
      for (const el of parts) {
        const [a, b, d, e] = cues[el.dataset.cue!],
          k = p < b ? (p - a) / (b - a) : p > d ? (e - p) / (e - d) : 1,
          shown = Math.min(1, Math.max(0, k));
        el.style.opacity = String(shown);
        if (el.dataset.cue === "tools") {
          // On tall screens the words take over the top, so these move to the bottom corner.
          const tall = c.clientWidth < c.clientHeight * 0.95;
          el.classList.toggle("f-low", tall && p > at.swarm);
          if (tall) el.style.opacity = String(Math.min(shown, Math.abs(p - at.swarm) / 0.02));
        }
        el.style.visibility = shown ? "visible" : "hidden";
        el.style.translate = `0 ${((p < b ? 1 : -1) * (1 - shown) * 34).toFixed(1)}px`;
        el.inert = shown < 0.5;
      }
      number.current!.textContent = degrees(heat) + "°";
      needle.current!.style.setProperty("--at", onGauge(heat).toFixed(4));
      setHeld(stop !== null && fire >= stop);
      if (p > at.swarm) setRoasted(true);
      setStage(stages.findIndex(([to]) => heat < to));
      if (heat >= crack) setId(coffeeFor(heat));
      const brew = Math.min(1, Math.max(0, (p - at.pour) / (at.poured - 0.012 - at.pour))),
        seconds = brew * recipe.end;
      time.current!.textContent = clock(seconds);
      grams.current!.textContent = String(Math.round(poured(base, seconds)));
      const { ctx, play, loud } = live.current;
      if (ctx && play && loud) {
        // Off the fire, the cracking stops.
        const lit = span(at.hero, at.hero + 0.05, at.roasted, at.roasted + 0.02, p),
          cracking = stop !== null && fire > stop ? 0 : lit;
        play(
          {
            fire: lit * (0.45 + 0.55 * heat),
            cracks: cracking * 11 * span(0.49, 0.54, 0.6, 0.72, heat),
            snaps: cracking * (2 + 16 * span(0.82, 0.9, 1.2, 1.3, heat)),
            grind: span(at.grind - 0.035, at.grind, at.ground - 0.02, at.ground + 0.015, p),
            pour: span(at.pour, at.pour + 0.012, at.poured - 0.03, at.poured - 0.015, p),
            bubbles: 16 * span(at.pour + 0.004, at.pour + 0.02, at.poured - 0.02, at.poured + 0.01, p),
          },
          ctx.currentTime,
          dt,
        );
      }
      if (film && ready) {
        clockTime += dt;
        live.current.time = clockTime;
        pointer.x += (pointer.tx - pointer.x) * (1 - Math.exp(-dt * 4));
        pointer.y += (pointer.ty - pointer.y) * (1 - Math.exp(-dt * 4));
        film.render({ p, heat, time: clockTime, px: pointer.x, py: pointer.y, side: en ? 1 : -1, added: clockTime - live.current.added });
        // Trade sharpness for smoothness on devices that cannot keep up.
        slow = dt > 0.032 ? slow + 1 : Math.max(0, slow - 0.5);
        if (slow > 24 && sharp > 0.8) {
          sharp = sharp > 1.2 ? 1.1 : 0.75;
          slow = 0;
          film.sharpness(sharp);
          measure();
        }
      }
      if (near && !document.hidden) frame = requestAnimationFrame(draw);
    }
    const wake = () => {
      if (!frame && near && !document.hidden) {
        last = performance.now();
        frame = requestAnimationFrame(draw);
      }
    };
    function measure() {
      const box = c.parentElement!;
      film?.resize(box.clientWidth, box.clientHeight);
    }
    const hush = () => {
      const { ctx, loud } = live.current;
      if (ctx) void (near && loud && !document.hidden ? ctx.resume() : ctx.suspend()).catch(() => {});
    };
    const watch = new IntersectionObserver(([e]) => {
      near = e.isIntersecting;
      wake();
      hush();
    });
    watch.observe(section);
    const sizes = new ResizeObserver(measure);
    sizes.observe(c.parentElement!);
    const move = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      pointer.tx = (e.clientX / innerWidth) * 2 - 1;
      pointer.ty = (e.clientY / innerHeight) * 2 - 1;
    };
    addEventListener("pointermove", move, { passive: true });
    document.addEventListener("visibilitychange", wake);
    document.addEventListener("visibilitychange", hush);
    const lost = (e: Event) => {
      e.preventDefault();
      setStill(true);
    };
    c.addEventListener("webglcontextlost", lost);

    // The page is usable first. The 3D code follows once the browser is idle.
    const start = () =>
      import("./scene")
        .then(async ({ createFilm }) => {
          if (gone) return;
          film = createFilm(c, innerWidth < 760 || (navigator.hardwareConcurrency || 8) <= 4);
          live.current.film = film;
          measure();
          label();
          await film.warm(() => !gone, live.current.en ? 1 : -1);
          if (gone) return;
          ready = true;
          slow = -30;
          setDrawn(true);
          wake();
        })
        .catch(() => !gone && setStill(true));
    const canIdle = "requestIdleCallback" in window;
    const idle = canIdle
      ? requestIdleCallback(start, { timeout: 1500 })
      : setTimeout(start, 300);
    return () => {
      gone = true;
      if (canIdle) cancelIdleCallback(idle as number);
      else clearTimeout(idle);
      cancelAnimationFrame(frame);
      watch.disconnect();
      sizes.disconnect();
      removeEventListener("pointermove", move);
      document.removeEventListener("visibilitychange", wake);
      document.removeEventListener("visibilitychange", hush);
      c.removeEventListener("webglcontextlost", lost);
      film?.dispose();
      live.current.film = null;
    };
  }, [still]);

  function rollTo(p: number) {
    if (still) return root.current!.querySelector(".f-roast")!.scrollIntoView();
    const el = root.current!,
      box = el.getBoundingClientRect(),
      view = canvas.current!.parentElement!.clientHeight;
    scrollTo({ top: scrollY + box.top + p * (box.height - view), behavior: "smooth" });
  }
  function listen() {
    const now = live.current,
      next = !loud;
    if (next) {
      // Browsers only allow sound after a tap, so nothing is made before it.
      try {
        now.ctx ??= new AudioContext();
        now.play ??= createSound(now.ctx);
      } catch {
        return;
      }
      void now.ctx.resume().catch(() => {});
    } else void now.ctx?.suspend();
    setLoud(next);
  }
  /** One tap on the gauge roasts up to that level and holds it there. */
  function roastTo(i: number) {
    const heat = targets[i];
    setStop(heat);
    if (!still) return rollTo(placeOf(heat) + 0.006);
    live.current.heat = heat;
    needle.current!.style.setProperty("--at", String(onGauge(heat)));
    setStage(i + 3);
    setId(coffeeFor(heat));
  }
  const level = levelOf(stop ?? live.current.heat),
    ready = stage > 2,
    stopped = stop !== null && (held || still),
    b = beans[id],
    count = inCart(id),
    notes = t(b.notes).split(/[،,]\s*/),
    others = ofLevel(b.roast).filter((x) => x !== id);
  const shot = (name: string) => (
    <img className="f-still" src={"/film/" + name + ".webp"} width="1200" height="900" loading="lazy" alt="" />
  );

  return (
    <section ref={root} className={"film" + (still ? " f-calm" : "") + (drawn ? " f-drawn" : "")} aria-label={t("رحلة الحبّة من النار إلى الكوب|One bean, from the fire to the cup")}>
      <div className="f-stage">
        <span className="f-number" data-cue="roast" ref={number} dir="ltr" aria-hidden="true">
          25°
        </span>
        <img className="f-poster" src="/film/bean.webp" width="900" height="900" fetchPriority="high" alt="" />
        <canvas ref={canvas} aria-hidden="true" />
        <div className="f-text">
          <div className="f-part f-open" data-cue="open">
            <h1>{t("حمّصها بنفسك|Roast it yourself")}</h1>
            <p>
              {t(
                still
                  ? "هذي حبّة بن خضراء. اختر درجة تحميصها، ونوريك القهوة اللي تطلع منها.|This is a raw coffee bean. Pick a roast and see the coffee it turns into."
                  : "هذي حبّة بن خضراء. كل ما نزلت بالصفحة زادت النار، ووقّفها وين ما تحب.|This is a raw coffee bean. The further you scroll, the hotter it gets. Stop wherever you like.",
              )}
            </p>
            <div className="row">
              <button className="btn" onClick={() => rollTo(0.15)}>
                {t("شغّل النار|Light the fire")}
              </button>
              <a className="under" href="#shop">
                {t("المحاصيل مباشرة|Straight to the coffee")}
              </a>
            </div>
          </div>

          <div className="f-part f-tools" data-cue="tools">
            <button aria-pressed={loud} aria-label={t("الصوت|Sound")} onClick={listen}>
              {loud ? <Volume2 size={20} aria-hidden="true" /> : <VolumeX size={20} aria-hidden="true" />}
              <span>{t("الصوت|Sound")}</span>
            </button>
            <a href="#shop" aria-label={t("المحاصيل مباشرة|Straight to the coffee")}>
              <ArrowDown size={20} aria-hidden="true" />
              <span>{t("المحاصيل مباشرة|Straight to the coffee")}</span>
            </a>
          </div>

          <div className="f-part f-roast" data-cue="roast">
            {shot("roast-" + level)}
            <p className="f-stageName" aria-live="polite">
              {stopped && !still && <span className="f-held">{t("وقّفتها على |Stopped at ")}</span>}
              <strong>{t(stages[stage]?.[1] ?? stages[0][1])}</strong>
              {stopped && " "}
              {stopped && !still && <span dir="ltr">{degrees(stop)}°</span>}
            </p>
            <div className="f-gauge" role="group" aria-label={t("درجة التحميص|Roast level")}>
              <span>{t("خضراء|Green")}</span>
              {roasts.map((name, i) => (
                <button key={name} aria-pressed={(ready || still) && level === i} onClick={() => roastTo(i)}>
                  {t(name)}
                </button>
              ))}
              <i ref={needle} aria-hidden="true" />
            </div>
            {still ? null : stopped ? (
              <button className="f-stop" onClick={() => setStop(null)}>{t("رجّع النار|Back on the fire")}</button>
            ) : (
              <button className="f-stop" disabled={!ready} onClick={() => setStop(live.current.heat)}>
                {ready ? t("وقّفها هنا|Stop here") : t("انتظر الطقطقة|Wait for the crack")}
              </button>
            )}
          </div>

          <div className="f-part f-side" data-cue="grind">
            {shot("grind")}
            <h2>{t("تنطحن على مقاس أداتك|Ground to fit your brewer")}</h2>
            <p>
              {t(
                "خشنة للفرنش برس، ومتوسطة للتقطير، وأنعم شوي للإيروبرس.|Coarse for French press, medium for pour-over, a little finer for AeroPress.",
              )}
            </p>
          </div>

          <div className="f-part f-side f-pour" data-cue="pour">
            {shot("pour")}
            <h2>{t("كل صبّة لها وقتها|Every pour has its moment")}</h2>
            <dl>
              <div>
                <dt>{t("الوقت|Time")}</dt>
                <dd dir="ltr" ref={time}>
                  {still ? clock(recipe.end) : "0:00"}
                </dd>
              </div>
              <div>
                <dt>{t(`الماء من ${recipe.total} غ|Water of ${recipe.total} g`)}</dt>
                <dd dir="ltr" ref={grams}>
                  {still ? recipe.total : 0}
                </dd>
              </div>
            </dl>
            <p>
              {t(
                "المؤقّت نفسه يمشي معك وأنت تحضّر في البيت.|The same timer walks you through it at home.",
              )}{" "}
              {link("/brew", "افتح دليل التحضير|Open the brew guide", "under")}
            </p>
          </div>

          <div className="f-part f-taste" data-cue="taste">
            <h2>
              <span>{t("في كوبك|In your cup")}</span>
              {notes.map((n) => (
                <b key={n}>{n}</b>
              ))}
            </h2>
          </div>

          <div className="f-part f-side f-serve" data-cue="serve">
            {shot("serve-" + id)}
            <p className="f-yours">
              {t("تحميصتك |Your roast: ")}
              {t(roasts[b.roast])}
            </p>
            <h2>
              <span>{t(b.country)}</span> {t(b.name)}
            </h2>
            <p>{t(b.notes)}</p>
            <div className="row">
              <button
                className="btn"
                onClick={() => {
                  live.current.added = live.current.time;
                  add(id);
                }}
              >
                {t("أضف للسلة|Add to cart")}
                <span className="f-price">{money(price(id, 250))}</span>
              </button>
              {link("/beans/" + id, "تفاصيل المحصول|About this coffee", "under")}
            </div>
            {count > 0 && (
              <p className="f-in" role="status">
                {t("في السلة|In your cart")} ({count})
              </p>
            )}
            {others.length > 0 && (
              <p className="f-others">
                {t("بنفس الدرجة: |Same roast: ")}
                {others.map((x) => (
                  <span key={x}>{link("/beans/" + x, beans[x].name, "under")}</span>
                ))}
              </p>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
