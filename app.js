import {
  buildReceiptRecord,
  compareReceiptDrift,
  inspectManifestData,
  inspectManifestUrl,
  shortenFingerprint
} from "./passport-core.js";

const STORAGE_KEY = "agent_passport_receipts_v1";
const HAS_DOM = typeof window !== "undefined" && typeof document !== "undefined";

const SAMPLE_CATALOG = {
  tidewhistle_guesthouse: {
    id: "tidewhistle_guesthouse",
    label: "Tidewhistle Guesthouse (Official Sample)",
    manifestPath: "./samples/tidewhistle_guesthouse.manifest.json",
    networkPath: "./samples/tidewhistle_guesthouse.network.json",
    targetUrl: "sample://tidewhistle_guesthouse/tidewhistle_guesthouse"
  },
  self: {
    id: "self",
    label: "Agent Passport (Self)",
    liveManifestPath: "./agent-manifest.json",
    previewManifestPath: "./samples/self_preview.manifest.json",
    previewNetworkPath: "./samples/self_preview.network.json",
    targetUrl: "sample://agent_passport/agent_passport"
  },
  open_policy_demo: {
    id: "open_policy_demo",
    label: "Open-Policy Demo (All 5 Flags)",
    manifestPath: "./samples/open_policy_demo.manifest.json",
    networkPath: "./samples/open_policy_demo.network.json",
    targetUrl: "sample://open_policy_demo/harbor_hub_concierge"
  }
};

const state = {
  version: 0,
  activeInspection: null,
  activeSampleKey: null,
  driftOriginalInspection: null,
  receipts: loadReceiptsFromStorage(),
  pendingConfirm: null
};

const els = HAS_DOM
  ? {
      form: document.getElementById("manifest-form"),
      urlInput: document.getElementById("manifest-url-input"),
      inspectUrlBtn: document.getElementById("inspect-url-btn"),
      sampleButtons: Array.from(document.querySelectorAll("[data-sample]")),
      pasteDrawer: document.getElementById("paste-json-drawer"),
      dropZone: document.getElementById("json-drop-zone"),
      pasteManifestInput: document.getElementById("paste-manifest-input"),
      pasteNetworkInput: document.getElementById("paste-network-input"),
      inspectPastedBtn: document.getElementById("inspect-pasted-btn"),
      statusBanner: document.getElementById("status-banner"),

      summarySourceUrl: document.getElementById("summary-source-url"),
      networkSelectorWrap: document.getElementById("network-selector-wrap"),
      networkSelector: document.getElementById("network-selector"),
      manifestFingerprint: document.getElementById("manifest-fingerprint"),
      copyFingerprintBtn: document.getElementById("copy-fingerprint-btn"),
      networkFingerprint: document.getElementById("network-fingerprint"),

      fieldBrand: document.getElementById("field-brand"),
      fieldNetworks: document.getElementById("field-networks"),
      fieldFrontAgent: document.getElementById("field-front-agent"),
      fieldPeerPolicy: document.getElementById("field-peer-policy"),
      fieldAllowedPeers: document.getElementById("field-allowed-peers"),
      allowedPeersList: document.getElementById("allowed-peers-list"),
      fieldDeclaredActions: document.getElementById("field-declared-actions"),
      declaredActionsList: document.getElementById("declared-actions-list"),
      fieldDeploymentMode: document.getElementById("field-deployment-mode"),
      deploymentFlagsMeta: document.getElementById("deployment-flags-meta"),
      fieldAgentMcp: document.getElementById("field-agent-mcp"),

      flagsCountBadge: document.getElementById("flags-count-badge"),
      flagsList: document.getElementById("flags-list"),
      noticesSection: document.getElementById("notices-section"),
      noticesList: document.getElementById("notices-list"),

      networkGraphSummary: document.getElementById("network-graph-summary"),
      networkGraphBody: document.getElementById("network-graph-body"),

      receiptStatusBadge: document.getElementById("receipt-status-badge"),
      receiptStatusDetail: document.getElementById("receipt-status-detail"),
      receiptDriftList: document.getElementById("receipt-drift-list"),
      simulateDriftBtn: document.getElementById("simulate-drift-btn"),
      simulateDriftHint: document.getElementById("simulate-drift-hint"),
      receiptForm: document.getElementById("receipt-form"),
      receiptScopeInput: document.getElementById("receipt-scope-input"),
      receiptTtlSelect: document.getElementById("receipt-ttl-select"),
      issueReceiptBtn: document.getElementById("issue-receipt-btn"),

      savedReceiptsCount: document.getElementById("saved-receipts-count"),
      savedReceiptsList: document.getElementById("saved-receipts-list"),
      exportActiveReceiptBtn: document.getElementById("export-active-receipt-btn"),
      clearReceiptsBtn: document.getElementById("clear-receipts-btn"),

      deepLinkOutput: document.getElementById("deep-link-output"),
      copyDeepLinkBtn: document.getElementById("copy-deep-link-btn"),
      embedSnippetOutput: document.getElementById("embed-snippet-output"),
      copyEmbedSnippetBtn: document.getElementById("copy-embed-snippet-btn"),

      confirmDialog: document.getElementById("issue-receipt-dialog"),
      confirmTargetUrl: document.getElementById("confirm-target-url"),
      confirmNetworkName: document.getElementById("confirm-network-name"),
      confirmFrontAgent: document.getElementById("confirm-front-agent"),
      confirmFingerprint: document.getElementById("confirm-fingerprint"),
      confirmFlags: document.getElementById("confirm-flags"),
      confirmScopeNote: document.getElementById("confirm-scope-note"),
      confirmTtl: document.getElementById("confirm-ttl"),
      confirmCancelBtn: document.getElementById("confirm-cancel-btn"),
      confirmApproveBtn: document.getElementById("confirm-approve-btn")
    }
  : null;

