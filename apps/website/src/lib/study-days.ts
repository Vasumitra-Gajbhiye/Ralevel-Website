import { localDay, studyWeek } from "./study-dashboard";

export type WeekLog = { goal: number; days: string[] };

function storageKey(account?: string | null) {
  return "ralevel.studyDays." + (account || "guest");
}

export function readWeek(now: Date, account?: string | null): WeekLog {
  const stored = JSON.parse(
    localStorage.getItem(storageKey(account)) || "null",
  );
  const goal = Number(stored?.goal);
  return {
    goal: Number.isInteger(goal) && goal >= 1 && goal <= 7 ? goal : 3,
    days: studyWeek(now).filter(
      (d) => Array.isArray(stored?.days) && stored.days.includes(d),
    ),
  };
}

export function saveWeek(log: WeekLog, account?: string | null) {
  localStorage.setItem(storageKey(account), JSON.stringify(log));
}

export function recordStudyDay(account?: string | null) {
  try {
    const now = new Date();
    const log = readWeek(now, account);
    if (!log.days.includes(localDay(now)))
      saveWeek({ ...log, days: [...log.days, localDay(now)] }, account);
  } catch {
    // Finishing a session must still work if device storage is disabled.
  }
}
