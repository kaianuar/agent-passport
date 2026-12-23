// Public reads Agent Passport shares with other agent sites through its action bridge.
// The build names this file in bridge/agent-manifest.json ("actions.module").
//
// Every action below reads only public files on this origin (the root manifest and the
// built-in samples) or a public HTTP(S) URL the caller names, and computes the same
// normalized summary, neutral flags, SHA-256 fingerprints and drift details that the
// public inspector page computes. No action reads the page's active inspection, saved
// localStorage receipts or visitor state, and no action changes anything.
import {
  compareReceiptDrift,
  inspectManifestData,
  inspectManifestUrl
} from "../passport-core.js";

/** Built-in sample catalog, matching the public sample buttons on index.html. */
const SAMPLE_CATALOG = {
  tidewhistle_guesthouse: {
    id: "tidewhistle_guesthouse",
    label: "Tidewhistle Guesthouse (Official Sample)",
    manifestPath: "../samples/tidewhistle_guesthouse.manifest.json",
    networkPath: "../samples/tidewhistle_guesthouse.network.json",
    targetUrl: "sample://tidewhistle_guesthouse/tidewhistle_guesthouse"
  },
  self: {
    id: "self",
    label: "Agent Passport (Self)",
    liveManifestPath: "../agent-manifest.json",
    previewManifestPath: "../samples/self_preview.manifest.json",
    previewNetworkPath: "../samples/self_preview.network.json",
    targetUrl: "sample://agent_passport/agent_passport"
  },
  open_policy_demo: {
    id: "open_policy_demo",
    label: "Open-Policy Demo (All 5 Flags)",
    manifestPath: "../samples/open_policy_demo.manifest.json",
    networkPath: "../samples/open_policy_demo.network.json",
    targetUrl: "sample://open_policy_demo/harbor_hub_concierge"
  }
};

class BridgeActions {
  /**
   * Exact origins for reads or writes that are not public. Empty today: no restricted
   * action and no write is shared. Never put "*" here.
   */
  static CALLERS = [];

  /** Any site, for reads that return only what the public inspector page shows. */
  static EVERY_SITE = ["*"];

  static registerActions(actions) {
    actions.register(BridgeActions.listPublicSamplesAction());
    actions.register(BridgeActions.inspectPublicManifestAction());
    actions.register(BridgeActions.verifyPublicMatchAction());
    actions.register(BridgeActions.previewPublicDriftAction());
  }

  static listPublicSamplesAction() {
    return {
      name: "list_public_samples",
      description: "List the built-in public sample manifests the Agent Passport page offers (keys, labels and target URLs). Changes nothing.",
      effect: "read",
      availability: "bridge",
      callerOrigins: BridgeActions.EVERY_SITE,
      inputSchema: {
        type: "object",
        properties: {},
        additionalProperties: false,
      },
      execute: BridgeActions.listPublicSamples,
    };
  }

  static listPublicSamples() {
    return {
      ok: true,
      samples: Object.values(SAMPLE_CATALOG).map(({ id, label, targetUrl }) => ({ id, label, targetUrl })),
    };
  }

