# Agent Passport v1 - Architecture & Execution Blueprint

**Challenge:** The Open Agentic Web Challenge (`cognizant-agenticweb.devpost.com`)
**Spec Target:** Minimum Viable Specification for a Worldwide Agentic Web (MVP Profile 0.3, 18 Nov 2026)
**Deadline:** 11 Jan 2027, 16:00 UTC (12 Jan 2027, 00:00 MYT)
**Workspace:** `/Users/kaianuar/projects/hackathons/agent-passport/`
**Owner:** Hackie (reporting to Khairull Anuar Jamlus / Lead Orchestrator)

---

## 1. Product Goal & Non-Goals

### Goal
A one-page, zero-server, static Open Agentic Web site where a visitor inspects a public agent network manifest before letting it act, asks an in-browser assistant about the manifest's capabilities and risk flags, and records a scoped, version-checked local receipt in browser storage.

### Visitor Flow
1. **Load:** Paste a public agent network URL (or manifest/site URL), click a built-in sample (Tidewhistle Guesthouse, Self-Inspect, or High-Flag Demo), drop/paste JSON if CORS is missing, or arrive via `?manifest=<url>`.
2. **Inspect:** View the normalized manifest summary, SHA-256 fingerprint, network graph metadata, and neutral risk/capability flags.
3. **Ask:** Chat with the built-in browser assistant (BYOK via Otari, OpenRouter, or any CORS-enabled OpenAI-compatible router) using read tools (`get_site_state`, `inspect_manifest`, `check_receipt`).
4. **Record:** Issue a scoped, version-checked local receipt via `issue_receipt` (irreversible, browser-confirmed), check for manifest drift later via `check_receipt`, and optionally export the receipt as JSON.

### Strict Non-Goals (v1)
- No cryptographic signatures or PKI/identity verification.
- No remote access grants or permission enforcement on other sites.
- No outbound partner agent calls in v1 (`peer_policy.mode: "closed"`, `allowed_peers: []`).
- No payments, accounts, or personal data collection.
- No backend server, database, or publisher-funded LLM proxy.
- No binary "safe / unsafe" security verdict (flags are factual observations, not trust guarantees, per Spec Section 5).

---

## 2. Exact Spec-to-UI Field Mapping

Based on `worldwide_agentic_web_mvp_spec.md` (MVP Profile 0.3), `README.md`, and the official reference files (`sample_guesthouse/agent-manifest.json`, `agent-mcp.json`, `tidewhistle_guesthouse.network.json`).

### 2.1 URL Resolution Rules (Spec Section 3.2 #1, #5, #6)
Visitors may paste any of three URL forms. The parser handles all three deterministically with `fetch(url, { credentials: "omit" })` (per Spec Section 3.4: public artifact requests MUST NOT include caller credentials):

| Input Pattern | Resolution Strategy | Spec Requirement |
| --- | --- | --- |
| `https://site.example/sub/my_net` (network URL) | Site base = `https://site.example/sub/`, target network = `my_net`. Fetch `<site-base>/agent-manifest.json`. Match `networks[]` where `entry.name === "my_net"` exactly. | Spec 3.2 #5: If no exact match exists, **fail closed**; do not silently pick another network. (Fallback to `<input>/agent-manifest.json` only if `<site-base>/agent-manifest.json` returns 404.) |
| `https://site.example/sub/agent-manifest.json` | Fetch directly. Site base = parent directory. If `networks.length > 1`, default to `networks[0]` and expose a network selector dropdown. | Spec 3.2 #1, 3.3 |
| `https://site.example/` or `https://site.example/sub/` | Append `agent-manifest.json` to base URL. | Spec 3.3 |
| Network definition (`hocon`) | Resolve `new URL(selectedNetwork.hocon, manifestUrl)`. Handles both relative paths (`./tidewhistle_guesthouse.network.json`) and absolute HTTP(S) URLs. | Spec 3.2 #6: Follow normal fetch redirects; record if final URL origin differs from manifest origin. |
| Optional MCP facade (`agent-mcp.json`) | If `manifest.agent_mcp` is absent, optionally probe `new URL("./agent-mcp.json", manifestUrl)`. If both exist, note any discrepancy. | Reference convention |