function loadReceiptsFromStorage() {
  if (!HAS_DOM) {
    return [];
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return [];
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveReceiptsToStorage() {
  if (!HAS_DOM) {
    return;
  }
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state.receipts));
  } catch {
    // Ignore storage quota errors in restricted browser modes.
  }
}

function bumpStateVersion() {
  state.version += 1;
  return state.version;
}

function showBanner(type, message) {
  if (!HAS_DOM || !els?.statusBanner) {
    return;
  }
  if (!message) {
    els.statusBanner.className = "banner hidden";
    els.statusBanner.textContent = "";
    return;
  }
  const classMap = {
    error: "banner banner-error",
    warn: "banner banner-warn",
    info: "banner banner-info"
  };
  els.statusBanner.className = classMap[type] || "banner banner-info";
  els.statusBanner.textContent = message;
}

function setActiveSampleButton(sampleKey) {
  state.activeSampleKey = sampleKey;
  if (!HAS_DOM || !els?.sampleButtons) {
    return;
  }
  for (const btn of els.sampleButtons) {
    btn.classList.toggle("is-active", btn.dataset.sample === sampleKey);
  }
}

async function fetchLocalJson(path) {
  const resp = await fetch(path, { credentials: "omit" });
  if (!resp.ok) {
    const err = new Error(`HTTP ${resp.status} for ${path}`);
    err.status = resp.status;
    throw err;
  }
  return resp.json();
}

async function loadBuiltInSample(sampleKey, selectedNetworkName = null) {
  const sample = SAMPLE_CATALOG[sampleKey];
  if (!sample) {
    throw new Error(`Unknown sample "${sampleKey}".`);
  }

  setActiveSampleButton(sampleKey);
  showBanner(null, "");

  if (sampleKey === "self") {
    // Try live root ./agent-manifest.json first; fall back cleanly to M1 preview sample on 404.
    try {
      const liveManifestUrl = new URL(sample.liveManifestPath, window.location.href).href;
      const inspection = await inspectManifestUrl(liveManifestUrl, {
        selectedNetworkName
      });
      inspection.source.kind = "self_live";
      inspection.source.label = "Agent Passport (Self - Live)";
      setActiveInspection(inspection);
      return inspection;
    } catch {
      const [manifestJson, networkJson] = await Promise.all([
        fetchLocalJson(sample.previewManifestPath),
        fetchLocalJson(sample.previewNetworkPath)
      ]);
      const inspection = await inspectManifestData({
        manifestJson,
        networkJson,
        selectedNetworkName,
        sourceInfo: {
          kind: "sample",
          label: "Agent Passport (Self - M1 Preview)",
          targetUrl: sample.targetUrl,
          manifestUrl: new URL(sample.previewManifestPath, window.location.href).href,
          networkUrl: new URL(sample.previewNetworkPath, window.location.href).href,
          previewNote:
            "M1 preview: root ./agent-manifest.json is not published yet, so showing samples/self_preview.manifest.json."
        }
      });
      setActiveInspection(inspection);
      showBanner("info", inspection.source.previewNote);
      return inspection;
    }
  }

  const [manifestJson, networkJson] = await Promise.all([
    fetchLocalJson(sample.manifestPath),
    fetchLocalJson(sample.networkPath)
  ]);

  const inspection = await inspectManifestData({
    manifestJson,
    networkJson,
    selectedNetworkName,
    sourceInfo: {
      kind: "sample",
      label: sample.label,
      targetUrl: sample.targetUrl,
      manifestUrl: new URL(sample.manifestPath, window.location.href).href,
      networkUrl: new URL(sample.networkPath, window.location.href).href
    }
  });
  setActiveInspection(inspection);
  return inspection;
}

function setActiveInspection(inspection, { preserveDriftBackup = false } = {}) {
  if (!preserveDriftBackup) {
    state.driftOriginalInspection = null;
  }
  state.activeInspection = inspection;
  bumpStateVersion();
  renderAll();
}

function findLatestReceiptFor(targetUrl, networkName) {
  const matches = state.receipts.filter((r) => {
    const sameNetwork = !networkName || r.network_name === networkName;
    const sameTarget = !targetUrl || r.target_url === targetUrl;
    return sameTarget && sameNetwork;
  });
  if (matches.length === 0) {
    return null;
  }
  return matches.sort((a, b) => Date.parse(b.issued_at) - Date.parse(a.issued_at))[0];
}

function evaluateActiveReceipt() {
  if (!state.activeInspection) {
    return { status: "none", receipt: null, drift_details: [], is_expired: false };
  }
  const targetUrl = state.activeInspection.source.targetUrl;
  const networkName = state.activeInspection.summary.selectedNetwork.name;
  const receipt = findLatestReceiptFor(targetUrl, networkName);
  if (!receipt) {
    return { status: "none", receipt: null, drift_details: [], is_expired: false };
  }
  const comparison = compareReceiptDrift(receipt, state.activeInspection);
  return {
    status: comparison.status,
    is_expired: comparison.is_expired,
    receipt,
    drift_details: comparison.drift_details
  };
}

