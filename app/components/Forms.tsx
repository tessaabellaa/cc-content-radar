import {
  setItemDate,
  setItemDecision,
  setItemStatus,
  saveItem,
  setReviveDate,
  setReviveFlag,
  setWatchRemoved,
} from "../actions";
import { recordUrl } from "../../lib/data";
import { fmtDate, fmtRange } from "../../lib/dates";
import { DECISIONS, KINDS, STATUSES, type Link, type RadarItem, type ReviveItem, type WatchItem } from "../../lib/types";

const Hidden = ({ v }: { v: Record<string, string> }) => (
  <>
    {Object.entries(v).map(([k, val]) => (
      <input key={k} type="hidden" name={k} value={val} />
    ))}
  </>
);

/** One-click button that posts a few hidden values. */
export function ActionButton({
  action,
  values,
  children,
  variant = "secondary",
  title,
}: {
  action: (fd: FormData) => Promise<void>;
  values: Record<string, string>;
  children: React.ReactNode;
  variant?: "primary" | "secondary" | "quiet" | "danger";
  title?: string;
}) {
  return (
    <form action={action} className="inline">
      <Hidden v={values} />
      <button type="submit" className={`btn ${variant}`} title={title}>
        {children}
      </button>
    </form>
  );
}

/** Date picker + Save, for moving a single date. */
export function DateMover({
  action,
  values,
  current,
  label = "Change date",
}: {
  action: (fd: FormData) => Promise<void>;
  values: Record<string, string>;
  current: string;
  label?: string;
}) {
  return (
    <details className="mover">
      <summary className="btn quiet">{label}</summary>
      <form action={action} className="mover-form">
        <Hidden v={values} />
        <input type="date" name="date" defaultValue={current} required aria-label="New date" />
        <button type="submit" className="btn primary">Save</button>
      </form>
    </details>
  );
}

export function PastContent({ links, empty }: { links: Link[]; empty?: string }) {
  if (!links.length) return empty ? <p className="muted small">{empty}</p> : null;
  return (
    <ul className="links">
      {links.map((l) => (
        <li key={l.url}>
          <a href={l.url} target="_blank" rel="noreferrer">
            {l.label} <span aria-hidden>↗</span>
          </a>
        </li>
      ))}
    </ul>
  );
}

const statusClass = (s: string) => s.toLowerCase().replace(/\s+/g, "-");

export function StatusPill({ status }: { status: string }) {
  return <span className={`pill status-${statusClass(status)}`}>{status}</span>;
}

export function DecisionPill({ decision }: { decision: string }) {
  return <span className={`pill decision-${decision.toLowerCase()}`}>{decision === "Pending" ? "Needs decision" : decision}</span>;
}

/** Full card for one radar item: context, links, decision, status, dates, edit form. */
export function ItemCard({ it, editable, anchor }: { it: RadarItem; editable: boolean; anchor: string }) {
  const a = { id: it.id, anchor };
  const at = recordUrl("radar", it.id);
  return (
    <details className="item" id={anchor}>
      <summary>
        <span className="item-date">{fmtRange(it.eventDate, it.eventEnd)}</span>
        <span className="item-name">
          <b>{it.event}</b>
          <span className="muted">{it.make}</span>
        </span>
        <span className="item-pills">
          <DecisionPill decision={it.decision} />
          <StatusPill status={it.status} />
        </span>
      </summary>

      <div className="item-body">
        <div className="item-main">
          <h4>Why it's on the radar</h4>
          <p>{it.why || it.evidence || "No context yet. Add some below."}</p>

          <h4>Past content in Airtable</h4>
          <PastContent links={it.pastContent} empty="Nothing made before. This is new for 2027." />

          <h4>Timing</h4>
          <dl className="timing">
            <dt>Start making by <span className="muted">(suggested)</span></dt>
            <dd>{fmtDate(it.startBy)}</dd>
            <dt>Release to members</dt>
            <dd>
              {fmtDate(it.release)}
              {it.releaseNote ? ` (${it.releaseNote})` : ""}
            </dd>
            <dt>Event date</dt>
            <dd>{fmtRange(it.eventDate, it.eventEnd)}</dd>
          </dl>
          {it.notes && (
            <>
              <h4>Notes</h4>
              <p className="pre">{it.notes}</p>
            </>
          )}
          {at && (
            <p className="small">
              <a href={at} target="_blank" rel="noreferrer">Open this row in Airtable ↗</a>
            </p>
          )}
        </div>

        {editable && (
          <div className="item-side">
            <h4>Decision</h4>
            <div className="seg-buttons">
              {(["Keep", "Maybe"] as const).map((d) => (
                <ActionButton key={d} action={setItemDecision} values={{ ...a, decision: d }} variant={it.decision === d ? "primary" : "secondary"}>
                  {d}
                </ActionButton>
              ))}
              {it.decision === "Cut" ? (
                <ActionButton action={setItemDecision} values={{ ...a, decision: "Pending" }}>Restore</ActionButton>
              ) : (
                <ActionButton action={setItemDecision} values={{ ...a, decision: "Cut" }} variant="danger">Remove</ActionButton>
              )}
            </div>

            <h4>Status</h4>
            <div className="seg-buttons">
              {STATUSES.map((s) => (
                <ActionButton key={s} action={setItemStatus} values={{ ...a, status: s }} variant={it.status === s ? "primary" : "secondary"}>
                  {s}
                </ActionButton>
              ))}
            </div>

            <details className="edit">
              <summary className="btn secondary">Edit everything</summary>
              <form action={saveItem} className="grid-form">
                <Hidden v={a} />
                <label className="full">Name<input name="event" defaultValue={it.event} required /></label>
                <label className="full">What we make<input name="make" defaultValue={it.make} /></label>
                <label className="full">Why it's on the radar<textarea name="why" rows={3} defaultValue={it.why} /></label>
                <label>Event date<input type="date" name="eventDate" defaultValue={it.eventDate} required /></label>
                <label>Event ends (optional)<input type="date" name="eventEnd" defaultValue={it.eventEnd ?? ""} /></label>
                <label>Start making by<input type="date" name="startBy" defaultValue={it.startBy} /></label>
                <label>Release to members<input type="date" name="release" defaultValue={it.release} required /></label>
                <label>Type
                  <select name="kind" defaultValue={it.kind}>{KINDS.map((k) => <option key={k}>{k}</option>)}</select>
                </label>
                <label>Decision
                  <select name="decision" defaultValue={it.decision}>{DECISIONS.map((k) => <option key={k}>{k}</option>)}</select>
                </label>
                <label>Status
                  <select name="status" defaultValue={it.status}>{STATUSES.map((k) => <option key={k}>{k}</option>)}</select>
                </label>
                <label className="full">Notes<textarea name="notes" rows={2} defaultValue={it.notes} /></label>
                <div className="full"><button type="submit" className="btn primary">Save changes</button></div>
              </form>
            </details>
          </div>
        )}
      </div>
    </details>
  );
}

