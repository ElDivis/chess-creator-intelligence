# Partnerships team workspace

The team entry point is `/partnerships/team/`. The existing encrypted reports keep their own password and data boundary. That password cannot unlock CRM records. The project is public. Keep personal data, exports, credentials, actual email lists, generated reports and campaign decisions out of Git, CI logs and public assets.

## Personal workspace

The individual entry at `/partnerships/personal/` is limited to one owner. It shares the team interface and has a dedicated API. It does not create Access accounts or D1 records. Use it for operational milestones, follow-up dates and campaigns. The API rejects notes, interests and unapproved event types. Keep private conversations, credentials and sensitive material out of all free-text fields. The corporate entry still requires company identity and a market grant.

The personal code is a random 256-bit secret. Keep it in a personal password manager. Its derived access proof is a bearer credential and must never be logged. The Worker verifies the proof, then unwraps an independent AES-GCM event key. The archive key uses a different wrapping key derived only in the browser. The historical reports password cannot access this workspace. The personal namespace uses immutable, individually encrypted KV records. Synchronization across locations can take time. Reloading after a minute can resolve a delayed read. There is no multi-user locking, automatic deletion or synchronization into D1.

On a trusted local machine run `node partnerships/team/provision.mjs /private/reports.txt /private/owner.txt` from the repository root. Keep the two plaintext files out of the checkout and preserve a safe backup of the personal code. Reuse the same owner file when sealing a new edition. Rotation takes a new output path and the previous owner file as third argument. This rewraps the existing data key. Deploy only the updated verifier and wrapped keys in `sealed/personal.json`. A compromised vault requires an independent key migration and incident review.

The authenticated deployment check writes a synthetic random value to an isolated namespace with a three-minute expiration. It never uses the owner's proof or writes a contact. For local checks run `node partnerships/team/personal.test.mjs`. The browser test uses an independent synthetic credential with a loopback-only Worker and in-memory storage.

### Monthly operations

The owner can review unassigned identities, inspect accounts, record an owner and distinguish historical Sideqik labels from verified program status. Language clues use publication titles. Market changes require review and apply across the shared reports. The personal panel refuses to move a profile with saved activity. No operational history or private notes are included in these report updates.

Import accepts a single closed month from a Campaign Dashboard workbook or a posts CSV. A browser worker checks the source, totals, dates and account matches. Review skipped accounts and discrepancies before confirming. The source file stays on the device. Only the encrypted additions are stored. No automatic download from Sideqik is configured. Additions are bound to the current edition. Incorporate them and the reviewed market map in the next edition before rotating the archive. Keep the original exports for recovery.

Campaign stages and deadlines are recorded by a person. Candidate posts need confirmation. Exports follow the active filter. Internal briefings, follow-up text and advisor downloads are for manual review. There is no outbound messaging integration.

Use the advisor after a month closes. A recorded test fixes the median of the most frequently observed account and format with at least three measurements. The next three comparable posts in 28 days provide a descriptive comparison. Verify adoption independently. A missing sample produces no estimate.

## Local review

Run these commands from the repository root with Node 24, Python 3.12 and openpyxl 3.1.5. The local demo listens on loopback. ES uses fictional profiles and temporary events. EN uses read-only public counters. Never enter private data in either demo.

```sh
node partnerships/tests.mjs
node partnerships/team/worker.test.mjs
node partnerships/team/domain.test.mjs
node partnerships/team/offline.mjs
node partnerships/bundle.cjs
node --check site/_worker.js
node partnerships/team/demo.mjs
```

Open http://127.0.0.1:4173/partnerships/team/ or run `python partnerships/team/smoke.py` from another terminal with Playwright and Chrome. The offline output `Partnerships-Demo.html` needs no server, has only fictional observations and resets on reload. These tests run without service secrets.

## Deployment and identity