function clearElement(el) {
  while (el.firstChild) {
    el.removeChild(el.firstChild);
  }
}

function renderSummary(inspection) {
  const s = inspection.summary;
  els.summarySourceUrl.textContent = `${inspection.source.label} (${inspection.source.targetUrl})`;

  // Multi-network selector
  if (s.networks.length > 1) {
    els.networkSelectorWrap.classList.remove("hidden");
    clearElement(els.networkSelector);
    for (const net of s.networks) {
      const opt = document.createElement("option");
      opt.value = net.name;
      opt.textContent = net.name || "(unnamed)";
      opt.selected = net.name === s.selectedNetwork.name;
      els.networkSelector.appendChild(opt);
    }
  } else {
    els.networkSelectorWrap.classList.add("hidden");
  }

  els.manifestFingerprint.textContent = shortenFingerprint(inspection.fingerprints.manifest_sha256);
  els.manifestFingerprint.title = inspection.fingerprints.manifest_sha256 || "";
  els.networkFingerprint.textContent = inspection.fingerprints.network_sha256
    ? shortenFingerprint(inspection.fingerprints.network_sha256)
    : "not loaded";
  els.networkFingerprint.title = inspection.fingerprints.network_sha256 || "";

  els.fieldBrand.textContent = s.brand;
  els.fieldNetworks.textContent = `${s.networks.length} (${s.networks.map((n) => n.name).join(", ")})`;

  const frontStatus =
    s.frontAgent.verifiedInNetwork === true
      ? " (verified in network JSON)"
      : s.frontAgent.verifiedInNetwork === false
        ? " (NOT found in network JSON)"
        : " (network JSON not loaded)";
  els.fieldFrontAgent.textContent = `${s.frontAgent.name}${frontStatus}`;

  const policyNote = s.peerPolicy.note ? ` - ${s.peerPolicy.note}` : "";
  const denyText =
    s.peerPolicy.denyOrigins.length > 0
      ? ` [deny_origins: ${s.peerPolicy.denyOrigins.length}]`
      : "";
  els.fieldPeerPolicy.textContent = `${s.peerPolicy.mode}${denyText}${policyNote}`;

  els.fieldAllowedPeers.textContent = `${s.allowedPeers.count} origin${s.allowedPeers.count === 1 ? "" : "s"}`;
  clearElement(els.allowedPeersList);
  if (s.allowedPeers.origins.length > 0) {
    for (const origin of s.allowedPeers.origins) {
      const li = document.createElement("li");
      li.textContent = origin;
      els.allowedPeersList.appendChild(li);
    }
  }

  els.fieldDeploymentMode.textContent = s.deployment.mode;
  clearElement(els.deploymentFlagsMeta);
  const deployPairs = [
    ["self_contained_runtime", s.deployment.selfContainedRuntime],
    ["direct_byok", s.deployment.directByok],
    ["public_mcp_facade", s.deployment.publicMcpFacade]
  ];
  for (const [label, val] of deployPairs) {
    if (val !== null) {
      const chip = document.createElement("span");
      chip.className = "meta-chip";
      chip.textContent = `${label}: ${val}`;
      els.deploymentFlagsMeta.appendChild(chip);
    }
  }

  const mcpText = s.agentMcp.available ? "Available" : "Unavailable";
  const mcpExtra = [s.agentMcp.protocol, s.agentMcp.endpoint, s.agentMcp.reason]
    .filter(Boolean)
    .join(" | ");
  els.fieldAgentMcp.textContent = mcpExtra ? `${mcpText} (${mcpExtra})` : mcpText;

  const writeCount = s.declaredActions.stateChangingNames.length;
  els.fieldDeclaredActions.textContent =
    s.declaredActions.count === 0
      ? "0 declared actions"
      : `${s.declaredActions.count} declared (${writeCount} state-changing name heuristic)`;
  clearElement(els.declaredActionsList);
  const writeSet = new Set(s.declaredActions.stateChangingNames);
  for (const actionName of s.declaredActions.names) {
    const chip = document.createElement("span");
    chip.className = writeSet.has(actionName) ? "action-chip action-chip-write" : "action-chip";
    chip.textContent = actionName;
    els.declaredActionsList.appendChild(chip);
  }
}

function renderFlagsAndNotices(inspection) {
  const { flags, notices } = inspection;
  els.flagsCountBadge.textContent = `${flags.length} flag${flags.length === 1 ? "" : "s"}`;
  els.flagsCountBadge.className = flags.length > 0 ? "pill pill-flag" : "pill pill-ok";

  clearElement(els.flagsList);
  if (flags.length === 0) {
    const li = document.createElement("li");
    li.className = "flag-item-none";
    li.textContent =
      "None of the five core flags were triggered by this manifest. Still review all declared capabilities before interacting.";
    els.flagsList.appendChild(li);
  } else {
    for (const flag of flags) {
      const li = document.createElement("li");
      li.className = "flag-item";
      const title = document.createElement("div");
      title.className = "flag-title";
      title.textContent = flag.label;
      const detail = document.createElement("div");
      detail.className = "flag-detail";
      detail.textContent = flag.detail;
      li.appendChild(title);
      li.appendChild(detail);
      els.flagsList.appendChild(li);
    }
  }

  clearElement(els.noticesList);
  if (notices.length > 0) {
    els.noticesSection.classList.remove("hidden");
    for (const notice of notices) {
      const li = document.createElement("li");
      li.className = "notice-item";
      const strong = document.createElement("span");
      strong.className = "notice-title";
      strong.textContent = `${notice.label}: `;
      const span = document.createElement("span");
      span.textContent = notice.detail;
      li.appendChild(strong);
      li.appendChild(span);
      els.noticesList.appendChild(li);
    }
  } else {
    els.noticesSection.classList.add("hidden");
  }
}

