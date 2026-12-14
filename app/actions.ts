"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidateTag } from "next/cache";
import { AirtableWriteError, RADAR_TAG, T_RADAR, T_REVIVE, T_WATCH, createRecord, updateRecord } from "../lib/data";
import { editAllowed, editCookieValue, EDIT_COOKIE } from "../lib/auth";

const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
const date = (fd: FormData, k: string) => {
  const v = str(fd, k);
  return /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null;
};
const back = (fd: FormData) => {
  const a = str(fd, "anchor");
  return a ? `#${a}` : "";
};

function done(fd: FormData, msg: string): never {
  revalidateTag(RADAR_TAG);
  redirect(`/?ok=${encodeURIComponent(msg)}${back(fd)}`);
}

function fail(fd: FormData, e: unknown): never {
  let msg = "Couldn't save. Try again.";
  if (e instanceof AirtableWriteError) {
    if (e.status === 401 || e.status === 403)
      msg = "Couldn't save: the Airtable token is read-only. It needs the data.records:write scope.";
    else msg = `Couldn't save (Airtable ${e.status}).`;
  }
  redirect(`/?err=${encodeURIComponent(msg)}${back(fd)}`);
}

async function guard(fd: FormData) {
  if (!(await editAllowed())) redirect(`/?err=${encodeURIComponent("Enter the team edit code first (top of the page).")}${back(fd)}`);
}

async function run(fd: FormData, msg: string, fn: () => Promise<void>) {
  await guard(fd);
  try {
    await fn();
  } catch (e) {
    fail(fd, e);
  }
  done(fd, msg);
}

/* ---------- Edit code ---------- */

export async function unlock(fd: FormData) {
  const code = str(fd, "code");
  if (!process.env.EDIT_PASSWORD || code !== process.env.EDIT_PASSWORD) {
    redirect(`/?err=${encodeURIComponent("That edit code isn't right.")}`);
  }
  (await cookies()).set(EDIT_COOKIE, await editCookieValue(), {
    httpOnly: true,
    secure: true,
    sameSite: "lax",
    maxAge: 60 * 60 * 24 * 365,
    path: "/",
  });
  redirect(`/?ok=${encodeURIComponent("Editing is on for this browser.")}`);
}

/* ---------- 2027 Radar items ---------- */

export async function setItemStatus(fd: FormData) {
  const status = str(fd, "status");
  await run(fd, `Marked "${status}".`, () => updateRecord(T_RADAR, str(fd, "id"), { Status: status }));
}

export async function setItemDecision(fd: FormData) {
  const decision = str(fd, "decision");
  await run(fd, decision === "Cut" ? "Removed from the radar. Find it under “Removed”." : `Marked "${decision}".`, () =>
    updateRecord(T_RADAR, str(fd, "id"), { Decision: decision }),
  );
}

export async function setItemDate(fd: FormData) {
  const field = str(fd, "field");
  if (!["Start by", "Release", "Event date"].includes(field)) redirect("/");
  const d = date(fd, "date");
  if (!d) redirect(`/?err=${encodeURIComponent("Pick a date first.")}${back(fd)}`);
  await run(fd, `${field} moved.`, () => updateRecord(T_RADAR, str(fd, "id"), { [field]: d }));
}

export async function saveItem(fd: FormData) {
  const fields: Record<string, unknown> = {
    Event: str(fd, "event"),
    "What we make": str(fd, "make"),
    "Why it's on the radar": str(fd, "why"),
    Type: str(fd, "kind"),
    "Event date": date(fd, "eventDate"),
    "Event end": date(fd, "eventEnd"),
    "Start by": date(fd, "startBy"),
    Release: date(fd, "release"),
    Decision: str(fd, "decision"),
    Status: str(fd, "status"),
    Notes: str(fd, "notes"),
  };
  if (!fields.Event || !fields["Event date"] || !fields.Release) {
    redirect(`/?err=${encodeURIComponent("Name, event date and release date are required.")}${back(fd)}`);
  }
  await run(fd, "Saved.", () => updateRecord(T_RADAR, str(fd, "id"), fields));
}

export async function addItem(fd: FormData) {
  const fields = {
    "#": "New",
    Event: str(fd, "event"),
    "What we make": str(fd, "make"),
    "Why it's on the radar": str(fd, "why"),
    Type: str(fd, "kind") || "Holiday",
    "Event date": date(fd, "eventDate"),
    "Event end": date(fd, "eventEnd"),
    "Start by": date(fd, "startBy"),
    Release: date(fd, "release"),
    Confidence: "Med",
    Decision: "Keep",
    Status: "Not started",
  };
  if (!fields.Event || !fields["Event date"] || !fields.Release) {
    redirect(`/?err=${encodeURIComponent("Name, event date and release date are required.")}#add`);
  }
  await run(fd, `Added "${fields.Event}".`, () => createRecord(T_RADAR, fields));
}

/* ---------- Revive calendar ---------- */

export async function setReviveFlag(fd: FormData) {
  const field = str(fd, "field");
  if (!["Un-archived", "Re-archived", "Removed"].includes(field)) redirect("/");
  const value = str(fd, "value") !== "false";
  const msg = field === "Removed" ? (value ? "Removed from the revive calendar." : "Restored.") : value ? "Marked done." : "Un-done.";
  await run(fd, msg, () => updateRecord(T_REVIVE, str(fd, "id"), { [field]: value }));
}

export async function setReviveDate(fd: FormData) {
  const field = str(fd, "field");
  if (!["Un-archive by", "Re-archive after"].includes(field)) redirect("/");
  const d = date(fd, "date");
  if (!d) redirect(`/?err=${encodeURIComponent("Pick a date first.")}${back(fd)}`);
  await run(fd, `${field} moved.`, () => updateRecord(T_REVIVE, str(fd, "id"), { [field]: d }));
}

export async function addRevive(fd: FormData) {
  const fields = {
    Asset: str(fd, "asset"),
    "What this is": str(fd, "what"),
    "Un-archive by": date(fd, "unarchiveBy"),
    "Re-archive after": date(fd, "rearchiveAfter"),
    "Refresh needed": str(fd, "refresh"),
    "Last used": str(fd, "lastUsed"),
  };
  if (!fields.Asset || !fields["Un-archive by"]) {
    redirect(`/?err=${encodeURIComponent("Asset and un-archive date are required.")}#revive`);
  }
  await run(fd, `Added "${fields.Asset}".`, () => createRecord(T_REVIVE, fields));
}

/* ---------- Watchlist ---------- */

export async function setWatchRemoved(fd: FormData) {
  const value = str(fd, "value") !== "false";
  await run(fd, value ? "Removed from the watchlist." : "Restored.", () => updateRecord(T_WATCH, str(fd, "id"), { Removed: value }));
}

export async function addWatch(fd: FormData) {
  const fields = {
    "Watch for": str(fd, "watch"),
    Group: str(fd, "group") || "Trend & news",
    Timing: str(fd, "timing"),
    "Ready-to-go content": str(fd, "content"),
    "Why it fits": str(fd, "why"),
  };
  if (!fields["Watch for"]) redirect(`/?err=${encodeURIComponent("Say what to watch for.")}#watch`);
  await run(fd, `Added "${fields["Watch for"]}".`, () => createRecord(T_WATCH, fields));
}
