# Creator Growth Intelligence · methodology (beta)

## What it does (ES / EN)

An additional evidence-first public YouTube layer for the existing Chess Creator Intelligence markets. It highlights content that **might** create interest in chess and content explicitly addressing beginner entry barriers. It does **not** claim to recognize new-to-chess viewers or attributed registration.

- **Source:** last dated public video snapshots in \`data/youtube_video_history\` (ES) and \`markets/en/data/youtube_video_history\` (EN). A 30-day publication window relative to each market's latest capture. Snapshot views are **cumulative lifetime views** at capture date, not 30-day impressions.
- **Classification:** normalized headline keyword screening. Categories can overlap: beginner learning, accessibility, participation/challenges, broad-interest chess personalities/stories. Tags, transcripts, comments, retention and external demographics are **not** available or inferred here. Classification has false positives/negatives and must be reviewed by Partnerships.
- **Comparative outlier:** share the existing Intelligence Briefing's conservative same-creator, same-format, same-age comparison. Show a ratio only with >=5 older comparable uploads. An unavailable baseline stays null, not zero.
- **Discovery Index (experimental editorial signal, 0–100):** rounded 100 × (0.7 × share of titled uploads matching broad-interest/participation terms + 0.3 × share of titled uploads with a validated outlier ratio >= 1.5). This is *not* audience discovery attribution.
- **Beginner Index (experimental editorial signal, 0–100):** rounded 100 × share of titled uploads matching beginner/accessibility terms. This is *not* beginner engagement, activation, or conversion.
- Both indices are withheld for partial video inventories, fewer than three sampled uploads or under 80% title coverage. Equal scores across market size cohorts do not imply equal reach, commercial value or partner availability. These are transparent editorial-screening proportions; calibration awaits real experiment results.
- **Opportunity:** pilot onboarding if >=2 beginner uploads (or a beginner upload with a validated outlier), pilot discovery if an eligible broad-interest upload and a validated outlier, otherwise monitor or validate data. All opportunities require human review.

## Phase 3 · Campaign aggregation

The page includes a **browser-only CSV importer** for aggregated campaigns. No network requests, cookies, localStorage, or public publication of corporate campaign results. CSV results disappear on reload. Use only in an authorized environment; configure and verify Cloudflare Access before broader corporate-data handling. No viewer identities, emails, tokens or conversion paths should be entered.

CSV fields: \`market,creator_id,campaign_id,platform,date,cohort_matured,spend_eur,views,clicks,registrations,first_games,active_d7,active_d30\`.

- \`market\`: \`es\` / \`en\` — must match the current page. \`creator_id\`: exact YouTube channel ID from the market. \`platform\`: \`youtube\`, \`instagram\`, or \`tiktok\`. \`campaign_id\`: unique within the market. \`cohort_matured\`: \`yes\` only if the 30-day follow-up window is complete.
- Blank numbers mean **unknown**, never zero. Decimal \`spend_eur\` is permitted; other counts must be nonnegative integers. Reject inconsistent available steps, duplicate campaign IDs and D30 observations for immature cohorts. A missing value in any component campaign means a derived total is unavailable, not an optimistic partial total. No raw account-level events.
- Cost per registration: total reported campaign spend / total attributed registrations, when both are present and registrations > 0. Cost per D30 active: spend / active_D30, only for fully matured cohorts with complete values and D30 count > 0.
- These are reported **attributed counts**; they do not establish causal lift, deduplicated unique users or first-time chess players. Attribution definitions, bots/fraud handling, campaign overlap, eligibility windows, consent and join key must be specified by Chess.com Analytics before using for commercial decisions.
- Current Chess.com affiliate tracking primarily reports paid membership referrals; free registrations, first games and D30 cohorts require a separate authorized first-party measurement agreement.

## Recommended pilot and future stages

1. **Data quality:** review title classification manually across top ES and EN channels; collect missing/partial inventories without treating null as zero.
2. **Creator-led growth experiments:** stratify creators by size and content format, test beginner-onboarding versus broad-discovery creatives with campaign-coded links. Use holdouts or staggered launches where possible.
3. **Chess.com Analytics integration:** secure restricted server-side ETL of daily aggregated acquisition events with stable campaign IDs, privacy thresholds, fraud filtering, deduplicated signups, first games, D7 and matured D30. Do not copy corporate data into the static Cloudflare build or Git repository.
4. **Calibration:** compare editorial indices against actual incremental acquisition and activation after >=3 matched campaigns per cohort; publish accuracy and failure cases. Only then consider a validated score or cost-effectiveness forecast.
5. **Expansion:** apply the same schema to additional markets. Instagram and TikTok may be included when legally usable, comparable creator video data and permissions exist; do not manufacture cross-platform discovery scores.

## Security / release gates

- CI: run \`python growth/test_growth.py\`, \`node --check growth/app.js\`, and main ES/EN build tests.
- No company financials or user-level events in static JSON/HTML, repository, GitHub Actions artifacts or publicly served HTML.
- A successful build is not proof of live deployment. Check the Cloudflare deployment logs and authorized access separately.