function renderNetworkGraph(inspection) {
  const g = inspection.summary.networkGraph;
  els.networkGraphSummary.textContent = g.available
    ? `Network Graph & External Tools (${g.agents.length} agent${g.agents.length === 1 ? "" : "s"}, ${g.peerUrls.length} peer link${g.peerUrls.length === 1 ? "" : "s"}, ${g.externalMcpServers.length} MCP server${g.externalMcpServers.length === 1 ? "" : "s"})`
    : "Network Graph & External Tools (network JSON not loaded)";

  clearElement(els.networkGraphBody);
  if (!g.available) {
    const p = document.createElement("p");
    p.className = "muted-text";
    p.textContent =
      "The referenced *.network.json file was not loaded. Paste it in the CORS fallback drawer or inspect a CORS-enabled host to inspect internal agents and external tools.";
    els.networkGraphBody.appendChild(p);
    return;
  }

  const metaRow = document.createElement("div");
  metaRow.className = "graph-meta-row";
  const metaItems = [
    g.modelHint ? `model hint: ${g.modelHint}` : null,
    g.maxSteps !== null ? `max_steps: ${g.maxSteps}` : null,
    `coded_tools: ${inspection.summary.codedTools.present ? inspection.summary.codedTools.count : 0}`,
    g.hasCommondefs ? "commondefs present" : null
  ].filter(Boolean);

  for (const text of metaItems) {
    const chip = document.createElement("span");
    chip.className = "meta-chip";
    chip.textContent = text;
    metaRow.appendChild(chip);
  }
  els.networkGraphBody.appendChild(metaRow);

  const table = document.createElement("table");
  table.className = "graph-table";
  const thead = document.createElement("thead");
  const headRow = document.createElement("tr");
  for (const heading of ["Agent", "Description", "Tools / Peers / MCP"]) {
    const th = document.createElement("th");
    th.textContent = heading;
    headRow.appendChild(th);
  }
  thead.appendChild(headRow);
  table.appendChild(thead);

  const tbody = document.createElement("tbody");
  for (const agent of g.agents) {
    const tr = document.createElement("tr");
    const tdName = document.createElement("td");
    const code = document.createElement("code");
    code.textContent = agent.name;
    tdName.appendChild(code);

    const tdDesc = document.createElement("td");
    tdDesc.textContent = agent.description || "-";

    const tdTools = document.createElement("td");
    const refs = [
      ...agent.internalRefs.map((r) => `agent:${r}`),
      ...agent.peerRefs.map((r) => `peer:${r}`),
      ...agent.mcpRefs.map((m) => `mcp:${m.url} [${m.tools.join(", ") || "all"}]`)
    ];
    tdTools.textContent = refs.length > 0 ? refs.join(" | ") : "none";

    tr.appendChild(tdName);
    tr.appendChild(tdDesc);
    tr.appendChild(tdTools);
    tbody.appendChild(tr);
  }
  table.appendChild(tbody);
  els.networkGraphBody.appendChild(table);
}

