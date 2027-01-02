# Official YouTube — Chess.com / INTL

Independent public benchmark, not part of creator rankings. The dataset was extracted on **2027-01-02** via vidIQ. It uses canonical YouTube channel IDs and editorial market/role assignments; India is a regional market rather than a single language.

- `data.json`: channel counters, all returned daily observations from the requested 2024-12-31–2027-01-02 window, current counts, metadata and rolling 7d/30d/1y long/Shorts metrics. `dailyColumns` defines the compact row schema. Missing dates and null values are not fabricated. Current counts are timestamped by the latest available observation; Support has sparse history.
- `outliers.json`: vidIQ 1-year cross-channel sample (up to 100 per format; 177 returned and enriched with current public metadata), **not a full video archive**. Missing channels in the sample do not imply missing uploads. Lifetime views/likes/comments, engagement, VPH and breakout score are observations at extraction, not historical daily deltas.
- `index.html`, `app.mjs`, `model.mjs`: ES/EN comparison, current/7d/30d/year/month rankings, format breakdown, 2025 vs. 2026 by month, outlier rows and CSV/JSON export.
- `test.mjs`: validate schema, unique IDs, dates, counts and boundary subtraction: `node official-youtube/test.mjs`.

All data are public channel/video figures; no private YouTube Studio data, credentials, or estimated revenue are included. Direct management of the legacy chess24 properties remains unverified. One Spanish clips channel is listed separately as pending ownership verification and excluded from totals. Public subscriber counters are rounded; summed subscribers are not unique audience. Net changes to video count are not gross uploads. Format estimates are from channel_search and cannot be summed into historical channel-counter changes. Exact period boundaries are required; missing boundaries give null, and negative corrections are retained.

The normal CCI deployment copies this directory to Cloudflare Pages at `/official-youtube/`. The vidIQ extraction is a versioned snapshot, not an automatic vidIQ refresh; replace the data using a new extraction and keep retrieval dates/provenance explicit. Existing creator rankings and daily collectors are unchanged.
