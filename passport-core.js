/**
 * Agent Passport Core (passport-core.js)
 * Pure, zero-dependency ES module for inspecting Open Agentic Web manifests
 * (MVP Profile 0.3). No DOM dependencies; works in browsers and Node.js.
 */

export const SPEC_VERSION = "MVP Profile 0.3";

export const READ_ONLY_ACTION_PREFIX =
  /^(get|read|list|search|find|fetch|check|inspect|lookup|look_up|quote|view|show|describe|preview|validate|verify)_/i;

export const STATE_CHANGING_VERB_PATTERN =
  /^(place|book|cancel|delete|del|remove|create|update|set|fill|add|submit|issue|pay|order|send|write|post|patch|put|checkout|confirm|revoke|transfer|edit|modify|clear|reset|publish|approve|decline|charge|refund|reserve|register|unregister|grant|deny|save|store|persist)$/i;

/**
 * Recursively sorts object keys for deterministic canonical JSON serialization.
 */
export function canonicalizeValue(value) {
  if (Array.isArray(value)) {
    return value.map((item) => canonicalizeValue(item));
  }
  if (value !== null && typeof value === "object") {
    const sorted = {};
    for (const key of Object.keys(value).sort()) {
      const nextVal = value[key];
      if (nextVal !== undefined) {
        sorted[key] = canonicalizeValue(nextVal);
      }
    }
    return sorted;
  }
  return value;
}

export function canonicalStringify(value) {
  return JSON.stringify(canonicalizeValue(value));
}

/**
 * Compact pure-JS SHA-256 fallback (FIPS 180-4) used only when Web Crypto
 * crypto.subtle is unavailable (e.g., non-secure HTTP LAN contexts).
 */
function sha256FallbackHex(bytes) {
  const K = new Uint32Array([
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
  ]);

  let h0 = 0x6a09e667;
  let h1 = 0xbb67ae85;
  let h2 = 0x3c6ef372;
  let h3 = 0xa54ff53a;
  let h4 = 0x510e527f;
  let h5 = 0x9b05688c;
  let h6 = 0x1f83d9ab;
  let h7 = 0x5be0cd19;

  const bitLen = bytes.length * 8;
  const paddedLen = Math.ceil((bytes.length + 9) / 64) * 64;
  const padded = new Uint8Array(paddedLen);
  padded.set(bytes);
  padded[bytes.length] = 0x80;
  const view = new DataView(padded.buffer);
  view.setUint32(paddedLen - 8, Math.floor(bitLen / 0x100000000), false);
  view.setUint32(paddedLen - 4, bitLen >>> 0, false);

  const w = new Uint32Array(64);
  const rotr = (n, x) => (x >>> n) | (x << (32 - n));

  for (let offset = 0; offset < paddedLen; offset += 64) {
    for (let i = 0; i < 16; i += 1) {
      w[i] = view.getUint32(offset + i * 4, false);
    }
    for (let i = 16; i < 64; i += 1) {
      const s0 = rotr(7, w[i - 15]) ^ rotr(18, w[i - 15]) ^ (w[i - 15] >>> 3);
      const s1 = rotr(17, w[i - 2]) ^ rotr(19, w[i - 2]) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }

    let a = h0;
    let b = h1;
    let c = h2;
    let d = h3;
    let e = h4;
    let f = h5;
    let g = h6;
    let h = h7;

    for (let i = 0; i < 64; i += 1) {
      const S1 = rotr(6, e) ^ rotr(11, e) ^ rotr(25, e);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + K[i] + w[i]) >>> 0;
      const S0 = rotr(2, a) ^ rotr(13, a) ^ rotr(22, a);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;

      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }

    h0 = (h0 + a) >>> 0;
    h1 = (h1 + b) >>> 0;
    h2 = (h2 + c) >>> 0;
    h3 = (h3 + d) >>> 0;
    h4 = (h4 + e) >>> 0;
    h5 = (h5 + f) >>> 0;
    h6 = (h6 + g) >>> 0;
    h7 = (h7 + h) >>> 0;
  }

  return [h0, h1, h2, h3, h4, h5, h6, h7]
    .map((val) => val.toString(16).padStart(8, "0"))
    .join("");
}

/**
 * Computes a SHA-256 hex digest using native crypto.subtle when available,
 * falling back to pure JS only if crypto.subtle is absent.
 */
export async function sha256Hex(text) {
  const bytes = new TextEncoder().encode(String(text));
  if (globalThis.crypto && globalThis.crypto.subtle && typeof globalThis.crypto.subtle.digest === "function") {
    const hashBuffer = await globalThis.crypto.subtle.digest("SHA-256", bytes);
    return Array.from(new Uint8Array(hashBuffer))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  }
  return sha256FallbackHex(bytes);
}

