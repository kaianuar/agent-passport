# Agent Passport v1: Demo Recording Teleprompter

- **Target length:** 1:45 (max 1:55)
- **Total spoken words:** 220 words
- **Live URL:** `https://agent-passport-ruby.vercel.app`

---

## 60-Second Pre-Recording Setup Checklist

1. **Browser window:** Open `https://agent-passport-ruby.vercel.app` in a clean 1280x720 (or 1440x900) browser window at 100% zoom, bookmarks bar hidden.
2. **Reset local receipts:** In the **Local Scoped Receipt** panel, click **Clear All** so the status badge starts on `No receipt`.
3. **Configure BYOK key once:** Open the **AI model settings** panel in the Assistant section, paste your API key (Otari, OpenRouter, or Google AI Studio), and save. Close the settings panel so the key is never visible on camera.
4. **Load starting sample:** Click the **Tidewhistle Guesthouse** sample button so the summary grid and flags are ready at `0:00`.
5. **Warm-up test:** Send Prompt 1 once off-camera to verify fast model latency, then refresh the page (your BYOK key stays saved; receipts stay empty).
6. **Copy-paste ready:** Keep the two prompts below in a side note or clipboard manager so you do not type live on camera.

---

## Exact Copy-Paste Chat Prompts

### Prompt 1 (Beat 1: Safe Read Passes)
```text
What does the currently loaded manifest allow, and do I have a local receipt for it?
```
*Triggers `website_get_site_state` and `website_check_receipt` with zero confirmation dialog.*

### Prompt 2 (Beat 2: Fail-Closed Cancel, then Beat 3: Confirmed Save)
```text
Issue a scoped local receipt for the current manifest allowing read-only inspection.
```
*Triggers `website_issue_receipt` and pauses at the browser confirmation dialog ("Save this scoped local receipt?"). Run once and click **Don't save**, then send again and click **Save local receipt**.*

---

## Timed Shot-by-Shot Script (220 Spoken Words)

| Time | `[ACTION]` | `[SPEAK]` |
| :--- | :--- | :--- |
| **0:00 - 0:18** | Show the full page at `https://agent-passport-ruby.vercel.app` with the header, URL input bar, and **Tidewhistle Guesthouse** loaded. Slowly sweep cursor over the title and sample buttons. | "Before letting a website's agent network act for you, you should see what it declares. Agent Passport is a static, zero-server Open Agentic Web site that inspects public manifests, surfaces factual flags without a security verdict, and saves scoped local receipts." *(41 words)* |
| **0:18 - 0:48** | Scroll briefly across the 8 summary fields, highlight the **Manifest SHA-256** bar, and hover the **State-changing actions** flag. Paste and send **Prompt 1** in the Assistant chat. Point to the tool trace/reply completing immediately without a popup. | "Here is the Tidewhistle Guesthouse sample. One view shows eight summary fields, a manifest fingerprint, and a neutral flag for state-changing actions like placing or cancelling a booking. I ask the in-browser assistant what this manifest allows and whether I have a receipt. Both tools are read-only, so they run right away with no confirmation popup, and the assistant answers directly from the loaded page state." *(66 words)* |
| **0:48 - 1:20** | Paste and send **Prompt 2**. When the confirmation dialog (**Save this scoped local receipt?**) opens, pause 2 seconds on the target URL, network name, fingerprint, and scope note. Click **Don't save**. Point to the **Local Scoped Receipt** badge staying on `No receipt`. | "Next, I ask the assistant to save a scoped local receipt for read-only inspection. Saving is marked irreversible in the site's action code, so the browser pauses and opens a confirmation dialog with the target URL, network, fingerprint, and scope note. Clicking Don't save fails closed. Nothing is written to storage, and the badge stays on No receipt." *(58 words)* |
| **1:20 - 1:45** | Send **Prompt 2** again. When the dialog opens, click **Save local receipt**. Point to the badge flipping to `Verified match` and the **Export Receipt JSON** button appearing in the saved list. Hold on the clean workspace for 2 seconds before stopping. | "Now I send the request again and click Save local receipt. The page verifies the state version and fingerprint, writes the receipt locally, and switches to Verified match. You can export the JSON or catch drift if the manifest changes later. No server, no signatures, no hidden writes. Just clear facts before an agent acts." *(55 words)* |
