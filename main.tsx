import { mountCloud } from "./cloud/client.ts";
import { cleanReadings, type Readings } from "./scale";
import type { ApplySwitch } from "./SwitchView";
import { readSwitch, previewSwitch, undoSwitch } from "./substitute";
import { type Reassignment, receiptUnits, readChanges } from "./receiving";
import { mergeLines } from "./supply";
import { readWeek, completed, type Slot } from "./week";
import { today } from "./shelf";
import {
  cupRecipe,
  readSession,
  startSession,
  updateCup,
  type Session,
} from "./tasting";
import {
  emptyLab,
  refreshRuns,
  readLab,
  stock,
  finishTrial,
  type Trial,
} from "./calibration";
import { readFavorites, type Favorite } from "./comparison";
import "./compare.css";
import { quote } from "./shop";
import { balance, loadPouches, consume, type Pouch, type Track } from "./shelf";
import { empty, readOrder, orderPrice, shippingFee } from "./shop";
import { restore, record, isEntry, type Entry } from "./domain";
import {
  useState,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  type ComponentType,
} from "react";
import { flushSync } from "react-dom";
import { createRoot, hydrateRoot } from "react-dom/client";
import {
  ArrowLeft,
  ArrowRight,
  Trash2,
  ShoppingBag,
  SearchX,
  Timer,
  RotateCcw,
  Play,
  Pause,
  Globe,
  Bell,
  Check,
  ChevronDown,
  Link2,
  Minus,
  Plus,
  Menu,
  Sun,
  Vibrate,
  X,
} from "lucide-react";
import "@fontsource-variable/cairo";
import "@fontsource/barlow-condensed/latin-800.css";
import "./style.css";
import "./round2.css";
import "./store.css";
import "./shelf.css";
import "./box.css";
import "./typography.css";
import "./collections.css";
import "./front.css";
import { readBox, stockBox, samples, totals, type Trio } from "./box";
import { defaultRecipe } from "./shelf";
import { Bag, Seed, Tool } from "./Art";
import { count } from "./digits";
import { labs } from "./routes";
import { Dripper } from "./Dripper";
import { RateNow } from "./RateNow";
import { CheckoutForm, checkoutId } from "./CheckoutForm";
import { cities, deliveries, nobody } from "./checkout";
import { alertsKey, useBrewAids } from "./useBrewAids";
import {
  beans,
  methods,
  flavors,
  grinds,
  weights,
  roasts,
  available,
  base,
  valid,
  goodLine,
  rank,
  price,
  add,
  quickAdd,
  plan,
  elapsed,
  run,
  pause,
  zero,
  type Recipe,
  type Line,
} from "./domain";
// Keep the clock and workspace in App. Only fetch a screen when it mounts.
function onDemand<P extends { t: (label: string) => string }>(
  load: () => Promise<ComponentType<P>>,
) {
  let ready: ComponentType<P> | undefined;
  return function Screen(props: P) {
    const [View, show] = useState(() => ready);
    const [failed, fail] = useState(false);
    useEffect(() => {
      if (View) return;
      let mounted = true;
      load().then(
        (page) => {
          ready = page;
          if (mounted) show(() => page);
        },
        () => { if (mounted) fail(true); },
      );
      return () => { mounted = false; };
    }, [View]);
    if (View) return <View {...props} />;
    if (failed) return (
      <div role="alert">
        <p>{props.t("تعذّر تحميل الصفحة.|This page could not load.")}</p>
        <button onClick={() => location.reload()}>
          {props.t("إعادة التحميل|Reload")}
        </button>
      </div>
    );
    return <p role="status">{props.t("جارٍ التحميل…|Loading…")}</p>;
  };
}
const loadScale = () => import("./ScaleView").then(m => m.Scale);
const Scale = onDemand(loadScale);
const ExperimentView = onDemand(() => import("./ExperimentView").then(m => m.ExperimentView));
const BrewBatches = onDemand(() => import("./BrewBatches").then(m => m.BrewBatches));
const Shelf = onDemand(() => import("./ShelfView").then(m => m.Shelf));
const Again = onDemand(() => import("./ShelfView").then(m => m.Again));
const AddPouch = onDemand(() => import("./ShelfView").then(m => m.AddPouch));
const Merchandise = onDemand(() => import("./ShopView").then(m => m.Merchandise));
const Builder = onDemand(() => import("./ShopView").then(m => m.Builder));
const Gear = onDemand(() => import("./ShopView").then(m => m.Gear));
const BoxLine = onDemand(() => import("./BoxView").then(m => m.BoxLine));
const BoxView = onDemand(() => import("./BoxView").then(m => m.BoxView));
const Attempts = onDemand(() => import("./Attempts").then(m => m.Attempts));
const WeekView = onDemand(() => import("./WeekView").then(m => m.WeekView));
const SwitchView = onDemand(() => import("./SwitchView").then(m => m.SwitchView));
const ReceiveView = onDemand(() => import("./ReceiveView").then(m => m.ReceiveView));
const SupplyView = onDemand(() => import("./SupplyView").then(m => m.SupplyView));
const Tasting = onDemand(() => import("./TastingView").then(m => m.Tasting));
const Compare = onDemand(() => import("./Compare").then(m => m.Compare));
const Journal = onDemand(() => import("./Journal").then(m => m.Journal));
const Schedule = onDemand(() => import("./Journal").then(m => m.Schedule));