/**
 * Returns a canonical SHA-256 fingerprint string: "sha256:<64-hex>".
 */
export async function fingerprintJson(value) {
  if (value === null || value === undefined) {
    return null;
  }
  const canonical = canonicalStringify(value);
  const hex = await sha256Hex(canonical);
  return `sha256:${hex}`;
}

/**
 * Formats a "sha256:<64-hex>" digest for compact UI display.
 */
export function shortenFingerprint(digest) {
  if (!digest || typeof digest !== "string") {
    return "n/a";
  }
  if (digest.length <= 24) {
    return digest;
  }
  return `${digest.slice(0, 15)}...${digest.slice(-8)}`;
}

/**
 * Classifies and resolves a user-supplied Open Agentic Web target URL
 * per Spec Section 3.2 #1, #5, #6.
 */
export function parseTargetUrl(rawInput) {
  const trimmed = String(rawInput || "").trim();
  if (!trimmed) {
    throw new Error("Please enter a public HTTP(S) agent network or manifest URL.");
  }

  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error("Invalid URL. Include https:// (or http:// for local development).");
  }

  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new Error(`Unsupported URL protocol "${parsed.protocol}". Use https:// or http://.`);
  }

  // Strip hash; preserve query only if needed for display, use clean pathname for spec resolution.
  const cleanUrl = new URL(parsed.origin + parsed.pathname);
  const pathname = cleanUrl.pathname;

  if (pathname.endsWith("/agent-manifest.json") || pathname === "/agent-manifest.json") {
    const siteBaseUrl = new URL("./", cleanUrl).href;
    return {
      inputKind: "manifest_url",
      normalizedInput: cleanUrl.href,
      siteBaseUrl,
      manifestUrl: cleanUrl.href,
      fallbackManifestUrl: null,
      requestedNetworkName: null
    };
  }

  if (pathname === "/" || pathname.endsWith("/")) {
    const siteBaseUrl = cleanUrl.href;
    return {
      inputKind: "site_base",
      normalizedInput: cleanUrl.href,
      siteBaseUrl,
      manifestUrl: new URL("agent-manifest.json", siteBaseUrl).href,
      fallbackManifestUrl: null,
      requestedNetworkName: null
    };
  }

  // Per Spec 3.2 #1: final path segment is the published network name;
  // preceding path is the site base hosting agent-manifest.json.
  const segments = pathname.split("/").filter(Boolean);
  const lastSegment = decodeURIComponent(segments[segments.length - 1]);
  const parentPath = segments.length > 1 ? `/${segments.slice(0, -1).join("/")}/` : "/";
  const siteBaseUrl = `${cleanUrl.origin}${parentPath}`;
  const manifestUrl = new URL("agent-manifest.json", siteBaseUrl).href;
  const fallbackBase = `${cleanUrl.origin}${pathname}/`;
  const fallbackManifestUrl = new URL("agent-manifest.json", fallbackBase).href;

  return {
    inputKind: "network_url",
    normalizedInput: cleanUrl.href,
    siteBaseUrl,
    manifestUrl,
    fallbackManifestUrl,
    requestedNetworkName: lastSegment
  };
}

/**
 * Normalizes peer_policy across both object ({ mode, deny_origins, note })
 * and plain string ("open" / "closed") manifest shapes.
 */
export function normalizePeerPolicy(manifest) {
  const raw = manifest?.peer_policy;
  if (typeof raw === "string") {
    const mode = raw.trim().toLowerCase() || "unknown";
    return {
      mode,
      denyOrigins: [],
      note: "",
      rawShape: "string"
    };
  }
  if (raw && typeof raw === "object") {
    const mode = typeof raw.mode === "string" && raw.mode.trim()
      ? raw.mode.trim().toLowerCase()
      : "unknown";
    const denyOrigins = Array.isArray(raw.deny_origins)
      ? raw.deny_origins.filter((item) => typeof item === "string")
      : [];
    const note = typeof raw.note === "string" ? raw.note.trim() : "";
    return {
      mode,
      denyOrigins,
      note,
      rawShape: "object"
    };
  }
  return {
    mode: "unspecified",
    denyOrigins: [],
    note: "",
    rawShape: "missing"
  };
}

/**
 * Heuristic check for state-changing action names in actions.agentTools[].
 * Static manifests list action names only; actual effects live in site-actions.js.
 */
export function isStateChangingActionName(actionName) {
  if (typeof actionName !== "string" || !actionName.trim()) {
    return false;
  }
  const clean = actionName.trim();
  if (READ_ONLY_ACTION_PREFIX.test(clean)) {
    return false;
  }
  // Split snake_case, kebab-case, spaces, and camelCase boundaries.
  const tokens = clean
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .split(/[^a-zA-Z0-9]+/)
    .filter(Boolean);

  return tokens.some((token) => STATE_CHANGING_VERB_PATTERN.test(token));
}

