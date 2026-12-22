# Agent Passport v1: Devpost Submission Pack

Copy-paste each section directly into the Open Agentic Web Challenge Devpost submission form.

---

## Basic Fields

- **Project Name:** `Agent Passport`
- **Tagline (125 chars, limit 200):** `Static Open Agentic Web site to inspect public agent manifests, review factual policy flags, and save scoped local receipts.`
- **Built With:** `javascript`, `html5`, `css3`, `open-agentic-web`, `nsdeploy`, `hocon`, `web-crypto-api`, `vercel`

## Try It Out Links

- **Live Web App (Production):** `https://agent-passport-ruby.vercel.app`
- **Open Agentic Web Network URL:** `https://agent-passport-ruby.vercel.app/agent_passport`
- **Self-Inspect Deep Link:** `https://agent-passport-ruby.vercel.app/?manifest=https://agent-passport-ruby.vercel.app/agent-manifest.json`
- **Live Cross-Origin Deep Link (Shutdown Clerk):** `https://agent-passport-ruby.vercel.app/?manifest=https://shutdown-clerk.pages.dev/`
- **Public GitHub Repository:** `https://github.com/kaianuar/agent-passport`
- **Community Directory PR:** `https://github.com/cognizant-ai-labs/agentic-web/pull/324`

---

## Story Sections

### Inspiration
The Open Agentic Web lets any static website publish a public `agent-manifest.json` and portable agent network that runs directly in a visitor's browser. Before letting a site's agents act, a visitor or developer needs a fast way to check what that network actually declares: which front agent runs, whether peer policy is open or closed, which actions look state-changing, whether it runs statically or on a host, and whether a public MCP facade is exposed.

Most people will not read raw JSON and `.network.json` files by hand before clicking. We wanted a lightweight, zero-server tool that makes those public declarations readable in seconds and lets visitors keep a local record of what they reviewed, without pretending to be a certificate authority or security scanner.

### What it does
**Agent Passport** is a one-page static Open Agentic Web (MVP Profile 0.3) site with three parts:

1. **Manifest Inspector:** Paste a public site base URL, `<site-base>/<network-name>`, or `agent-manifest.json` URL. It fetches public metadata with `credentials: "omit"`, resolves relative `hocon` network paths, computes a deterministic SHA-256 fingerprint over canonicalized JSON, and displays eight normalized fields (Brand, Networks, Front Agent, Peer Policy, Allowed-Peer Count, Declared Actions, Deployment Mode, Agent MCP Availability) alongside five neutral flags (`open_peer_policy`, `no_allowed_peers`, `state_changing_actions`, `non_static_deployment`, `mcp_facade_available`) and an expandable network graph. Three bundled samples (`Tidewhistle Guesthouse`, `Agent Passport (Self)`, `Open-Policy Demo`) and a Paste/Drop JSON drawer handle offline use or target sites without CORS headers.
2. **In-Browser BYOK Assistant:** Agent Passport is itself a conforming two-agent Open Agentic Web site (`passport_assistant` + `risk_explainer`). Visitors can ask plain-language questions about the loaded manifest, flags, or saved receipts using their own API key in the browser. Read tools (`get_site_state`, `inspect_manifest`, `check_receipt`) run directly; the write tool (`issue_receipt`) is marked `irreversible` and requires explicit browser confirmation.
3. **Scoped Local Receipts & Drift Check:** Visitors can save a local receipt in `localStorage` bound to the exact inspected `state_version` and `manifest_sha256`, export it as JSON, and automatically detect drift if a manifest's hash, actions, peer policy, allowed peers, or deployment mode change later.

**Explicit v1 non-goals:** Agent Passport does not issue cryptographic signatures, grant permissions on other websites, call external partner agent networks (`peer_policy.mode: "closed"`, `allowed_peers: []`), run a backend server, collect personal data, or produce a binary "safe/unsafe" verdict.

