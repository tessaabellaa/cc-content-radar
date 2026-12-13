import type { RadarItem, ReviveItem } from "./types";

const DAY = 86_400_000;

/** Parse YYYY-MM-DD as a UTC midnight timestamp. */
export const ts = (iso: string) => Date.parse(`${iso}T00:00:00Z`);

export function todayIso(override?: string): string {
  if (override && /^\d{4}-\d{2}-\d{2}$/.test(override)) return override;
  // Team is in Mountain Time; a day boundary in UTC would flip a day early.
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Denver" }).format(new Date());
}

export const daysBetween = (a: string, b: string) => Math.round((ts(b) - ts(a)) / DAY);

const fmt = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
const fmtY = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
export function fmtDate(iso: string, withYearIfNot = "2027"): string {
  return iso.startsWith(withYearIfNot) ? fmt.format(ts(iso)) : fmtY.format(ts(iso));
}

export type ActionKind = "Start production" | "Release" | "Moment" | "Un-archive" | "Re-archive";

export interface Action {
  key: string;
  date: string;
  kind: ActionKind;
  title: string;
  detail: string;
  daysOut: number;
  /** Past its date and the moment hasn't happened yet. */
  overdue: boolean;
  itemId?: string;
}

/**
 * Everything that has to happen in the window [today - lookback, today + horizon].
 * Start/release/un-archive dates already passed stay listed as overdue until
 * the moment itself passes, since we can't yet tell from the data whether the
 * work started.
 */
export function actionsInWindow(
  items: RadarItem[],
  revive: ReviveItem[],
  today: string,
  horizonDays = 42,
): Action[] {
  const out: Action[] = [];
  const within = (d: string) => daysBetween(today, d) <= horizonDays;
  const push = (a: Omit<Action, "daysOut">) => out.push({ ...a, daysOut: daysBetween(today, a.date) });

  for (const it of items) {
    if (it.decision === "Cut" || it.status === "Skipped" || it.status === "Done") continue;
    const started = it.status !== "Not started";
    const released = it.status === "Released";
    const momentPassed = daysBetween(today, it.momentEnd ?? it.momentStart) < 0;
    if (momentPassed) continue;
    if (!started && within(it.startBy) && daysBetween(today, it.release) >= 0)
      push({ key: `${it.id}-s`, date: it.startBy, kind: "Start production", title: it.moment, detail: `${it.make} · release ${fmtDate(it.release)}`, overdue: daysBetween(today, it.startBy) < 0, itemId: it.id });
    if (!released && within(it.release))
      push({ key: `${it.id}-r`, date: it.release, kind: "Release", title: it.moment, detail: it.releaseNote ? `${it.make} (${it.releaseNote})` : it.make, overdue: daysBetween(today, it.release) < 0, itemId: it.id });
    if (within(it.momentStart) && daysBetween(today, it.momentStart) >= 0)
      push({ key: `${it.id}-m`, date: it.momentStart, kind: "Moment", title: it.moment, detail: it.make, overdue: false, itemId: it.id });
  }
  for (const r of revive) {
    const after = r.rearchiveAfter;
    const stillLive = !after || daysBetween(today, after) >= 0;
    if (within(r.unarchiveBy) && stillLive)
      push({ key: `${r.id}-u`, date: r.unarchiveBy, kind: "Un-archive", title: r.asset, detail: r.refresh, overdue: daysBetween(today, r.unarchiveBy) < 0 });
    if (after && within(after) && daysBetween(today, after) >= 0)
      push({ key: `${r.id}-a`, date: after, kind: "Re-archive", title: r.asset, detail: "Set back to Archived in Airtable", overdue: false });
  }
  return out.sort((a, b) => a.date.localeCompare(b.date) || a.kind.localeCompare(b.kind));
}
