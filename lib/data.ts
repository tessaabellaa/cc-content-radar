import { seedItems, seedRevive, seedWatch } from "./seed";
import type { Confidence, Decision, Status, Kind, RadarData, RadarItem, ReviveItem, WatchItem } from "./types";

/**
 * Loads the radar. When AIRTABLE_TOKEN and AIRTABLE_BASE_ID are set, reads the
 * Radar, Revive and Watchlist tables from Airtable (read-only); otherwise uses
 * the seed data from the planning doc. Field names are listed in README.md.
 */
const TOKEN = process.env.AIRTABLE_TOKEN;
const BASE = process.env.AIRTABLE_BASE_ID;
const T_RADAR = process.env.AIRTABLE_RADAR_TABLE ?? "2027 Radar";
const T_REVIVE = process.env.AIRTABLE_REVIVE_TABLE ?? "Revive Calendar";
const T_WATCH = process.env.AIRTABLE_WATCH_TABLE ?? "Watchlist";

type Fields = Record<string, unknown>;

async function fetchAll(table: string): Promise<Fields[]> {
  const out: Fields[] = [];
  let offset: string | undefined;
  do {
    const url = new URL(`https://api.airtable.com/v0/${BASE}/${encodeURIComponent(table)}`);
    url.searchParams.set("pageSize", "100");
    if (offset) url.searchParams.set("offset", offset);
    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${TOKEN}` },
      next: { revalidate: 900 },
    });
    if (!res.ok) throw new Error(`Airtable ${table}: ${res.status}`);
    const json = (await res.json()) as { records: { id: string; fields: Fields }[]; offset?: string };
    out.push(...json.records.map((r) => ({ ...r.fields, __id: r.id })));
    offset = json.offset;
  } while (offset);
  return out;
}

const s = (v: unknown) => (typeof v === "string" ? v : v == null ? "" : String(v));
const opt = (v: unknown) => (s(v) || undefined);

function toItem(f: Fields): RadarItem | null {
  const momentStart = s(f["Moment date"]);
  const release = s(f["Release"]);
  if (!momentStart || !release) return null;
  return {
    id: s(f.__id),
    ref: s(f["#"]),
    moment: s(f["Moment"]),
    make: s(f["What we make"]),
    kind: (s(f["Type"]) || "Holiday") as Kind,
    momentStart,
    momentEnd: opt(f["Moment end"]),
    startBy: s(f["Start by"]) || release,
    release,
    releaseNote: opt(f["Release note"]),
    evidence: s(f["2026 evidence"]),
    confidence: (s(f["Confidence"]) || "Med") as Confidence,
    decision: (s(f["Decision"]) || "Pending") as Decision,
    status: (s(f["Status"]) || "Not started") as Status,
  };
}

function toRevive(f: Fields): ReviveItem | null {
  const unarchiveBy = s(f["Un-archive by"]);
  if (!unarchiveBy) return null;
  return {
    id: s(f.__id),
    unarchiveBy,
    asset: s(f["Asset"]),
    lastUsed: s(f["Last used"]),
    refresh: s(f["Refresh needed"]),
    rearchiveAfter: opt(f["Re-archive after"]),
  };
}

function toWatch(f: Fields): WatchItem {
  return {
    id: s(f.__id),
    group: (s(f["Group"]) || "Trend & news") as WatchItem["group"],
    watch: s(f["Watch for"]),
    timing: s(f["Timing"]),
    content: s(f["Ready-to-go content"]),
    why: s(f["Why it fits"]),
  };
}

export async function loadRadar(): Promise<RadarData> {
  if (!TOKEN || !BASE) {
    return { items: seedItems, revive: seedRevive, watch: seedWatch, source: "seed" };
  }
  try {
    const [r, v, w] = await Promise.all([fetchAll(T_RADAR), fetchAll(T_REVIVE), fetchAll(T_WATCH)]);
    return {
      items: r.map(toItem).filter((x): x is RadarItem => x !== null),
      revive: v.map(toRevive).filter((x): x is ReviveItem => x !== null),
      watch: w.map(toWatch),
      source: "airtable",
    };
  } catch (e) {
    return {
      items: seedItems,
      revive: seedRevive,
      watch: seedWatch,
      source: "seed",
      sourceNote: `Airtable unavailable (${(e as Error).message}); showing seed data.`,
    };
  }
}