function renderReceiptSection() {
  const check = evaluateActiveReceipt();

  const statusMeta = {
    none: { label: "No receipt", cls: "pill pill-neutral" },
    valid_match: { label: "Verified match", cls: "pill pill-ok" },
    drifted: { label: "Manifest drifted", cls: "pill pill-danger" },
    expired: { label: "Expired", cls: "pill pill-flag" }
  };

  const badge = statusMeta[check.status] || statusMeta.none;
  els.receiptStatusBadge.textContent = badge.label;
  els.receiptStatusBadge.className = badge.cls;

  clearElement(els.receiptDriftList);
  if (els.simulateDriftBtn) {
    const isSimulated = Boolean(state.driftOriginalInspection);
    const hasReceipt = check.status !== "none";
    els.simulateDriftBtn.disabled = !hasReceipt && !isSimulated;
    els.simulateDriftBtn.textContent = isSimulated
      ? "Restore Original Manifest"
      : "Simulate Manifest Drift";
    els.simulateDriftBtn.title = isSimulated
      ? "Restore the clean manifest before drift simulation."
      : hasReceipt
        ? "Mutate an in-memory copy of the manifest to test SHA-256 drift detection."
        : "Issue a local receipt first to test drift detection.";
    if (els.simulateDriftHint) {
      els.simulateDriftHint.textContent = isSimulated
        ? "Simulated drift active (in-memory only)"
        : "In-memory test only";
    }
  }
  if (check.status === "none") {
    els.receiptStatusDetail.textContent = "No local receipt recorded for this target yet.";
    els.receiptDriftList.classList.add("hidden");
    els.exportActiveReceiptBtn.disabled = true;
  } else {
    const issued = new Date(check.receipt.issued_at).toLocaleString();
    els.receiptStatusDetail.textContent = `Receipt ${check.receipt.receipt_id} issued ${issued}. Scope: "${check.receipt.scope_note}"`;
    els.exportActiveReceiptBtn.disabled = false;

    if (check.drift_details.length > 0) {
      els.receiptDriftList.classList.remove("hidden");
      for (const detail of check.drift_details) {
        const li = document.createElement("li");
        li.className = "drift-item";
        li.textContent = detail;
        els.receiptDriftList.appendChild(li);
      }
    } else {
      els.receiptDriftList.classList.add("hidden");
    }
  }

  // Saved receipts list
  els.savedReceiptsCount.textContent = String(state.receipts.length);
  els.clearReceiptsBtn.disabled = state.receipts.length === 0;
  clearElement(els.savedReceiptsList);

  if (state.receipts.length === 0) {
    const p = document.createElement("p");
    p.className = "muted-text";
    p.textContent = "No receipts saved in this browser yet.";
    els.savedReceiptsList.appendChild(p);
    return;
  }

  const sorted = [...state.receipts].sort((a, b) => Date.parse(b.issued_at) - Date.parse(a.issued_at));
  for (const receipt of sorted) {
    const item = document.createElement("div");
    item.className = "saved-receipt-item";

    const top = document.createElement("div");
    top.className = "saved-receipt-top";
    const strong = document.createElement("strong");
    strong.textContent = receipt.network_name || "unknown";
    const hash = document.createElement("code");
    hash.textContent = shortenFingerprint(receipt.manifest_sha256);
    top.appendChild(strong);
    top.appendChild(hash);

    const scopeLine = document.createElement("div");
    scopeLine.textContent = receipt.scope_note;

    const metaLine = document.createElement("div");
    metaLine.className = "muted-note";
    metaLine.textContent = `${new Date(receipt.issued_at).toLocaleString()} | ${receipt.observed_flags.length} flag(s)`;

    const actions = document.createElement("div");
    actions.className = "saved-receipt-actions";
    const exportBtn = document.createElement("button");
    exportBtn.type = "button";
    exportBtn.className = "btn btn-xs";
    exportBtn.textContent = "Export JSON";
    exportBtn.addEventListener("click", () => downloadReceiptJson(receipt));
    actions.appendChild(exportBtn);

    item.appendChild(top);
    item.appendChild(scopeLine);
    item.appendChild(metaLine);
    item.appendChild(actions);
    els.savedReceiptsList.appendChild(item);
  }
}

function renderShareAndEmbed(inspection) {
  const baseUrl = `${window.location.origin}${window.location.pathname}`;
  const targetForLink =
    inspection.source.kind === "url"
      ? inspection.source.targetUrl
      : inspection.source.manifestUrl || inspection.source.targetUrl;

  const deepLink = new URL(baseUrl);
  deepLink.searchParams.set("manifest", targetForLink);
  if (inspection.summary.networks.length > 1) {
    deepLink.searchParams.set("network", inspection.summary.selectedNetwork.name);
  }
  els.deepLinkOutput.value = deepLink.href;

  els.embedSnippetOutput.value = `<a href="${deepLink.href}" target="_blank" rel="noopener noreferrer">Inspect Agent Manifest with Agent Passport</a>`;
}

function renderAll() {
  if (!HAS_DOM || !state.activeInspection) {
    return;
  }
  renderSummary(state.activeInspection);
  renderFlagsAndNotices(state.activeInspection);
  renderNetworkGraph(state.activeInspection);
  renderReceiptSection();
  renderShareAndEmbed(state.activeInspection);

  if (state.activeInspection.source.warnings.length > 0 && !state.activeInspection.source.previewNote) {
    showBanner("warn", state.activeInspection.source.warnings.join(" "));
  }
}

