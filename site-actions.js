// Registers Agent Passport's operations with the Open Agentic Web browser runtime.
// agent-manifest.json loads this module through "actions.module". Only the names in
// "actions.agentTools" become model tools, called website_<name>.
//
// app.js is imported by the exact same URL that index.html uses so there is one page state.
import { App } from "./app.js";

/**
 * Describes Agent Passport's operations as actions the browser agents can call.
 *
 * Each action wraps a method on App.page so the assistant and manual UI share one set
 * of rules. The runtime validates arguments against inputSchema before execute runs,
 * and asks the visitor to confirm "irreversible" actions first.
 */
class SiteActions {
  /**
   * Register every site action with the runtime.
   *
   * :param actions: The runtime registry facade with a register(definition) method.
   */
  static registerActions(actions) {
    actions.register(SiteActions.getSiteStateAction());
    actions.register(SiteActions.inspectManifestAction());
    actions.register(SiteActions.checkReceiptAction());
    actions.register(SiteActions.issueReceiptAction());
  }

  /**
   * Describe the read action that returns current page state and active inspection.
   *
   * :return: The action definition.
   */
  static getSiteStateAction() {
    return {
      name: "get_site_state",
      description:
        "Read the current page state: monotonic state_version, currently inspected manifest summary, observed neutral flags, SHA-256 fingerprints, active receipt status, built-in sample keys, and saved local receipt count. Call this before answering about the loaded manifest and again in the same turn before calling website_issue_receipt.",
      effect: "read",
      inputSchema: {
        type: "object",
        properties: {},
        additionalProperties: false,
      },
      execute: SiteActions.getSiteState,
    };
  }

  static getSiteState() {
    return App.page.getSiteState();
  }

  /**
   * Describe the read action that loads and inspects a public URL or built-in sample.
   *
   * :return: The action definition.
   */
  static inspectManifestAction() {
    return {
      name: "inspect_manifest",
      description:
        "Load and inspect a public Open Agentic Web URL (network URL, agent-manifest.json URL, or site root) or one of the built-in samples ('tidewhistle_guesthouse', 'self', 'open_policy_demo'). Updates the visible summary on the page and returns the normalized fields, neutral flags, SHA-256 fingerprints, and updated state_version. Returns ok false with a reason on CORS, HTTP, or missing-network errors.",
      effect: "read",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["target"],
        properties: {
          target: {
            type: "string",
            minLength: 1,
            maxLength: 2048,
            description:
              "A public HTTP(S) agent network or manifest URL, or a sample key: 'tidewhistle_guesthouse', 'self', or 'open_policy_demo'.",
          },
        },
      },
      execute: SiteActions.inspectManifest,
    };
  }

  static inspectManifest(args) {
    return App.page.inspectManifest(args.target);
  }

  /**
   * Describe the read action that checks local receipt status and manifest drift.
   *
   * :return: The action definition.
   */
  static checkReceiptAction() {
    return {
      name: "check_receipt",
      description:
        "Check whether a scoped local receipt exists in this browser's localStorage for the currently inspected target (or an optional target_url / network_name), and compare its stored SHA-256 fingerprint against the live manifest to report 'none', 'valid_match', 'drifted' (with diff details), or 'expired'. Changes nothing.",
      effect: "read",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        properties: {
          target_url: {
            type: "string",
            maxLength: 2048,
            description: "Optional target URL to check. Omit to check the currently inspected manifest.",
          },
          network_name: {
            type: "string",
            maxLength: 200,
            description: "Optional network name to check. Omit to check the currently inspected network.",
          },
        },
      },
      execute: SiteActions.checkReceipt,
    };
  }

  static checkReceipt(args) {
    return App.page.checkReceipt(args || {});
  }

  /**
   * Describe the irreversible action that records a scoped local receipt.
   *
   * :return: The action definition.
   */
  static issueReceiptAction() {
    return {
      name: "issue_receipt",
      description:
        "Record a scoped local inspection receipt in this browser's localStorage for the currently inspected manifest. In the same turn before calling this, call website_get_site_state and pass its exact state_version and fingerprints.manifest_sha256. The browser asks the visitor to confirm before saving. Fails closed if the state version or SHA-256 no longer matches. Local record only: not a cryptographic signature or remote permission grant.",
      effect: "irreversible",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["expected_state_version", "expected_manifest_sha256", "scope_note"],
        properties: {
          expected_state_version: {
            type: "integer",
            minimum: 1,
            description: "The current state_version from website_get_site_state in this turn.",
          },
          expected_manifest_sha256: {
            type: "string",
            minLength: 10,
            maxLength: 128,
            description: "The current fingerprints.manifest_sha256 from website_get_site_state in this turn.",
          },
          scope_note: {
            type: "string",
            minLength: 1,
            maxLength: 240,
            description: "Short plain-language note describing the visitor's intended scope for this site.",
          },
          ttl_days: {
            type: "integer",
            minimum: 0,
            maximum: 365,
            description: "Optional local reminder expiry in days (0 for no expiry; default 7).",
          },
        },
      },
      execute: SiteActions.issueReceipt,
    };
  }

  static issueReceipt(args) {
    return App.page.commitReceiptFromAction(args);
  }
}

// The runtime calls the module's registerActions export.
export const registerActions = SiteActions.registerActions;