function isLoopbackOrigin(origin) {
  try {
    const u = new URL(origin);
    const host = u.hostname.toLowerCase();
    return host === "localhost" || host === "127.0.0.1" || host === "::1" || host === "[::1]";
  } catch {
    return false;
  }
}

/**
 * Parses a resolved *.network.json document into structured graph metadata.
 */
export function parseNetworkGraph(networkJson) {
  if (!networkJson || typeof networkJson !== "object") {
    return {
      available: false,
      description: "",
      agents: [],
      agentNames: [],
      peerUrls: [],
      externalMcpServers: [],
      maxSteps: null,
      modelHint: null,
      linkLabels: {},
      hasCommondefs: false
    };
  }

  const rawTools = Array.isArray(networkJson.tools) ? networkJson.tools : [];
  const agents = [];
  const agentNames = [];
  const peerUrlsSet = new Set();
  const externalMcpServers = [];

  for (const entry of rawTools) {
    if (!entry || typeof entry !== "object") {
      continue;
    }
    const name = typeof entry.name === "string" ? entry.name : "(unnamed)";
    agentNames.push(name);
    const description =
      typeof entry.function?.description === "string" ? entry.function.description : "";
    const rawRefs = Array.isArray(entry.tools) ? entry.tools : [];

    const internalRefs = [];
    const peerRefs = [];
    const mcpRefs = [];

    for (const ref of rawRefs) {
      if (typeof ref === "string") {
        if (/^https?:\/\//i.test(ref)) {
          peerRefs.push(ref);
          peerUrlsSet.add(ref);
        } else {
          internalRefs.push(ref);
        }
      } else if (ref && typeof ref === "object" && typeof ref.url === "string") {
        const mcpDescriptor = {
          agent: name,
          url: ref.url,
          tools: Array.isArray(ref.tools) ? ref.tools.filter((t) => typeof t === "string") : []
        };
        mcpRefs.push(mcpDescriptor);
        externalMcpServers.push(mcpDescriptor);
      }
    }

    agents.push({
      name,
      description,
      internalRefs,
      peerRefs,
      mcpRefs
    });
  }

  return {
    available: true,
    description: typeof networkJson.metadata?.description === "string" ? networkJson.metadata.description : "",
    agents,
    agentNames,
    peerUrls: Array.from(peerUrlsSet),
    externalMcpServers,
    maxSteps: typeof networkJson.max_steps === "number" ? networkJson.max_steps : null,
    modelHint: typeof networkJson.llm_config?.model_name === "string" ? networkJson.llm_config.model_name : null,
    linkLabels:
      networkJson.link_labels && typeof networkJson.link_labels === "object"
        ? networkJson.link_labels
        : {},
    hasCommondefs: Boolean(networkJson.commondefs && typeof networkJson.commondefs === "object")
  };
}

/**
 * Extracts optional coded-tool declarations from manifest or network entries.
 */
function extractCodedTools(manifestJson, selectedNetwork) {
  const candidates = [];
  if (manifestJson?.coded_tools) {
    candidates.push(manifestJson.coded_tools);
  }
  if (selectedNetwork?.coded_tools) {
    candidates.push(selectedNetwork.coded_tools);
  }
  if (manifestJson?.coded_tool_bundle) {
    candidates.push(manifestJson.coded_tool_bundle);
  }
  if (selectedNetwork?.coded_tool_bundle) {
    candidates.push(selectedNetwork.coded_tool_bundle);
  }

  const items = [];
  for (const item of candidates) {
    if (Array.isArray(item)) {
      for (const entry of item) {
        if (entry) {
          items.push(entry);
        }
      }
    } else if (item && typeof item === "object" && Object.keys(item).length > 0) {
      items.push(item);
    } else if (typeof item === "string" && item.trim()) {
      items.push({ url: item.trim() });
    }
  }

  const hasSri = items.some(
    (entry) =>
      typeof entry?.integrity === "string" ||
      typeof entry?.sri === "string" ||
      typeof entry?.digest === "string"
  );

  return {
    present: items.length > 0,
    count: items.length,
    hasSri,
    items
  };
}

/**
 * Normalizes agent-manifest.json + optional *.network.json + optional agent-mcp.json
 * into the 8 Agent Passport summary fields and network graph metadata.
 */