### 2.2 Summary Fields Mapping

| UI Summary Field | Exact JSON Path(s) | Fallback / Normalization & Spec Edge Cases |
| --- | --- | --- |
| **Brand** | `agent-manifest.json` -> `brand` | Fallback to `networks[i].name` or hostname if `brand` is omitted (optional per Spec 3.3). |
| **Networks** | `agent-manifest.json` -> `networks[]` (`name`, `description`, `hocon`, `tags`) | Multi-network manifests are valid (Spec 1.2, 3.3). Show total count + selectable list; highlight exact matched network when resolved from a network URL. |
| **Front Agent** | `agent-manifest.json` -> `networks[i].front_man` | Cross-check that `front_man` exists in `*.network.json` -> `tools[].name` (Spec 3.1 Parse & Validate). Flag mismatch if missing. |
| **Peer Policy** | `agent-manifest.json` -> `peer_policy.mode` (object) OR `peer_policy` (string) | **Gotcha:** `sample_guesthouse/agent-manifest.json` uses `{ "mode": "closed", "deny_origins": [], "note": "..." }`, while `README.md` prose mentions `peer_policy` as `"open"`. Normalize both shapes; also surface `deny_origins` count and `note`. |
| **Allowed-Peer Count** | `agent-manifest.json` -> `allowed_peers.length` | Default `0` if omitted or not an array. Display exact origins list on expand; note loopback HTTP origins (e.g. `http://localhost:8081`, `http://[::1]:8083`) vs HTTPS origins. |
| **Declared Actions** | `agent-manifest.json` -> `actions.agentTools[]` | **Gotcha:** Manifest lists **action name strings only** (e.g. `place_booking`, `cancel_booking`), NOT effect objects. Effects (`read`/`write`/`irreversible`) live in executable `actions.module` (`./site-actions.js`), which a static inspector MUST NOT execute. Also display `actions.bridge` presence if set. |
| **Network Graph & External Tools** *(detail drawer)* | `*.network.json` -> `tools[]` (internal agents) and `tools[].tools[]` (agent refs, peer URLs, MCP `{ url, tools }`) | **Gotcha:** Top-level `tools[]` in `.network.json` are **agents**, not site actions. Classify each agent's `tools[]` entries into: (1) internal agent refs, (2) peer-network URLs (`http(s)://...`), and (3) external MCP descriptors (`{ url, tools }`). Also check `max_steps`, `llm_config.model_name`, `link_labels`, `commondefs`, and optional `coded_tools` (and SRI digest presence). |
| **Deployment Mode** | `agent-manifest.json` -> `deployment.mode` (fallback `deployment_mode`) | Sample uses nested `deployment.mode: "static"`. Also display booleans: `self_contained_runtime`, `direct_byok`, `direct_mcp_requires_cors`, `public_mcp_facade`. |
| **Agent MCP Availability** | `agent-manifest.json` -> `agent_mcp.available` (and `deployment.public_mcp_facade`, `agent-mcp.json` -> `available`) | Show `available` boolean, `agent_mcp.protocol` (e.g. `nsdeploy-agent-mcp/v1`), and `agent_mcp.reason`. Separately list any external MCP servers referenced inside `.network.json` `tools[].tools[]`. |

### 2.3 Risk & Capability Flags Mapping

All flags are strictly factual observations, never a "safe/unsafe" verdict.

