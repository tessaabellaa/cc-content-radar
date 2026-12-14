import Timeline from "./components/Timeline";
import { ActionButton, DateMover, ItemCard, PastContent, ReviveRow, WatchRow } from "./components/Forms";
import { addItem, addRevive, addWatch, setItemDate, setItemStatus, setReviveDate, setReviveFlag, unlock } from "./actions";
import { airtableConnected, loadRadar, tokenCanWrite } from "../lib/data";
import { editAllowed, editCodeRequired } from "../lib/auth";
import { ACTION_LABEL, actionsInWindow, addDays, daysBetween, fmtDate, fmtRange, todayIso, type Action } from "../lib/dates";
import { KINDS, type RadarItem } from "../lib/types";

export const dynamic = "force-dynamic";

type Show = "active" | "pending" | "keep" | "maybe" | "removed" | "all";
const SHOW_LABEL: Record<Show, string> = {
  active: "Everything still on",
  pending: "Needs a decision",
  keep: "Keep",
  maybe: "Maybe",
  removed: "Removed",
  all: "All",
};

function filterItems(items: RadarItem[], show: Show) {
  switch (show) {
    case "pending": return items.filter((i) => i.decision === "Pending");
    case "keep": return items.filter((i) => i.decision === "Keep");
    case "maybe": return items.filter((i) => i.decision === "Maybe");
    case "removed": return items.filter((i) => i.decision === "Cut");
    case "all": return items;
    default: return items.filter((i) => i.decision !== "Cut");
  }
}

const monthName = (iso: string) =>
  new Date(Date.parse(`${iso.slice(0, 7)}-01T00:00:00Z`)).toLocaleString("en-US", { month: "long", year: "numeric", timeZone: "UTC" });

function whenText(a: Action) {
  if (a.daysOut < 0) return `${-a.daysOut} day${a.daysOut === -1 ? "" : "s"} late`;
  if (a.daysOut === 0) return "Today";
  if (a.daysOut === 1) return "Tomorrow";
  return `In ${a.daysOut} days`;
}