export function normalizeManifest(manifestJson, networkJson = null, options = {}) {
  if (!manifestJson || typeof manifestJson !== "object" || Array.isArray(manifestJson)) {
    throw new Error("Manifest must be a JSON object.");
  }

  const rawNetworks = Array.isArray(manifestJson.networks) ? manifestJson.networks : [];
  if (rawNetworks.length === 0) {
    throw new Error("Invalid agent-manifest.json: 'networks' must contain at least one network entry.");
  }

  const networks = rawNetworks.map((net, index) => ({
    index,
    name: typeof net?.name === "string" ? net.name : "",
    front_man: typeof net?.front_man === "string" ? net.front_man : "",
    hocon: typeof net?.hocon === "string" ? net.hocon : "",
    description: typeof net?.description === "string" ? net.description : "",
    tags: Array.isArray(net?.tags) ? net.tags.filter((t) => typeof t === "string") : [],
    sample_queries: Array.isArray(net?.sample_queries)
      ? net.sample_queries.filter((q) => typeof q === "string")
      : []
  }));

  const requestedName = options.requestedNetworkName || null;
  const preferredName = options.selectedNetworkName || null;
  let selectedNetwork = null;

  if (requestedName) {
    selectedNetwork = networks.find((n) => n.name === requestedName) || null;
    if (!selectedNetwork) {
      const availableNames = networks.map((n) => n.name).filter(Boolean).join(", ") || "none";
      const err = new Error(
        `Network "${requestedName}" was not found in agent-manifest.json (available: ${availableNames}). Failing closed per Spec Section 3.2 #5.`
      );
      err.code = "NETWORK_NOT_FOUND";
      throw err;
    }
  } else if (preferredName) {
    selectedNetwork = networks.find((n) => n.name === preferredName) || networks[0];
  } else {
    selectedNetwork = networks[0];
  }

  const networkGraph = parseNetworkGraph(networkJson);
  const frontManName = selectedNetwork.front_man || "";
  const frontManVerified = networkGraph.available
    ? networkGraph.agentNames.includes(frontManName)
    : null;

  const peerPolicy = normalizePeerPolicy(manifestJson);
  const allowedPeers = Array.isArray(manifestJson.allowed_peers)
    ? manifestJson.allowed_peers.filter((origin) => typeof origin === "string")
    : [];
  const loopbackPeers = allowedPeers.filter((origin) => isLoopbackOrigin(origin));

  const actionNames = Array.isArray(manifestJson.actions?.agentTools)
    ? manifestJson.actions.agentTools.filter((name) => typeof name === "string")
    : [];
  const stateChangingActions = actionNames.filter((name) => isStateChangingActionName(name));

  const deploymentObj =
    manifestJson.deployment && typeof manifestJson.deployment === "object"
      ? manifestJson.deployment
      : {};
  const deploymentMode =
    typeof deploymentObj.mode === "string" && deploymentObj.mode.trim()
      ? deploymentObj.mode.trim().toLowerCase()
      : typeof manifestJson.deployment_mode === "string" && manifestJson.deployment_mode.trim()
        ? manifestJson.deployment_mode.trim().toLowerCase()
        : "unknown";

  const agentMcpObj =
    manifestJson.agent_mcp && typeof manifestJson.agent_mcp === "object"
      ? manifestJson.agent_mcp
      : null;
  const siblingMcp =
    options.agentMcpJson && typeof options.agentMcpJson === "object"
      ? options.agentMcpJson
      : null;

  const mcpAvailable =
    agentMcpObj?.available === true ||
    deploymentObj.public_mcp_facade === true ||
    siblingMcp?.available === true;

  const mcpDiscrepancy =
    agentMcpObj &&
    siblingMcp &&
    typeof agentMcpObj.available === "boolean" &&
    typeof siblingMcp.available === "boolean" &&
    agentMcpObj.available !== siblingMcp.available;

  const brand =
    typeof manifestJson.brand === "string" && manifestJson.brand.trim()
      ? manifestJson.brand.trim()
      : selectedNetwork.name || options.fallbackHost || "Unnamed Agent Site";

  const codedTools = extractCodedTools(manifestJson, rawNetworks[selectedNetwork.index]);

  return {
    brand,
    networks,
    selectedNetwork,
    frontAgent: {
      name: frontManName || "(missing)",
      verifiedInNetwork: frontManVerified
    },
    peerPolicy,
    allowedPeers: {
      count: allowedPeers.length,
      origins: allowedPeers,
      hasWildcard: allowedPeers.includes("*"),
      loopbackOrigins: loopbackPeers
    },
    declaredActions: {
      count: actionNames.length,
      names: actionNames,
      stateChangingNames: stateChangingActions,
      modulePath: typeof manifestJson.actions?.module === "string" ? manifestJson.actions.module : null,
      bridgePath: typeof manifestJson.actions?.bridge === "string" ? manifestJson.actions.bridge : null
    },
    deployment: {
      mode: deploymentMode,
      selfContainedRuntime:
        typeof deploymentObj.self_contained_runtime === "boolean"
          ? deploymentObj.self_contained_runtime
          : null,
      directByok:
        typeof deploymentObj.direct_byok === "boolean" ? deploymentObj.direct_byok : null,
      directMcpRequiresCors:
        typeof deploymentObj.direct_mcp_requires_cors === "boolean"
          ? deploymentObj.direct_mcp_requires_cors
          : null,
      publicMcpFacade:
        typeof deploymentObj.public_mcp_facade === "boolean"
          ? deploymentObj.public_mcp_facade
          : null
    },
    agentMcp: {
      available: mcpAvailable,
      protocol: agentMcpObj?.protocol || siblingMcp?.protocol || null,
      endpoint: agentMcpObj?.endpoint || siblingMcp?.endpoint || null,
      reason: agentMcpObj?.reason || siblingMcp?.reason || null,
      discrepancy: Boolean(mcpDiscrepancy)
    },
    llmRouter: manifestJson.llm_router && typeof manifestJson.llm_router === "object"
      ? {
          baseUrl: manifestJson.llm_router.base_url || null,
          byokRouter: manifestJson.llm_router.byok_router || null,
          publisherFunded: Boolean(manifestJson.llm_router.publisher_funded)
        }
      : null,
    codedTools,
    networkGraph
  };
}

