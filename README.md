# Agent Passport (v1)

A static, zero-server [Open Agentic Web](https://github.com/cognizant-ai-lab/nsdeploy) (MVP Profile 0.3) site for inspecting public agent network manifests before letting them act, asking an in-browser assistant about their declared capabilities and policy flags, and recording a scoped, version-checked local receipt in browser storage.

Built for the **Open Agentic Web Challenge**.

- **Live Production URL:** `https://agent-passport-ruby.vercel.app`
- **Agent Network URL:** `https://agent-passport-ruby.vercel.app/agent_passport`
- **Self-Inspect Deep Link:** `https://agent-passport-ruby.vercel.app/?manifest=https://agent-passport-ruby.vercel.app/agent-manifest.json`

## Visitor Flow

1. **Load a manifest:** Paste a public site base URL, `<site-base>/<network-name>`, or direct `agent-manifest.json` URL. You can also load one of three bundled samples (`Tidewhistle Guesthouse`, `Agent Passport (Self)`, `Open-Policy Demo`) or paste/drop manifest and network JSON directly if a target site does not send CORS headers.
2. **Review the summary and neutral flags:** Inspect eight normalized fields, the deterministic SHA-256 manifest/network fingerprint, five neutral capability/policy flags, and the expandable network graph.
3. **Ask the assistant:** Use the in-browser BYOK assistant (`passport_assistant` + `risk_explainer`) to explain flags, compare against any saved local receipt, or check for manifest drift.
4. **Issue a scoped local receipt:** Record a local, human-confirmed receipt tied to the exact inspected `state_version` and `manifest_sha256`. Export the receipt as JSON at any time.

## What Agent Passport Inspects

### 8 Normalized Summary Fields
1. **Brand** (`brand`)
2. **Networks** (`networks[]`, with selector for multi-network manifests)
3. **Front Agent** (`networks[].front_man`, cross-checked against `.network.json` `tools[].name`)
4. **Peer Policy** (`peer_policy`, normalized across object and string forms)
5. **Allowed-Peer Count** (`allowed_peers[]` count and origin list)
6. **Declared Actions** (`actions.agentTools[]` names only; remote `actions.module` scripts are never executed)
7. **Deployment Mode** (`deployment.mode` and static/BYOK booleans)
8. **Agent MCP Availability** (`agent_mcp.available`, cross-checked against `deployment.public_mcp_facade` and optional sibling `agent-mcp.json`)

### 5 Neutral Flags
Flags report observable manifest facts only. Agent Passport never issues a binary "safe" or "unsafe" security verdict.
1. `open_peer_policy`: `peer_policy.mode === "open"`, `"open"` string, or wildcard `"*"` in `allowed_peers`.
2. `no_allowed_peers`: `allowed_peers` is empty.
3. `state_changing_actions`: One or more names in `actions.agentTools` match state-changing patterns (read prefixes such as `get_*`, `check_*`, `look_up_*` are excluded).
4. `non_static_deployment`: `deployment.mode` is not `"static"`.
5. `mcp_facade_available`: `agent_mcp.available` or `deployment.public_mcp_facade` is `true`.

### 4 Assistant Site Tools (`site-actions.js`)
- `get_site_state` (`read`): Returns current `state_version`, inspected manifest summary, flags, fingerprint, and local receipt status.
- `inspect_manifest` (`read`): Fetches a public URL (with `credentials: "omit"`) or loads a bundled sample (`tidewhistle_guesthouse`, `self`, `open_policy_demo`).
- `check_receipt` (`read`): Checks local storage for a matching receipt and reports `valid_match`, `drifted` (with exact field diffs), or `expired`.
- `issue_receipt` (`irreversible`): Requires exact `expected_state_version` and `expected_manifest_sha256` match, fails closed on stale state, and commits only after explicit browser confirmation.

## Strict Non-Goals (v1)
- No cryptographic signatures or PKI trust assertions.
- No remote access grants or permission enforcement on other sites.
- No outbound partner agent calls (`peer_policy.mode: "closed"`, `allowed_peers: []`).
- No accounts, payments, analytics, or personal data collection.
- No backend server or publisher-funded LLM proxy.
- No "safe/unsafe" security verdict.

## Open Agentic Web Self-Conformance

Agent Passport is itself a conforming static Open Agentic Web site:
- **Two-agent network (`agent_passport.hocon` -> `agent_passport.network.json`):**
  - `passport_assistant` (front agent): Runs the four `website_*` tools, enforces strict tool-output grounding, and verifies current `state_version` + `manifest_sha256` before requesting `website_issue_receipt`.
  - `risk_explainer` (internal specialist): Explains manifest flags and Open Agentic Web concepts in plain English without making security verdicts.
- **Static BYOK runtime:** Ships the unmodified `runtime/` browser engine (`deployment.mode: "static"`, `direct_byok: true`, `browser_mock: false`, `public_mcp_facade: false`). Visitors supply their own API key (Otari, OpenRouter, Google AI Studio, OpenAI, Anthropic, or local Ollama) stored only in their browser.
- **Headers (`vercel.json`):** Serves `Access-Control-Allow-Origin: *` on public agent files (`/agent-manifest.json`, `/agent_passport.network.json`, `/agent-mcp.json`, `/links.json`, `/bridge/*`, `/runtime/*`, `/.well-known/*`, `/samples/*`, `/passport-core.js`) and applies a strict CSP with `frame-ancestors 'self'` only on `/` and `/index.html` (never on `/bridge/action-bridge.html`).

### Local Build & Validation

```bash
# 1. Compile agent_passport.hocon and generate .well-known / bridge files
node ./spec/agentify-website/scripts/build_network.mjs .

# 2. Verify generated artifacts match source files
node ./spec/agentify-website/scripts/build_network.mjs . --check

# 3. Serve locally with CORS headers
node ./spec/agentify-website/scripts/serve_site.mjs . 8080

# 4. Validate live partner discovery endpoints in another terminal
node ./spec/agentify-website/scripts/check_partner.mjs http://127.0.0.1:8080/agent_passport
```

## Reuse for Community Builders

### Deep-Link Inspector URL
Link directly to an inspection of any public Open Agentic Web site:

```text
https://<your-agent-passport-host>/?manifest=https://example.com/agent-manifest.json
```

Optional `&network=<network_name>` selects a specific network inside multi-network manifests.

### Standalone ES Module (`passport-core.js`)
`passport-core.js` has zero DOM dependencies and zero external dependencies. Import it in browser apps or Node.js tooling:

- **Canonical hashing:** `canonicalizeValue`, `canonicalStringify`, `sha256Hex`, `fingerprintJson`, `shortenFingerprint`
- **URL resolution & live fetch:** `parseTargetUrl`, `inspectManifestUrl`
- **Normalization & analysis:** `normalizePeerPolicy`, `isStateChangingActionName`, `parseNetworkGraph`, `normalizeManifest`, `evaluateManifestFlags`, `inspectManifestData`
- **Receipts & drift detection:** `buildReceiptRecord`, `compareReceiptDrift`

## License

- **Agent Passport** (`index.html`, `styles.css`, `assistant.css`, `app.js`, `passport-core.js`, `site.js`, `site-actions.js`, `agent_passport.hocon`, `agent-manifest.json`, `samples/`): **MIT License**.
- **Vendored Browser Runtime (`runtime/`):** Upstream [cognizant-ai-lab/nsdeploy](https://github.com/cognizant-ai-lab/nsdeploy) browser runtime, licensed under **Apache License 2.0** (see `runtime/LICENSE.txt` and `runtime/README.md`).
