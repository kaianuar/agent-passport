import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import test from "node:test";
import { registerActions } from "../bridge/bridge-actions.js";
import { ActionRegistry } from "../runtime/actions.js";

// Node's fetch has no file: handler; the browser loads these same URLs over HTTP(S).
const realFetch = globalThis.fetch;
globalThis.fetch = async (input, init) => {
  const url = typeof input === "string" ? input : input.url;
  if (url.startsWith("file:")) {
    const body = await readFile(fileURLToPath(url), "utf8");
    return new Response(body, { status: 200, headers: { "content-type": "application/json" } });
  }
  return realFetch(input, init);
};

function registry() {
  const reg = new ActionRegistry();
  registerActions({ register: (definition) => reg.register({ base: "https://agent-passport-ruby.vercel.app/bridge", network: "agent_passport" }, definition) });
  return reg;
}

test("bridge shares only public reads with every site", () => {
  const entries = [...registry().entries.values()];
  assert.deepEqual(entries.map((e) => e.name).sort(), [
    "inspect_public_manifest",
    "list_public_samples",
    "preview_public_drift",
    "verify_public_match",
  ]);
  for (const entry of entries) {
    assert.equal(entry.effect, "read");
    assert.equal(entry.availability, "bridge");
    assert.deepEqual(entry.callerOrigins, ["*"]);
  }
});

test("list_public_samples returns the public sample catalog", async () => {
  const entry = [...registry().entries.values()].find((e) => e.name === "list_public_samples");
  const result = await entry.execute({});
  assert.equal(result.ok, true);
  assert.deepEqual(result.samples.map((s) => s.id), ["tidewhistle_guesthouse", "self", "open_policy_demo"]);
});

test("inspect_public_manifest computes the same normalized result on a built-in sample", async () => {
  const entry = [...registry().entries.values()].find((e) => e.name === "inspect_public_manifest");
  const result = await entry.execute({ target: "open_policy_demo" });
  assert.equal(result.ok, true);
  assert.equal(result.summary.selectedNetwork.name, "harbor_hub_concierge");
  assert.match(result.fingerprints.manifest_sha256, /^sha256:[0-9a-f]{64}$/);
  assert.equal(result.raw, undefined);
});

test("verify_public_match checks caller-supplied fingerprints without reading local receipts", async () => {
  const reg = registry();
  const inspect = [...reg.entries.values()].find((e) => e.name === "inspect_public_manifest");
  const live = await inspect.execute({ target: "open_policy_demo" });
  const verify = [...reg.entries.values()].find((e) => e.name === "verify_public_match");
  const match = await verify.execute({ target: "open_policy_demo", expected_manifest_sha256: live.fingerprints.manifest_sha256 });
  assert.equal(match.ok, true);
  assert.equal(match.matches_manifest, true);
  assert.equal(match.matches_network, null);
  const mismatch = await verify.execute({ target: "open_policy_demo", expected_manifest_sha256: "sha256:" + "0".repeat(64) });
  assert.equal(mismatch.matches_manifest, false);
});

test("preview_public_drift reports drift from a caller-supplied receipt", async () => {
  const reg = registry();
  const inspect = [...reg.entries.values()].find((e) => e.name === "inspect_public_manifest");
  const live = await inspect.execute({ target: "open_policy_demo" });
  const preview = [...reg.entries.values()].find((e) => e.name === "preview_public_drift");
  const receipt = {
    manifest_sha256: "sha256:" + "0".repeat(64),
    observed_flags: [],
    snapshot: { peer_policy_mode: "open" },
  };
  const result = await preview.execute({ target: "open_policy_demo", receipt_json: JSON.stringify(receipt) });
  assert.equal(result.ok, true);
  assert.equal(result.status, "drifted");
  assert.ok(result.drift_details.some((line) => line.includes("Manifest SHA-256 changed")));
  assert.equal(result.live_fingerprints.manifest_sha256, live.fingerprints.manifest_sha256);
});