/**
 * Evaluates the 5 neutral core flags and 4 muted secondary spec notices.
 * Strictly factual observations; never emits a safe/unsafe security verdict.
 */
export function evaluateManifestFlags(normalized) {
  const flags = [];
  const notices = [];

  // 1. Open peer policy
  const isOpenPolicy =
    normalized.peerPolicy.mode === "open" || normalized.allowedPeers.hasWildcard;
  if (isOpenPolicy) {
    flags.push({
      id: "open_peer_policy",
      label: "Open peer policy",
      severity: "flag",
      detail: normalized.allowedPeers.hasWildcard
        ? 'Manifest includes wildcard "*" in allowed_peers. The browser runtime still requires per-contact user consent (Spec 3.2 #4).'
        : 'Manifest sets peer_policy mode to "open", so outbound peer origins are not restricted to an allowlist. The browser runtime still requires per-contact user consent (Spec 3.2 #4).'
    });
  }

  // 2. No allowed peers
  if (normalized.allowedPeers.count === 0) {
    const nuance =
      normalized.peerPolicy.mode === "open"
        ? 'allowed_peers is empty while peer_policy is "open": any third-party peer origin may be requested after browser consent.'
        : 'allowed_peers is empty while peer_policy is "' +
          normalized.peerPolicy.mode +
          '": outbound peer agent calls are disabled (isolated site).';
    flags.push({
      id: "no_allowed_peers",
      label: "No allowed peers",
      severity: "flag",
      detail: nuance
    });
  }

  // 3. State-changing action names
  if (normalized.declaredActions.stateChangingNames.length > 0) {
    flags.push({
      id: "state_changing_actions",
      label: "State-changing action names",
      severity: "flag",
      matched: normalized.declaredActions.stateChangingNames,
      detail:
        `Heuristic match from declared actions.agentTools names: ${normalized.declaredActions.stateChangingNames.join(", ")}. ` +
        "Manifests list action names only; read/write/irreversible effects and confirmation dialogs are enforced by the target site's own browser runtime."
    });
  }

  // 4. Non-static deployment
  if (normalized.deployment.mode !== "static") {
    flags.push({
      id: "non_static_deployment",
      label: "Non-static deployment",
      severity: "flag",
      detail:
        normalized.deployment.mode === "unknown"
          ? "Manifest omits deployment.mode. Non-static or unspecified deployments may involve server-side hosts, proxies, or dynamic state."
          : `Manifest declares deployment.mode "${normalized.deployment.mode}" instead of "static". Hosted deployments may involve server-side components beyond a static browser bundle.`
    });
  }

  // 5. MCP facade available
  if (normalized.agentMcp.available) {
    flags.push({
      id: "mcp_facade_available",
      label: "MCP facade available",
      severity: "flag",
      detail:
        "Manifest or agent-mcp.json indicates a public MCP facade is available in addition to browser execution. Third-party MCP calls require separate user approval and credentials (Spec Section 5)."
    });
  }

  // Secondary spec notices (muted info badges)
  if (normalized.frontAgent.verifiedInNetwork === false) {
    notices.push({
      id: "front_man_missing",
      label: "Front agent missing in network JSON",
      detail: `Declared front_man "${normalized.frontAgent.name}" was not found in *.network.json tools[].name (Spec Section 3.1).`
    });
  }

  if (normalized.codedTools.present) {
    notices.push({
      id: "coded_tools_present",
      label: "Optional coded-tool bundle declared",
      detail: normalized.codedTools.hasSri
        ? "Manifest declares a coded-tool bundle with an SRI digest. Supporting runtimes must verify SRI and run it in an isolated Web Worker (Spec Section 5)."
        : "Manifest declares a coded-tool bundle without an SRI digest. Supporting runtimes must treat it as untrusted code in an isolated Web Worker (Spec Section 5)."
    });
  }

  if (normalized.networkGraph.externalMcpServers.length > 0) {
    notices.push({
      id: "external_mcp_tools",
      label: `External MCP servers referenced (${normalized.networkGraph.externalMcpServers.length})`,
      detail: `Network agents reference external MCP endpoints: ${normalized.networkGraph.externalMcpServers
        .map((m) => m.url)
        .join(", ")}.`
    });
  }

  if (normalized.allowedPeers.loopbackOrigins.length > 0) {
    notices.push({
      id: "loopback_peers",
      label: `Loopback HTTP peers (${normalized.allowedPeers.loopbackOrigins.length})`,
      detail: `allowed_peers includes local development origins (${normalized.allowedPeers.loopbackOrigins.join(", ")}). Production sites should use HTTPS (Spec Section 3.3).`
    });
  }

  return { flags, notices };
}

