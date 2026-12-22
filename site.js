// Mounts the Open Agentic Web assistant inside Agent Passport.
// Loaded via <script type="module" src="./site.js"></script>.
// Imports App from the exact same URL index.html uses so there is one page state.
import { App } from "./app.js";

/**
 * Boots the browser runtime in Agent Passport's assistant section.
 *
 * Points the runtime at this folder so agent-manifest.json, agent_passport.network.json,
 * and site-actions.js load from the same origin. Before irreversible issue_receipt runs,
 * shows a visitor-friendly confirmation dialog with exact manifest details and refuses
 * stale calls before any dialog opens.
 */
export class AssistantMount {
  /**
   * The first chat message once the visitor has configured a BYOK provider key.
   */
  static GREETING =
    "I can inspect public Open Agentic Web manifests, explain their policy and capability flags in plain language, check local receipts for drift, and record a scoped local receipt after you confirm.";

  /**
   * Confirmation dialog copy for irreversible site actions.
   * Each button is named after what it does so "Cancel" is never ambiguous.
   */
  static DIALOGS = {
    issue_receipt: {
      title: "Save this scoped local receipt?",
      sentence:
        "This records a local inspection receipt in this browser's localStorage. It is not a cryptographic signature, security verdict, or permission grant on other sites.",
      confirm: "Save local receipt",
      decline: "Don't save",
    },
  };

  /**
   * Boot the runtime and report status in #assistant-status.
   *
   * :return: The runtime engine, or null when boot failed.
   */
  static async start() {
    const status = document.querySelector("#assistant-status");
    const siteBase = new URL("./", import.meta.url).href;
    try {
      const { boot } = await import("./runtime/index.js");
      const booted = await boot("#agent-app", {
        originUrl: siteBase,
        sandboxWorkerUrl: new URL("runtime/sandbox-worker.js", siteBase).href,
      });
      AssistantMount.engine = booted.engine;
      AssistantMount.defaultReview = booted.engine.onActionConfirm;
      booted.engine.onActionConfirm = AssistantMount.review;
      AssistantMount.defaultConsent = booted.engine.onConsent;
      booted.engine.onConsent = AssistantMount.consent;

      const needsKey =
        !booted.engine.mockLLM &&
        (!booted.engine.byokKey || booted.engine.byokKey === "demo");
      if (status) {
        status.textContent = needsKey
          ? "Assistant needs your AI provider key. Add it in AI model settings below."
          : "Assistant connected to Agent Passport.";
      }
      if (!needsKey) {
        AssistantMount.greet();
      }
      return booted.engine;
    } catch (error) {
      if (status) {
        status.textContent =
          "The assistant could not load. You can still inspect manifests and issue local receipts directly on this page.";
      }
      console.error("Assistant startup failed", error);
      return null;
    }
  }

  /**
   * Replace the runtime's default greeting with GREETING.
   */
  static greet() {
    const first = document.querySelector("#ns-msgs .ns-msg.bot");
    if (first) {
      first.textContent = AssistantMount.GREETING;
    }
  }

  /**
   * Confirm irreversible actions before execute runs.
   *
   * :param items: Actions waiting for confirmation.
   * :return: True when the visitor confirms.
   */
  static async review(items) {
    let confirmed = false;
    const pageOrigin = new URL(document.URL).origin;
    if (items.length > 1) {
      for (const item of items) {
        if (item.origin === pageOrigin && Object.hasOwn(AssistantMount.DIALOGS, item.action)) {
          throw new Error(
            `Nothing ran. "${AssistantMount.DIALOGS[item.action].confirm}" needs its own confirmation, so ask the assistant to do that on its own.`
          );
        }
      }
    }
    const own = items.length === 1 && items[0].origin === pageOrigin;
    if (own && Object.hasOwn(AssistantMount.DIALOGS, items[0].action)) {
      const content = AssistantMount.dialogContent(items[0]);
      if (content.refusal) {
        throw new Error(content.refusal);
      }
      confirmed = await new Promise(AssistantMount.openDialog.bind(null, content));
    } else {
      confirmed = await AssistantMount.defaultReview(items);
    }
    AssistantMount.keepFocusInChat();
    return confirmed;
  }

