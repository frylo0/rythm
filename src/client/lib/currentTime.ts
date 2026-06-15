import { derived, readable } from "svelte/store";
import { weekStartClockMin } from "./stores";
import { currentScenarioMinute, currentWeekdayIndex } from "./weekViewModel";

const CURRENT_TIME_UPDATE_MS = 30_000;

function emitNow(set: (date: Date) => void): void {
  set(new Date());
}

export const currentDate = readable(new Date(), (set) => {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return () => {};
  }

  const sync = () => emitNow(set);
  const timer = window.setInterval(sync, CURRENT_TIME_UPDATE_MS);
  const syncWhenVisible = () => {
    if (document.visibilityState === "visible") sync();
  };

  window.addEventListener("focus", sync);
  window.addEventListener("online", sync);
  window.addEventListener("pageshow", sync);
  document.addEventListener("visibilitychange", syncWhenVisible);
  document.addEventListener("focusin", sync);
  document.addEventListener("pointerdown", sync);
  document.addEventListener("resume", sync);
  sync();

  return () => {
    window.clearInterval(timer);
    window.removeEventListener("focus", sync);
    window.removeEventListener("online", sync);
    window.removeEventListener("pageshow", sync);
    document.removeEventListener("visibilitychange", syncWhenVisible);
    document.removeEventListener("focusin", sync);
    document.removeEventListener("pointerdown", sync);
    document.removeEventListener("resume", sync);
  };
});

export const currentWeekTime = derived([currentDate, weekStartClockMin], ([$currentDate, $weekStartClockMin]) => {
  const todayIndex = currentWeekdayIndex($currentDate);
  return {
    date: $currentDate,
    todayIndex,
    currentAbsMin: currentScenarioMinute($currentDate, $weekStartClockMin, todayIndex)
  };
});