const key = "roast.v1";
const batchKey = "roast.batches.v1";
const experimentKey = "roast.experiment.v1";
let replacing = false;
let unreadable = false;
let previous: string | null = null;
let queued: string | null = null;
const pendingKey = key + ".pending";
if (typeof window !== "undefined") window.addEventListener("pagehide", () => {
  if (!replacing && queued !== null && !unreadable)
    try {
      sessionStorage.setItem(pendingKey, JSON.stringify({ previous, queued }));
    } catch {}
});
function serializeWrite(task: () => void) {
  if (navigator.locks) return navigator.locks.request(key, task);
  return Promise.resolve().then(task);
}
const initial = {
  lab: emptyLab,
  scale: null as { stamp: number; values: Readings } | null,
  lotChange: null as Reassignment | null,
  assignments: [] as Reassignment[],
  slots: [] as Slot[],
  session: null as Session | null,
  favorites: [] as Favorite[],
  pair: [] as string[],
  compareRef: "",
  bags: [] as Pouch[],
  tracking: null as Track | null,
  box: null as Trio | null,
  lastBox: null as Trio | null,
  invoice: "legacy",
  order: empty,
  lastOrder: empty,
  clock: zero,
  stamp: 0,
  book: [] as Entry[],
  tool: 0,
  taste: 0,
  en: false,
  r: base,
  lines: [] as Line[],
  receipt: [] as Line[],
};
function read() {
  try {
    let raw;
    try {
      raw = localStorage.getItem(key);
      previous = raw;
      try {
        const p = JSON.parse(sessionStorage.getItem(pendingKey) ?? "null");
        sessionStorage.removeItem(pendingKey);
        if (p && p.previous === raw && typeof p.queued === "string")
          raw = p.queued;
      } catch {}
    } catch {
      unreadable = true;
      return initial;
    }
    const v = JSON.parse(raw || "null");
    if (
      v &&
      typeof v.en === "boolean" &&
      valid(v.r) &&
      [v.lines, v.receipt].every((a) => Array.isArray(a) && a.every(goodLine))
    )
      return {
        ...v,
        lab: readLab(v.lab),
        scale:
          v.scale && v.scale.stamp === v.stamp && v.stamp
            ? { stamp: v.stamp, values: cleanReadings(v.r, v.scale.values) }
            : null,
        lotChange: readSwitch(v.lotChange, loadPouches(v.bags)),
        assignments: readChanges(v.assignments, loadPouches(v.bags)),
        slots: readWeek(v.slots, loadPouches(v.bags)),
        session: readSession(v.session, loadPouches(v.bags)),
        box: readBox(v.box),
        lastBox: readBox(v.lastBox),
        favorites: readFavorites(v.favorites),
        pair:
          Array.isArray(v.pair) &&
          v.pair.length === 2 &&
          v.pair.every((x: unknown) => typeof x === "string")
            ? v.pair
            : [],
        compareRef: typeof v.compareRef === "string" ? v.compareRef : "",
        bags: loadPouches(v.bags),
        invoice: typeof v.invoice === "string" ? v.invoice : "legacy",
        tracking:
          v.tracking?.stamp === v.stamp &&
          v.stamp > 0 &&
          typeof v.tracking.uid === "string"
            ? v.tracking
            : null,
        order: readOrder(v.order),
        lastOrder: readOrder(v.lastOrder),
        ...restore(v.clock, v.stamp, v.r, Date.now()),
        book: Array.isArray(v.book) ? v.book.filter(isEntry).slice(0, 100) : [],
        tool: methods[v.tool] && Number.isInteger(v.tool) ? v.tool : 0,
        taste: flavors[v.taste] && Number.isInteger(v.taste) ? v.taste : 0,
      } as typeof initial;
  } catch {}
  return initial;
}
const saved = typeof window === "undefined" ? initial : read();
function clean({ id, dose, tool, ratio, schedule }: Recipe) {
  return { id, dose, tool, ratio, ...(schedule ? { schedule } : {}) };
}
function url(r: Recipe) {
  return (
    "/brew?" +
    new URLSearchParams(
      Object.entries(clean(r)).map(([k, v]) => [k, String(v)]),
    )
  );
}
function parse() {
  const r = Object.fromEntries(
    [...new URLSearchParams(location.search)].map(([k, v]) => [
      k,
      k === "schedule" ? v.split(",").map(Number) : Number(v),
    ]),
  ) as Recipe;
  return valid(r) ? clean(r) : null;
}
export function App() {
  useEffect(() => {
    document.getElementById("root")?.dispatchEvent(new Event("roast-ready"));
  }, []);
  const [lab, setLab] = useState(saved.lab);
  const [labError, notice] = useState(false);
  const [lotChange, recordChange] = useState(saved.lotChange);
  const [assignments, log] = useState(saved.assignments);
  const [slots, setSlots] = useState(saved.slots);
  const starting = useRef(false);
  const [session, setSession] = useState(saved.session);
  const [favorites, storeFav] = useState(saved.favorites),
    [pair, setPair] = useState(saved.pair),
    [compareRef, reference] = useState(saved.compareRef),
    [conflict, block] = useState(false);
  const stale = useRef(false);
  function stopStale() {
    queued = null;
    stale.current = true;
    block(true);
  }
  useEffect(() => {
    const sync = (e: StorageEvent) => {
      if (
        e.storageArea === localStorage &&
        (e.key === key || e.key === null) &&
        e.newValue !== previous
      )
        stopStale();
    };
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);
  const [box, commit] = useState(saved.box),
    [lastBox, receive] = useState(saved.lastBox);
  const [order, set] = useState(saved.order),
    [lastOrder, finish] = useState(saved.lastOrder);
  const [path, setPath] = useState(typeof window === "undefined" ? "/" : location.pathname),
    [en, language] = useState(saved.en),
    [lines, cart] = useState(saved.lines),
    [receipt, issue] = useState(saved.receipt);
  const cartFocus = useRef<string | null>(null);
  useLayoutEffect(() => {
    if (cartFocus.current) {
      document.getElementById(cartFocus.current)?.focus();
      cartFocus.current = null;
    }
  }, [lines]);
  const [removedLine, setRemovedLine] = useState<{
    line: Line;
    index: number;
  } | null>(null);
  useEffect(() => {
    if (path !== "/cart") setRemovedLine(null);
  }, [path]);
  const [scale, measure] = useState(saved.scale);
  const [finishedId, result] = useState(0);
  const [book, write] = useState(saved.book),
    [stamp, mark] = useState(saved.stamp),
    [custom, customize] = useState(false),
    [assistStamp, assist] = useState(0),
    [oneHand, focusMode] = useState(
      !!saved.stamp &&
        saved.lab.trial?.stamp === saved.stamp &&
        path === "/brew",
    );
  useEffect(() => {
    setLab((old) => refreshRuns(old, book));
  }, [book]);
  const [r, recipe] = useState(
      (!saved.stamp && path === "/brew" && parse()) || saved.r,
    ),
    [dose, input] = useState(String(r.dose)),
    [clock, setClock] = useState(saved.clock),
    [now, time] = useState(Date.now);
  const [bags, save] = useState(saved.bags),
    [invoice, invoiceId] = useState(saved.invoice),
    [tracking, track] = useState(stamp ? saved.tracking : null),
    [selected, select] = useState(stamp ? (saved.tracking?.uid ?? "") : ""),
    [retry, attempt] = useState(0);
  const [slide, choose] = useState(0),
    [tool, method] = useState(saved.tool),
    [taste, flavor] = useState(saved.taste),
    [acid, acidity] = useState(-1),
    [body, feel] = useState(-1);
  const [filters, filter] = useState([-1, -1, -1, -1, 0]),
    [weight, weigh] = useState(250),
    [grind, mill] = useState(0);
  const cloudSlot = useRef<HTMLDivElement>(null);
  const menuButton = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => {
    // Keep the shared workspace control out of the scrolling form area.
    const host = document.getElementById("labs-cloud");
    const root = host?.shadowRoot;
    if (!host || !root || !cloudSlot.current) return;
    if (host.parentElement !== cloudSlot.current) cloudSlot.current.append(host);
    const launch = root.querySelector<HTMLButtonElement>("#launch");
    if (launch) {
      launch.title = en ? "Cloud save" : "الحفظ السحابي";
      launch.setAttribute("aria-label", launch.title);
      launch.setAttribute("aria-haspopup", "dialog");
    }
    if (!root.getElementById("roast-controls")) {
      const title = root.querySelector("h2");
      if (title) {
        title.id = "cloudTitle";
        root.querySelector("dialog")?.setAttribute("aria-labelledby", title.id);
      }
      const style = document.createElement("style");
      style.id = "roast-controls";
      style.textContent = `
        button { min-height:44px; overflow-wrap:anywhere }
        #launch { display:grid; place-items:center; width:44px; border-radius:50%;
          opacity:1; color:inherit; box-shadow:none; border-color:currentColor }
        button:focus-visible { outline:3px solid #11614a; outline-offset:2px }
        dialog { box-sizing:border-box; width:min(390px,100vw - 24px); max-width:none;
          max-height:calc(100dvh - 24px); overflow:auto; overscroll-behavior:contain; padding:16px }
      `;
      root.append(style);
    }
  }, [en]);

  const [labsOpen, showLabs] = useState(false),
    labsButton = useRef<HTMLButtonElement>(null);
  // Checkout details are for this page view only. They are deliberately kept
  // out of localStorage and the cloud snapshot.
  const [contact, setContact] = useState(nobody);
  const [added, announce] = useState(-1);
  const [menu, toggle] = useState(false),
    [error, fail] = useState(false),
    [share, copy] = useState(""),
    [bad, warn] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null),
    pending = useRef<() => void>(() => {});
  const t = (s: string) => s.split("|")[+en] ?? s;
  const num = (n: number) => n.toLocaleString(count(en)),
    g = (n: number) => num(n) + t(" غ| g"),
    money = (n: number) => num(n / 100) + t(" ر.س| SAR");
  const playing = clock.start !== null,
    p = plan(r),
    seconds = Math.min(p.end, Math.floor(elapsed(clock, now) / 1000)),
    done = seconds === p.end;
  const ongoing = !!stamp && !done;
  const timerHold = {
    stamp: ongoing ? stamp : 0,
    uid: ongoing ? (tracking?.uid ?? "") : "",
    dose: r.dose,
  };
  const weekInput = { slots, bags, lines, order, box, active: timerHold };
  const applySwitch: ApplySwitch = async (record, now, offset, undo) => {
    const expected = previous;
    let ok = false;
    await serializeWrite(() => {
      if (
        !expected ||
        stale.current ||
        unreadable ||
        queued !== null ||
        previous !== expected ||
        today() !== now
      )
        return;
      if (localStorage.getItem(key) !== expected) {
        stopStale();
        return;
      }
      const stored = JSON.parse(expected);
      if (
        JSON.stringify(stored.slots) !== JSON.stringify(slots) ||
        JSON.stringify(stored.bags) !== JSON.stringify(bags) ||
        stored.stamp !== stamp
      )
        return;
      const preview = undo
        ? null
        : previewSwitch(
            weekInput,
            now,
            offset,
            record.before.day,
            record.after.uid,
          );
      if (
        JSON.stringify(undo ? lotChange : preview?.record) !==
        JSON.stringify(record)
      )
        return;
      const updated = undo
        ? undoSwitch(weekInput, record, now)
        : preview?.updated;
      if (!updated) return;
      const nextLog = undo ? null : record;
      const next = JSON.stringify({
        ...stored,
        slots: updated,
        lotChange: nextLog,
      });
      localStorage.setItem(key, next);
      previous = next;
      flushSync(() => {
        setSlots(updated);
        recordChange(nextLog);
      });
      ok = true;
    });
    return ok;
  };
  const picked = bags.find((b) => b.uid === selected && b.recipe.id === r.id);
  const localDay = today();
  const pickedStock = useMemo(
    () => picked && stock(bags, slots, r, r.tool + 1, stamp).find(x => x.b.uid === picked.uid),
    [bags, slots, r, stamp, picked, localDay],
  );
  const availableDose = pickedStock?.compatible ? pickedStock.grams : 0;
  // Why the bag shows coffee that this brew cannot use.
  const heldBack = !picked
    ? ""
    : picked.grind && picked.grind !== r.tool + 1
      ? t("طحنة الكيس لا تناسب هذه الأداة|This grind does not suit the method")
      : pickedStock?.compatible && balance(picked) > availableDose
        ? t("محجوز لجدول الأسبوع |Reserved for your week plan ") +
          g(balance(picked) - availableDose)
        : "";
  const short = !!picked && availableDose < r.dose;
  const shelfProps = {
    bags,
    save,
    t,
    num,
    go,
    lines,
    buy: (l: Line) => {
      cart(add(lines, l));
      go("/cart");
    },
  };
  function launchTrial(next: Recipe, trial: Omit<Trial, "stamp">) {
    if (starting.current || ongoing || stale.current || error) return;
    try {
      if (localStorage.getItem(key) !== previous) return stopStale();
    } catch {
      fail(true);
      return;
    }
    if (
      !stock(bags, slots, next, trial.grind).some(
        (x) => x.ok && x.b.uid === trial.uid,
      )
    ) {
      notice(true);
      return;
    }
    starting.current = true;
    const n = Date.now();
    let id = n;
    while (
      book.some((e) => e.stamp === id) ||
      bags.some((b) => b.uses.some((u) => u.stamp === id)) ||
      lab.runs.some((x) => x.stamp === id)
    )
      id--;
    brew(next, trial.uid);
    notice(false);
    setLab((old) => ({ ...old, trial: { ...trial, stamp: id } }));
    time(n);
    mark(id);
    track({ uid: trial.uid, stamp: id });
    tick(run(zero, n));
    focusMode(true);
    requestAnimationFrame(() => {
      starting.current = false;
    });
  }
  function tick(next: typeof zero) {
    setClock(next);
    if (next === zero) {
      setLab((old) => (old.trial ? { ...old, trial: undefined } : old));
      measure(null);
      result(0);
      assist(0);
      mark(0);
      track(null);
    }
  }
  const readings = scale && scale.stamp === stamp ? scale.values : {};
  const completedEntry = done && book.find((e) => e.stamp === finishedId);
  const current = p.steps.filter((s) => s.at <= seconds).length - 1;
  useEffect(() => {
    if (finishedId)
      document
        .querySelector(".rateNow")
        ?.scrollIntoView({ block: "nearest" });
  }, [finishedId]);
  const aids = useBrewAids(playing, { stamp, step: current, done });
  const format = (s: number) =>
    [Math.floor(s / 60), s % 60]
      .map((x) => String(x).padStart(2, "0"))
      .join(":");
  useEffect(() => {
    document.documentElement.dir = en ? "ltr" : "rtl";
    document.documentElement.lang = en ? "en" : "ar";
    document.title = "ROAST | " + t("محمصة ودليل تحضير|Coffee shop & brew guide");
    if (replacing || stale.current) return;
    const next = JSON.stringify({
      lab,
      scale,
      favorites,
      pair,
      compareRef,
      assignments,
      lotChange,
      slots,
      session,
      compareVersion: 1,
      en,
      r,
      lines,
      order,
      lastOrder,
      box,
      lastBox,
      shopVersion: 1,
      bags,
      tracking,
      invoice,
      shelfVersion: 1,
      receipt,
      tool,
      taste,
      clock,
      stamp,
      book,
    });
    queued = next;
    serializeWrite(() => {
      if (replacing || stale.current || queued !== next) return;
      if (unreadable) throw Error("storage read failed");
      const latest = localStorage.getItem(key);
      if (latest !== previous && latest !== next) {
        stopStale();
        return;
      }
      localStorage.setItem(key, next);
      previous = next;
      queued = null;
      fail(false);
    }).catch(() => fail(true));
  }, [
    lab,
    scale,
    favorites,
    pair,
    compareRef,
    assignments,
    lotChange,
    slots,
    session,
    bags,
    tracking,
    invoice,
    retry,
    box,
    lastBox,
    order,
    lastOrder,
    en,
    r,
    lines,
    receipt,
    tool,
    taste,
    clock,
    stamp,
    book,
  ]);
  useEffect(() => {
    if (!playing) return;
    const update = () => time(Date.now());
    const i = setInterval(update, 200);
    document.addEventListener("visibilitychange", update);
    return () => {
      clearInterval(i);
      document.removeEventListener("visibilitychange", update);
    };
  }, [playing]);
  useEffect(() => {
    if (done && stamp) {
      const finished = Date.now();
      if (lab.trial?.stamp === stamp) {
        const x = lab.trial;
        try {
          if (stale.current || localStorage.getItem(key) !== previous) {
            stopStale();
            return;
          }
        } catch {
          fail(true);
          return;
        }
        const next = finishTrial(bags, slots, x, r, finished);
        if (
          next === bags ||
          tracking?.uid !== x.uid ||
          book.some((e) => e.stamp === stamp)
        ) {
          notice(true);
          tick(zero);
          focusMode(false);
          return;
        }
        save(next);
        setLab((old) => ({
          ...old,
          trial: undefined,
          runs: [
            { ...x, entry: { stamp, r, score: 0, notes: "", readings } },
            ...old.runs,
          ],
        }));
      } else if (
        tracking &&
        tracking.stamp === stamp &&
        !book.some((e) => e.stamp === stamp)
      ) {
        const ready = stock(bags, slots, r, r.tool + 1, stamp)
          .some(x => x.b.uid === tracking.uid && x.ok);
        const next = ready ? consume(bags, tracking, stamp, r, finished) : bags;
        if(next === bags){
          notice(true);
          tick(zero);
          focusMode(false);
          return;
        }
        save(next);
      }
      result(stamp);
      measure(null);
      track(null);
      mark(0);
      if (playing) tick({ ms: p.end * 1000, start: null });
      if (compareRef) setPair([compareRef, "j" + stamp]);
      write((old) => record(old, { stamp, r, score: 0, notes: "", readings }));
    }
  }, [done, playing, stamp, r, p.end, retry]);
  useEffect(() => {
    if (path === "/brew") void loadScale().catch(() => {});
    if (path !== "/brew") {
      focusMode(false);
      customize(false);
    }
  }, [path]);
  useEffect(() => {
    if (
      saved.stamp &&
      location.pathname === "/brew" &&
      location.search &&
      (!parse() || url(parse()!) !== url(saved.r))
    ) {
      const next = parse();
      history.replaceState(null, "", url(saved.r));
      if (next) brew(next);
    }
  }, []);
  function go(to: string) {
    history.pushState(null, "", to);
    setPath(location.pathname);
    toggle(false);
    showLabs(false);
    announce(-1);
    copy("");
    warn(false);
    input(String(r.dose));
    window.scrollTo(0, 0);
    requestAnimationFrame(() => {
      const main = document.querySelector("main");
      if (!main?.contains(document.activeElement))
        main?.focus({ preventScroll: true });
    });
  }
  function change(cb: () => void) {
    if (ongoing) {
      pending.current = cb;
      dialog.current?.showModal();
    } else {
      tick(zero);
      cb();
    }
  }
  function brew(next: Recipe, uid = "", ref = "") {
    change(() => {
      reference(ref);
      select(uid);
      go(url(next));
      recipe(clean(next));
      input(String(next.dose));
    });
  }
  useEffect(() => {
    const back = () => {
      setPath(location.pathname);
      toggle(false);
      showLabs(false);
      announce(-1);
      copy("");
      warn(false);
      if (location.pathname === "/brew") {
        const next = parse();
        if (next && url(next) !== url(r)) {
          if (ongoing) history.replaceState(null, "", url(r));
          else {
            select("");
            recipe(next);
            input(String(next.dose));
            tick(zero);
          }
        } else input(String(r.dose));
      }
    };
    window.addEventListener("popstate", back);
    return () => window.removeEventListener("popstate", back);
  }, [r, ongoing]);
  function edit(next: Recipe) {
    change(() => {
      recipe(next);
      input(String(next.dose));
      warn(false);
      copy("");
      history.replaceState(null, "", url(next));
    });
  }
  function closeEditor() {
    customize(false);
    requestAnimationFrame(() =>
      document.querySelector<HTMLButtonElement>(".custom")?.focus(),
    );
  }
  // On phones the running timer moves above the recipe, so bring it into view.
  function showTimer() {
    requestAnimationFrame(() => {
      const card = document.querySelector(".brew > .timer"),
        actions = card?.querySelector(".actions");
      if (
        card &&
        actions &&
        (card.getBoundingClientRect().top < 0 ||
          actions.getBoundingClientRect().bottom > innerHeight)
      )
        card.scrollIntoView({ block: "start" });
    });
  }
  function closeHand() {
    focusMode(false);
    requestAnimationFrame(() =>
      document.querySelector<HTMLButtonElement>(".mode")?.focus(),
    );
  }
  const arrow = en ? <ArrowRight /> : <ArrowLeft />;
  function link(to: string, title: string, cls = "") {
    return (
      <a
        className={cls}
        href={to}
        onClick={(e) => {
          if (!e.ctrlKey && !e.metaKey) {
            e.preventDefault();
            go(to);
          }
        }}
      >
        {t(title)}
        {cls.includes("btn") && arrow}
      </a>
    );
  }
  const navLink = (to: string, title: string) => (
    <a
      href={to}
      aria-current={
        path === to || (to !== "/brew" && path.startsWith(to + "/"))
          ? "page"
          : undefined
      }
      onClick={(e) => {
        if (e.ctrlKey || e.metaKey || e.shiftKey) return;
        e.preventDefault();
        go(to);
      }}
    >
      {t(title)}
    </a>
  );
  const logo = (
    <a
      className="logo"
      href="/"
      onClick={(e) => {
        e.preventDefault();
        go("/");
      }}
      dir="ltr"
    >
      <img alt="" src="/brand/mark.svg" width="40" height="40" />
      ROAST
    </a>
  );
  function picks(
    label: string,
    items: string[],
    value: number,
    set: (i: number) => void,
    icons = false,
  ) {
    return (
      <fieldset>
        <legend>{t(label)}</legend>
        <div className="row">
          {items.map((a, i) => (
            <button
              type="button"
              key={i}
              aria-pressed={i === value}
              onClick={() => set(i)}
            >
              {icons && <Tool i={i} />}
              {t(a)}
            </button>
          ))}
        </div>
      </fieldset>
    );
  }
  const finder = path === "/" || path === "/match";
  const quiz = finder && (
    <>
      {picks("أداة التحضير|Brewing method", methods, tool, method, true)}
      {picks("النكهة المفضلة|Favorite flavor", flavors, taste, flavor)}
    </>
  );
  function cards(ids: number[]) {
    return (
      <div className="cards">
        {ids.map((i) => (
          <a
            key={i}
            href={"/beans/" + i}
            onClick={(e) => {
              e.preventDefault();
              go("/beans/" + i);
            }}
          >
            <div className="paper">
              <Bag id={i} />
            </div>
            <h3>
              {t(beans[i].country)} / {t(beans[i].name)}
            </h3>
            <p>{t(beans[i].notes)}</p>
            <strong>
              {i === 5 ? t("نفد المخزون|Sold out") : money(beans[i].price)}
            </strong>
            {arrow}
          </a>
        ))}
      </div>
    );
  }
  const hits = useMemo(
    () => finder ? rank(tool, taste, acid, body) : [],
    [finder, tool, taste, acid, body],
  );
  const b = beans[slide], best = hits[0];
  const matchPreview = finder && (
    <a
      className="instant"
      href={"/beans/" + best.id}
      onClick={(e) => {
        e.preventDefault();
        go(e.currentTarget.pathname);
      }}
    >
      <span aria-live="polite">
        {t("ترشيحك الآن · |Your match · ")}
        {t(beans[best.id].name)}
      </span>
      {arrow}
    </a>
  );
  function showCoffee(index: number) {
    if (
      !document.startViewTransition ||
      matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      choose(index);
      return;
    }
    document.startViewTransition(() => {
      flushSync(() => choose(index));
    });
  }
  const home = path === "/" && (
    <>
      <section className="hero">
        <div className="wrap split">
          <div className="intro" aria-live="polite" key={slide}>
            <div className="stamp">
              <i /> {t("محصول تجريبي|Sample coffee")}{" "}
              <b dir="ltr">N° 0{slide + 1}</b>
            </div>
            <h1>
              {t(b.country)}
              <br />
              {t(b.name)}
            </h1>
            <div className="notes">
              {t(b.notes)} <span> / </span>
              {t("تحميص |Roast · ")}
              {t(roasts[b.roast])}
            </div>
            <div className="row">
              {link("/beans/" + slide, "اكتشف المحصول|Explore coffee", "btn")}
              <a
                className="quickBrew"
                href={url(defaultRecipe(slide, 0))}
                onClick={(event) => {
                  if (event.ctrlKey || event.metaKey || event.shiftKey) return;
                  event.preventDefault();
                  brew(defaultRecipe(slide, 0));
                }}
              >
                <Timer size={19} />
                {t("حضّرها|Brew it")}
              </a>
            </div>
            <div className="homeLinks">
              {link(
                "/box",
                "صمّم صندوق تذوّق|Design a tasting box",
                "flightLink",
              )}
              <a className="under" href="#match">
                {t("اختر قهوتك|Find your coffee")} ↓
              </a>
            </div>
          </div>
          <div className="stage">
            <div className="orbit" />
            <div className="art">
              <Bag id={slide} />
            </div>
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className={"seed s" + n}>
                <Seed />
              </div>
            ))}
            <div className="controls" dir="ltr">
              <button
                aria-label={t("السابق|Previous")}
                onClick={() =>
                  showCoffee((slide + beans.length - 1) % beans.length)
                }
              >
                <ArrowLeft />
              </button>
              <b>
                0{slide + 1} / 0{beans.length}
              </b>
              <button
                aria-label={t("التالي|Next")}
                onClick={() => showCoffee((slide + 1) % beans.length)}
              >
                <ArrowRight />
              </button>
            </div>
          </div>
        </div>
      </section>
      <section className="wrap shopFront" aria-labelledby="shop-title">
        <div className="shopHead">
          <h2 id="shop-title">{t("تسوّق المحاصيل|Shop coffees")}</h2>
          <p>
            {t("كيس |")}
            {g(250)}
            {t(" حبوب كاملة. الأوزان والطحنات الأخرى في صفحة كل محصول.| whole-bean bags. Other sizes and grinds are on each coffee’s page.")}
          </p>
          {link("/beans", "كل المحاصيل|All coffees", "under")}
        </div>
        <div className="shopGrid">
          {beans.map((x, i) => {
            if (!available(i, 250)) return null;
            const inCart = lines
              .filter((l) => l.id === i)
              .reduce((n, l) => n + l.qty, 0);
            return (
              <article key={i}>
                <a
                  href={"/beans/" + i}
                  onClick={(e) => {
                    if (e.ctrlKey || e.metaKey || e.shiftKey) return;
                    e.preventDefault();
                    go("/beans/" + i);
                  }}
                >
                  <div className="paper">
                    <Bag id={i} />
                  </div>
                  <h3 id={"shop-" + i}>
                    <span>{t(x.country)}</span> {t(x.name)}
                  </h3>
                </a>
                <p>{t(x.notes)}</p>
                <div className="shopBuy">
                  <strong>{money(price(i, 250))}</strong>
                  <button
                    className={inCart ? "inCart" : undefined}
                    aria-describedby={"shop-" + i}
                    onClick={() => {
                      cart(quickAdd(lines, defaultRecipe(i, 0)));
                      announce(i);
                    }}
                  >
                    <Plus size={18} aria-hidden="true" />
                    {t("أضف للسلة|Add to cart")}
                    {inCart > 0 && (
                      <b>
                        <span className="srOnly">{t("في السلة|In cart")} </span>
                        {num(inCart)}
                      </b>
                    )}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </section>
      <div className="kitBanner">
        {link(
          "/kit",
          "جهّز ركن القهوة حسب ميزانيتك|Build a coffee bar on your budget",
          "under",
        )}{" "}
        {link("/gear", "تصفّح الأدوات|Shop gear", "under")}
      </div>
      <section className="wrap split pad" id="match">
        <div>
          <small>01 / COFFEE FINDER</small>
          <h2>{t("وش تحب في قهوتك؟|What’s your coffee?")}</h2>
          <p>
            {t(
              "اختر أداتك والنكهة اللي تحبها لنرشّح لك محصولًا.|Choose your brewer and flavor for a recommendation.",
            )}
          </p>
          {link("/brew", "افتح حاسبة التحضير|Open brew calculator", "under")}
        </div>
        <div>
          {quiz}
          {matchPreview}
          {link("/match", "اعرض الترشيح|Show my match", "btn")}
        </div>
      </section>
      <section className="dark">
        <div className="wrap pad">
          <small>02 / PROCESS</small>
          <h2>{t("من الحبّة إلى الكوب|From seed to cup")}</h2>
          <div className="journey">
            <div className="traveler">
              <Seed />
            </div>
            {[
              "المنشأ|Origin",
              "التحميص|Roasting",
              "الطحن|Grinding",
              "الجرعة|Dose",
            ].map((s, i) => (
              <a
                key={s}
                onClick={(e) => {
                  e.preventDefault();
                  go(e.currentTarget.pathname);
                }}
                href={["/origins/0", "/beans", "/beans/0", "/brew"][i]}
              >
                {i === 3 ? (
                  <span className="measure">
                    <Seed />
                  </span>
                ) : (
                  <Tool i={i + 3} />
                )}
                {t(s)}
              </a>
            ))}
          </div>
          <div className="row">
            {roasts.map((a, i) => (
              <button
                key={i}
                onClick={() => {
                  filter([-1, -1, i, -1, 0]);
                  go("/beans");
                }}
              >
                {t(a)}
              </button>
            ))}
          </div>
        </div>
      </section>
    </>
  );
  const list = path === "/beans" && beans
    .map((_, i) => i)
    .filter((i) => {
      const [f, o, h, m, stock] = filters,
        x = beans[i];
      return (
        (f < 0 || x.taste.includes(f)) &&
        (o < 0 || o === i) &&
        (h < 0 || x.roast === h) &&
        (m < 0 || x.tools.includes(m)) &&
        (!stock || available(i, 250))
      );
    });
  const library = list && (
    <>
      <h1>{t("المحاصيل|Coffee library")}</h1>
      <div className="row filters">
        {[
          flavors,
          beans.map((a) => a.country),
          roasts,
          methods,
          ["الكل|All", "المتاح فقط|In stock"],
        ].map((a, i) => (
          <label key={i}>
            {t(
              [
                "النكهة|Flavor",
                "المنشأ|Origin",
                "التحميص|Roast",
                "الأداة|Method",
                "المخزون|Stock",
              ][i],
            )}
            <select
              value={filters[i]}
              onChange={(e) =>
                filter(filters.map((v, j) => (i === j ? +e.target.value : v)))
              }
            >
              {i !== 4 && <option value="-1">{t("الكل|All")}</option>}
              {a.map((s, j) => (
                <option key={j} value={j}>
                  {t(s)}
                </option>
              ))}
            </select>
          </label>
        ))}
        <button onClick={() => filter([-1, -1, -1, -1, 0])}>
          <RotateCcw />
          {t("إعادة الضبط|Reset")}
        </button>
      </div>
      {list.length ? (
        cards(list)
      ) : (
        <p className="collectionEmpty">
          <SearchX aria-hidden="true" />
          {t(
            "لا توجد نتائج. جرّب تغيير أحد الفلاتر.|No results. Try changing a filter.",
          )}
        </p>
      )}
    </>
  );
  const match = path === "/match" && (
    <>
      <h1>{t("اختر قهوتك|Find your coffee")}</h1>
      {matchPreview}
      <div className="split">
        <div>
          {quiz}
          {picks(
            "الحموضة|Acidity",
            ["هادئة|Mellow", "بارزة|Bright"],
            acid,
            (i) => acidity(i === acid ? -1 : i),
          )}
          {picks("القوام|Body", ["خفيف|Light", "ممتلئ|Full"], body, (i) =>
            feel(i === body ? -1 : i),
          )}
        </div>
        <div aria-live="polite">
          <h3>{t("نرشّح لك|Our pick")}</h3>
          {cards([best.id])}
          <p>
            {t("يطابق اختيارك في |Matches your ")}
            {best.hits
              .map((v, i) =>
                v
                  ? t(
                      [
                        methods[tool],
                        flavors[taste],
                        "الحموضة|acidity",
                        "القوام|body",
                      ][i],
                    )
                  : "",
              )
              .filter(Boolean)
              .join(" / ")}
          </p>
        </div>
      </div>
      <h2>{t("بدائل|Alternatives")}</h2>
      {cards(hits.slice(1, 4).map((x) => x.id))}
    </>
  );
  function buy(id: number, rec: Recipe) {
    const stock = available(id, weight);
    return (
      <div className="buy">
        <h3>
          {t(beans[id].country)} / {t(beans[id].name)}
        </h3>
        <p>
          {t("طحنة الوصفة المقترحة · |Suggested grind · ")}
          {t(grinds[rec.tool + 1])}
        </p>
        {picks(
          "الوزن|Weight",
          weights.map((w) => g(w)),
          weights.indexOf(weight),
          (i) => weigh(weights[i]),
        )}
        {picks("الطحنة|Grind", grinds, grind, mill)}
        <button
          className="btn"
          disabled={!stock}
          onClick={() => {
            cart(add(lines, { ...rec, id, weight, grind, qty: 1 }));
            go("/cart");
          }}
        >
          <ShoppingBag />
          {stock
            ? t("أضف للسلة|Add to cart") + " · " + money(price(id, weight))
            : t("هذا الوزن غير متاح|Weight unavailable")}
        </button>
      </div>
    );
  }
  const story = [
    "في هذه العينة نبدأ برائحة الياسمين بعد الطحن. جرّب رشفة دافئة بحثًا عن الخوخ، ثم قارنها بلمسة الليمون بعد أن تبرد.|In this sample, look for jasmine after grinding. Compare the peach in a warm sip with lemon as the cup cools.",
    "جرّب العينة على مرحلتين. ابحث عن الكاكاو في أول رشفة، ثم راقب تغيّر حلاوة الكرز وحموضة البرتقال.|Try this sample in two stages. Look for cocoa in the first sip, then follow the cherry sweetness and orange acidity.",
    "جرّب قوام هذه العينة بالفرنش برس. دوّن إن كان طعم البندق أوضح وهو دافئ، أو إن بقيت الشوكولاتة أطول.|Try the body of this sample in a French press. Note whether hazelnut is clearer when warm or chocolate lingers longer.",
    "في هذه العينة قارن حموضة الجريب فروت بحلاوة التوت. كرّر الوصفة بطحنة مختلفة وسجّل الفرق في الدفتر.|Compare grapefruit acidity and berry sweetness in this sample. Repeat with a different grind and note the difference.",
    "ابدأ بملاحظة رائحة اللوز في هذه العينة ثم ابحث عن الزهر بعد الصبّة الأولى. هل يبقى الكاكاو بعد الرشفة؟|Notice almond in the grounds of this sample, then look for blossom after the first pour. Does cocoa linger after a sip?",
    "تخيّل تذوّق هذه العينة على البارد. هل يبرز الورد أولًا أم حلاوة الفراولة؟ العينة غير متاحة للشراء.|Imagine tasting this sample cold. Would rose or strawberry sweetness stand out first? This sample is unavailable.",
    "جرّب التفاح في عينة كوسكو وقارن رائحة اللوز قبل الصب وبعده.|Compare apple and almond in this Cusco sample before and after the pour.",
    "في هذه العينة، دوّن حلاوة التمر مقابل الكاكاو بعد أن يبرد الكوب.|Compare date sweetness with cocoa as this sample cools.",
    "جرّب عينة سومطرة بالنقع لتتبّع البندق والشوكولاتة الداكنة.|Try steeping this Sumatra sample to explore hazelnut and dark chocolate.",
  ];
  function detail(id: number, origin: boolean) {
    const x = beans[id],
      m =
        path.startsWith("/beans/") && x.tools.includes(tool)
          ? tool
          : x.tools[0],
      rec = { id, tool: m, dose: 20, ratio: [16, 15, 12][m] };
    return (
      <>
        {link("/beans", "كل المحاصيل|All coffees", "under")}
        <div className="split product">
          <div className="paper">
            {origin ? (
              <svg
                viewBox="0 0 400 300"
                width="100%"
                role="img"
                aria-label={t("خريطة رمزية|Symbolic map")}
              >
                <text x="200" y="32" textAnchor="middle" fontWeight="900">
                  ROAST / 0{id + 1}
                </text>
                {Array.from({ length: 23 }, (_, i) => (
                  <ellipse
                    key={i}
                    cx={150 + id * 20}
                    cy="150"
                    rx={20 + i * 10}
                    ry={10 + i * 6}
                    transform={"rotate(" + (-32 + i) + " 200 150)"}
                    fill="none"
                    stroke="black"
                  />
                ))}
                <circle cx={150 + id * 20} cy="150" r="12" />
              </svg>
            ) : (
              <Bag id={id} />
            )}
          </div>
          <div>
            <small>LOT / 0{id + 1}</small>
            <h1>
              <span className="lotOrigin">{t(x.country)}</span> {t(x.name)}
            </h1>
            <p>
              {t(x.notes)} · {t(roasts[x.roast])}
            </p>
            {origin ? (
              <>
                <p>{t(story[id])}</p>
                {link("/beans/" + id, "افتح الكيس|Open bag", "btn")}
              </>
            ) : (
              <>
                {link("/origins/" + id, "قصة المنشأ|Origin story", "under")}
                <button className="btn green" onClick={() => brew(rec)}>
                  <Timer />
                  {t("حضّر الآن|Brew now")} · {t(methods[m])}
                </button>
                {buy(id, rec)}
              </>
            )}
          </div>
        </div>
        {!origin && (
          <>
            <h3>{t("منحنى التحميص التوضيحي|Illustrative roast curve")}</h3>
            <svg viewBox="0 0 500 95" width="100%" height="140">
              <path d="M0 0V90H500" fill="none" stroke="currentColor" />
              <path
                d={
                  "M0 30Q30 110 110 70T" +
                  (340 + x.roast * 70) +
                  " " +
                  (34 - x.roast * 13)
                }
                fill="none"
                stroke="#ff5900"
                strokeWidth="5"
              />
            </svg>
          </>
        )}
      </>
    );
  }
  const instructions = [
    [
      "بلّل البن بالتساوي|Wet the grounds evenly",
      "صبّ بحركة دائرية|Pour in circles",
      "تابع الصبّ ببطء|Continue slowly",
      "أكمل الصبّ واتركه يرشح|Finish pouring and drain",
    ],
    [
      "بلّل البن الخشن|Saturate coarse grounds",
      "أكمل الماء وانقع حتى النهاية|Fill and steep until the end",
    ],
    [
      "بلّل البن الناعم نسبيًا|Wet medium-fine grounds",
      "أكمل الماء وحرّك برفق|Fill and stir gently",
      "اضغط ببطء|Press slowly",
    ],
  ][r.tool];
  const target = p.steps[current].target;
  const panel = path === "/brew" && (
    <div className={"timer" + (done ? " finished" : "")}>
      <div className="timeHead">
          <div className="timerRecipe">
            <span>{t(methods[r.tool])}</span>
            {oneHand && <span>{t(beans[r.id].name)}</span>}
            <div>
              {t("الجرعة |Dose ")}{bad ? "—" : g(r.dose)} · <bdi dir="ltr">1 : {r.ratio}</bdi>
            </div>
          </div>
        <button
          className="mode"
          disabled={!oneHand && (bad || (!ongoing && short && !done))}
          onClick={() => (oneHand ? closeHand() : focusMode(true))}
        >
          {t(
            oneHand
              ? "رجوع للدليل|Exit focus"
              : "وضع اليد الواحدة|One-hand mode",
          )}
        </button>
      </div>
      <div className="display">
        <div className="dial">
          <svg viewBox="0 0 110 110">
            <circle
              cx="55"
              cy="55"
              r="50"
              fill="none"
              stroke="#444"
              strokeWidth="4"
            />
            <circle
              cx="55"
              cy="55"
              r="50"
              fill="none"
              stroke="#ff5900"
              strokeWidth="4"
              pathLength="100"
              strokeDasharray={(seconds / p.end) * 100 + " 100"}
            />
          </svg>
          <span>{t("المنقضي|Elapsed")}</span>
          <strong dir="ltr">{format(seconds)}</strong>
          <span>
            {t("متبقي |Left ")}
            <bdi dir="ltr">{format(p.end - seconds)}</bdi>
          </span>
        </div>
        <Dripper
          r={r}
          seconds={elapsed(clock, now) / 1000}
          step={current}
          started={!!stamp}
          done={done}
        />
        <div className="pour" aria-live="polite">
          <span>{t("هدف الميزان التراكمي|Scale target")}</span>
          <strong>
            {bad ? "—" : target} <em>{t("غ|g")}</em>
          </strong>
          <span>
            {t(
              stamp || done
                ? "إجمالي الوصفة |Recipe total "
                : "بعد الصبّة يتبقى |Water left after pour ",
            )}
            <bdi>
              {bad ? "—" : stamp || done ? p.total : p.total - target}{" "}
              {t("غ|g")}
            </bdi>
          </span>
        </div>
      </div>
      <div className="timerCue">
        <h3 aria-live="polite">
          {!done && !bad && (
            <span>{t("الخطوة |Step ")}<bdi dir="ltr">{current + 1} / {p.steps.length}</bdi></span>
          )}
          {done ? t("اكتمل التحضير|Brew complete") : bad ? "—" : t(instructions[current])}
        </h3>
        {!done && !bad && (
          <p className="upnext">
            {p.steps[current + 1]
              ? t("الخطوة التالية خلال |Next step in ")
              : t("النهاية خلال |Finish in ")}
            <bdi dir="ltr">
              {format((p.steps[current + 1]?.at ?? p.end) - seconds)}
            </bdi>
          </p>
        )}
      </div>
      {done && completedEntry && (
        <RateNow
          entry={completedEntry}
          t={t}
          save={(patch) =>
            write((old) =>
              old.map((e) =>
                e.stamp === completedEntry.stamp ? { ...e, ...patch } : e,
              ),
            )
          }
        />
      )}
      {oneHand && short && !ongoing && !done &&
        <p role="status">{t("المتاح بعد الحجوزات |Free after reservations ")}{g(availableDose)} · {t("ارجع للدليل لتغيير الكيس|Exit focus to change bag")}</p>}
      <div className="row actions">
        {done ? (
          <button className="orange" onClick={() => go("/journal")}>
            {t(
              completedEntry
                ? "افتح دفتر التحضير|Open journal"
                : "قيّم الكوب في الدفتر|Rate in journal",
            )}
          </button>
        ) : (
          <button
            className="orange"
            disabled={bad || (!ongoing && short && !done)}
            onClick={() => {
              const n = Date.now();
              time(n);
              if (!stamp) {
                if (picked && !stock(bags, slots, r, r.tool + 1).some(x=>x.b.uid===picked.uid && x.ok)) {
                  notice(true);
                  return;
                }
                mark(n);
                track(picked ? { uid: picked.uid, stamp: n } : null);
              }
              tick(playing ? pause(clock, n) : run(clock, n));
              if (!playing) showTimer();
            }}
          >
            {playing ? <Pause /> : <Play />}
            {t(
              playing
                ? "إيقاف مؤقت|Pause"
                : stamp
                  ? "استئناف|Resume"
                  : "ابدأ المؤقت|Start timer",
            )}
          </button>
        )}
        <button
          className="reset"
          onClick={() => {
            if (
              !ongoing ||
              confirm(
                t("إلغاء التحضير دون تسجيله؟|Cancel brew without saving?"),
              )
            )
              tick(zero);
          }}
        >
          <RotateCcw />
          {t(ongoing ? "إلغاء التحضير|Cancel brew" : "إعادة|Reset")}
        </button>
      </div>
      {!done && (
        <div className="brewAids">
          <button
            type="button"
            aria-pressed={aids.alerts.sound}
            onClick={() => aids.toggle("sound")}
          >
            <Bell size={18} aria-hidden="true" />
            {t("صوت لكل صبّة|Sound at each pour")}
          </button>
          {"vibrate" in navigator && (
            <button
              type="button"
              aria-pressed={aids.alerts.vibrate}
              onClick={() => aids.toggle("vibrate")}
            >
              <Vibrate size={18} aria-hidden="true" />
              {t("اهتزاز|Vibration")}
            </button>
          )}
          {playing && aids.awake !== "off" && (
            <span role="status">
              <Sun size={16} aria-hidden="true" />
              {t(
                aids.awake === "on"
                  ? "الشاشة تبقى مضاءة|Screen stays on"
                  : "متصفحك قد يطفئ الشاشة|Your browser may dim the screen",
              )}
            </span>
          )}
        </div>
      )}
      {slots.length > 0 && (
        <button
          className="viewResult backWeek"
          onClick={() => {
            focusMode(false);
            go("/week");
          }}
        >
          {t("أسبوع التحضير|Brew week")}
        </button>
      )}
      {session && (
        <button
          className="viewResult backTaste"
          onClick={() => {
            focusMode(false);
            const index = session.cups.findIndex(
              (c) => c.stamp > 0 && c.uid === selected,
            );
            if (index >= 0 && session.winner < 0)
              setSession({ ...session, index });
            go("/taste");
          }}
        >
          {t(
            done
              ? "قيّم في جلسة التذوّق|Rate in tasting session"
              : "جلسة التذوّق|Tasting session",
          )}
        </button>
      )}
      {done && compareRef && (
        <button className="viewResult" onClick={() => go("/compare")}>
          {t("قارن النتيجة|Compare result")}
        </button>
      )}
      {stamp || completedEntry ? (
        <Scale
          helping={assistStamp === stamp}
          toggle={() => assist(assistStamp === stamp ? 0 : stamp)}
          key={stamp || finishedId}
          r={r}
          t={t}
          current={current}
          done={done}
          values={completedEntry ? completedEntry.readings : readings}
          save={(values) => {
            if (done)
              write((old) =>
                old.map((e) =>
                  e.stamp === (stamp || finishedId)
                    ? { ...e, readings: values }
                    : e,
                ),
              );
            else if (stamp) measure({ stamp, values });
          }}
        />
      ) : null}
    </div>
  );
  const calculator = path === "/brew" && (
    <>
      <h1>{t("دليل التحضير|Brew guide")}</h1>
      <div className="row brewTools">
        {link("/brew-batches", "دفعات الضيافة|Brew for guests", "under")}
        {link("/brew-notes/experiment", "تجربة A/B|A/B experiment", "under")}
        {link("/beans/" + r.id, t(beans[r.id].name), "under")}
        {link("/journal", "دفتر التحضير|Journal", "under")}
        {link("/compare", "قارن الوصفات|Compare recipes", "under")}
      </div>
      {bags.some((b) => b.recipe.id === r.id) && (
        <div className="linkBag">
          <label>
            {t("خصم من رف البن|Deduct from shelf")}
            <select
              className="pickBag"
              disabled={ongoing || done}
              value={picked?.uid ?? ""}
              onChange={(e) => select(e.target.value)}
            >
              <option value="">{t("بدون خصم|No deduction")}</option>
              {bags.map((b, i) =>
                b.recipe.id === r.id ? (
                  <option key={b.uid} value={b.uid}>
                    {num(bags.length - i)} · {t(beans[r.id].name)} ·{" "}
                    {t(grinds[b.grind])} · {g(balance(b))}
                  </option>
                ) : null,
              )}
            </select>
          </label>
          {picked && (
            <div aria-live="polite">
              {done ? (
                t("الرصيد الحالي |Current balance ") + g(balance(picked))
              ) : short ? (
                <>
                  <b>{t("المتاح المتوافق بعد الحجوزات |Compatible free stock ")}{g(availableDose)}</b>{" "}
                  {heldBack && <span className="heldBack">{heldBack} </span>}
                  {availableDose > 0 && (
                    <button
                      onClick={() => edit({ ...r, dose: availableDose })}
                    >
                      {t("استخدم |Use ")}
                      {g(availableDose)}
                    </button>
                  )}{" "}
                  <Again {...shelfProps} b={picked} />
                </>
              ) : (
                !bad &&
                t("بعد الاكتمال |After completion ") +
                  g(balance(picked) - r.dose)
              )}
            </div>
          )}
          {link("/shelf", "رف البن|Bean shelf", "under")}
        </div>
      )}
      <div className={"split brew" + (ongoing || done ? " live" : "")}>
        <div className="settings">
          {picks(
            "الأداة|Method",
            methods,
            r.tool,
            (i) =>
              edit({
                ...r,
                schedule: undefined,
                tool: i,
                ratio: [16, 15, 12][i],
              }),
            true,
          )}
          <div className="row">
            <label>
              {t("جرعة البن بالجرام|Dose in grams")}
              <input
                type="number"
                min="1"
                max="80"
                value={dose}
                disabled={ongoing}
                onChange={(e) => {
                  const v = e.target.value;
                  input(v);
                  const next = { ...r, dose: +v };
                  if (valid(next)) {
                    tick(zero);
                    recipe(next);
                    warn(false);
                    copy("");
                    history.replaceState(null, "", url(next));
                  } else warn(true);
                }}
              />
            </label>
            <label>
              {t("النسبة|Ratio")}
              <select
                disabled={ongoing}
                dir="ltr"
                value={r.ratio}
                onChange={(e) => edit({ ...r, ratio: +e.target.value })}
              >
                {Array.from({ length: 11 }, (_, i) => (
                  <option key={i} value={10 + i}>
                    {num(1)}
                    {"\u200e : \u200e"}
                    {num(10 + i)}
                  </option>
                ))}
              </select>
            </label>
          </div>
          {bad ? (
            <p role="alert">
              {t(
                "أدخل عددًا صحيحًا من 1 إلى 80|Enter a whole number from 1 to 80",
              )}
            </p>
          ) : (
            <>
              <h3>
                {t("إجمالي الماء|Total water")} <output>{g(p.total)}</output>
              </h3>
              <button
                className="custom"
                disabled={ongoing}
                onClick={() => customize(true)}
              >
                {t("تخصيص الصبّات|Customize pours")}
              </button>
              {p.steps.map((s, i) => (
                <div
                  className={"step " + (i === current && !done ? "active" : "")}
                  key={i}
                >
                  <bdi>{format(s.at)}</bdi>
                  <span>{t(instructions[i])}</span>
                  <b>{g(s.target)}</b>
                </div>
              ))}
              <button
                onClick={async () => {
                  const u = location.origin + url(r);
                  try {
                    await navigator.clipboard.writeText(u);
                    copy("ok");
                  } catch {
                    copy(u);
                  }
                }}
              >
                <Link2 />
                {t("انسخ رابط الوصفة|Copy recipe link")}
              </button>
              {share === "ok" ? (
                <p role="status">{t("تم النسخ|Copied")}</p>
              ) : (
                share && (
                  <input
                    aria-label="URL"
                    readOnly
                    onFocus={(e) => e.target.select()}
                    value={share}
                  />
                )
              )}
            </>
          )}
        </div>
        {oneHand ? (
          <dialog
            className="hand"
            aria-label={t("التحضير|Brewing")}
            ref={(el) => {
              if (el && !el.open) el.showModal();
            }}
            onCancel={closeHand}
          >
            {panel}
          </dialog>
        ) : (
          panel
        )}
        {custom && (
          <dialog
            className="schedule"
            aria-label={t("الصبّات|Pours")}
            ref={(el) => {
              if (el && !el.open) el.showModal();
            }}
            onCancel={closeEditor}
          >
            <Schedule
              t={t}
              r={r}
              close={closeEditor}
              save={(next) => {
                closeEditor();
                edit(next);
              }}
            />
          </dialog>
        )}
      </div>
      {!bad && buy(r.id, r)}
    </>
  );
  const shopProps = { t, num, money, order, set, go };
  const receiptItems = () => receiptUnits(invoice, receipt, lastOrder, lastBox);
  const boxProps = { box, commit, t, g, num, money, go };
  function basket(kind: string) {
    const complete = kind === "/receipt",
      editing = kind === "/cart",
      items = complete ? receipt : lines,
      trio = complete ? lastBox : box,
      remaining = trio
        ? samples(trio, invoice).filter(
            (item) => !bags.some((b) => b.source === item.source),
          ).length
        : 0,
      goods = complete ? lastOrder : order;
    const sum =
        (trio ? totals(trio).cost : 0) +
        orderPrice(goods) +
        items.reduce((a, l) => a + price(l.id, l.weight) * l.qty, 0),
      shipping = shippingFee(sum);
    return (
      <>
        <h1>
          {t(
            complete
              ? "إيصال تجريبي|Demo receipt"
              : editing
                ? "سلّتك|Your cart"
                : "إتمام الطلب|Checkout",
          )}
        </h1>
        {editing && removedLine && (
          <div
            className="restoreBar basketUndo"
            key={JSON.stringify(removedLine)}
          >
            <span role="status">
              {t("حُذف من السلة|Removed from cart")} ·{" "}
              {t(beans[removedLine.line.id].name)} ·{" "}
              {g(removedLine.line.weight)} · {t(grinds[removedLine.line.grind])}
            </span>
            <button
              autoFocus
              onClick={() => {
                const { index, line } = removedLine;
                const restored = [...lines];
                restored.splice(index, 0, line);
                cart(restored);
                setRemovedLine(null);
                cartFocus.current = "item-" + index;
              }}
            >
              {t("تراجع عن الحذف|Undo deletion")}
            </button>
          </div>
        )}
        {!sum ? (
          <>
            <div className="collectionEmpty">
              <ShoppingBag aria-hidden="true" />
              <h3>{t("لا توجد عناصر|No items yet")}</h3>
              {link("/beans", "تصفح المحاصيل|Browse coffees", "btn")}
            </div>
          </>
        ) : (
          <div className="basketLayout">
            <div className="basketItems">
              {kind === "/checkout" && (
                <CheckoutForm
                  t={t}
                  contact={contact}
                  change={setContact}
                  confirm={(details) => {
                    setContact(details);
                    invoiceId(crypto.randomUUID());
                    issue(lines);
                    finish(order);
                    receive(box);
                    commit(null);
                    set(empty);
                    cart([]);
                    go("/receipt");
                  }}
                />
              )}
              {complete && contact.phone && (
                <div className="receiptTo">
                  <h2>{t("يُسلَّم إلى|Deliver to")}</h2>
                  <p>
                    <bdi>{contact.name}</bdi> · <bdi dir="ltr">{contact.phone}</bdi>
                    <br />
                    {t(cities[contact.city])} · {t(deliveries[contact.delivery].name)}
                  </p>
                  <small>
                    {t(
                      "للعرض فقط. ما انحفظت، وتختفي عند تحديث الصفحة.|Shown for the demo. Not saved, and gone when you reload.",
                    )}
                  </small>
                </div>
              )}
              {complete && receiptItems().length > 0 && (
                <button
                  className="openReceiving"
                  onClick={() => go("/receive")}
                >
                  {t("راجع تغطية الأسبوع|Review week coverage")}
                </button>
              )}
              <BoxLine {...boxProps} box={trio} editing={editing} />
              {complete && trio && (
                <button
                  className="openTaste receiptTaste"
                  onClick={() => {
                    if (ongoing) {
                      go(url(r));
                      return;
                    }
                    const stocked = stockBox(trio, invoice, bags);
                    const trioBags = samples(trio, invoice).map((x) =>
                      stocked.find((b) => b.source === x.source)!,
                    );
                    if (
                      session &&
                      !session.cups.every((c) =>
                        trioBags.some((b) => b.uid === c.uid),
                      ) &&
                      !confirm(
                        t(
                          "استبدال جلسة التذوّق الحالية؟|Replace the current tasting session?",
                        ),
                      )
                    )
                      return;
                    if (
                      !session ||
                      !session.cups.every((c) =>
                        trioBags.some((b) => b.uid === c.uid),
                      )
                    )
                      setSession(startSession(trioBags));
                    save(stocked);
                    go("/taste");
                  }}
                >
                  {t(
                    ongoing
                      ? "ارجع للمؤقت|Return to timer"
                      : remaining
                        ? "أضف الأكياس وابدأ جلسة تذوّق|Stock bags and start tasting"
                        : "تذوّق الصندوق|Taste the box",
                  )}
                </button>
              )}
              {complete && trio && remaining > 0 && (
                <button
                  className="btn stockBox"
                  onClick={() => {
                    save(stockBox(trio, invoice, bags));
                    go("/shelf");
                  }}
                >
                  {t(
                    "أضف أكياس التذوّق للرف بتاريخ اليوم|Stock tasting bags with today’s date",
                  )}{" "}
                  ({num(remaining)})
                </button>
              )}
              {complete && <AddPouch {...shelfProps} items={receiptItems()} />}
              {(goods.kit || goods.loose.length > 0) && (
                <Merchandise
                  {...shopProps}
                  order={goods}
                  editing={editing}
                  complete={complete}
                  brew={brew}
                />
              )}
              {items.map((l, i) => (
                <article
                  key={[l.id, l.weight, l.grind].join("-")}
                  className="line"
                >
                  <Bag id={l.id} />
                  <div id={"sku-" + i}>
                    <h3 tabIndex={-1} id={"item-" + i}>
                      {t(beans[l.id].name)}
                    </h3>
                    {g(l.weight)} · {t(grinds[l.grind])}
                    <br />
                    <button className="under" onClick={() => brew(l)}>
                      {t("افتح الوصفة|Open recipe")}
                    </button>
                  </div>
                  <div className="row">
                    {editing && (
                      <button
                        id={"minus-" + i}
                        aria-label={
                          l.qty === 1
                            ? t("إزالة البند|Remove item")
                            : t("إنقاص|Decrease")
                        }
                        aria-describedby={"sku-" + i}
                        className={l.qty === 1 ? "removeLine" : undefined}
                        onClick={() => {
                          if (l.qty === 1) {
                            setRemovedLine({ line: l, index: i });
                            cart(lines.filter((x) => x !== l));
                          } else
                            cart(
                              lines.map((x) =>
                                x === l ? { ...l, qty: l.qty - 1 } : x,
                              ),
                            );
                        }}
                      >
                        {l.qty === 1 ? (
                          <Trash2 aria-hidden="true" />
                        ) : (
                          <Minus />
                        )}
                      </button>
                    )}
                    {!editing && t("الكمية|Qty")}{" "}
                    <span aria-live="polite">{num(l.qty)}</span>
                    {editing && (
                      <button
                        aria-label={t("زيادة|Increase")}
                        aria-describedby={"sku-" + i}
                        disabled={l.qty >= 99}
                        onClick={() => {
                          if (l.qty === 98) cartFocus.current = "minus-" + i;
                          cart(add(lines, { ...l, qty: 1 }));
                        }}
                      >
                        <Plus />
                      </button>
                    )}
                  </div>
                  <strong>{money(price(l.id, l.weight) * l.qty)}</strong>
                </article>
              ))}
            </div>
            <div className="basketTotals">
              <p>
                {t("الشحن|Shipping")} · {money(shipping)}
              </p>
              <h3 aria-live="polite" aria-atomic="true">
                {t("الإجمالي|Total")} · {money(sum + shipping)}
              </h3>
              <div className="row">
                {editing
                  ? link("/checkout", "متابعة الطلب|Checkout", "btn")
                  : !complete && (
                      <>
                        <button
                          className="btn"
                          type="submit"
                          form={checkoutId}
                        >
                          <Check />
                          {t(
                            "تأكيد تجريبي بلا دفع|Confirm demo without payment",
                          )}
                        </button>
                        {link("/cart", "السلة|Cart", "under")}
                      </>
                    )}
                {link("/beans", "تصفح المحاصيل|Browse coffees", "under")}
              </div>
            </div>
          </div>
        )}
      </>
    );
  }
  const id = path.match(/^\/(beans|origins)\/([0-8])$/);
  return (
    <>
      <header onKeyDown={(event) => {
        if (menu && event.key === "Escape") {
          toggle(false);
          menuButton.current?.focus();
        } else if (labsOpen && event.key === "Escape") {
          showLabs(false);
          labsButton.current?.focus();
        }
      }}>
        <div className="wrap bar">
          {logo}
          <nav id="site-menu" className={menu ? "open" : ""} onClick={() => toggle(false)}>
            {navLink("/beans", "المحاصيل|Coffees")}
            {navLink("/box", "صندوق التذوّق|Tasting box")}
            {navLink("/gear", "الأدوات|Gear")}
            {navLink("/brew", "دليل التحضير|Brew guide")}
            <div
              className={"labs" + (labsOpen ? " open" : "")}
              onBlur={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget)) showLabs(false);
              }}
            >
              <button
                type="button"
                ref={labsButton}
                aria-expanded={labsOpen}
                aria-controls="labs-menu"
                data-current={labs.some((x) =>
                  x.links.some(([to]) => to === path),
                )}
                onClick={(e) => {
                  e.stopPropagation();
                  showLabs(!labsOpen);
                }}
              >
                {t("مختبر القهوة|Coffee lab")}
                <ChevronDown size={18} aria-hidden="true" />
              </button>
              <div id="labs-menu">
                {labs.map((x) => (
                  <div key={x.title} role="group" aria-label={t(x.title)}>
                    <b aria-hidden="true">{t(x.title)}</b>
                    {x.links.map(([to, title]) => (
                      <span key={to}>{navLink(to, title)}</span>
                    ))}
                  </div>
                ))}
              </div>
            </div>
          </nav>
          <div className="row">
            <div className="cloudSlot" ref={cloudSlot} />
            <button className="lang" aria-label={en ? "عربي" : "English"} onClick={() => language(!en)}>
              <Globe size={18} />
              {en ? "عربي" : "EN"}
            </button>
            <button className="cart" onClick={() => go("/cart")}>
              <ShoppingBag size={20} />
              <span>{t("السلة|Cart")}</span> (
              {num(
                Number(!!box) +
                  order.loose.length +
                  Number(!!order.kit) +
                  lines.reduce((s, l) => s + l.qty, 0),
              )}
              )
            </button>
            <button
              ref={menuButton}
              aria-controls="site-menu"
              className="menu"
              aria-label={t("القائمة|Menu")}
              aria-expanded={menu}
              onClick={() => {
                toggle(!menu);
                if (!menu) requestAnimationFrame(() =>
                  document.querySelector<HTMLAnchorElement>("#site-menu a")?.focus()
                );
              }}
            >
              {menu ? <X /> : <Menu />}
            </button>
          </div>
        </div>
      </header>
      {conflict && (
        <dialog
          className="conflict"
          aria-label={t("تعارض الحفظ|Save conflict")}
          ref={(el) => {
            if (el && !el.open) el.showModal();
          }}
          onCancel={(e) => e.preventDefault()}
        >
          <h3>
            {t("تغيّرت البيانات في تبويب آخر|Another tab updated your data")}
          </h3>
          <p>
            {t(
              "توقّف الحفظ هنا لحماية الرصيد والدفتر. حمّل آخر نسخة قبل المتابعة. ستُفقد التعديلات غير المحفوظة في هذا التبويب.|Saving here has stopped to protect your shelf and journal. Reload the latest data to continue. Unsaved edits in this tab will be lost.",
            )}
          </p>
          <button
            className="btn"
            onClick={() =>
              location.replace(path === "/brew" ? "/brew" : location.href)
            }
          >
            {t("تحميل آخر نسخة|Load latest")}
          </button>
        </dialog>
      )}
      {labError && (
        <aside role="alert">
          {t(
            "تعذر تخصيص الجرعة. راجع الرصيد والحجوزات. لم تخصم جرعة جديدة.|Dose unavailable. Check shelf reservations. No new deduction.",
          )}
          <button onClick={() => notice(false)}>OK</button>
        </aside>
      )}
      {error && (
        <aside>
          {t(
            "التخزين غير متاح، ستفقد التغييرات بعد التحديث|Storage unavailable. Changes will be lost on reload.",
          )}
          {!unreadable && (
            <button className="retry" onClick={() => attempt((n) => n + 1)}>
              {t("إعادة محاولة الحفظ|Retry saving")}
            </button>
          )}
        </aside>
      )}
      {ongoing &&
        path !== "/brew" &&
        link(
          url(r),
          t("العودة للمؤقت|Return to timer") + " " + format(seconds),
          "running",
        )}
      <main tabIndex={-1}>
        {path !== "/" && (
          <div className="sample">
            {t(
              "تجربة فقط · المحاصيل والأسعار والطلبات افتراضية|Demo only · Sample coffees, prices and orders",
            )}
          </div>
        )}
        {path === "/" ? (
          home
        ) : (
          <section className="wrap pad">
            {path === "/substitute" ? (
              <SwitchView
                input={weekInput}
                apply={applySwitch}
                t={t}
                g={g}
                en={en}
                go={go}
              />
            ) : path === "/receive" ? (
              <ReceiveView
                items={receiptItems()}
                bags={bags}
                slots={slots}
                active={{
                  stamp: ongoing ? stamp : 0,
                  uid: ongoing ? (tracking?.uid ?? "") : "",
                  dose: r.dose,
                }}
                historyLog={assignments}
                t={t}
                en={en}
                g={g}
                go={go}
                commit={async (nextBags, nextSlots, nextLog, day) => {
                  const expected = previous;
                  let applied = false;
                  await serializeWrite(() => {
                    if (
                      stale.current ||
                      unreadable ||
                      queued !== null ||
                      !expected ||
                      previous !== expected ||
                      today() !== day
                    )
                      return;
                    const raw = localStorage.getItem(key);
                    if (raw !== expected) {
                      stopStale();
                      return;
                    }
                    const stored = JSON.parse(raw);
                    if (
                      stored.invoice !== invoice ||
                      stored.stamp !== stamp ||
                      JSON.stringify(stored.bags) !== JSON.stringify(bags) ||
                      JSON.stringify(stored.slots) !== JSON.stringify(slots)
                    )
                      return;
                    const next = JSON.stringify({
                      ...stored,
                      bags: nextBags,
                      slots: nextSlots,
                      assignments: nextLog,
                    });
                    localStorage.setItem(key, next);
                    previous = next;
                    flushSync(() => {
                      save(nextBags);
                      setSlots(nextSlots);
                      log(nextLog);
                    });
                    applied = true;
                  });
                  return applied;
                }}
              />
            ) : path === "/supply" ? (
              <SupplyView
                input={{ slots, bags, lines, order, box, active: timerHold }}
                pending={receiptItems().filter(
                  (u) => !bags.some((b) => b.source === u.source),
                )}
                t={t}
                en={en}
                g={g}
                money={money}
                go={go}
                commit={async (items, check) => {
                  const expected = previous;
                  let applied = false;
                  await serializeWrite(() => {
                    if (
                      stale.current ||
                      unreadable ||
                      queued !== null ||
                      expected === null ||
                      previous !== expected ||
                      !check()
                    )
                      return;
                    const raw = localStorage.getItem(key);
                    if (raw !== expected) {
                      stopStale();
                      return;
                    }
                    const stored = JSON.parse(raw);
                    if (JSON.stringify(stored.lines) !== JSON.stringify(lines))
                      return;
                    const updated = mergeLines(lines, items);
                    if (!updated) return;
                    const next = JSON.stringify({ ...stored, lines: updated });
                    localStorage.setItem(key, next);
                    previous = next;
                    flushSync(() => cart(updated));
                    applied = true;
                  });
                  return applied;
                }}
              />
            ) : path === "/week" ? (
              <WeekView
                inputData={weekInput}
                lotChange={lotChange}
                apply={applySwitch}
                bags={bags}
                slots={slots}
                save={setSlots}
                timer={timerHold}
                active={ongoing ? stamp : 0}
                resume={() => go(url(r))}
                start={(x) => {
                  const b = bags.find((b) => b.uid === x.uid);
                  if (
                    starting.current ||
                    ongoing ||
                    !b ||
                    today() !== x.day ||
                    completed(x, b) ||
                    !stock(bags, slots, x.r, x.r.tool + 1, x.day).some(row => row.b.uid===x.uid && row.ok)
                  )
                    return;
                  starting.current = true;
                  const n = Date.now();
                  brew(x.r, x.uid);
                  setSlots(
                    slots.map((old) =>
                      old.day === x.day ? { ...old, stamp: n } : old,
                    ),
                  );
                  time(n);
                  mark(n);
                  track({ uid: x.uid, stamp: n });
                  tick(run(zero, n));
                  queueMicrotask(() => {
                    starting.current = false;
                  });
                }}
                go={go}
                favorites={favorites}
                session={session}
                t={t}
                en={en}
                g={g}
              />
            ) : path === "/taste" ? (
              <Tasting
                state={session}
                set={setSession}
                bags={bags}
                t={t}
                g={g}
                go={go}
                num={num}
                active={ongoing}
                resume={() => go(url(r))}
                repeat={brew}
                runCup={(s, b) => {
                    if (ongoing) return;
                  const next = cupRecipe(s, b),
                    n = Date.now();
                    if(!stock(bags, slots, next, next.tool+1).some(row=>row.b.uid===b.uid&&row.ok)){
                      notice(true);return;
                    }
                  brew(next, b.uid);
                  setSession(updateCup(s, { stamp: n }));
                  time(n);
                  mark(n);
                  track({ uid: b.uid, stamp: n });
                  tick(run(zero, n));
                }}
              />
            ) : path === "/brew-notes/experiment" ? (
              <ExperimentView
                {...{ t, g, num, go, favorites, session, bags, book }}
                houses={lab.houses}
                recipe={r}
                storageKey={experimentKey}
              />
            ) : ["/attempts", "/dial-in", "/flight", "/house-recipes"].includes(
                path,
              ) ? (
                <Attempts
                  key={path + location.search}
                  {...{ book, bags, t, en, go, lab, setLab, path, slots, save }}
                  start={launchTrial}
                  busy={ongoing || error || conflict}
                />
            ) : path === "/compare" ? (
              <Compare
                en={en}
                t={t}
                num={num}
                book={book}
                bags={bags}
                favorites={favorites}
                save={storeFav}
                pair={pair}
                pick={setPair}
                brew={brew}
                go={go}
                current={r}
              />
            ) : path === "/shelf" ? (
              <>
                <div className="weekLinks">
                  <button className="openWeek" onClick={() => go("/week")}>
                    {t("أسبوع التحضير|Brew week")}
                  </button>
                  <button className="openTaste" onClick={() => go("/taste")}>
                    {t(
                      session
                        ? "تابع جلسة التذوّق|Resume tasting session"
                        : "تذوّق ثلاثة محاصيل|Taste three coffees",
                    )}
                  </button>
                </div>
                <Shelf
                  favorites={favorites}
                  {...shelfProps}
                  en={en}
                  brew={brew}
                  active={ongoing ? (tracking?.uid ?? "") : ""}
                />
              </>
            ) : path === "/box" ? (
              <BoxView {...boxProps} />
            ) : path === "/kit" ? (
              <Builder {...shopProps} />
            ) : path === "/gear" || /^\/gear\/[0-8]$/.test(path) ? (
              <Gear
                {...shopProps}
                id={path === "/gear" ? undefined : Number(path.at(-1))}
              />
            ) : path === "/journal" ? (
              <>
                {link(
                  "/attempts",
                  "معايرة الوصفة ومحاولات المحصول|Dial in & compare attempts",
                  "under",
                )}
                <Journal
                  compare={(stamp?: number, manual = false, other?: number) => {
                    if (stamp)
                      setPair([
                        "j" + stamp,
                        other
                          ? "j" + other
                          : book.find((e) => e.stamp !== stamp)
                            ? "j" + book.find((e) => e.stamp !== stamp)!.stamp
                            : "s0",
                      ]);
                    go(manual ? "/compare?view=readings" : "/compare");
                  }}
                  bags={bags}
                  list={book}
                  set={write}
                  en={en}
                  t={t}
                  repeat={brew}
                />
                <div className="row">
                  {link("/brew", "دليل التحضير|Brew guide", "under")}
                  {link("/brew-batches", "دفعات الضيافة|Brew for guests", "under")}
                </div>
              </>
            ) : path === "/match" ? (
              match
            ) : path === "/beans" ? (
              library
            ) : id ? (
              detail(+id[2], id[1] === "origins")
            ) : path === "/brew-batches" ? (
              <BrewBatches
                t={t} num={num} g={g} current={r} favorites={favorites}
                houses={lab.houses} input={weekInput} ongoing={ongoing}
                brew={brew} go={go} storageKey={batchKey}
              />
            ) : path === "/brew" ? (
              calculator
            ) : ["/cart", "/checkout", "/receipt"].includes(path) ? (
              basket(path)
            ) : (
              link(
                "/",
                "الصفحة غير موجودة، عد للرئيسية|Page missing, return home",
                "btn",
              )
            )}
          </section>
        )}
      </main>
      <div className={"addedBar" + (added < 0 ? "" : " shown")}>
        <span role="status">
          {added >= 0 && (
            <>
              <Check size={18} aria-hidden="true" />{" "}
              {t("انضاف للسلة: |Added to cart: ")}
              {t(beans[added].name)}
            </>
          )}
        </span>
        {added >= 0 && (
          <>
            {link("/cart", "افتح السلة|Open cart")}
            <button aria-label={t("إغلاق|Close")} onClick={() => announce(-1)}>
              <X size={20} />
            </button>
          </>
        )}
      </div>
      <footer>
        <div className="wrap bar">
          {logo}
          <span>
            {t(
              "نسخة تجريبية · المحاصيل والأسعار والطلبات أمثلة فقط|Demo · Coffees, prices and orders are samples only",
            )}
          </span>
          <button
            onClick={() => {
              if (confirm(t("مسح بيانات التجربة؟|Reset all demo data?"))) {
                serializeWrite(() => {
                  if (stale.current || localStorage.getItem(key) !== previous) {
                    stopStale();
                    return;
                  }
                  queued = null;
                  localStorage.removeItem(batchKey);
                  localStorage.removeItem(experimentKey);
                  localStorage.removeItem(alertsKey);
                  localStorage.removeItem(key);
                  location.assign("/");
                }).catch(() => fail(true));
              }
            }}
          >
            {t("إعادة ضبط التجربة|Reset demo")}
          </button>
        </div>
      </footer>
      <dialog ref={dialog}>
        <h3>
          {t("إيقاف المؤقت وتغيير الوصفة؟|Stop timer and change recipe?")}
        </h3>
        <div className="row">
          <button onClick={() => dialog.current?.close()}>
            {t("إلغاء|Cancel")}
          </button>
          <button
            className="btn"
            onClick={() => {
              dialog.current?.close();
              tick(zero);
              pending.current();
            }}
          >
            {t("إيقاف وتغيير|Stop and change")}
          </button>
        </div>
      </dialog>
    </>
  );
}
if (typeof document !== "undefined") {
  const root = document.getElementById("root")!;
  if (root.hasAttribute("data-home") && !previous && saved === initial)
    hydrateRoot(root, <App />);
  else createRoot(root).render(<App />);
}