  /**
   * Handle third-party consent cards if ever invoked.
   */
  static async consent(info) {
    const answer = AssistantMount.defaultConsent(info);
    AssistantMount.focusConsentCard();
    const decision = await answer;
    AssistantMount.keepFocusInChat();
    return decision;
  }

  static focusConsentCard() {
    const cards = document.querySelectorAll("#ns-msgs .ns-consent");
    const card = cards[cards.length - 1];
    const title = card ? card.querySelector(".ns-consent-title") : null;
    if (!title) {
      return;
    }
    card.setAttribute("role", "group");
    card.setAttribute("aria-label", title.textContent);
    const active = document.activeElement;
    if (active && active !== document.body && !active.closest("#agent-app")) {
      return;
    }
    title.tabIndex = -1;
    title.focus();
  }

  /**
   * Build plain-data confirmation dialog content (testable in Node).
   */
  static dialogContent(item) {
    let details = {};
    try {
      details = AssistantMount.reviewDetails(item.action, item.arguments) || {};
    } catch (error) {
      console.error("Could not add details to the confirmation dialog", error);
    }
    return {
      ...AssistantMount.DIALOGS[item.action],
      details: details,
      refusal: details.refusal,
      exact: `${item.action} on ${item.origin} (${item.effect})\n${JSON.stringify(item.arguments, null, 2)}`,
    };
  }

  /**
   * Read-only pre-check and human-readable details for issue_receipt.
   * Returns { refusal: reason } if state_version or manifest_sha256 fails closed.
   */
  static reviewDetails(action, args) {
    if (action === "issue_receipt") {
      const check = App.page.checkIssueReceipt(args);
      if (!check.ok) {
        return { refusal: check.reason };
      }
      const p = check.preview;
      return {
        "Target URL": p.targetUrl,
        "Network": p.networkName,
        "Front agent": p.frontAgent,
        "Manifest SHA-256": p.manifestSha256,
        "Observed flags": p.observedFlags,
        "Scoped note": p.scopeNote,
        "Expiry": p.ttlLabel,
      };
    }
    return {};
  }

  /**
   * Open the browser-owned confirmation dialog with focus on the heading.
   */
  static openDialog(content, resolve) {
    const dialog = document.createElement("dialog");
    dialog.className = "assistant-review";
    dialog.setAttribute("aria-labelledby", "assistant-review-title");

    const heading = document.createElement("h2");
    heading.id = "assistant-review-title";
    heading.textContent = content.title;
    heading.tabIndex = -1;
    heading.autofocus = true;

    const sentence = document.createElement("p");
    sentence.textContent = content.sentence;
    dialog.append(heading, sentence);

    const exact = document.createElement("details");
    const exactLabel = document.createElement("summary");
    exactLabel.textContent = "Technical details";
    const exactText = document.createElement("pre");
    exactText.textContent = content.exact;
    exact.append(exactLabel, exactText);

    const entries = Object.entries(content.details);
    if (entries.length) {
      const list = document.createElement("dl");
      for (const [label, value] of entries) {
        const term = document.createElement("dt");
        term.textContent = label;
        const description = document.createElement("dd");
        description.textContent = String(value);
        list.append(term, description);
      }
      dialog.append(list);
    } else {
      exact.open = true;
    }

    const confirmButton = document.createElement("button");
    confirmButton.textContent = content.confirm;
    confirmButton.addEventListener("click", dialog.close.bind(dialog, "confirm"));

    const declineButton = document.createElement("button");
    declineButton.className = "assistant-decline";
    declineButton.textContent = content.decline;
    declineButton.addEventListener("click", dialog.close.bind(dialog, "decline"));

    dialog.addEventListener("close", AssistantMount.finishDialog.bind(null, dialog, resolve));
    dialog.append(exact, confirmButton, declineButton);
    document.body.append(dialog);
    dialog.showModal();
  }

  static finishDialog(dialog, resolve) {
    dialog.remove();
    resolve(dialog.returnValue === "confirm");
  }

  static keepFocusInChat() {
    if (document.activeElement === document.body || document.activeElement === null) {
      document.querySelector("#ns-input")?.focus();
    }
  }
}

// Boot only in a browser. Node tests can import this file to check dialog copy and pre-checks.
if (typeof window !== "undefined") {
  await AssistantMount.start();
}
