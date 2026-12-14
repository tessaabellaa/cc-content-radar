export type Decision = "Keep" | "Maybe" | "Cut" | "Pending";
export type Confidence = "High" | "Med" | "Low";
export type Status = "Not started" | "In production" | "Released" | "Done" | "Skipped";

export const DECISIONS: Decision[] = ["Pending", "Keep", "Maybe", "Cut"];
export const STATUSES: Status[] = ["Not started", "In production", "Released", "Done", "Skipped"];

/** What kind of item it is. */
export type Kind =
  | "Holiday"
  | "Seasonal market"
  | "Market"
  | "Client event"
  | "Campaign"
  | "Lead magnet"
  | "Recurring local"
  | "Predictive"
  | "Brand moment";

export const KINDS: Kind[] = [
  "Holiday",
  "Seasonal market",
  "Market",
  "Client event",
  "Campaign",
  "Lead magnet",
  "Recurring local",
  "Predictive",
  "Brand moment",
];

/** The five timeline lanes. Order here is the categorical color order. */
export const LANES = [
  "Holidays",
  "Seasonal & market",
  "Client events & campaigns",
  "Lead magnets",
  "Forecast & recurring local",
] as const;
export type Lane = (typeof LANES)[number];

export function laneOf(kind: Kind): Lane {
  switch (kind) {
    case "Holiday":
      return "Holidays";
    case "Seasonal market":
    case "Market":
      return "Seasonal & market";
    case "Client event":
    case "Campaign":
      return "Client events & campaigns";
    case "Lead magnet":
      return "Lead magnets";
    default:
      return "Forecast & recurring local";
  }
}

export interface Link {
  label: string;
  url: string;
}

export interface RadarItem {
  id: string;
  /** Number from the planning doc ("1".."40", or "New"). */
  ref: string;
  /** The holiday, season or event this is for. */
  event: string;
  make: string;
  kind: Kind;
  /** ISO dates (YYYY-MM-DD). */
  eventDate: string;
  eventEnd?: string;
  startBy: string;
  release: string;
  releaseNote?: string;
  why: string;
  evidence: string;
  pastContent: Link[];
  confidence: Confidence;
  decision: Decision;
  status: Status;
  notes: string;
}

export interface ReviveItem {
  id: string;
  unarchiveBy: string;
  asset: string;
  what: string;
  lastUsed: string;
  refresh: string;
  rearchiveAfter?: string;
  pastContent: Link[];
  unarchived: boolean;
  rearchived: boolean;
  removed: boolean;
}

export interface WatchItem {
  id: string;
  watch: string;
  timing: string;
  content: string;
  why: string;
  group: "Trend & news" | "Recurring local";
  removed: boolean;
}

export interface RadarData {
  items: RadarItem[];
  revive: ReviveItem[];
  watch: WatchItem[];
  source: "airtable" | "seed";
  sourceNote?: string;
}