function downloadReceiptJson(receipt) {
  const filenameSafe = String(receipt.network_name || "manifest").replace(/[^a-zA-Z0-9_-]/g, "_");
  const blob = new Blob([JSON.stringify(receipt, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `agent-passport-receipt-${filenameSafe}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

async function copyTextWithFeedback(text, buttonEl) {
  if (!text) {
    return;
  }
  try {
    await navigator.clipboard.writeText(text);
    const original = buttonEl.textContent;
    buttonEl.textContent = "Copied!";
    setTimeout(() => {
      buttonEl.textContent = original;
    }, 1200);
  } catch {
    // Fallback if clipboard API is unavailable.
  }
}

/**
 * Opens the browser-owned confirmation modal for irreversible issue_receipt.
 * Resolves only after explicit user Approve or Cancel (fail-closed).
 */
function openReceiptConfirmationDialog({ inspection, scopeNote, ttlDays }) {
  return new Promise((resolve) => {
    if (state.pendingConfirm) {
      state.pendingConfirm.resolve({
        ok: false,
        status: "cancelled",
        reason: "Superseded by a newer receipt confirmation request."
      });
      state.pendingConfirm = null;
    }

    els.confirmTargetUrl.textContent = inspection.source.targetUrl;
    els.confirmNetworkName.textContent = inspection.summary.selectedNetwork.name;
    els.confirmFrontAgent.textContent = inspection.summary.frontAgent.name;
    els.confirmFingerprint.textContent = inspection.fingerprints.manifest_sha256;
    els.confirmFlags.textContent =
      inspection.flags.length > 0
        ? inspection.flags.map((f) => f.label).join(", ")
        : "None triggered";
    els.confirmScopeNote.textContent = scopeNote;
    els.confirmTtl.textContent = ttlDays && Number(ttlDays) > 0 ? `${ttlDays} day(s)` : "No expiry";

    state.pendingConfirm = {
      inspection,
      scopeNote,
      ttlDays,
      resolve
    };

    if (typeof els.confirmDialog.showModal === "function") {
      els.confirmDialog.showModal();
    } else {
      els.confirmDialog.setAttribute("open", "true");
    }
  });
}

function finalizePendingConfirmation(approved) {
  const pending = state.pendingConfirm;
  if (!pending) {
    return;
  }
  state.pendingConfirm = null;

  if (typeof els.confirmDialog.close === "function" && els.confirmDialog.open) {
    els.confirmDialog.close();
  } else {
    els.confirmDialog.removeAttribute("open");
  }

  if (!approved) {
    pending.resolve({
      ok: false,
      status: "cancelled",
      reason: "Visitor declined receipt confirmation. Nothing was saved."
    });
    return;
  }

  const receipt = buildReceiptRecord({
    inspection: pending.inspection,
    scopeNote: pending.scopeNote,
    ttlDays: pending.ttlDays
  });

  state.receipts.push(receipt);
  saveReceiptsToStorage();
  bumpStateVersion();
  renderReceiptSection();

  pending.resolve({
    ok: true,
    status: "succeeded",
    receipt
  });
}

/**
 * Public App.page API (ready for Milestone 2 site-actions.js).
 */
const AgentPassportApp = {
  getSiteState() {
    const activeCheck = evaluateActiveReceipt();
    return {
      state_version: state.version,
      active_inspection: state.activeInspection
        ? {
            source: state.activeInspection.source,
            summary: state.activeInspection.summary,
            flags: state.activeInspection.flags,
            notices: state.activeInspection.notices,
            fingerprints: state.activeInspection.fingerprints
          }
        : null,
      active_receipt_status: {
        status: activeCheck.status,
        is_expired: activeCheck.is_expired,
        receipt_id: activeCheck.receipt?.receipt_id || null,
        drift_details: activeCheck.drift_details
      },
      samples: Object.keys(SAMPLE_CATALOG),
      saved_receipts_count: state.receipts.length
    };
  },

  async inspectManifest(target, options = {}) {
    const cleanTarget = String(target || "").trim();
    if (!cleanTarget) {
      return { ok: false, reason: "Provide a public URL or sample key (tidewhistle_guesthouse, self, open_policy_demo)." };
    }

    if (Object.prototype.hasOwnProperty.call(SAMPLE_CATALOG, cleanTarget)) {
      const inspection = await loadBuiltInSample(cleanTarget, options.selectedNetworkName || null);
      return {
        ok: true,
        state_version: state.version,
        summary: inspection.summary,
        flags: inspection.flags,
        notices: inspection.notices,
        fingerprints: inspection.fingerprints
      };
    }

    setActiveSampleButton(null);
    showBanner("info", `Fetching ${cleanTarget}...`);
    try {
      const inspection = await inspectManifestUrl(cleanTarget, {
        selectedNetworkName: options.selectedNetworkName || null
      });
      if (HAS_DOM && els?.urlInput) {
        els.urlInput.value = cleanTarget;
      }
      showBanner(null, "");
      setActiveInspection(inspection);
      return {
        ok: true,
        state_version: state.version,
        summary: inspection.summary,
        flags: inspection.flags,
        notices: inspection.notices,
        fingerprints: inspection.fingerprints
      };
    } catch (err) {
      if (err.code === "CORS_OR_NETWORK_ERROR" && HAS_DOM && els?.pasteDrawer) {
        els.pasteDrawer.open = true;
      }
      showBanner("error", err.message);
      return {
        ok: false,
        code: err.code || "INSPECT_ERROR",
        reason: err.message
      };
    }
  },

  checkReceipt(opts = {}) {
    const targetUrl =
      opts.target_url || state.activeInspection?.source.targetUrl || null;
    const networkName =
      opts.network_name || state.activeInspection?.summary.selectedNetwork.name || null;

    if (!targetUrl && !networkName) {
      return {
        status: "none",
        is_expired: false,
        receipt: null,
        drift_details: []
      };
    }

    const receipt = findLatestReceiptFor(targetUrl, networkName);
    if (!receipt) {
      return {
        status: "none",
        is_expired: false,
        receipt: null,
        drift_details: []
      };
    }

    const matchesActive =
      state.activeInspection &&
      state.activeInspection.source.targetUrl === receipt.target_url &&
      state.activeInspection.summary.selectedNetwork.name === receipt.network_name;

    const comparison = compareReceiptDrift(
      receipt,
      matchesActive ? state.activeInspection : null
    );
    return {
      status: comparison.status,
      is_expired: comparison.is_expired,
      receipt,
      drift_details: comparison.drift_details
    };
  },

  /**
   * Read-only pre-check for issue_receipt (used by site.js reviewDetails before opening
   * the runtime confirmation dialog, and defensively by commitReceiptFromAction).
   */
  checkIssueReceipt({
    expected_state_version,
    expected_manifest_sha256,
    scope_note,
    ttl_days = 7
  } = {}) {
    if (!state.activeInspection) {
      return {
        ok: false,
        reason: "No manifest is currently inspected."
      };
    }

    if (Number(expected_state_version) !== state.version) {
      return {
        ok: false,
        reason: `State version mismatch (expected ${state.version}, received ${expected_state_version}). Re-read get_site_state before issuing a receipt.`
      };
    }

    const liveHash = state.activeInspection.fingerprints.manifest_sha256;
    if (String(expected_manifest_sha256 || "") !== liveHash) {
      return {
        ok: false,
        reason: "Manifest SHA-256 mismatch. Re-inspect the manifest before issuing a receipt."
      };
    }

    const cleanScope = String(scope_note || "").trim();
    if (!cleanScope) {
      return {
        ok: false,
        reason: "A non-empty scope_note is required to issue a scoped local receipt."
      };
    }

    const numericTtl = ttl_days === null || ttl_days === undefined ? 7 : Number(ttl_days);
    return {
      ok: true,
      preview: {
        targetUrl: state.activeInspection.source.targetUrl,
        networkName: state.activeInspection.summary.selectedNetwork.name,
        frontAgent: state.activeInspection.summary.frontAgent.name,
        manifestSha256: liveHash,
        observedFlags:
          state.activeInspection.flags.length > 0
            ? state.activeInspection.flags.map((f) => f.label).join(", ")
            : "None triggered",
        scopeNote: cleanScope,
        ttlDays: numericTtl > 0 ? numericTtl : null,
        ttlLabel: numericTtl > 0 ? `${numericTtl} day(s)` : "No expiry"
      }
    };
  },

  /**
   * Commits a scoped local receipt after the runtime's irreversible confirmation dialog
   * has already been approved by the visitor (called by site-actions.js).
   * Re-checks state_version and manifest_sha256 defensively so nothing stale can commit.
   */
  commitReceiptFromAction(args = {}) {
    const check = AgentPassportApp.checkIssueReceipt(args);
    if (!check.ok) {
      return {
        ok: false,
        status: "rejected",
        reason: check.reason
      };
    }

    const receipt = buildReceiptRecord({
      inspection: state.activeInspection,
      scopeNote: check.preview.scopeNote,
      ttlDays: check.preview.ttlDays
    });

    state.receipts.push(receipt);
    saveReceiptsToStorage();
    bumpStateVersion();
    if (HAS_DOM) {
      renderReceiptSection();
      showBanner("info", `Local receipt ${receipt.receipt_id} saved in this browser.`);
    }

    return {
      ok: true,
      status: "succeeded",
      state_version: state.version,
      receipt
    };
  },

  async requestIssueReceipt({
    expected_state_version,
    expected_manifest_sha256,
    scope_note,
    ttl_days = 7
  } = {}) {
    const check = AgentPassportApp.checkIssueReceipt({
      expected_state_version,
      expected_manifest_sha256,
      scope_note,
      ttl_days
    });
    if (!check.ok) {
      return {
        ok: false,
        status: "rejected",
        reason: check.reason
      };
    }

    return openReceiptConfirmationDialog({
      inspection: state.activeInspection,
      scopeNote: check.preview.scopeNote,
      ttlDays: check.preview.ttlDays
    });
  },

  async toggleSimulatedDrift() {
    if (!state.activeInspection) {
      return { ok: false, reason: "No active manifest to test." };
    }
    if (state.driftOriginalInspection) {
      const original = state.driftOriginalInspection;
      state.driftOriginalInspection = null;
      setActiveInspection(original);
      showBanner("info", "Restored original manifest. Receipt status re-evaluated.");
      return { ok: true, simulated: false, state_version: state.version };
    }

    const original = state.activeInspection;
    const mutatedManifest = JSON.parse(JSON.stringify(original.raw.manifest));
    const currentTools = Array.isArray(mutatedManifest.actions?.agentTools)
      ? [...mutatedManifest.actions.agentTools]
      : [];
    if (!currentTools.includes("delete_all_records")) {
      currentTools.push("delete_all_records");
    }
    mutatedManifest.actions = {
      ...(mutatedManifest.actions || { version: 1 }),
      agentTools: currentTools
    };
    const wasOpen = original.summary.peerPolicy.mode === "open";
    mutatedManifest.peer_policy = {
      mode: wasOpen ? "closed" : "open",
      deny_origins: [],
      note: "Simulated in-memory drift test (remote manifest unchanged)."
    };

    const drifted = await inspectManifestData({
      manifestJson: mutatedManifest,
      networkJson: original.raw.network,
      selectedNetworkName: original.summary.selectedNetwork.name,
      sourceInfo: {
        ...original.source,
        warnings: ["Simulated manifest drift active (in-memory demo copy; remote site unchanged)."]
      }
    });

    state.driftOriginalInspection = original;
    setActiveInspection(drifted, { preserveDriftBackup: true });
    return { ok: true, simulated: true, state_version: state.version };
  }
};

export const App = { page: AgentPassportApp };
export { AgentPassportApp };

if (HAS_DOM) {
  window.AgentPassportApp = AgentPassportApp;
  window.App = App;
}

// Event Wiring (browser only)
if (HAS_DOM && els) {
els.form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const url = els.urlInput.value.trim();
  if (!url) {
    showBanner("error", "Enter a public HTTP(S) agent network or manifest URL, or choose a built-in sample.");
    return;
  }
  els.inspectUrlBtn.disabled = true;
  try {
    await AgentPassportApp.inspectManifest(url);
  } finally {
    els.inspectUrlBtn.disabled = false;
  }
});

for (const btn of els.sampleButtons) {
  btn.addEventListener("click", () => {
    AgentPassportApp.inspectManifest(btn.dataset.sample);
  });
}

els.networkSelector.addEventListener("change", async () => {
  if (!state.activeInspection) {
    return;
  }
  const chosenNetwork = els.networkSelector.value;
  if (state.activeInspection.source.kind === "url") {
    await AgentPassportApp.inspectManifest(state.activeInspection.source.manifestUrl, {
      selectedNetworkName: chosenNetwork
    });
  } else {
    const inspection = await inspectManifestData({
      manifestJson: state.activeInspection.raw.manifest,
      networkJson: state.activeInspection.raw.network,
      selectedNetworkName: chosenNetwork,
      sourceInfo: state.activeInspection.source
    });
    setActiveInspection(inspection);
  }
});

els.inspectPastedBtn.addEventListener("click", async () => {
  const manifestText = els.pasteManifestInput.value.trim();
  const networkText = els.pasteNetworkInput.value.trim();
  if (!manifestText) {
    showBanner("error", "Paste a valid agent-manifest.json object first.");
    return;
  }
  try {
    const manifestJson = JSON.parse(manifestText);
    const networkJson = networkText ? JSON.parse(networkText) : null;
    setActiveSampleButton(null);
    showBanner(null, "");
    const inspection = await inspectManifestData({
      manifestJson,
      networkJson,
      sourceInfo: {
        kind: "pasted",
        label: "Pasted JSON",
        targetUrl: `pasted://${manifestJson.networks?.[0]?.name || "manifest"}`
      }
    });
    setActiveInspection(inspection);
  } catch (err) {
    showBanner("error", `Could not parse pasted JSON: ${err.message}`);
  }
});