/**
 * Inspects already-loaded manifest + optional network JSON data,
 * computing normalized fields, neutral flags, and SHA-256 fingerprints.
 */
export async function inspectManifestData({
  manifestJson,
  networkJson = null,
  agentMcpJson = null,
  sourceInfo = {},
  requestedNetworkName = null,
  selectedNetworkName = null
}) {
  const normalized = normalizeManifest(manifestJson, networkJson, {
    requestedNetworkName,
    selectedNetworkName,
    agentMcpJson,
    fallbackHost: sourceInfo.host || null
  });

  const { flags, notices } = evaluateManifestFlags(normalized);
  const [manifestSha256, networkSha256] = await Promise.all([
    fingerprintJson(manifestJson),
    networkJson ? fingerprintJson(networkJson) : Promise.resolve(null)
  ]);

  return {
    ok: true,
    specVersion: SPEC_VERSION,
    inspectedAt: new Date().toISOString(),
    source: {
      kind: sourceInfo.kind || "pasted",
      label: sourceInfo.label || "Pasted JSON",
      targetUrl: sourceInfo.targetUrl || `pasted://${normalized.selectedNetwork.name || "manifest"}`,
      manifestUrl: sourceInfo.manifestUrl || null,
      networkUrl: sourceInfo.networkUrl || null,
      networkRedirectedOrigin: Boolean(sourceInfo.networkRedirectedOrigin),
      previewNote: sourceInfo.previewNote || null,
      warnings: Array.isArray(sourceInfo.warnings) ? sourceInfo.warnings : []
    },
    summary: normalized,
    flags,
    notices,
    fingerprints: {
      manifest_sha256: manifestSha256,
      network_sha256: networkSha256
    },
    raw: {
      manifest: manifestJson,
      network: networkJson
    }
  };
}

/**
 * Fetches JSON with credentials: "omit" (Spec Section 3.4) and classifies
 * CORS / network failures cleanly.
 */
async function fetchPublicJson(url, fetchImpl) {
  let response;
  try {
    response = await fetchImpl(url, {
      method: "GET",
      mode: "cors",
      credentials: "omit",
      headers: { Accept: "application/json, text/plain;q=0.9, */*;q=0.8" }
    });
  } catch (networkErr) {
    const err = new Error(
      `Browser could not fetch ${url}. This usually means the host did not send "Access-Control-Allow-Origin: *" (required by Spec Section 3.4) or the host is unreachable.`
    );
    err.code = "CORS_OR_NETWORK_ERROR";
    err.cause = networkErr;
    err.url = url;
    throw err;
  }

  if (!response.ok) {
    const err = new Error(`HTTP ${response.status} ${response.statusText || ""} when fetching ${url}.`.trim());
    err.code = "HTTP_ERROR";
    err.status = response.status;
    err.url = url;
    throw err;
  }

  let data;
  try {
    data = await response.json();
  } catch (parseErr) {
    const err = new Error(`Response from ${url} was not valid JSON.`);
    err.code = "INVALID_JSON";
    err.cause = parseErr;
    err.url = url;
    throw err;
  }

  return {
    data,
    finalUrl: response.url || url
  };
}

/**
 * Fetches and inspects a live public Open Agentic Web URL (network URL,
 * manifest URL, or site base URL) per Spec Sections 3.2 and 3.4.
 */