  static inspectPublicManifestAction() {
    return {
      name: "inspect_public_manifest",
      description: "Inspect a public HTTP(S) Open Agentic Web URL (network URL, agent-manifest.json URL or site root) or a built-in sample key ('tidewhistle_guesthouse', 'self', 'open_policy_demo'). Returns the same normalized summary, neutral flags, notices and SHA-256 fingerprints as the public page, without changing any state. Returns ok false with a reason on CORS, HTTP or missing-network errors.",
      effect: "read",
      availability: "bridge",
      callerOrigins: BridgeActions.EVERY_SITE,
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["target"],
        properties: {
          target: {
            type: "string",
            minLength: 1,
            maxLength: 2048,
            description: "A public HTTP(S) network or manifest URL, or a built-in sample key.",
          },
          selected_network_name: {
            type: "string",
            minLength: 1,
            maxLength: 200,
            description: "Optional network name when the manifest declares several networks.",
          },
        },
      },
      execute: BridgeActions.inspectPublicManifest,
    };
  }

  static async inspectPublicManifest(args) {
    try {
      const inspection = await BridgeActions.inspectTarget(args.target, args.selected_network_name || null);
      return BridgeActions.publicResult(inspection);
    } catch (error) {
      return { ok: false, code: error.code || "INSPECT_ERROR", reason: error.message };
    }
  }

  static verifyPublicMatchAction() {
    return {
      name: "verify_public_match",
      description: "Compare caller-supplied expected SHA-256 fingerprints against the live public inspection of a URL or built-in sample key. Returns whether they match, plus the live fingerprints and flag IDs. Reads no visitor receipts and changes nothing.",
      effect: "read",
      availability: "bridge",
      callerOrigins: BridgeActions.EVERY_SITE,
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["target", "expected_manifest_sha256"],
        properties: {
          target: {
            type: "string",
            minLength: 1,
            maxLength: 2048,
            description: "A public HTTP(S) network or manifest URL, or a built-in sample key.",
          },
          expected_manifest_sha256: {
            type: "string",
            minLength: 10,
            maxLength: 128,
            description: "Expected manifest fingerprint, such as 'sha256:<64-hex>'.",
          },
          expected_network_sha256: {
            type: "string",
            minLength: 10,
            maxLength: 128,
            description: "Optional expected network definition fingerprint.",
          },
          selected_network_name: {
            type: "string",
            minLength: 1,
            maxLength: 200,
            description: "Optional network name when the manifest declares several networks.",
          },
        },
      },
      execute: BridgeActions.verifyPublicMatch,
    };
  }

  static async verifyPublicMatch(args) {
    try {
      const inspection = await BridgeActions.inspectTarget(args.target, args.selected_network_name || null);
      const live = inspection.fingerprints || {};
      const matchesManifest = live.manifest_sha256 === args.expected_manifest_sha256;
      const matchesNetwork = args.expected_network_sha256 === undefined
        ? null
        : live.network_sha256 === args.expected_network_sha256;
      return {
        ok: true,
        matches_manifest: matchesManifest,
        matches_network: matchesNetwork,
        fingerprints: live,
        observed_flags: (inspection.flags || []).map((flag) => flag.id),
        target_url: inspection.source.targetUrl,
        network_name: inspection.summary.selectedNetwork.name,
      };
    } catch (error) {
      return { ok: false, code: error.code || "VERIFY_ERROR", reason: error.message };
    }
  }

  static previewPublicDriftAction() {
    return {
      name: "preview_public_drift",
      description: "Preview manifest or network drift between a caller-supplied receipt JSON (from Agent Passport's export) and the live public inspection of a target URL or built-in sample key. Uses compareReceiptDrift with the same rules as the public page, reads no local browser receipts and changes nothing.",
      effect: "read",
      availability: "bridge",
      callerOrigins: BridgeActions.EVERY_SITE,
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["target", "receipt_json"],
        properties: {
          target: {
            type: "string",
            minLength: 1,
            maxLength: 2048,
            description: "A public HTTP(S) network or manifest URL, or a built-in sample key.",
          },
          receipt_json: {
            type: "string",
            minLength: 2,
            maxLength: 20000,
            description: "JSON text of a local inspection receipt record supplied by the caller.",
          },
          selected_network_name: {
            type: "string",
            minLength: 1,
            maxLength: 200,
            description: "Optional network name when the manifest declares several networks.",
          },
        },
      },
      execute: BridgeActions.previewPublicDrift,
    };
  }

  static async previewPublicDrift(args) {
    let receipt;
    try {
      receipt = JSON.parse(args.receipt_json);
    } catch {
      return { ok: false, code: "INVALID_RECEIPT", reason: "receipt_json is not valid JSON." };
    }
    if (!receipt || typeof receipt !== "object" || Array.isArray(receipt)) {
      return { ok: false, code: "INVALID_RECEIPT", reason: "receipt_json must hold an object." };
    }
    try {
      const inspection = await BridgeActions.inspectTarget(args.target, args.selected_network_name || null);
      const comparison = compareReceiptDrift(receipt, inspection);
      return {
        ok: true,
        status: comparison.status,
        is_expired: comparison.is_expired,
        drift_details: comparison.drift_details,
        live_fingerprints: inspection.fingerprints,
        target_url: inspection.source.targetUrl,
        network_name: inspection.summary.selectedNetwork.name,
      };
    } catch (error) {
      return { ok: false, code: error.code || "DRIFT_ERROR", reason: error.message };
    }
  }

  /** Strip raw JSON blobs; everything else matches the public page's read result. */
  static publicResult(inspection) {
    return {
      ok: true,
      specVersion: inspection.specVersion,
      source: inspection.source,
      summary: inspection.summary,
      flags: inspection.flags,
      notices: inspection.notices,
      fingerprints: inspection.fingerprints,
    };
  }

  /** Inspect a public URL or one of the built-in samples, with no page state involved. */
  static async inspectTarget(target, selectedNetworkName = null) {
    const cleanTarget = String(target || "").trim();
    if (!cleanTarget) {
      throw new Error("Provide a public URL or sample key (tidewhistle_guesthouse, self, open_policy_demo).");
    }

    if (Object.prototype.hasOwnProperty.call(SAMPLE_CATALOG, cleanTarget)) {
      const sample = SAMPLE_CATALOG[cleanTarget];
      if (cleanTarget === "self") {
        try {
          const liveManifestUrl = new URL(sample.liveManifestPath, import.meta.url).href;
          const inspection = await inspectManifestUrl(liveManifestUrl, { selectedNetworkName });
          inspection.source.kind = "self_live";
          inspection.source.label = "Agent Passport (Self - Live)";
          return inspection;
        } catch {
          const [manifestJson, networkJson] = await Promise.all([
            BridgeActions.fetchLocalJson(sample.previewManifestPath),
            BridgeActions.fetchLocalJson(sample.previewNetworkPath)
          ]);
          return inspectManifestData({
            manifestJson,
            networkJson,
            selectedNetworkName,
            sourceInfo: {
              kind: "sample",
              label: "Agent Passport (Self - M1 Preview)",
              targetUrl: sample.targetUrl,
              manifestUrl: new URL(sample.previewManifestPath, import.meta.url).href,
              networkUrl: new URL(sample.previewNetworkPath, import.meta.url).href,
              previewNote:
                "M1 preview: root ./agent-manifest.json is not published yet, so showing samples/self_preview.manifest.json."
            }
          });
        }
      }

      const [manifestJson, networkJson] = await Promise.all([
        BridgeActions.fetchLocalJson(sample.manifestPath),
        BridgeActions.fetchLocalJson(sample.networkPath)
      ]);
      return inspectManifestData({
        manifestJson,
        networkJson,
        selectedNetworkName,
        sourceInfo: {
          kind: "sample",
          label: sample.label,
          targetUrl: sample.targetUrl,
          manifestUrl: new URL(sample.manifestPath, import.meta.url).href,
          networkUrl: new URL(sample.networkPath, import.meta.url).href
        }
      });
    }

    return inspectManifestUrl(cleanTarget, { selectedNetworkName });
  }

  static async fetchLocalJson(relativePath) {
    const response = await fetch(new URL(relativePath, import.meta.url).href, {
      method: "GET",
      credentials: "omit"
    });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status} when fetching ${relativePath}.`);
    }
    return response.json();
  }
}

// The bridge calls the module's registerActions export.
export const registerActions = BridgeActions.registerActions;
