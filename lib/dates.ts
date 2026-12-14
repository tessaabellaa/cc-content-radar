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
export const addDays = (iso: string, n: number) => new Date(ts(iso) + n * DAY).toISOString().slice(0, 10);

const fmt = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
const fmtY = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
export function fmtDate(iso: string, withYearIfNot = "2027"): string {
  return iso.startsWith(withYearIfNot) ? fmt.format(ts(iso)) : fmtY.format(ts(iso));
}
export const fmtRange = (a: string, b?: string) => (b ? `${fmtDate(a)} – ${fmtDate(b)}` : fmtDate(a));

export type ActionKind = "start" | "release" | "unarchive" | "rearchive";

export const ACTION_LABEL: Record<ActionKind, string> = {
  start: "Start making",
  release: "Release to members",
  unarchive: "Bring back from archive",
  rearchive: "Archive again",
};

export interface Action {
  key: string;
  kind: ActionKind;
  date: string;
  daysOut: number;
  overdue: boolean;
  /** Present for radar items. */
  item?: RadarItem;
  /** Present for revive rows. */
  revive?: ReviveItem;
}

/**
 * Every to-do due in the next `horizonDays` days, plus anything past its date
 * that hasn't been marked done. An item drops off once its status moves on
 * (Started / Released / Done / Skipped / Cut) or its event is over.
 */
export function actionsInWindow(items: RadarItem[], revive: ReviveItem[], today: string, horizonDays = 42): Action[] {
  const out: Action[] = [];
  const within = (d: string) => daysBetween(today, d) <= horizonDays;
  const push = (a: Omit<Action, "daysOut" | "overdue">) =>
    out.push({ ...a, daysOut: daysBetween(today, a.date), overdue: daysBetween(today, a.date) < 0 });

  for (const it of items) {
    if (it.decision === "Cut" || it.status === "Skipped" || it.status === "Done") continue;
    if (daysBetween(today, it.eventEnd ?? it.eventDate) < 0) continue;
    if (it.status === "Not started" && within(it.startBy)) push({ key: `${it.id}-s`, kind: "start", date: it.startBy, item: it });
    else if (it.status !== "Released" && within(it.release)) push({ key: `${it.id}-r`, kind: "release", date: it.release, item: it });
  }
  for (const r of revive) {
    if (r.removed) continue;
    if (!r.unarchived && within(r.unarchiveBy)) push({ key: `${r.id}-u`, kind: "unarchive", date: r.unarchiveBy, revive: r });
    else if (r.unarchived && !r.rearchived && r.rearchiveAfter && within(r.rearchiveAfter))
      push({ key: `${r.id}-a`, kind: "rearchive", date: r.rearchiveAfter, revive: r });
  }
  return out.sort((a, b) => a.date.localeCompare(b.date));
}