### How we built it
- **Zero-dependency core (`passport-core.js`):** A pure, zero-DOM ES module implementing Spec 3.2 URL resolution, exact `networks[].name` fail-closed matching, canonical recursive key-sorted JSON serialization, browser-native `crypto.subtle` SHA-256 hashing (with a pure-JS FIPS 180-4 fallback for non-HTTPS local testing), neutral flag evaluation, and `compareReceiptDrift()`.
- **Self-conforming 2-agent network (`agent_passport.hocon`):** Compiled with `build_network.mjs` into `agent_passport.network.json`, `.well-known/nsdeploy*.json`, and `bridge/action-bridge.html`. `passport_assistant` handles tool calls and grounding; `risk_explainer` translates manifest flags and spec concepts into plain language.
- **Fail-closed action boundary (`site-actions.js` & `site.js`):** Exposes `get_site_state`, `inspect_manifest`, `check_receipt`, and `issue_receipt` to the unmodified `runtime/` browser engine. Every `issue_receipt` call checks `expected_state_version` and `expected_manifest_sha256` before opening a single browser-owned confirmation dialog, refusing stale calls before any modal appears.
- **Static hosting & headers (`vercel.json`):** Deployed as a static site on Vercel with `Access-Control-Allow-Origin: *` on public Open Agentic Web endpoints and a strict CSP (`frame-ancestors 'self'`) scoped only to `/` and `/index.html` so `/bridge/action-bridge.html` remains frameable per spec.

### Challenges we ran into
- **Schema variations across manifests:** Real manifests can express `peer_policy` as either an object (`{ mode, deny_origins, note }`) or a string, and `actions.agentTools` lists action names without declaring read vs write effects. We normalized both shapes and refined the state-changing name heuristic to exclude read prefixes like `look_up_*`, `get_*`, and `check_*` so read actions do not trigger false flags.
- **Preventing double confirmation modals:** Both the manual page button and the assistant `website_issue_receipt` tool needed human confirmation without popping two dialogs in a row. We split manual confirmation (`requestIssueReceipt`) from the runtime's single-dialog flow (`checkIssueReceipt` pre-check followed by `commitReceiptFromAction`).
- **CORS limits on third-party sites:** Browser fetches cannot read remote manifests if a host omits `Access-Control-Allow-Origin: *`. Adding bundled samples, live self-inspection, a Paste/Drop JSON drawer, and `?manifest=<url>` deep links keeps the inspector usable in every case.

### Accomplishments that we're proud of
- Passed `build_network.mjs --check`, `check_partner.mjs`, and 7 automated unit/integration test suites with zero errors and zero external CDN dependencies.
- Built a genuinely reusable community building block: any Open Agentic Web publisher can link to `https://agent-passport-ruby.vercel.app/?manifest=<their-url>` or import `passport-core.js` directly.
- Kept the entire app honest to its scope: static HTML/CSS/JS, zero server, clear non-goals, and human-confirmed local receipts with real SHA-256 drift detection.

### What we learned
- Designing around the browser's trust boundary (public reads with `credentials: "omit"`, monotonic `state_version`, fail-closed pre-checks, and human-owned irreversible dialogs) makes agent behavior easy to verify without a backend.
- Separating deterministic parsing/hashing (`passport-core.js`) from UI state (`app.js`) and agent wiring (`site-actions.js`, `site.js`) makes an agentified site straightforward to test in Node and audit by hand.

### What's next
- Submit Agent Passport to the community `docs/agentic_websites.md` directory.
- Add side-by-side manifest diff view when a saved receipt reports drift.
- Publish a lightweight badge snippet for site authors who want a one-click "Inspect Manifest" link on their own Open Agentic Web pages.

---

## Final Pre-Submit Checklist

- [x] **GitHub repo public:** Pushed `/Users/kaianuar/projects/hackathons/agent-passport` to `https://github.com/kaianuar/agent-passport` (verified 2026-12-22).
- [x] **Vercel public access:** Confirmed Deployment Protection is OFF on `agent-passport-ruby.vercel.app` (all 6 partner endpoints returned HTTP 200 with `Access-Control-Allow-Origin: *`, verified 2026-12-12).
- [x] **Live validator pass:** `node ./spec/agentify-website/scripts/check_partner.mjs https://agent-passport-ruby.vercel.app/agent_passport` passed with 0 errors (verified 2026-12-12).
- [ ] **Demo video recorded (<2:00):** Record voiced screen capture following `DEMO_SCRIPT.md`, upload to YouTube or Vimeo (public or unlisted), and paste the link into Devpost.
- [ ] **Screenshots & thumbnail:** `screenshots/01-summary-and-flags.png` and `og-card.png` thumbnail are ready; capture 2 interactive screenshots during demo recording (confirmation dialog paused on `issue_receipt`, and `Verified match` receipt + Export JSON) and upload to Devpost.
- [ ] **Human review & submit:** Review all Devpost fields, rules checkboxes, and click Submit before **11 Jan 2027 16:00 UTC (12 Jan 2027 12:00 a.m. MYT)**.
