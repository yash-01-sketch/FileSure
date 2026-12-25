# FileSure — A Company’s Story

A clean, responsive web page that turns raw Indian company filings (JSON) into a readable narrative for business owners, CAs, and lawyers. Built with the made-up **Tarangini Packaging Private Limited** dataset.
###Live Demo --(https://filesure-mocha.vercel.app/#financials)
## What it does

- **Plain-English summary** — gives a 1-minute overview of the company’s growth, latest profit/margin, capital, board, and flagged issues.
- **Revenue, profit & margin charts** — interactive custom SVG charts with a `Lakhs / Crores / Rupees` display toggle and a comparison toggle for suspected unit typos.
- **Year-by-year story** — chronological timeline (oldest or newest first) with expandable raw JSON for every filing and explicit dashed gaps for missing years.
- **Data quality audit** — lists every hidden issue found in the filings, why it matters, and how this page handles it without silently altering source records.
- **Board, loans & capital snapshot** — reconstructs active/resigned directors, shareholding changes, share allotments, and loan status.
- **Searchable filing register** — filter by form type or flagged status, inspect normalized vs original JSON side-by-side, and paginate smoothly on long datasets (230+ filings).
- **Empty, invalid & long input handling** — paste JSON, upload a `.json` file, or test built-in samples (empty list, intentionally broken JSON with line-level error excerpt, and a ~230-row 19-year dataset).
- **JSON export** — download either the original raw JSON or the cleaned & annotated report JSON.

## Hidden data issues detected in Tarangini Packaging

| Issue | Filing(s) | How it is handled |
| --- | --- | --- |
| **Likely 100× unit typo** (`8.91 lakhs` vs `8.91 crores`) | `S1239` (FY 2023–24) | Kept as filed by default with a dashed outline for the crore hypothesis and a 1-click toggle to compare both views. |
| **Loan repaid before registration** (`2019-06-30` vs `2020-01-20`) | `S1102`, `S1190` | Never guessed a new date; loan status is marked **Date conflict** until the original satisfaction filing is verified. |
| **Missing financial year** | FY 2020–21 | Shown explicitly as a dashed gap on the chart and timeline instead of interpolating numbers. |
| **Missing annual returns** | 6 of 9 financial years | Flagged in the data audit; notes shareholding jump from 2 (FY 2017–18) to 5 (FY 2022–23). |
| **Duplicate record + mixed date format** (`29/10/2019` vs `2019-10-29`) | `S1081` (FY 2018–19) | Deduplicated to one record using the ISO date format while keeping the excluded copy viewable in the register. |
| **Revised accounts filing** | `S1166` → `S1171` (FY 2021–22) | Revised filing (`S1171`) used in headline totals and charts; original (`S1166`) preserved as superseded with exact diff. |
| **Mixed currency units** (`rupees`, `lakhs`, `crores`) | All accounts filings | Normalized to exact INR internally so every chart and total is directly comparable. |
| **Late accounts submission** (filed Jan 2021) | `S1129` (FY 2019–20) | Kept in its proper financial year (FY 2019–20) and noted as submitted after the usual October window. |

## Issues caught & fixed during review

- **Revised filing wrongly marked late** — `S1171` (FY 2021–22 revised accounts filed in Dec 2022) was initially flagged as a late filing even though the original `S1166` was filed on time in Oct 2022. Updated the late-filing check to exclude revised submissions.
- **Vercel `npm install` peer conflict** — `package.json` pinned `esbuild@^0.25.0`, which conflicted with `vite@^8.3.0` and `tsx@^4.21.0` requiring `esbuild@^0.28.0`. Updated `esbuild` to `^0.28.0`.
- **Invalid JSON error readability** — Wrapped long parser messages (removed horizontal scrollbar), added a 3-line numbered excerpt around the failing line, labeled the broken-JSON sample as an intentional error test, and added live inline JSON validation in the drawer.

## Tech stack

- **React 19 + TypeScript**
- **Vite 8**
- **Tailwind CSS v4**
- **Custom SVG charts** (no heavy charting dependency)
- **Lucide React** icons
- **Google Fonts**: `Fraunces`, `Plus Jakarta Sans`, `IBM Plex Mono`
- **Client-side only** — no backend or database required; uploaded JSON stays in the browser.

## Run locally

```bash
npm install
npm run dev
```

Build for production:

```bash
npm run build
npm run preview
```

Type-check:

```bash
npm run lint
```

## Deploying (Vercel / Netlify / GitHub Pages)

- **Framework preset**: `Vite`
- **Build command**: `npm run build`
- **Output directory**: `dist`
- **Environment variables**: None required

## Current limitations

- Works automatically for any company JSON following this filing schema (`company`, `filings` with standard fields like `id`, `form`, `filed`, `financial_year`, `unit`, `revenue`, `profit`, etc.).
- Does not yet parse raw PDF/Excel MCA forms, map arbitrary custom key names, or fetch live records from the MCA portal.
  

*Note: All company details and figures in the sample dataset are made up.*