| Flag ID | Label | Exact Trigger Condition | Context / Nuance Shown to Visitor |
| --- | --- | --- | --- |
| `open_peer_policy` | **Open peer policy** | Normalized `peer_policy` mode === `"open"` OR `allowed_peers` includes `"*"` | Site does not restrict outbound peer origins in manifest; runtime still requires per-contact user consent (Spec 3.2 #4). |
| `no_allowed_peers` | **No allowed peers** | `!Array.isArray(allowed_peers) || allowed_peers.length === 0` | Nuanced copy: if `peer_policy` is `"closed"`, this means outbound peer calls are completely disabled (isolated); if `"open"`, any peer origin may be contacted on consent. |
| `state_changing_actions` | **State-changing action names** | Any name in `actions.agentTools[]` matches state-changing verb heuristic (`/^(place|book|cancel|delete|remove|create|update|set|fill|add|submit|issue|pay|order|send|write|post|patch|checkout|confirm|revoke|transfer)_|\b(book|cancel|delete|order|pay|submit|issue|write)\b/i`) | Explicitly labeled as a **name heuristic**: manifest does not declare `read`/`write`/`irreversible` effects; confirmation is enforced by the target site's own runtime (`site-actions.js`). |
| `non_static_deployment` | **Non-static deployment** | Normalized `deployment.mode` is present and !== `"static"`, OR `deployment.mode` is missing/unknown | Non-static sites may involve server-side hosts, proxies, or dynamic state beyond a static browser bundle. |
| `mcp_facade_available` | **MCP facade available** | `agent_mcp.available === true` OR `deployment.public_mcp_facade === true` OR fetched `agent-mcp.json` has `available === true` | Indicates a hosted/public MCP endpoint is exposed in addition to browser execution; third-party MCP calls require separate user approval and credentials (Spec 5). |

**Optional Secondary Spec Notices (shown as muted info badges, not core flags):**
- `front_man_missing`: `networks[i].front_man` not found in `.network.json` `tools[].name`.
- `coded_tools_present`: Manifest declares optional coded-tool bundle (note whether SRI digest is provided, per Spec 5).
- `external_mcp_tools`: `.network.json` references one or more external MCP server URLs.
- `loopback_peers`: `allowed_peers` contains `localhost`, `127.0.0.1`, or `[::1]` HTTP URLs (dev-only peers).

---

## 3. Self-Conformance Architecture

Agent Passport itself must be a **100% conforming Open Agentic Web site** that passes both `build_network.mjs --check` and `check_partner.mjs`, and can inspect its own `agent-manifest.json`.

### 3.1 Public Files Served by Agent Passport
1. **`index.html`, `styles.css`, `app.js`**
   - One-page static inspector UI + embedded assistant section + BYOK settings panel + browser-owned confirmation dialog.
   - Single source of truth on `window.AgentPassportApp` (`App.page`) so page buttons and assistant tools invoke the exact same deterministic state methods.
2. **`passport-core.js`**
   - Pure, zero-dependency ES module (also reusable by external sites) implementing URL resolution, manifest/network parsing, flag evaluation, canonical JSON serialization, and native `crypto.subtle` SHA-256 fingerprinting.
3. **`agent-manifest.json`**
   - `brand`: `"Agent Passport"`
   - `networks`: single network `agent_passport`, `front_man: "passport_assistant"`, `hocon: "./agent_passport.network.json"`
   - `llm_router`: `{ "base_url": "https://api.otari.ai/api/v1", "mock": false, "byok_router": "https://api.otari.ai/api/v1" }`
   - `allowed_peers`: `[]`
   - `peer_policy`: `{ "mode": "closed", "deny_origins": [], "note": "Agent Passport inspects public manifests via browser fetch and does not call partner agent networks in v1." }`
   - `agent_mcp`: `{ "protocol": "nsdeploy-agent-mcp/v1", "network": "agent_passport", "front_man": "passport_assistant", "available": false, "reason": "Static browser-only bundle; no server-side MCP facade." }`
   - `deployment`: `{ "mode": "static", "self_contained_runtime": true, "browser_mock": false, "direct_byok": true, "direct_mcp_requires_cors": true, "public_mcp_facade": false }`
   - `actions`: `{ "version": 1, "module": "./site-actions.js", "bridge": "./bridge/action-bridge.html", "agentTools": ["get_site_state", "inspect_manifest", "check_receipt", "issue_receipt"] }`
4. **`agent_passport.hocon` -> `agent_passport.network.json`**
   - **Recommended Spec Win (Spec Section 6 Check #1 & #3):** Use a clean **two-agent portable HOCON/JSON network**:
     - `passport_assistant` (front agent): Handles visitor questions, calls `website_*` tools (`website_get_site_state`, `website_inspect_manifest`, `website_check_receipt`, `website_issue_receipt`), enforces strict grounding ("facts come only from tool results; never issue a security verdict").
     - `risk_explainer` (internal agent): Called by `passport_assistant` to translate raw manifest flags and Open Agentic Web spec concepts (e.g., `peer_policy`, `actions.agentTools`, `sly_data`, CORS boundaries) into plain-language guidance for non-expert visitors.
   - Having two agents satisfies Spec Section 6 bullet 1 (*"Publish a two-agent HOCON network and a manifest from an ordinary HTTPS web host"*) and bullet 3 (*"Call an internal agent and at least one grounded capability through MCP or a registered local site action"*) directly!
5. **`agent-mcp.json`**
   - Static declaration matching `manifest.agent_mcp` (`available: false`).
6. **`links.json`**
   - Valid empty peer-network link map: `{ "version": 1, "networks": {} }`.
7. **`site-actions.js`**
   - Registers the 4 local site actions with exact JSON Schemas and effects:
     - `get_site_state` (`effect: "read"`): Returns current page state: `state_version` (monotonic integer), active inspected target (summary, flags, `manifest_sha256`, `network_sha256`, fetch status), list of built-in samples, and count/summary of locally stored receipts.
     - `inspect_manifest` (`effect: "read"`): Accepts `{ target: string }` (a public URL or built-in sample key: `"tidewhistle_guesthouse"`, `"self"`, `"open_policy_demo"`). Runs `passport-core.js`, updates the visible page UI, increments `state_version`, and returns the structured summary, flags, and SHA-256 fingerprint.
     - `check_receipt` (`effect: "read"`): Accepts `{ target_url?: string, network_name?: string }` (defaults to currently inspected target). Checks `localStorage` for a matching receipt, compares stored `manifest_sha256` against the live inspected `manifest_sha256`, and returns `{ status: "none" | "valid_match" | "drifted" | "expired", receipt, drift_details }`.
     - `issue_receipt` (`effect: "irreversible"`): Accepts `{ expected_state_version: integer, expected_manifest_sha256: string, scope_note: string, ttl_days?: integer }`.
       - **Version & fingerprint guard:** If `expected_state_version` or `expected_manifest_sha256` does not match the current inspected manifest, fails closed (`{ ok: false, reason: "Manifest state changed; re-read state before issuing receipt." }`).
       - **User-owned write (Spec Section 5):** Because `effect` is `"irreversible"`, the browser runtime pauses execution and opens Agent Passport's confirmation dialog displaying the exact target URL, network name, SHA-256 fingerprint, observed flags, and scope note. Only on explicit user click does it persist to `localStorage` and return the saved receipt object.
8. **`runtime/`**
   - Unchanged copy of the official reference browser runtime from `skills/agentify-website/runtime/` (handles OpenAI-compatible BYOK routers, Otari/OpenRouter connect flows, tool schema validation, `website_*` tool binding, and irreversible action confirmation).
9. **`site.js`**
   - Boots `runtime/`, wires the assistant UI and BYOK settings panel, and renders the confirmation modal for `issue_receipt`.
10. **`bridge/action-bridge.html` & `bridge/bridge-actions.js`**
    - Generated by `build_network.mjs` so `check_partner.mjs` succeeds cleanly. Never expose `issue_receipt` to cross-origin callers (and never share any write with `"*"`).
11. **`.well-known/nsdeploy/`**
    - Optional discovery metadata generated by `build_network.mjs`.
12. **Static Hosting Headers (`vercel.json` or `_headers`)**
    - `Access-Control-Allow-Origin: *` on `agent-manifest.json`, `*.network.json`, `agent-mcp.json`, `links.json`, and `.well-known/nsdeploy/*`.
    - Restrictive Content Security Policy (Spec Section 4 Threat boundary) minimizing third-party scripts to protect BYOK keys in origin-scoped `localStorage`.

---

## 4. High-Leverage v1 Refinements (Zero-Server, All Non-Goals Intact)

### 4.1 Four-Tier Browser CORS Handling
1. **Direct Public URL Fetch:** Fetches `<site-base>/agent-manifest.json` + resolved `hocon` `.network.json` with `credentials: "omit"`.
2. **Built-In Zero-CORS Samples (3 one-click buttons):**
   - `Tidewhistle Guesthouse` (official reference manifest + network JSON bundled locally in `./samples/`).
   - `Agent Passport (Self)` (live fetch of `./agent-manifest.json` + `./agent_passport.network.json`).
   - `Open-Policy Demo` (illustrative sample with `peer_policy: { mode: "open" }`, empty `allowed_peers`, `deployment.mode: "hosted"`, `agent_mcp.available: true`, and write-named actions, letting visitors/judges see all 5 flags immediately).
3. **Paste / Drop JSON Fallback:** When a remote host fails CORS (TypeError / opaque network error), display an inline banner explaining Spec Section 3.4 (`Access-Control-Allow-Origin: *` required for cross-origin agent files) with a collapsible Paste/Drop JSON drawer for `agent-manifest.json` (and optional `.network.json`).
4. **Deep Link (`?manifest=<url>&network=<name>`):** Auto-loads and inspects the target URL on page load so Agent Passport works as a shareable inspector link.

### 4.2 Native `crypto.subtle` SHA-256 Fingerprinting, Drift Detection & Receipt Export
- **Canonical Digest:** Sort object keys recursively, serialize to UTF-8 JSON, hash with `crypto.subtle.digest("SHA-256", bytes)` -> `sha256:<64-hex>` (display truncated `sha256:9a4f...c21b` with copy button).
- **Receipt Schema (stored locally in `localStorage` under `agent_passport_receipts_v1`):**
  ```json
  {
    "schema_version": 1,
    "kind": "local_inspection_receipt",
    "disclaimer": "Local browser record only. Not a cryptographic signature, security verdict, or remote access grant.",
    "receipt_id": "rcpt_<timestamp>_<random>",
    "issued_at": "2027-01-05T10:15:00.000Z",
    "expires_at": "2027-01-12T10:15:00.000Z",
    "target_url": "https://example.org/tidewhistle_guesthouse",
    "manifest_url": "https://example.org/agent-manifest.json",
    "network_name": "tidewhistle_guesthouse",
    "front_man": "tidewhistle_assistant",
    "manifest_sha256": "sha256:...",
    "network_sha256": "sha256:...",
    "observed_flags": ["state_changing_actions"],
    "scope_note": "Read-only room availability checks only; no bookings."
  }
  ```
- **Drift Detection in `check_receipt`:** When re-inspecting a site that already has a local receipt, compare stored vs. live `manifest_sha256` (and `network_sha256`) and surface a clear **Manifest Drifted** diff (e.g., new actions added, `peer_policy` changed from `closed` to `open`), directly aligning with Spec Section 7 (*"re-consent when published artifacts change"*).
- **Export Receipt JSON:** One-click download (`agent-passport-receipt-<network>.json`) plus a "Clear local receipts" control.

### 4.3 Reusable Community Building Block (Potential Impact Rubric)
- **Deep Link:** `https://<deployed-host>/?manifest=<encoded-url>` for linking from `docs/agentic_websites.md`, READMEs, or directories.
- **Embeddable Badge Snippet:** Copyable HTML snippet ("Inspect with Agent Passport") in the footer/modal that links any site's manifest directly into Agent Passport.
- **Standalone `passport-core.js`:** Cleanly documented ES module with zero DOM dependencies so other Open Agentic Web builders can import `inspectManifestUrl()` or `evaluateManifestFlags()` in their own tools or CI checks.

---

## 5. Clean Repository Structure

```text
/Users/kaianuar/projects/hackathons/agent-passport/
├── PLAN.md                          # This blueprint
├── README.md                        # Setup, architecture, spec conformance & reuse guide
├── SUBMISSION.md                    # Devpost submission pack + demo script
├── vercel.json                      # CORS headers for public agent files + strict CSP
├── index.html                       # One-page static inspector + assistant + confirm modal
├── styles.css                       # Clean, mobile-friendly, high-contrast UI
├── passport-core.js                 # Pure ES module: URL resolver, parser, flags, SHA-256
├── app.js                           # UI controller + App.page state & localStorage receipts
├── site-actions.js                  # Registered site actions (3 reads + 1 irreversible write)
├── site.js                          # Runtime bootstrap, BYOK wiring, confirm dialog bridge
├── agent-manifest.json              # Public Open Agentic Web manifest
├── agent_passport.hocon             # Canonical 2-agent HOCON source
├── agent_passport.network.json      # Built resolved portable JSON network
├── agent-mcp.json                   # Static MCP facade declaration (available: false)
├── links.json                       # Empty peer-network link map
├── samples/
│   ├── tidewhistle_guesthouse.manifest.json
│   ├── tidewhistle_guesthouse.network.json
│   ├── open_policy_demo.manifest.json
│   └── open_policy_demo.network.json
├── runtime/                         # Unchanged reference browser runtime from agentic-web
├── bridge/
│   ├── action-bridge.html
│   └── bridge-actions.js
├── .well-known/
│   └── nsdeploy/
└── spec/                            # Local read-only reference copies (not deployed)
```

---

## 6. Build Milestones (Dec 7, 2026 -> Jan 11, 2027)

| Milestone | Target Window | Deliverables |
| --- | --- | --- |
| **M1: Core Inspector & Samples** | Dec 8 - Dec 12 | Scaffold repo, build `passport-core.js` (URL resolver, schema normalizer, 5 flags, `crypto.subtle` SHA-256, drift diff), wire `index.html`/`styles.css`/`app.js`, bundle 3 samples + paste/drop CORS fallback + `?manifest=` deep link + Export Receipt JSON. |
| **M2: Open Agentic Web Self-Conformance** | Dec 13 - Dec 19 | Vendor `runtime/`, author 2-agent `agent_passport.hocon` + `agent-manifest.json`, implement `site-actions.js` (version-checked `issue_receipt` + browser confirmation dialog) and `site.js`, build with `build_network.mjs`, verify with `serve_site.mjs` + `check_partner.mjs` + live BYOK chat (Otari / OpenRouter). |
| **M3: Deploy, Hardening & Official Validator** | Dec 20 - Jan 3 | Deploy static site on HTTPS with CORS headers + CSP (`vercel.json`), test live self-inspection and cross-origin inspection of published community sites, run the official challenge validation script once published, open PR to add Agent Passport to `docs/agentic_websites.md`. |
| **M4: Demo Recording & Devpost Submission Pack** | Jan 4 - Jan 9 | Record <2-min voiced demo video, capture screenshots/thumbnail, finalize `README.md` and `SUBMISSION.md`, review rules checklist with Khairull. |
| **M5: Final Review & Submit** | Jan 10 - Jan 11 (before 16:00 UTC) | Final smoke test on live URL, Khairull reviews and clicks Submit on Devpost. |

---

## 7. <2-Minute Voiced Demo Script Outline

- **0:00 - 0:20 | Intro & Problem:** "Before letting an Open Agentic Web site act in your browser, how do you inspect what it declares? Agent Passport is a static, zero-server Open Agentic Web site that inspects public agent manifests and records a scoped local receipt."
- **0:20 - 0:50 | Beat 1 - Safe Read Passes:** Click the Tidewhistle Guesthouse sample (or live URL). Point out the parsed summary (brand, front agent, closed peer policy, 2 allowed peers, 8 declared actions, static mode, MCP facade unavailable) and the SHA-256 manifest fingerprint. Ask the in-browser assistant: *"What does this manifest allow, and do I have a receipt for it?"* Show `website_get_site_state` and `website_check_receipt` executing immediately as safe reads, with the assistant explaining the flags cleanly.
- **0:50 - 1:25 | Beat 2 - Unconfirmed Write Flagged:** Highlight the **State-changing action names** flag (`place_booking`, `cancel_booking`) and briefly toggle the Open-Policy Demo to show open peer policy + non-static + MCP flags. Ask the assistant to issue a scoped receipt for Tidewhistle Guesthouse. Show `website_issue_receipt` pausing at the browser-owned confirmation dialog (showing target URL, SHA-256 fingerprint, flags, and scope note). Click **Cancel** once to demonstrate fail-closed behavior (`cancelled`, nothing saved).
- **1:25 - 1:55 | Beat 3 - Scoped Receipt Issued & Drift Check:** Re-trigger and click **Confirm** on the dialog. Show the local receipt saved with its SHA-256 fingerprint, run `check_receipt` (verified match), click **Export Receipt JSON**, and close on the `?manifest=<url>` deep link and static BYOK architecture.