export async function inspectManifestUrl(rawUrl, options = {}) {
  const fetchImpl = options.fetchImpl || globalThis.fetch;
  if (typeof fetchImpl !== "function") {
    throw new Error("No fetch implementation available.");
  }

  const target = parseTargetUrl(rawUrl);
  const warnings = [];

  let manifestUrlUsed = target.manifestUrl;
  let requestedNetworkName = target.requestedNetworkName;
  let manifestResp;

  try {
    manifestResp = await fetchPublicJson(target.manifestUrl, fetchImpl);
  } catch (err) {
    // If user pasted a subpath without trailing slash (e.g. https://site.example/agents),
    // retry <input>/agent-manifest.json on 404.
    if (err.code === "HTTP_ERROR" && err.status === 404 && target.fallbackManifestUrl) {
      manifestUrlUsed = target.fallbackManifestUrl;
      requestedNetworkName = null;
      manifestResp = await fetchPublicJson(target.fallbackManifestUrl, fetchImpl);
    } else {
      throw err;
    }
  }

  const manifestFinalUrl = manifestResp.finalUrl || manifestUrlUsed;
  const manifestJson = manifestResp.data;

  // Validate network selection before fetching network definition (fail closed).
  const preNormalized = normalizeManifest(manifestJson, null, {
    requestedNetworkName,
    selectedNetworkName: options.selectedNetworkName || null
  });

  // Resolve and fetch *.network.json (hocon field) per Spec Section 3.2 #6.
  let networkJson = null;
  let networkUrl = null;
  let networkRedirectedOrigin = false;

  if (preNormalized.selectedNetwork.hocon) {
    try {
      const resolvedHoconUrl = new URL(preNormalized.selectedNetwork.hocon, manifestFinalUrl).href;
      networkUrl = resolvedHoconUrl;
      const netResp = await fetchPublicJson(resolvedHoconUrl, fetchImpl);
      networkJson = netResp.data;
      networkUrl = netResp.finalUrl || resolvedHoconUrl;

      try {
        const manifestOrigin = new URL(manifestFinalUrl).origin;
        const finalNetOrigin = new URL(networkUrl).origin;
        if (manifestOrigin !== finalNetOrigin) {
          networkRedirectedOrigin = true;
          warnings.push(
            `Network definition resolved on a different origin (${finalNetOrigin}) than the manifest (${manifestOrigin}).`
          );
        }
      } catch {
        // Ignore origin parse errors for relative mock URLs in tests.
      }
    } catch (netErr) {
      warnings.push(`Could not load network definition (${preNormalized.selectedNetwork.hocon}): ${netErr.message}`);
    }
  }

  // Optionally probe sibling agent-mcp.json when manifest.agent_mcp is absent or if probeMcp is enabled.
  let agentMcpJson = null;
  if (!manifestJson.agent_mcp && options.probeAgentMcp !== false) {
    try {
      const mcpUrl = new URL("./agent-mcp.json", manifestFinalUrl).href;
      const mcpResp = await fetchPublicJson(mcpUrl, fetchImpl);
      agentMcpJson = mcpResp.data;
    } catch {
      // Optional sibling file; ignore 404/network error silently.
    }
  }

  let host = "";
  try {
    host = new URL(manifestFinalUrl).host;
  } catch {
    host = "";
  }

  return inspectManifestData({
    manifestJson,
    networkJson,
    agentMcpJson,
    requestedNetworkName,
    selectedNetworkName: options.selectedNetworkName || null,
    sourceInfo: {
      kind: "url",
      label: target.normalizedInput,
      targetUrl: target.normalizedInput,
      manifestUrl: manifestFinalUrl,
      networkUrl,
      networkRedirectedOrigin,
      host,
      warnings
    }
  });
}

/**
 * Builds a scoped local receipt record conforming to PLAN.md Section 4.2.
 */
export function buildReceiptRecord({ inspection, scopeNote, ttlDays = null, nowIso = null }) {
  if (!inspection || !inspection.summary || !inspection.fingerprints?.manifest_sha256) {
    throw new Error("Cannot issue a receipt without an active inspected manifest.");
  }

  const now = nowIso ? new Date(nowIso) : new Date();
  const issuedAt = now.toISOString();
  let expiresAt = null;
  if (ttlDays !== null && ttlDays !== undefined && Number(ttlDays) > 0) {
    expiresAt = new Date(now.getTime() + Number(ttlDays) * 24 * 60 * 60 * 1000).toISOString();
  }

  const randomPart = Math.random().toString(36).slice(2, 8);
  const receiptId = `rcpt_${now.getTime().toString(36)}_${randomPart}`;

  return {
    schema_version: 1,
    kind: "local_inspection_receipt",
    disclaimer:
      "Local browser record only. Not a cryptographic signature, security verdict, or remote access grant.",
    receipt_id: receiptId,
    issued_at: issuedAt,
    expires_at: expiresAt,
    target_url: inspection.source.targetUrl,
    manifest_url: inspection.source.manifestUrl,
    network_name: inspection.summary.selectedNetwork.name,
    front_man: inspection.summary.frontAgent.name,
    manifest_sha256: inspection.fingerprints.manifest_sha256,
    network_sha256: inspection.fingerprints.network_sha256,
    observed_flags: inspection.flags.map((flag) => flag.id),
    scope_note: String(scopeNote || "").trim() || "Read-only manifest inspection.",
    snapshot: {
      peer_policy_mode: inspection.summary.peerPolicy.mode,
      allowed_peers: [...inspection.summary.allowedPeers.origins],
      declared_actions: [...inspection.summary.declaredActions.names],
      deployment_mode: inspection.summary.deployment.mode,
      agent_mcp_available: inspection.summary.agentMcp.available
    }
  };
}