1. The existing main-branch publishing job runs `partnerships/bundle.cjs` when `TIKTOK_OAUTH_ENABLED` and the Pages project are set. Only the seven explicitly listed UI files are public. The Worker embeds a compressed subset of public YouTube observations. Do not copy this directory wholesale.
2. Create a separate D1 database, run `partnerships/team/schema.sql`, bind it as `PARTNERSHIPS_DB` on the production Pages project and keep it out of preview builds. For example, use `npx wrangler d1 execute <database> --remote --file=partnerships/team/schema.sql` after provisioning. No statements alter existing tables.
3. Prefer a dedicated HTTPS hostname for this workspace. Set `TEAM_ORIGIN` to that exact origin without a trailing slash in Pages and the private runner. The existing entry point redirects to this host. All unrelated app routes are blocked there. Without this setting the original production hostname is used.
4. Configure one Cloudflare Access application for the team page and `/api/partnerships/team`, with the company IdP, verified work email and MFA. Do not cover the legacy install endpoint. The job endpoint `/api/partnerships/job` can have a separate Access service-auth policy. Set `TEAM_ISSUER` to the HTTPS team address ending in .cloudflareaccess.com and `TEAM_AUD` to the application's audience tag. The Worker verifies the assertion signature, issuer, expiration, audience, identity and market on every request.
5. Supply `TEAM_USERS` as a secret JSON object. Illustrative shape only, `{"example@chess.com":{"ES":"manager","EN":"viewer"}}`. Keys must be lower-case employee emails. A viewer can see all market records, including notes, and export reports. A manager can record interactions and manage campaigns. An admin can also import measurements and AI drafts. Only grant a market to people cleared for its conversations. The private runner cannot read CRM notes, interests, owner or follow-up text. Remove a role to revoke future requests, and revoke the Access session. Downloads already made cannot be revoked.
6. Generate `TEAM_KEY` as 32 independent random bytes encoded in base64. Keep a recoverable copy in the corporate vault. D1 stores market and revision in plaintext and encrypts each event with AES-GCM using both as authenticated data. Changing the key without re-encrypting records makes the old data unreadable. Plan backup, restore, deletion and retention with the data owner before collecting real correspondence. No client-side database or shared-password fallback is used. Forms and in-memory data expire on logout or idle timeout.
7. Deploy, verify unauthenticated and cross-market rejection, run a synthetic contact with two colleagues, try a simultaneous edit, reload and verify persistence. Use separate staging credentials for testing. A stale revision yields HTTP 409. Save any unsent edits before refreshing. Multi-market campaigns share a campaign ID and have independent market transactions. The UI lists successful markets on partial failure. Only approved people should receive downloads, which are plaintext.

### Administering a market

Run the full idempotent schema to install both tables before enabling Access. Bootstrap admins in TEAM_USERS are protected. An admin can grant viewing or management and revoke access in their own market. The Permissions page uses encrypted, ordered changes in team_roles with a separate revision sequence per market. Each authenticated request applies these changes after loading initial roles. To revoke a database grant, select No access. For offboarding, also revoke the employee at the identity provider. Existing grants are independent of removing a non-admin entry from TEAM_USERS.

## Private daily job

The release check verifies the deployed reports and corporate assets separately. Only the authenticated deployment job can request the setup flags. These check the presence and shape of Access settings, role mappings, encryption key, D1 table and optional batch credentials. They do not authenticate an employee or send any messages. A pending setting can coexist with a successful publication of the historical reports. Test with approved accounts before inviting the team.

Run `node partnerships/team/jobs.mjs` in a trusted, reviewed checkout on a private host using a separate environment per market. Keep the runner and its state outside public CI. Use Node 24, Python 3.12 and openpyxl for Excel. Load secrets through a vault or a protected environment file **outside the checkout**. A daily crontab entry on a UTC host could be

```sh
30 10 * * * cd /srv/cci && /usr/bin/flock -n /var/lib/cci/es.lock /usr/bin/node --env-file=/etc/cci/es.env partnerships/team/jobs.mjs
```

Provision `TEAM_JOBS` in Pages as a JSON mapping from market codes to unique high-entropy service secrets of at least 32 characters. Match one entry with `TEAM_MARKET` and `TEAM_JOB_TOKEN` on the private runner. Set `TEAM_STATE` to a persistent private directory for deduplication receipts. Set `REPORT_LANG` to es or en. If the machine route uses Access service authentication, also set `CF_ACCESS_CLIENT_ID` and `CF_ACCESS_CLIENT_SECRET`. The job exits nonzero on incomplete work. Monitor exit codes, review stale pending receipts after a crash and rerun after resolving a write conflict. Ignore public forks for job code and secrets.

