# C&C 2027 Content Radar

A live dashboard showing what to start, release, revive and watch for C&C member content in 2027. Built with Next.js and meant to run on Vercel.

- **Next 6 weeks:** every production start, release, moment and library action coming up, with past-due items flagged.
- **2027 at a glance:** a year timeline in five lanes (Holidays, Seasonal & market, Client events & campaigns, Lead magnets, Forecast & recurring local). Each row runs from production start to the moment. You can filter by decision and lane.
- **Revive calendar:** when to un-archive, refresh and re-archive seasonal content in Airtable.
- **Watchlist:** recurring local moments (restaurant weeks, Parade of Homes and others) and trend/news triggers.

Until Airtable is connected, the dashboard shows the seed data from the planning doc "2027 Content Radar: audit and proposed must-keeps" (Dec 13, 2026), in `lib/seed.ts`.

## Run locally

```bash
npm install
npm run dev
```

Open http://localhost:3000. Add `?today=2027-03-01` to the URL to see the dashboard as of another date.

## Environment variables (Vercel → Settings → Environment Variables)

| Variable | Required | What it does |
| --- | --- | --- |
| `AIRTABLE_TOKEN` | To go live | Airtable personal access token with `data.records:read` on the Content base |
| `AIRTABLE_BASE_ID` | To go live | The ✨ Content ✨ base ID (starts with `app`) |
| `AIRTABLE_RADAR_TABLE` | No | Defaults to `2027 Radar` |
| `AIRTABLE_REVIVE_TABLE` | No | Defaults to `Revive Calendar` |
| `AIRTABLE_WATCH_TABLE` | No | Defaults to `Watchlist` |
| `RADAR_PASSWORD` | No | If set, the site asks for this password (any username) |

Data refreshes from Airtable every 15 minutes. The app only reads from Airtable; it never writes.

## Airtable tables the dashboard reads

**2027 Radar** (one row per moment)

| Field | Type | Notes |
| --- | --- | --- |
| `#` | Single line text | Reference number from the planning doc |
| `Moment` | Single line text | e.g. "Easter (Egg My Yard)" |
| `What we make` | Long text | |
| `Type` | Single select | Holiday, Seasonal market, Market, Client event, Campaign, Lead magnet, Recurring local, Predictive, Brand moment |
| `Moment date` | Date | Start of the moment |
| `Moment end` | Date | Optional, for ranges like Restaurant Week |
| `Start by` | Date | Production start |
| `Release` | Date | C&C release to members |
| `Release note` | Single line text | Optional |
| `2026 evidence` | Long text | |
| `Confidence` | Single select | High, Med, Low |
| `Decision` | Single select | Keep, Maybe, Cut, Pending |
| `Status` | Single select | Not started, In production, Released, Done, Skipped |

**Revive Calendar**: `Un-archive by` (date), `Asset`, `Last used`, `Refresh needed`, `Re-archive after` (date).

**Watchlist**: `Group` (Trend & news / Recurring local), `Watch for`, `Timing`, `Ready-to-go content`, `Why it fits`.

## Deploy to Vercel

1. Push this folder to a GitHub repo under C&C's account.
2. In Vercel, choose **Add New → Project** and import the repo. The defaults are fine.
3. Add the environment variables above and deploy.
