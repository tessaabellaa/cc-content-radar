import Timeline from "./components/Timeline";
import { loadRadar } from "../lib/data";
import { actionsInWindow, daysBetween, fmtDate, todayIso, type Action } from "../lib/dates";
import { LANES, laneOf } from "../lib/types";

export const dynamic = "force-dynamic";

const KIND_ICON: Record<Action["kind"], string> = {
  "Start production": "▶",
  Release: "↑",
  Moment: "◆",
  "Un-archive": "↺",
  "Re-archive": "▣",
};

function weekLabel(today: string, date: string) {
  const d = daysBetween(today, date);
  if (d < 0) return "Past due";
  if (d <= 6) return "This week";
  if (d <= 13) return "Next week";
  return `In ${Math.floor(d / 7)} weeks`;
}

function Badge({ a }: { a: Action }) {
  if (a.overdue) return <span className="badge overdue">⚠ Overdue</span>;
  if (a.daysOut <= 7 && a.kind !== "Moment") return <span className="badge soon">● Due soon</span>;
  return <span className="badge ok">{a.daysOut === 0 ? "Today" : `in ${a.daysOut}d`}</span>;
}

export default async function Page({ searchParams }: { searchParams: Promise<{ today?: string }> }) {
  const { today: todayParam } = await searchParams;
  const today = todayIso(todayParam);
  const data = await loadRadar();
  const actions = actionsInWindow(data.items, data.revive, today, 42);

  const overdue = actions.filter((a) => a.overdue);
  const startsSoon = actions.filter((a) => a.kind === "Start production" && !a.overdue && a.daysOut <= 14);
  const releases = actions.filter((a) => a.kind === "Release");
  const revives = actions.filter((a) => a.kind === "Un-archive" || a.kind === "Re-archive");
  const pending = data.items.filter((i) => i.decision === "Pending").length;

  const groups: { label: string; rows: Action[] }[] = [];
  for (const a of actions) {
    const label = a.overdue ? "Past due" : weekLabel(today, a.date);
    const g = groups.find((x) => x.label === label);
    if (g) g.rows.push(a);
    else groups.push({ label, rows: [a] });
  }
  groups.sort((a, b) => (a.label === "Past due" ? -1 : b.label === "Past due" ? 1 : 0));

  const laneCounts = LANES.map((l) => ({ l, n: data.items.filter((i) => laneOf(i.kind) === l).length }));

  return (
    <main className="wrap">
      <header className="top">
        <div>
          <h1>C&amp;C 2027 Content Radar</h1>
          <div className="sub">
            What to start, release, revive and watch for member content. Today is {fmtDate(today, "")}.
          </div>
        </div>
        <div className="source" title={data.sourceNote}>
          Data: <b>{data.source === "airtable" ? "Airtable (live, refreshes every 15 min)" : "Planning doc seed (Airtable not connected yet)"}</b>
        </div>
      </header>

      <div className="tiles">
        <div className="tile">
          <div className="label">⚠ Overdue</div>
          <div className="value">{overdue.length}</div>
          <div className="hint">Past a start, release or un-archive date</div>
        </div>
        <div className="tile">
          <div className="label">Production starts, next 14 days</div>
          <div className="value">{startsSoon.length}</div>
          <div className="hint">Begin these now to hit release</div>
        </div>
        <div className="tile">
          <div className="label">Releases, next 6 weeks</div>
          <div className="value">{releases.length}</div>
          <div className="hint">Drops members will get</div>
        </div>
        <div className="tile">
          <div className="label">Library actions, next 6 weeks</div>
          <div className="value">{revives.length}</div>
          <div className="hint">Un-archive or re-archive in Airtable</div>
        </div>
        <div className="tile">
          <div className="label">Awaiting your decision</div>
          <div className="value">{pending}</div>
          <div className="hint">of {data.items.length} radar items</div>
        </div>
      </div>

      <section className="card">
        <h2>Next 6 weeks</h2>
        <p className="lead">Every start, release, moment and library action due by {fmtDate(addDays(today, 42), "")}. Overdue items stay here until the moment passes or the status changes.</p>
        {actions.length === 0 && <div className="empty">Nothing due in the next 6 weeks.</div>}
        {groups.map((g) => (
          <div key={g.label}>
            <div className="week-head">{g.label}</div>
            <ul className="actions">
              {g.rows.map((a) => (
                <li key={a.key}>
                  <div className="when">
                    {fmtDate(a.date, a.date.slice(0, 4))}
                    <small>{a.date.slice(0, 4)}</small>
                  </div>
                  <div className="kind"><span aria-hidden>{KIND_ICON[a.kind]}</span>{a.kind}</div>
                  <div className="what">
                    <b>{a.title}</b>
                    <div>{a.detail}</div>
                  </div>
                  <Badge a={a} />
                </li>
              ))}
            </ul>
          </div>
        ))}
      </section>

      <section className="card">
        <h2>2027 at a glance</h2>
        <p className="lead">
          {data.items.length} moments in {LANES.length} lanes ({laneCounts.map((c) => `${c.l} ${c.n}`).join(", ")}). Each row runs from when production starts to the moment itself. Hover a row for details.
        </p>
        <Timeline items={data.items} today={today} />
      </section>

      <div className="grid2">
        <section className="card">
          <h2>Revive calendar</h2>
          <p className="lead">Un-archive 4–6 weeks before the moment, refresh, then set back to Archived after.</p>
          <div className="scroll">
            <table className="t">
              <thead>
                <tr><th>Un-archive by</th><th>Asset in Airtable</th><th>Refresh needed</th><th>Re-archive</th></tr>
              </thead>
              <tbody>
                {data.revive.map((r) => {
                  const past = r.rearchiveAfter ? daysBetween(today, r.rearchiveAfter) < 0 : false;
                  const due = !past && daysBetween(today, r.unarchiveBy) <= 0;
                  return (
                    <tr key={r.id} className={past ? "past" : ""}>
                      <td className="date">{fmtDate(r.unarchiveBy)} {due && <span className="badge soon">● Now</span>}</td>
                      <td>{r.asset}<div style={{ color: "var(--text-secondary)", fontSize: 12 }}>Last used {r.lastUsed}</div></td>
                      <td>{r.refresh}</td>
                      <td className="date">{r.rearchiveAfter ? fmtDate(r.rearchiveAfter) : "Ongoing"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        <section className="card">
          <h2>Watchlist</h2>
          <p className="lead">Have the template ready; post the day it happens. Only moments that apply in many markets.</p>
          {(["Recurring local", "Trend & news"] as const).map((group) => (
            <div key={group} className="scroll" style={{ marginBottom: 12 }}>
              <table className="t">
                <thead>
                  <tr><th>{group}</th><th>Timing</th><th>Ready-to-go content</th></tr>
                </thead>
                <tbody>
                  {data.watch.filter((w) => w.group === group).map((w) => (
                    <tr key={w.id}>
                      <td><b>{w.watch}</b><div style={{ color: "var(--text-secondary)", fontSize: 12 }}>{w.why}</div></td>
                      <td>{w.timing}</td>
                      <td>{w.content}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ))}
        </section>
      </div>

      <section className="card">
        <h2>All radar items</h2>
        <p className="lead">The same {data.items.length} items as the timeline, as a table.</p>
        <details className="more">
          <summary>Show table</summary>
          <div className="scroll">
            <table className="t">
              <thead>
                <tr><th>#</th><th>Moment</th><th>What we make</th><th>Lane</th><th>Start by</th><th>Release</th><th>Moment date</th><th>Confidence</th><th>Decision</th><th>Status</th></tr>
              </thead>
              <tbody>
                {[...data.items].sort((a, b) => a.momentStart.localeCompare(b.momentStart)).map((i) => (
                  <tr key={i.id}>
                    <td className="num">{i.ref}</td>
                    <td>{i.moment}</td>
                    <td>{i.make}</td>
                    <td>{laneOf(i.kind)}</td>
                    <td className="date">{fmtDate(i.startBy)}</td>
                    <td className="date">{fmtDate(i.release)}</td>
                    <td className="date">{fmtDate(i.momentStart)}{i.momentEnd ? ` – ${fmtDate(i.momentEnd)}` : ""}</td>
                    <td><span className={`pill ${i.confidence}`}>{i.confidence}</span></td>
                    <td>{i.decision}</td>
                    <td>{i.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      </section>

      <footer>
        Built from the Dec 13, 2026 audit of Airtable, Notion, Slack and 2026 C&amp;C content. Lead-time rules: posts start about 4 weeks before release; campaigns and lead magnets 6–10 weeks.
      </footer>
    </main>
  );
}

function addDays(iso: string, n: number) {
  const d = new Date(Date.parse(`${iso}T00:00:00Z`) + n * 86_400_000);
  return d.toISOString().slice(0, 10);
}