export function ReviveRow({ r, editable, today }: { r: ReviveItem; editable: boolean; today: string }) {
  const anchor = `revive-${r.id}`;
  const a = { id: r.id, anchor };
  const at = recordUrl("revive", r.id);
  const state = r.removed ? "Removed" : r.rearchived ? "Archived again" : r.unarchived ? "Live now" : r.unarchiveBy <= today ? "Due now" : "Waiting";
  return (
    <details className="item" id={anchor}>
      <summary>
        <span className="item-date">{fmtDate(r.unarchiveBy)}</span>
        <span className="item-name">
          <b>{r.asset}</b>
          <span className="muted">{r.refresh}</span>
        </span>
        <span className="item-pills">
          <span className={`pill revive-${statusClass(state)}`}>{state}</span>
        </span>
      </summary>
      <div className="item-body">
        <div className="item-main">
          <h4>What this is</h4>
          <p>{r.what || r.refresh}</p>
          <h4>The content in Airtable</h4>
          <PastContent links={r.pastContent} empty="No links yet." />
          <dl className="timing">
            <dt>Bring back by</dt>
            <dd>{fmtDate(r.unarchiveBy)}</dd>
            <dt>What to update</dt>
            <dd>{r.refresh}</dd>
            <dt>Archive again after</dt>
            <dd>{r.rearchiveAfter ? fmtDate(r.rearchiveAfter) : "Keep live"}</dd>
            <dt>Last used</dt>
            <dd>{r.lastUsed}</dd>
          </dl>
          {at && <p className="small"><a href={at} target="_blank" rel="noreferrer">Open this row in Airtable ↗</a></p>}
        </div>
        {editable && (
          <div className="item-side">
            <div className="seg-buttons">
              <ActionButton action={setReviveFlag} values={{ ...a, field: "Un-archived", value: String(!r.unarchived) }} variant={r.unarchived ? "primary" : "secondary"}>
                {r.unarchived ? "✓ Brought back" : "Mark brought back"}
              </ActionButton>
              <ActionButton action={setReviveFlag} values={{ ...a, field: "Re-archived", value: String(!r.rearchived) }} variant={r.rearchived ? "primary" : "secondary"}>
                {r.rearchived ? "✓ Archived again" : "Mark archived again"}
              </ActionButton>
            </div>
            <div className="seg-buttons">
              <DateMover action={setReviveDate} values={{ ...a, field: "Un-archive by" }} current={r.unarchiveBy} label="Change bring-back date" />
              <DateMover action={setReviveDate} values={{ ...a, field: "Re-archive after" }} current={r.rearchiveAfter ?? r.unarchiveBy} label="Change archive date" />
            </div>
            <ActionButton action={setReviveFlag} values={{ ...a, field: "Removed", value: String(!r.removed) }} variant={r.removed ? "secondary" : "danger"}>
              {r.removed ? "Restore" : "Remove"}
            </ActionButton>
          </div>
        )}
      </div>
    </details>
  );
}

export function WatchRow({ w, editable }: { w: WatchItem; editable: boolean }) {
  const anchor = `watch-${w.id}`;
  return (
    <tr id={anchor} className={w.removed ? "past" : ""}>
      <td><b>{w.watch}</b><div className="muted small">{w.why}</div></td>
      <td>{w.timing}</td>
      <td>{w.content}</td>
      {editable && (
        <td>
          <ActionButton action={setWatchRemoved} values={{ id: w.id, anchor: "watch", value: String(!w.removed) }} variant={w.removed ? "secondary" : "quiet"}>
            {w.removed ? "Restore" : "Remove"}
          </ActionButton>
        </td>
      )}
    </tr>
  );
}