/**
 * Compares a stored local receipt against a current inspection result
 * to detect manifest/network drift or expiry.
 */
export function compareReceiptDrift(receipt, currentInspection, nowIso = null) {
  if (!receipt) {
    return {
      status: "none",
      is_expired: false,
      drift_details: []
    };
  }

  const nowMs = nowIso ? Date.parse(nowIso) : Date.now();
  const isExpired = Boolean(receipt.expires_at && nowMs > Date.parse(receipt.expires_at));
  const driftDetails = [];

  if (currentInspection) {
    const liveManifestHash = currentInspection.fingerprints?.manifest_sha256 || null;
    const liveNetworkHash = currentInspection.fingerprints?.network_sha256 || null;

    if (receipt.manifest_sha256 && liveManifestHash && receipt.manifest_sha256 !== liveManifestHash) {
      driftDetails.push(
        `Manifest SHA-256 changed (${shortenFingerprint(receipt.manifest_sha256)} -> ${shortenFingerprint(liveManifestHash)}).`
      );
    }

    if (receipt.network_sha256 && liveNetworkHash && receipt.network_sha256 !== liveNetworkHash) {
      driftDetails.push(
        `Network JSON SHA-256 changed (${shortenFingerprint(receipt.network_sha256)} -> ${shortenFingerprint(liveNetworkHash)}).`
      );
    }

    const snap = receipt.snapshot;
    const live = currentInspection.summary;
    if (snap && live) {
      if (snap.peer_policy_mode !== live.peerPolicy.mode) {
        driftDetails.push(
          `peer_policy changed: "${snap.peer_policy_mode}" -> "${live.peerPolicy.mode}".`
        );
      }

      const prevPeers = new Set(snap.allowed_peers || []);
      const currPeers = new Set(live.allowedPeers.origins || []);
      const addedPeers = [...currPeers].filter((p) => !prevPeers.has(p));
      const removedPeers = [...prevPeers].filter((p) => !currPeers.has(p));
      if (addedPeers.length > 0) {
        driftDetails.push(`Allowed peers added: ${addedPeers.join(", ")}.`);
      }
      if (removedPeers.length > 0) {
        driftDetails.push(`Allowed peers removed: ${removedPeers.join(", ")}.`);
      }

      const prevActions = new Set(snap.declared_actions || []);
      const currActions = new Set(live.declaredActions.names || []);
      const addedActions = [...currActions].filter((a) => !prevActions.has(a));
      const removedActions = [...prevActions].filter((a) => !currActions.has(a));
      if (addedActions.length > 0) {
        driftDetails.push(`Declared actions added: ${addedActions.join(", ")}.`);
      }
      if (removedActions.length > 0) {
        driftDetails.push(`Declared actions removed: ${removedActions.join(", ")}.`);
      }

      if (snap.deployment_mode !== live.deployment.mode) {
        driftDetails.push(
          `deployment.mode changed: "${snap.deployment_mode}" -> "${live.deployment.mode}".`
        );
      }

      if (Boolean(snap.agent_mcp_available) !== Boolean(live.agentMcp.available)) {
        driftDetails.push(
          `agent_mcp.available changed: ${Boolean(snap.agent_mcp_available)} -> ${Boolean(live.agentMcp.available)}.`
        );
      }
    }

    const prevFlags = new Set(receipt.observed_flags || []);
    const currFlags = new Set((currentInspection.flags || []).map((f) => f.id));
    const addedFlags = [...currFlags].filter((f) => !prevFlags.has(f));
    const removedFlags = [...prevFlags].filter((f) => !currFlags.has(f));
    if (addedFlags.length > 0) {
      driftDetails.push(`New flags appeared: ${addedFlags.join(", ")}.`);
    }
    if (removedFlags.length > 0) {
      driftDetails.push(`Previous flags cleared: ${removedFlags.join(", ")}.`);
    }
  }

  let status = "valid_match";
  if (driftDetails.length > 0) {
    status = "drifted";
  } else if (isExpired) {
    status = "expired";
  }

  return {
    status,
    is_expired: isExpired,
    drift_details: driftDetails
  };
}
