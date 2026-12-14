import { seedItems, seedRevive, seedWatch } from "./seed";
import type { Confidence, Decision, Kind, Link, RadarData, RadarItem, ReviveItem, Status, WatchItem } from "./types";

/**
 * Reads and writes the three radar tables in Airtable (base "✨ Content ✨").
 * Without AIRTABLE_TOKEN / AIRTABLE_BASE_ID the page falls back to seed data.
 */
const TOKEN = process.env.AIRTABLE_TOKEN;
const BASE = process.env.AIRTABLE_BASE_ID;
export const T_RADAR = process.env.AIRTABLE_RADAR_TABLE ?? "2027 Radar";
export const T_REVIVE = process.env.AIRTABLE_REVIVE_TABLE ?? "Revive Calendar";
export const T_WATCH = process.env.AIRTABLE_WATCH_TABLE ?? "Watchlist";
export const RADAR_TAG = "radar";

/** Links to open a record in Airtable. */
export const AIRTABLE_TABLE_IDS = {
  radar: "tblAf8dSlxLV8HHSC",
  revive: "tblUi4vAQfMAUogan",
  watch: "tblgBuDQpcChHjRs5",
} as const;
export const recordUrl = (table: keyof typeof AIRTABLE_TABLE_IDS, id: string) =>
  id.startsWith("rec") ? `https://airtable.com/${BASE ?? "appoA1KlwRrFPYo8N"}/${AIRTABLE_TABLE_IDS[table]}/${id}` : undefined;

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
      next: { revalidate: 300, tags: [RADAR_TAG] },
    });
    if (!res.ok) throw new Error(`Airtable ${table}: ${res.status}`);
    const json = (await res.json()) as { records: { id: string; fields: Fields }[]; offset?: string };
    out.push(...json.records.map((r) => ({ ...r.fields, __id: r.id })));
    offset = json.offset;
  } while (offset);
  return out;
}

const s = (v: unknown) => (typeof v === "string" ? v : v == null ? "" : String(v));
const opt = (v: unknown) => s(v) || undefined;

/** "Title (Month, Status) | https://..." per line. */
export function parseLinks(v: unknown): Link[] {
  return s(v)
    .split("\n")
    .map((line) => {
      const i = line.lastIndexOf("|");
      if (i < 0) return null;
      const url = line.slice(i + 1).trim();
      if (!/^https?:\/\//.test(url)) return null;
      return { label: line.slice(0, i).trim(), url };
    })
    .filter((x): x is Link => x !== null);
}

function toItem(f: Fields): RadarItem | null {
  const eventDate = s(f["Event date"]);
  const release = s(f["Release"]);
  if (!eventDate || !release) return null;
  return {
    id: s(f.__id),
    ref: s(f["#"]),
    event: s(f["Event"]),
    make: s(f["What we make"]),
    kind: (s(f["Type"]) || "Holiday") as Kind,
    eventDate,
    eventEnd: opt(f["Event end"]),
    startBy: s(f["Start by"]) || release,
    release,
    releaseNote: opt(f["Release note"]),
    why: s(f["Why it's on the radar"]),
    evidence: s(f["2026 evidence"]),
    pastContent: parseLinks(f["Past content"]),
    confidence: (s(f["Confidence"]) || "Med") as Confidence,
    decision: (s(f["Decision"]) || "Pending") as Decision,
    status: (s(f["Status"]) || "Not started") as Status,
    notes: s(f["Notes"]),
  };
}

function toRevive(f: Fields): ReviveItem | null {
  const unarchiveBy = s(f["Un-archive by"]);
  if (!unarchiveBy) return null;
  return {
    id: s(f.__id),
    unarchiveBy,
    asset: s(f["Asset"]),
    what: s(f["What this is"]),
    lastUsed: s(f["Last used"]),
    refresh: s(f["Refresh needed"]),
    rearchiveAfter: opt(f["Re-archive after"]),
    pastContent: parseLinks(f["Past content"]),
    unarchived: f["Un-archived"] === true,
    rearchived: f["Re-archived"] === true,
    removed: f["Removed"] === true,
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
    removed: f["Removed"] === true,
  };
}

export const airtableConnected = () => Boolean(TOKEN && BASE);

export async function loadRadar(): Promise<RadarData> {
  if (!airtableConnected()) {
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
      sourceNote: `Airtable unavailable (${(e as Error).message}); showing the backup copy.`,
    };
  }
}

/** Whether the Airtable token can write records. Cached for an hour. */
export async function tokenCanWrite(): Promise<boolean | null> {
  if (!airtableConnected()) return false;
  try {
    const res = await fetch("https://api.airtable.com/v0/meta/whoami", {
      headers: { Authorization: `Bearer ${TOKEN}` },
      next: { revalidate: 3600 },
    });
    if (!res.ok) return null;
    const json = (await res.json()) as { scopes?: string[] };
    if (!json.scopes) return null;
    return json.scopes.includes("data.records:write");
  } catch {
    return null;
  }
}

export class AirtableWriteError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

async function write(method: "POST" | "PATCH", table: string, body: unknown) {
  if (!airtableConnected()) throw new AirtableWriteError(0, "Airtable isn't connected.");
  const res = await fetch(`https://api.airtable.com/v0/${BASE}/${encodeURIComponent(table)}`, {
    method,
    headers: { Authorization: `Bearer ${TOKEN}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
    cache: "no-store",
  });
  if (!res.ok) {
    const text = await res.text();
    throw new AirtableWriteError(res.status, text.slice(0, 300));
  }
}

export const updateRecord = (table: string, id: string, fields: Fields) =>
  write("PATCH", table, { records: [{ id, fields }], typecast: true });

export const createRecord = (table: string, fields: Fields) =>
  write("POST", table, { records: [{ fields }], typecast: true });
