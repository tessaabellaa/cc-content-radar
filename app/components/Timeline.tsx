"use client";

import { useMemo, useState } from "react";
import { LANES, laneOf, type Decision, type Lane, type RadarItem } from "../../lib/types";

const RANGE_START = "2026-12-01";
const RANGE_END = "2028-01-01";
const ts = (iso: string) => Date.parse(`${iso}T00:00:00Z`);
const T0 = ts(RANGE_START);
const SPAN = ts(RANGE_END) - T0;
const pct = (iso: string) => Math.min(100, Math.max(0, ((ts(iso) - T0) / SPAN) * 100));

const MONTHS: { iso: string; label: string }[] = [];
for (let y = 2026, m = 11; y < 2028; ) {
  const iso = `${y}-${String(m + 1).padStart(2, "0")}-01`;
  MONTHS.push({ iso, label: new Date(ts(iso)).toLocaleString("en-US", { month: "short", timeZone: "UTC" }) + (m === 0 || iso === RANGE_START ? ` ’${String(y).slice(2)}` : "") });
  m++;
  if (m === 12) { m = 0; y++; }
}

const fmt = (iso: string) =>
  new Date(ts(iso)).toLocaleString("en-US", { month: "short", day: "numeric", year: iso.startsWith("2027") ? undefined : "numeric", timeZone: "UTC" });

const laneVar = (lane: Lane) => `var(--lane-${LANES.indexOf(lane) + 1})`;
const DECISIONS: (Decision | "All")[] = ["All", "Keep", "Maybe", "Pending"];

function openItem(id: string) {
  const el = document.getElementById(`item-${id}`) as HTMLDetailsElement | null;
  if (!el) return;
  el.open = true;
  el.scrollIntoView({ behavior: "smooth", block: "start" });
}

interface Tip { item: RadarItem; x: number; y: number }