function ActionRow({ a, editable }: { a: Action; editable: boolean }) {
  const it = a.item;
  const r = a.revive;
  const anchor = it ? `item-${it.id}` : `revive-${r!.id}`;
  const title = it ? it.event : r!.asset;
  const what = it ? it.make : r!.refresh;
  const why = it ? it.why : r!.what;
  const links = it ? it.pastContent : r!.pastContent;
  const base = { id: (it ?? r)!.id, anchor: "todo" };

  return (
    <li className={`todo ${a.overdue ? "late" : a.daysOut <= 7 ? "soon" : ""}`}>
      <div className="todo-when">
        <b>{fmtDate(a.date, a.date.slice(0, 4))}</b>
        <span className={`badge ${a.overdue ? "overdue" : a.daysOut <= 7 ? "soon" : "ok"}`}>
          {a.overdue ? "⚠ " : ""}{whenText(a)}
        </span>
      </div>
      <div className="todo-what">
        <div className="todo-kind">{ACTION_LABEL[a.kind]}</div>
        <div className="todo-title">{title}</div>
        <div className="todo-make">{what}</div>
        {why && <p className="todo-why">{why}</p>}
        {it && (
          <div className="muted small">
            Release to members {fmtDate(it.release)} · Event {fmtRange(it.eventDate, it.eventEnd)}
          </div>
        )}
        {links.length > 0 && (
          <details className="todo-links">
            <summary>Past content ({links.length})</summary>
            <PastContent links={links} />
          </details>
        )}
      </div>
      <div className="todo-actions">
        {editable ? (
          <>
            {a.kind === "start" && (
              <ActionButton action={setItemStatus} values={{ ...base, status: "In production" }} variant="primary">Mark started</ActionButton>
            )}
            {a.kind === "release" && (
              <ActionButton action={setItemStatus} values={{ ...base, status: "Released" }} variant="primary">Mark released</ActionButton>
            )}
            {a.kind === "unarchive" && (
              <ActionButton action={setReviveFlag} values={{ ...base, field: "Un-archived", value: "true" }} variant="primary">Mark brought back</ActionButton>
            )}
            {a.kind === "rearchive" && (
              <ActionButton action={setReviveFlag} values={{ ...base, field: "Re-archived", value: "true" }} variant="primary">Mark archived</ActionButton>
            )}
            {it ? (
              <DateMover action={setItemDate} values={{ ...base, field: a.kind === "start" ? "Start by" : "Release" }} current={a.date} />
            ) : (
              <DateMover action={setReviveDate} values={{ ...base, field: a.kind === "unarchive" ? "Un-archive by" : "Re-archive after" }} current={a.date} />
            )}
            {it && (
              <ActionButton action={setItemStatus} values={{ ...base, status: "Skipped" }} variant="quiet" title="Skip this one for 2027">Skip this year</ActionButton>
            )}
          </>
        ) : null}
        <a className="btn quiet" href={`#${anchor}`}>Details ↓</a>
      </div>
    </li>
  );
}

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ today?: string; show?: string; ok?: string; err?: string }>;
}) {
  const sp = await searchParams;
  const today = todayIso(sp.today);
  const show = (Object.keys(SHOW_LABEL).includes(sp.show ?? "") ? sp.show : "active") as Show;
  const [data, canWrite, allowed] = await Promise.all([loadRadar(), tokenCanWrite(), editAllowed()]);
  const live = data.source === "airtable";
  const editable = (live && allowed && canWrite !== false) || process.env.RADAR_PREVIEW_EDIT === "1";

  const actions = actionsInWindow(data.items, data.revive, today, 42);
  const late = actions.filter((a) => a.overdue);
  const next14 = actions.filter((a) => !a.overdue && a.daysOut <= 14);
  const pending = data.items.filter((i) => i.decision === "Pending").length;
  const reviveSoon = actions.filter((a) => a.revive).length;

  const list = filterItems(data.items, show).sort((a, b) => a.eventDate.localeCompare(b.eventDate));
  const months: { key: string; rows: RadarItem[] }[] = [];
  for (const it of list) {
    const key = it.eventDate.slice(0, 7);
    const m = months.find((x) => x.key === key);
    if (m) m.rows.push(it);
    else months.push({ key, rows: [it] });
  }

  const revive = [...data.revive].sort((a, b) => a.unarchiveBy.localeCompare(b.unarchiveBy));
  const reviveActive = revive.filter((r) => !r.removed);
  const reviveRemoved = revive.filter((r) => r.removed);

  return (
    <main className="wrap">
      <header className="top">
        <div>
          <h1>C&amp;C 2027 Content Radar</h1>
          <div className="sub">
            What the team needs to make, release, bring back from the archive and watch for in 2027. Today is {fmtDate(today, "")}.
          </div>
        </div>
        <div className="source" title={data.sourceNote}>
          {live ? "Live from Airtable" : "Backup copy (Airtable not reachable)"}
        </div>
      </header>

      {sp.ok && <div className="banner ok" role="status">✓ {sp.ok}</div>}
      {sp.err && <div className="banner err" role="alert">⚠ {sp.err}</div>}

      {live && canWrite === false && (
        <div className="banner err">
          ⚠ Editing is off: the Airtable token can only read. In Airtable, open airtable.com/create/tokens, click the token, add the scope
          <b> data.records:write</b>, and save. Nothing else needs to change.
        </div>
      )}
      {live && canWrite !== false && !allowed && editCodeRequired() && (
        <form action={unlock} className="banner unlock">
          <span>To change anything, enter the team edit code once:</span>
          <input name="code" type="password" placeholder="Edit code" aria-label="Edit code" required />
          <button className="btn primary" type="submit">Turn on editing</button>
        </form>
      )}

      <div className="tiles">
        <a className="tile" href="#todo">
          <div className="label">⚠ Late</div>
          <div className="value">{late.length}</div>
          <div className="hint">Past their date and not marked done</div>
        </a>
        <a className="tile" href="#todo">
          <div className="label">Due in the next 2 weeks</div>
          <div className="value">{next14.length}</div>
          <div className="hint">Start, release or archive tasks</div>
        </a>
        <a className="tile" href="?show=pending#items">
          <div className="label">Needs your decision</div>
          <div className="value">{pending}</div>
          <div className="hint">Keep, Maybe or Remove</div>
        </a>
        <a className="tile" href="#revive">
          <div className="label">Archive tasks, next 6 weeks</div>
          <div className="value">{reviveSoon}</div>
          <div className="hint">Old content to bring back or re-archive</div>
        </a>
      </div>

      <section className="card" id="todo">
        <h2>To do now</h2>
        <p className="lead">
          Everything due by {fmtDate(addDays(today, 42), "")}, plus anything late. Mark it done and it drops off. If a date is wrong, change it.
        </p>
        {actions.length === 0 && <div className="empty">Nothing due in the next 6 weeks.</div>}
        <ul className="todos">
          {actions.map((a) => <ActionRow key={a.key} a={a} editable={editable} />)}
        </ul>
      </section>

      <section className="card" id="items">
        <div className="card-head">
          <div>
            <h2>Every 2027 item</h2>
            <p className="lead">Click any item for the context, links to past content, and buttons to change it.</p>
          </div>
          {editable && <a className="btn primary" href="#add">＋ Add an item</a>}
        </div>
        <nav className="tabs" aria-label="Filter items">
          {(Object.keys(SHOW_LABEL) as Show[]).map((k) => (
            <a key={k} href={`?show=${k}#items`} aria-current={show === k ? "page" : undefined}>
              {SHOW_LABEL[k]} <span className="count">{filterItems(data.items, k).length}</span>
            </a>
          ))}
        </nav>
        {months.length === 0 && <div className="empty">Nothing here.</div>}
        {months.map((m) => (
          <div key={m.key} className="month">
            <h3>{monthName(m.key)}</h3>
            {m.rows.map((it) => <ItemCard key={it.id} it={it} editable={editable} anchor={`item-${it.id}`} />)}
          </div>
        ))}

        {editable && (
          <details className="add" id="add">
            <summary className="btn secondary">＋ Add an item</summary>
            <form action={addItem} className="grid-form">
              <input type="hidden" name="anchor" value="items" />
              <label className="full">Name (the holiday, season or event)<input name="event" required placeholder="e.g. National Pizza Day" /></label>
              <label className="full">What we make<input name="make" placeholder="e.g. Best pizza in [City] carousel" /></label>
              <label className="full">Why it's on the radar<textarea name="why" rows={2} /></label>
              <label>Event date<input type="date" name="eventDate" required /></label>
              <label>Event ends (optional)<input type="date" name="eventEnd" /></label>
              <label>Start making by<input type="date" name="startBy" /></label>
              <label>Release to members<input type="date" name="release" required /></label>
              <label>Type<select name="kind" defaultValue="Holiday">{KINDS.map((k) => <option key={k}>{k}</option>)}</select></label>
              <div className="full"><button type="submit" className="btn primary">Add to the radar</button></div>
            </form>
          </details>
        )}
      </section>

      <section className="card">
        <h2>2027 at a glance</h2>
        <p className="lead">Each row runs from when we start making it to the event. Click a row to jump to it.</p>
        <Timeline items={data.items.filter((i) => i.decision !== "Cut")} today={today} />
      </section>

      <section className="card" id="revive">
        <h2>Bring back from the archive</h2>
        <p className="lead">
          Old content worth reusing. Set it back to Live in Airtable by the date shown, update what's listed, then archive it again after the event.
        </p>
        {reviveActive.map((r) => <ReviveRow key={r.id} r={r} editable={editable} today={today} />)}
        {reviveRemoved.length > 0 && (
          <details className="more">
            <summary>Removed ({reviveRemoved.length})</summary>
            {reviveRemoved.map((r) => <ReviveRow key={r.id} r={r} editable={editable} today={today} />)}
          </details>
        )}
        {editable && (
          <details className="add">
            <summary className="btn secondary">＋ Add archived content to bring back</summary>
            <form action={addRevive} className="grid-form">
              <input type="hidden" name="anchor" value="revive" />
              <label className="full">What content<input name="asset" required placeholder="e.g. 2026 Pie Giveaway campaign" /></label>
              <label className="full">What this is / why bring it back<textarea name="what" rows={2} /></label>
              <label>Bring back by<input type="date" name="unarchiveBy" required /></label>
              <label>Archive again after<input type="date" name="rearchiveAfter" /></label>
              <label>What to update<input name="refresh" placeholder="e.g. change dates" /></label>
              <label>Last used<input name="lastUsed" placeholder="e.g. Nov 2026" /></label>
              <div className="full"><button type="submit" className="btn primary">Add</button></div>
            </form>
          </details>
        )}
      </section>

      <section className="card" id="watch">
        <h2>Watchlist</h2>
        <p className="lead">Things that happen on their own schedule. Have the template ready and post the day it happens. Only things that apply in many cities.</p>
        {(["Recurring local", "Trend & news"] as const).map((group) => {
          const rows = data.watch.filter((w) => w.group === group && !w.removed);
          return (
            <div key={group} className="scroll" style={{ marginBottom: 12 }}>
              <table className="t">
                <thead>
                  <tr><th>{group === "Recurring local" ? "Happens every year in most cities" : "News and trends"}</th><th>When</th><th>Ready-to-go content</th>{editable && <th />}</tr>
                </thead>
                <tbody>{rows.map((w) => <WatchRow key={w.id} w={w} editable={editable} />)}</tbody>
              </table>
            </div>
          );
        })}
        {data.watch.some((w) => w.removed) && (
          <details className="more">
            <summary>Removed ({data.watch.filter((w) => w.removed).length})</summary>
            <table className="t"><tbody>{data.watch.filter((w) => w.removed).map((w) => <WatchRow key={w.id} w={w} editable={editable} />)}</tbody></table>
          </details>
        )}
        {editable && (
          <details className="add">
            <summary className="btn secondary">＋ Add something to watch</summary>
            <form action={addWatch} className="grid-form">
              <input type="hidden" name="anchor" value="watch" />
              <label className="full">What to watch for<input name="watch" required placeholder="e.g. Zillow's hottest markets list" /></label>
              <label>Group<select name="group" defaultValue="Recurring local"><option>Recurring local</option><option>Trend & news</option></select></label>
              <label>When<input name="timing" placeholder="e.g. Late January" /></label>
              <label className="full">Ready-to-go content<input name="content" /></label>
              <label className="full">Why it fits<input name="why" /></label>
              <div className="full"><button type="submit" className="btn primary">Add</button></div>
            </form>
          </details>
        )}
      </section>

      <footer>
        Everything here lives in Airtable (base ✨ Content ✨: tables 2027 Radar, Revive Calendar, Watchlist). Changes made here save to Airtable right away; changes made in Airtable show up here within 5 minutes.
        {!airtableConnected() && " Airtable isn't connected, so this is the backup copy."}
      </footer>
    </main>
  );
}
