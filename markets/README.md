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
- `markets/en/data/youtube_history/YYYY-MM.json`: official channel statistics from YouTube Data API. Independent dates and channel IDs.
- `markets/en/data/youtube_video_history/YYYY-MM.json`: video stats from the YouTube uploads playlist (up to 5 pages/channel; 65-day window). Channel marked `partial=true` when pagination/media is incomplete.
- `markets/en/data/youtube_trends.json`: 7-, 30-, 90-day **measured** deltas using real baselines within 2 days of each target, no interpolation.
- `markets/en/data/api_rolling.json`: 30-day convenience subset of the official channel snapshots.
- `markets/en/datos_dashboard.json`: generated normalized market payload for shared engines; not a source to edit.

The daily job runs `python markets/collect_en.py` after YouTube ES capture (same API key), then `python markets/build.py`. It validates the seven market pages and publishes only English-market pages under `/markets/en/`; Spanish URLs remain unchanged. The archive is committed to GitHub independently.

**No fake 7/30d history:** a single public channel total is a *snapshot*, not 30-day traffic. The same Creator Rating 0–100 rules and quality thresholds apply; rating shows only after enough actual history and compatible video-sample coverage. With too few comparable channels, percentiles remain unscored. No conversion from subscribers to views.

## Current feature limits
- **YouTube only** for the English pilot. We do not attach the 16 Spanish-market Instagram accounts or one authorized TikTok account to English identities without independent permissions, confirmed matching and comparable coverage.
- The 2025-vs-2026 YoY view explicitly reports that **no audited English historical data** exist. Do not fill a 2025 series with zeroes or copy the Spanish series.
- Creator Comparison and Campaign Shortlist remain available. Their historical panels display missing data until collected.
- Reports are English-market-specific, printable and evidence-bound; they cannot confirm audience location, pricing, brand fit, contact permission or expected ROI.
- The English pilot is not automatically translated into all page languages. The market selector changes **creator cohort**, independently of the ES/EN language toggle.

## Future market addition
The pattern is reusable: supply a verified market roster with immutable channel IDs, use an independent `markets/<code>/data/` directory, run official daily snapshots, and publish pages from the same shared components with the market selector updated to include the new code. **v1 automates the English pilot only**; adding French, German or other markets requires a small configuration/build extension and validation—not copying the project or adding their creators to Spanish files.

Next phase: a market registry and authenticated roster editor for Partnerships to create, edit and assign markets without GitHub changes, plus permissioned Instagram/TikTok collection per market. These are not implemented in v1.

## Privacy and runtime
Market pages are hosted on Cloudflare Pages and are **publicly accessible by URL unless Cloudflare Access is enabled**. We embed public creator analytics only. Never add confidential partnership assessments, contact details, contracts, private tokens or unpublished budgets to the public pages.

## Validation
`python markets/test_markets.py`, `node markets/tests.mjs`, `node --check markets/switch.js`; the PR workflow checks outputs even without YouTube API credentials, the production job validates the official API capture independently. The collector **preserves existing data** if an API request fails or an ID is missing; it never persists a partial cross-channel snapshot.