| Optional settings | Behaviour |
| --- | --- |
| SIDEQIK_INBOX | Read trusted YYYY-MM-DD-prefixed CSV or XLSX exports. The prefix is the capture date. Only one market per file. |
| SIDEQIK_KEY_FILE, EDITION_AS_OF | Read an existing sealed v8 edition on the private host. Supply a stable ISO capture date for archives without per-month ISO dates. The key stays local. Refresh the reviewed sealed files with each release. |
| METRICS_FILE | Private JSON array of cumulative values, each with cid, id, registrations and conversions. Use existing campaign members and integer counts. The destination system must retain UTM identifiers and supply these totals. |
| ENABLE_SCOUT=yes | Use YOUTUBE_API_KEY and/or TWITCH_CLIENT_ID plus TWITCH_ACCESS_TOKEN. Override SCOUT_TERM and SCOUT_LANGUAGE for regional queries. Check API budgets before enabling additional markets. |
| ENABLE_AI=yes | Use an approved HTTPS Chat Completions-compatible AI_ENDPOINT, AI_KEY and AI_MODEL. AI_BATCH_SIZE defaults to 25 missing previous-month drafts per run. Extra runs fill the backlog. Only derived observations, public titles and peer examples go to the model. |
| ENABLE_AI_REVIEW=yes | Score up to AI_REVIEW_SIZE keyword matches per run, default 30. Sends titles and matched keywords to the approved model. A human must confirm all posts. |

### Sideqik inputs

The workbook adapter reads the Posts sheet or the active sheet, or UTF-8 CSV. Required columns are Creator ID, Creator, Market, Username, Network, Post Type, Published At and Post URL. Include at least one of Views, Engagements and Average Viewers. Text is optional. See the aliases in sideqik.py. Use two-letter markets, HTTPS links, ISO dates or Excel dates, canonical platform names and raw nonnegative numbers. The export should contain relevant chess posts only. Invalid dates, unknown networks, wrong markets, duplicates and negative metrics fail validation. Compare a sample against the team's actual export before the first full load. Raw files and private notes are never served.

Import is append-only, with deterministic batch hashes and validation before writing. Retrying after a partial import skips committed batches. The latest observation of a post is used. Broadcasts use network, handle and start time because the same channel URL can describe many sessions. Use UTC timestamps for streams, especially for multiple streams on the same day. The legacy archive maps the unavailable interaction value -1 to null. New CSV and Excel files still reject negative values. URL matching cannot infer removals from the next file. Use one canonical source per population. Stable provider identifiers survive display changes. For legacy v8 names or separate provider IDs, link a verified unassigned ID in the profile. Never infer identity from display name alone. Links apply within the market. Review name changes and cross-market duplicates manually.

### Reading the results

- Today shows up to five creators. Due follow-ups and publication commitments precede outliers. Viral posts need ten comparable observations and five times the median. Growth needs at least 30%. Inactivity requires a recent complete YouTube window. The ChessTV rule uses at least three streams with 30 to 299 median average viewers as a review heuristic. Contact gives seven days of quiet unless a new follow-up comes due. Drafts never send messages.
- Campaign recommendations use recent observed performance, with prior publication history as a tie-breaker. Sent and Received count only explicit dated events, once per member. Neither is inferred from a post. Responses and acceptances include later stages. Declines count as responses. The member detail keeps the history. Verified post URLs count once per campaign. Manual published status can count without views. Numbers are current cumulative observations, not incremental impressions or causal lift. UTM links require conversion-side integration.
- Advisor reports are computed per creator/month. AI drafts are optional. Log the recommendation when actually shared. Monthly impact uses the month of the intervention. Compare equal 28-day windows on the same account, network and format with at least three measurements each. Control medians use at least three peers in the market within half to twice the baseline, without logged activity around the intervention. Adjusted change is the difference in percentage points. YouTube subscribers use a baseline up to seven days before and a reading 28–35 days afterwards. Reactivation needs a logged intervention, prior observed post, observed gap and new post within 28 days. Missing coverage, different post ages and selection bias can distort comparisons. These are associations.
- The embedded feed covers up to three recent monthly files for ES and EN. Other markets require imports or discovery. Scouting flags keyword hits, crossover clues, scale and engagement. Human verification is required for public identity, geography, first-ever chess activity and suitability. Recent unassigned accounts and leads in the market export help plan capacity.
- The encrypted log is read in pages and projected in memory. Load-test realistic volumes before broad rollout. Plan a retention and compaction procedure for long-lived markets. This version does not automatically purge records. The monthly export and on-screen briefings are management aids, not an audit of attributable revenue.

To reproduce the historical keyword exercise, run `node partnerships/team/replay.mjs` from the repository root against the November and December 2026 capture files. This is a retrospective search, not evidence that any creator was contracted.