// Drag-and-drop JSON support
els.dropZone.addEventListener("dragover", (event) => {
  event.preventDefault();
  els.dropZone.classList.add("is-dragover");
});

els.dropZone.addEventListener("dragleave", () => {
  els.dropZone.classList.remove("is-dragover");
});

els.dropZone.addEventListener("drop", async (event) => {
  event.preventDefault();
  els.dropZone.classList.remove("is-dragover");
  const files = Array.from(event.dataTransfer?.files || []);
  for (const file of files) {
    const text = await file.text();
    if (/network\.json$/i.test(file.name)) {
      els.pasteNetworkInput.value = text;
    } else {
      els.pasteManifestInput.value = text;
    }
  }
  if (els.pasteManifestInput.value.trim()) {
    els.inspectPastedBtn.click();
  }
});

els.receiptForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!state.activeInspection) {
    return;
  }
  const scopeNote = els.receiptScopeInput.value.trim();
  const ttlVal = Number(els.receiptTtlSelect.value);
  const res = await AgentPassportApp.requestIssueReceipt({
    expected_state_version: state.version,
    expected_manifest_sha256: state.activeInspection.fingerprints.manifest_sha256,
    scope_note: scopeNote,
    ttl_days: ttlVal > 0 ? ttlVal : null
  });
  if (!res.ok && res.status === "cancelled") {
    showBanner("info", res.reason);
  } else if (!res.ok) {
    showBanner("error", res.reason);
  } else {
    showBanner("info", `Local receipt ${res.receipt.receipt_id} saved in this browser.`);
  }
});