// Only durable ROAST data is eligible for explicit saves. A running clock,
// its partial measurements and local undo/navigation state never leave this tab.
function snapshot(v: typeof initial) {
  const line = (l: Line) => ({
    ...clean(l),
    weight: l.weight,
    grind: l.grind,
    qty: l.qty,
    forDays: l.forDays?.map(({ day, grams }) => ({ day, grams })),
  });
  const goods = ({ kit, loose }: typeof empty) => ({
    loose,
    kit: kit && {
      tool: kit.tool,
      cups: kit.cups,
      budget: kit.budget,
      bean: kit.bean,
      owned: kit.owned,
      extras: kit.extras,
    },
  });
  const trio = (b: Trio | null) => b && { ids: b.ids, weight: b.weight };
  return {
    version: 1,
    en: v.en,
    r: clean(v.r),
    invoice: v.invoice,
    lines: v.lines.map(line),
    receipt: v.receipt.map(line),
    order: goods(v.order),
    lastOrder: goods(v.lastOrder),
    box: trio(v.box),
    lastBox: trio(v.lastBox),
    bags: v.bags.map(
      ({ uid, source, opened, weight, initial, grind, recipe, uses }) => ({
        uid,
        source,
        opened,
        weight,
        initial,
        grind,
        recipe: clean(recipe),
        uses: uses.map(({ stamp, grams, at, undo }) => ({
          stamp,
          grams,
          at,
          undo,
        })),
      }),
    ),
    book: v.book.map(({ stamp, r, score, notes, readings }) => ({
      stamp,
      r: clean(r),
      score,
      notes,
      readings: cleanReadings(r, readings),
    })),
    favorites: v.favorites.map(({ key, name, r }) => ({
      key,
      name,
      r: clean(r),
    })),
    slots: v.slots.map(({ day, uid, r, stamp, name, source }) => ({
      day,
      uid,
      r: clean(r),
      stamp,
      name,
      source,
    })),
    session: v.session && {
      tool: v.session.tool,
      dose: v.session.dose,
      index: v.session.index,
      winner: v.session.winner,
      cups: v.session.cups.map(({ uid, stamp, notes, balance, score }) => ({
        uid,
        stamp,
        notes,
        balance,
        score,
      })),
    },
  };
}
async function replaceWorkspace(state: typeof initial | null) {
  await serializeWrite(() => {
    const raw = localStorage.getItem(key);
    if (state && raw && JSON.parse(raw).stamp) {
      window.alert(
        document.documentElement.lang === "ar"
          ? "أكمل التحضير المحلي أو ألغِه قبل الاستعادة."
          : "Finish or cancel the local brew before restoring.",
      );
      throw Error("Active brew");
    }
    sessionStorage.removeItem(pendingKey);
    if (state)
      localStorage.setItem(
        key,
        JSON.stringify({
          ...initial,
          ...snapshot(state),
          lab: raw ? readLab(JSON.parse(raw).lab) : emptyLab,
        }),
      );
    else {
      localStorage.removeItem(batchKey);
      localStorage.removeItem(experimentKey);
      localStorage.removeItem(alertsKey);
      localStorage.removeItem(key);
    }
    queued = null;
    replacing = true;
    history.replaceState(null, "", location.pathname);
  });
}
if (typeof document !== "undefined") mountCloud({
  capture: async () => {
    await serializeWrite(() => {});
    const raw = localStorage.getItem(key);
    if (!raw || unreadable || raw !== previous || queued !== null)
      throw Error("Refresh local data");
    return snapshot(JSON.parse(raw));
  },
  restore: (state) => replaceWorkspace(state),
  reset: () => replaceWorkspace(null),
  summary: (state) =>
    document.documentElement.lang === "ar"
      ? state.bags.length + " أكياس · " + state.book.length + " تحضيرات"
      : state.bags.length + " bags · " + state.book.length + " brews",
});