export default function Timeline({ items, today }: { items: RadarItem[]; today: string }) {
  const [decision, setDecision] = useState<Decision | "All">("All");
  const [lanes, setLanes] = useState<Set<Lane>>(new Set(LANES));
  const [tip, setTip] = useState<Tip | null>(null);

  const grouped = useMemo(() => {
    const visible = items.filter((it) => (decision === "All" ? true : it.decision === decision));
    return LANES.filter((l) => lanes.has(l)).map((lane) => ({
      lane,
      rows: visible.filter((it) => laneOf(it.kind) === lane).sort((a, b) => a.eventDate.localeCompare(b.eventDate)),
    }));
  }, [items, decision, lanes]);

  const toggleLane = (l: Lane) =>
    setLanes((prev) => {
      const next = new Set(prev);
      if (next.has(l) && next.size > 1) next.delete(l);
      else next.add(l);
      return next;
    });

  const todayPct = pct(today);
  const showToday = ts(today) >= T0 && ts(today) < ts(RANGE_END);

  return (
    <div>
      <div className="filters" role="toolbar" aria-label="Timeline filters">
        <div className="group">
          <span>Decision</span>
          {DECISIONS.map((d) => (
            <button key={d} className="chip" aria-pressed={decision === d} onClick={() => setDecision(d)}>
              {d === "Pending" ? "Needs decision" : d}
            </button>
          ))}
        </div>
        <div className="group">
          <span>Lanes</span>
          {LANES.map((l) => (
            <button key={l} className="chip" aria-pressed={lanes.has(l)} onClick={() => toggleLane(l)}>
              <i className="swatch" style={{ background: laneVar(l) }} aria-hidden />
              {l}
            </button>
          ))}
        </div>
      </div>

      <div className="tl" onMouseLeave={() => setTip(null)}>
        <div className="tl-axis">
          <div />
          <div className="tl-months">
            {MONTHS.map((m) => (
              <span key={m.iso} style={{ left: `${pct(m.iso)}%` }}>{m.label}</span>
            ))}
            {showToday && <div className="tl-today-label" style={{ left: `${todayPct}%`, top: 22 }}>Today</div>}
          </div>
        </div>

        {grouped.map(({ lane, rows }) => (
          <div key={lane}>
            <div className="tl-lane">
              <i className="swatch" style={{ background: laneVar(lane) }} aria-hidden />
              {lane} <span className="count">{rows.length}</span>
            </div>
            {rows.length === 0 && <div className="empty">Nothing in this lane for this filter.</div>}
            {rows.map((it) => {
              const color = laneVar(lane);
              const overdueStart = it.status === "Not started" && ts(it.startBy) < ts(today) && ts(it.release) >= ts(today);
              const showTip = (e: React.MouseEvent | React.FocusEvent) => {
                const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
                const x = "clientX" in e ? e.clientX : r.left + 260;
                setTip({ item: it, x, y: r.bottom });
              };
              return (
                <div
                  key={it.id}
                  className="tl-row"
                  tabIndex={0}
                  onMouseMove={showTip}
                  onFocus={showTip}
                  onBlur={() => setTip(null)}
                  onClick={() => openItem(it.id)}
                  onKeyDown={(e) => { if (e.key === "Enter") openItem(it.id); }}
                  role="link"
                  aria-label={`${it.event}. Start ${fmt(it.startBy)}, release ${fmt(it.release)}, event ${fmt(it.eventDate)}.`}
                >
                  <div className={`name ${it.decision === "Cut" ? "cut" : ""}`} title={it.event}>
                    <span className="ref">{it.ref === "New" ? "new" : `#${it.ref}`}</span>
                    {it.event}
                  </div>
                  <div className="tl-plot">
                    {MONTHS.map((m) => (
                      <div key={m.iso} className="tl-gridline" style={{ left: `${pct(m.iso)}%` }} />
                    ))}
                    {showToday && <div className="tl-today" style={{ left: `${todayPct}%` }} />}
                    <div className="seg prod" style={{ left: `${pct(it.startBy)}%`, width: `${Math.max(0.3, pct(it.release) - pct(it.startBy))}%`, background: color }} />
                    <div className="seg promo" style={{ left: `${pct(it.release)}%`, width: `${Math.max(0.3, pct(it.eventDate) - pct(it.release))}%`, background: color }} />
                    {it.eventEnd ? (
                      <div className="seg moment" style={{ left: `${pct(it.eventDate)}%`, width: `${Math.max(0.6, pct(it.eventEnd) - pct(it.eventDate))}%`, background: color }} />
                    ) : (
                      <div className="dot" style={{ left: `${pct(it.eventDate)}%`, background: color }} />
                    )}
                    {overdueStart && (
                      <div className="flag" style={{ left: `${pct(it.startBy)}%` }} title="Past its start date and not started">!</div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ))}

        <div className="legend">
          <span className="item"><i className="mk-prod" /> Making it (start → release)</span>
          <span className="item"><i className="mk-promo" /> Live for members (release → event)</span>
          <span className="item"><i className="mk-moment" /> The event (or its date range)</span>
          <span className="item"><i className="flag" style={{ position: "static", transform: "none" }}>!</i> Past start date, not started</span>
        </div>
      </div>

      {tip && (
        <div className="tooltip" style={{ left: Math.min(tip.x + 14, (typeof window !== "undefined" ? window.innerWidth : 1400) - 360), top: tip.y + 6 }}>
          <h4>{tip.item.event}</h4>
          <div className="make">{tip.item.make}</div>
          <dl>
            <dt>Start making</dt><dd>{fmt(tip.item.startBy)}</dd>
            <dt>Release</dt><dd>{fmt(tip.item.release)}{tip.item.releaseNote ? ` · ${tip.item.releaseNote}` : ""}</dd>
            <dt>Event</dt><dd>{fmt(tip.item.eventDate)}{tip.item.eventEnd ? ` – ${fmt(tip.item.eventEnd)}` : ""}</dd>
            <dt>Why</dt><dd>{tip.item.why || tip.item.evidence}</dd>
            <dt>Decision</dt><dd>{tip.item.decision}</dd>
            <dt>Status</dt><dd>{tip.item.status}</dd>
          </dl>
        </div>
      )}
    </div>
  );
}
