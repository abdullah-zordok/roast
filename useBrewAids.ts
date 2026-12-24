import { useEffect, useRef, useState } from "react";
import { cue, readAlerts, type Moment } from "./brewmode";

export const alertsKey = "roast.alerts.v1";
let audio: AudioContext | null = null;

/** Browsers only allow sound after a tap, so every tap may unlock it. */
function unlock() {
  try {
    audio ??= new AudioContext();
    if (audio.state !== "running") void audio.resume().catch(() => {});
  } catch {}
}
function chime(notes: number[]) {
  unlock();
  if (!audio) return;
  const now = audio.currentTime + 0.03;
  notes.forEach((hz, i) => {
    const tone = audio!.createOscillator(),
      volume = audio!.createGain(),
      at = now + i * 0.2;
    tone.type = "triangle";
    tone.frequency.value = hz;
    volume.gain.setValueAtTime(0.0001, at);
    volume.gain.exponentialRampToValueAtTime(0.45, at + 0.015);
    volume.gain.exponentialRampToValueAtTime(0.0001, at + 0.17);
    tone.connect(volume).connect(audio!.destination);
    tone.start(at);
    tone.stop(at + 0.18);
  });
}
const buzz = (pattern: number[]) => {
  try {
    navigator.vibrate?.(pattern);
  } catch {}
};
export type Awake = "off" | "on" | "unavailable";

/** Keeps the screen on while the clock runs and announces each pour. */
export function useBrewAids(playing: boolean, moment: Moment) {
  const [alerts, set] = useState(() => {
    try {
      return readAlerts(
        typeof window === "undefined" ? null : localStorage.getItem(alertsKey),
      );
    } catch {
      return readAlerts(null);
    }
  });
  const [awake, wake] = useState<Awake>("off");
  function toggle(kind: "sound" | "vibrate") {
    const next = { ...alerts, [kind]: !alerts[kind] };
    set(next);
    try {
      localStorage.setItem(alertsKey, JSON.stringify(next));
    } catch {}
    if (next[kind]) kind === "sound" ? chime([880]) : buzz([120]);
  }
  useEffect(() => {
    if (!alerts.sound) return;
    addEventListener("pointerdown", unlock);
    addEventListener("keydown", unlock);
    return () => {
      removeEventListener("pointerdown", unlock);
      removeEventListener("keydown", unlock);
    };
  }, [alerts.sound]);
  useEffect(() => {
    if (!playing) return;
    if (!("wakeLock" in navigator)) {
      wake("unavailable");
      return () => wake("off");
    }
    let over = false,
      lock: WakeLockSentinel | null = null;
    const hold = async () => {
      if (over || lock || document.visibilityState !== "visible") return;
      try {
        const next = await navigator.wakeLock.request("screen");
        if (over) return void next.release();
        lock = next;
        wake("on");
        next.addEventListener("release", () => {
          lock = null;
          if (!over) wake("off");
        });
      } catch {
        if (!over) wake("unavailable");
      }
    };
    void hold();
    // The browser drops the lock whenever the page is hidden.
    document.addEventListener("visibilitychange", hold);
    return () => {
      over = true;
      document.removeEventListener("visibilitychange", hold);
      void lock?.release().catch(() => {});
      wake("off");
    };
  }, [playing]);
  const before = useRef(moment);
  useEffect(() => {
    const event = cue(before.current, moment);
    before.current = moment;
    if (!event) return;
    if (alerts.sound) chime(event === "done" ? [660, 880, 1175] : [880, 880]);
    if (alerts.vibrate) buzz(event === "done" ? [250, 120, 250, 120, 400] : [220, 110, 220]);
  }, [moment.stamp, moment.step, moment.done]);
  return { alerts, toggle, awake };
}