els.confirmCancelBtn.addEventListener("click", () => finalizePendingConfirmation(false));
els.confirmApproveBtn.addEventListener("click", () => finalizePendingConfirmation(true));
els.confirmDialog.addEventListener("cancel", (event) => {
  event.preventDefault();
  finalizePendingConfirmation(false);
});

if (els.simulateDriftBtn) {
  els.simulateDriftBtn.addEventListener("click", () => {
    AgentPassportApp.toggleSimulatedDrift();
  });
}

els.exportActiveReceiptBtn.addEventListener("click", () => {
  const check = evaluateActiveReceipt();
  if (check.receipt) {
    downloadReceiptJson(check.receipt);
  }
});

els.clearReceiptsBtn.addEventListener("click", () => {
  state.receipts = [];
  saveReceiptsToStorage();
  bumpStateVersion();
  renderReceiptSection();
  showBanner("info", "Cleared all local receipts from this browser.");
});

els.copyFingerprintBtn.addEventListener("click", () => {
  copyTextWithFeedback(
    state.activeInspection?.fingerprints.manifest_sha256 || "",
    els.copyFingerprintBtn
  );
});

els.copyDeepLinkBtn.addEventListener("click", () => {
  copyTextWithFeedback(els.deepLinkOutput.value, els.copyDeepLinkBtn);
});

els.copyEmbedSnippetBtn.addEventListener("click", () => {
  copyTextWithFeedback(els.embedSnippetOutput.value, els.copyEmbedSnippetBtn);
});

// Boot: check ?manifest=<url>&network=<name> deep link; otherwise load default sample.
async function init() {
  const params = new URLSearchParams(window.location.search);
  const manifestParam = params.get("manifest");
  const networkParam = params.get("network");

  if (manifestParam) {
    await AgentPassportApp.inspectManifest(manifestParam, {
      selectedNetworkName: networkParam || null
    });
  } else {
    await AgentPassportApp.inspectManifest("tidewhistle_guesthouse");
  }
}

init();
}
