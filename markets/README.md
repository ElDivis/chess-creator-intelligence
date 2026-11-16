# Multi-market v1 · English-market pilot

## Objective
A single Chess Creator Intelligence product with an explicit selector for **Español (ES)** and **English (EN)**, and independent creator cohorts and evidence. **Never union the English creators with the Spanish ranking** or recalculate a Spanish percentile using the English population.

| Page | Spanish market | English market |
|---|---|---|
| Home | `/` | `/markets/en/` |
| Creator Ratings | `/creator-rankings.html` | `/markets/en/creator-rankings.html` |
| Partnerships Radar | `/partnerships-radar.html` | `/markets/en/partnerships-radar.html` |
| Creator Comparison | `/creator-compare.html` | `/markets/en/creator-compare.html` |
| Campaign Shortlist | `/campaign-shortlist.html` | `/markets/en/campaign-shortlist.html` |
| Executive Reports | `/reports.html` | `/markets/en/reports.html` |
| Historical comparison | `/youtube-comparison.html` | `/markets/en/youtube-comparison.html` |

`markets/switch.js` adds the selector to ALL these pages; it rewrites dynamically generated internal links within EN to their EN equivalents and drops creator-specific URL parameters when switching markets to avoid cross-market mixups.

## English pilot creators

Source: vidIQ channel discovery, 16 November 2026. Canonical immutable channel IDs were checked via vidIQ; `roster.json` is the reviewable source of truth.

The English pilot has 11 editorial/creator channels: GothamChess, GMHikaru, BotezLive, Anna Cramling, agadmator, Eric Rosen, chessbrah, ChessBase India, Magnus Carlsen, Remote Chess Academy and Chess Talk. **Chess.com is an additional corporate benchmark**, excluded from creator scoreboards.

This is a *curated initial pilot*, not a verified exhaustive list of all English-language chess creators or a ranking of the world's biggest.

## Data model

- `markets/en/roster.json`: manually curated creator identity, classification and discovery snapshot. Historical views and growth are NOT inferred from this snapshot.
- `markets/en/data/vidiq_backfill/<channel-id>.json`: **687 dated public cumulative counts per channel, 2024-12-30–2026-11-16, from vidIQ channel_stats**, 8,244 observations across 12 channels. Subscriber counts are rounded by YouTube; all negative counter revisions are retained and flagged.
- `markets/en/data/youtube_history/YYYY-MM.json`: official channel statistics from YouTube Data API. Independent dates and channel IDs; official data takes precedence when both providers have a counter for the same date.
- `markets/en/data/youtube_video_history/YYYY-MM.json`: video stats from the YouTube uploads playlist (up to 5 pages/channel; 65-day window). Channel marked `partial=true` when pagination/media is incomplete.
- `markets/en/data/youtube_trends.json`: 7-, 30-, 90-day **measured** deltas using real baselines within 2 days of each target, no interpolation.
- `markets/en/data/api_rolling.json`: 30-day convenience subset of the official channel snapshots.
- `markets/en/data/youtube_yoy_2025_2026.json`: generated Jan–Oct 2025 vs Jan–Oct 2026 month-end counter differences and comparable full-year 2025 totals; months without a baseline remain null.
- `markets/en/datos_dashboard.json`: generated normalized market payload for shared engines; not a source to edit.

The daily job runs `python markets/collect_en.py` after YouTube ES capture (same API key), then `python markets/build.py`. It validates the seven market pages and publishes only English-market pages under `/markets/en/`; Spanish URLs remain unchanged. The archive is committed to GitHub independently.

**No fake 7/30d history:** vidIQ now provides actual dated cumulative channel counters, making measured 7/30d differences, 2025 annual totals, and Jan–Oct YoY available immediately for channels with valid baselines. Counter decreases are not labeled growth; internal revisions are flagged. The same Creator Rating 0–100 quality rules still apply: provisional ratings may use **current lifetime reactions on recently uploaded videos**, but verified ratings need **independent dated per-video observations**. No conversion from subscribers to views.

## Current feature limits
- **YouTube only** for the English pilot. We do not attach the 16 Spanish-market Instagram accounts or one authorized TikTok account to English identities without independent permissions, confirmed matching and comparable coverage.
- The 2025-vs-2026 YoY comparison is now implemented from real dated channel counters: each Jan–Oct month is the net public-counter change from observed month-end to next month-end. Full-year 2025 is also available where both exact endpoints exist. There is **no audited 2022–2024 full-calendar history** (2024-12-31 serves as a baseline, not a full year), and no 2026 full-year numbers yet.
- Creator Comparison and Campaign Shortlist now display validated 2025-vs-2026 history, while missing individual periods remain explicitly null. The English historical comparison page includes per-creator monthly bars and CSV exports.
- Reports are English-market-specific and printable, including year-over-year monthly tables, dated visibility changes and tracked creator snapshots. They cannot confirm audience location, pricing, brand fit, contact permission or expected ROI.
- The English pilot is not automatically translated into all page languages. The market selector changes **creator cohort**, independently of the ES/EN language toggle.

## Future market addition
The pattern is reusable: supply a verified market roster with immutable channel IDs, use an independent `markets/<code>/data/` directory, run official daily snapshots, and publish pages from the same shared components with the market selector updated to include the new code. **v1 automates the English pilot only**; adding French, German or other markets requires a small configuration/build extension and validation—not copying the project or adding their creators to Spanish files.

Next phase: a market registry and authenticated roster editor for Partnerships to create, edit and assign markets without GitHub changes, plus permissioned Instagram/TikTok collection per market. These are not implemented in v1.

## Privacy and runtime
Market pages are hosted on Cloudflare Pages and are **publicly accessible by URL unless Cloudflare Access is enabled**. We embed public creator analytics only. Never add confidential partnership assessments, contact details, contracts, private tokens or unpublished budgets to the public pages.

## Validation
`python markets/test_markets.py`, `node markets/tests.mjs`, `node --check markets/switch.js`; the tests verify every stored channel ID, >=680 dated observations, month-end baselines, counter revisions and market isolation without external API credentials. Production collects fresh official snapshots independently. The collector **preserves existing data** if an API request fails or an ID is missing; it never persists a partial cross-channel snapshot.
