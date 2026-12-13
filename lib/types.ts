export type Decision = "Keep" | "Maybe" | "Cut" | "Pending";
export type Confidence = "High" | "Med" | "Low";
export type Status = "Not started" | "In production" | "Released" | "Done" | "Skipped";

/** The kind of moment, as written in the planning doc. */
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

export interface RadarItem {
  id: string;
  /** Display number from the planning doc ("1".."40", or "New"). */
  ref: string;
  moment: string;
  make: string;
  kind: Kind;
  /** ISO dates (YYYY-MM-DD). */
  momentStart: string;
  momentEnd?: string;
  startBy: string;
  release: string;
  releaseNote?: string;
  evidence: string;
  confidence: Confidence;
  decision: Decision;
  status: Status;
}

export interface ReviveItem {
  id: string;
  unarchiveBy: string;
  asset: string;
  lastUsed: string;
  refresh: string;
  rearchiveAfter?: string;
}

export interface WatchItem {
  id: string;
  watch: string;
  timing: string;
  content: string;
  why: string;
  group: "Trend & news" | "Recurring local";
}

export interface RadarData {
  items: RadarItem[];
  revive: ReviveItem[];
  watch: WatchItem[];
  source: "airtable" | "seed";
  sourceNote?: string;
}
