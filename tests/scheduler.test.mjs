import assert from "node:assert/strict";
import { test } from "node:test";
import worker, { tick } from "../ops/scheduler/worker.mjs";

const now = Date.parse("2026-12-01T22:00:00Z");
const env = { GITHUB_ACTIONS_TOKEN: "local-test-secret" };
const json = (data, status = 200) => Response.json(data, { status });
function transport({
  updated = "2026-12-01T08:43:21Z",
  runs = [],
  apiStatus = 200,
  dispatchStatus = 204,
  pageOffline = false,
} = {}) {
  const calls = [];
  const fetcher = async (url, options) => {
    calls.push({ url, options });
    assert.equal(options.redirect, "error");
    if (url.includes("github.io")) {
      assert.equal(options.headers.Authorization, undefined);
      if (pageOffline) throw Error("sensitive transport error");
      return json({ status: { updated_at: updated } });
    }
    assert.equal(options.headers.Authorization, "Bearer local-test-secret");
    if (options.method === "POST")
      return new Response(null, { status: dispatchStatus });
    return json({ workflow_runs: runs }, apiStatus);
  };
  return { fetcher, calls };
}
test("Der unabhängige Zeitgeber startet den festen Produktionsworkflow bei veraltetem Stand", async () => {
  const t = transport();
  assert.equal(await tick(env, { ...t, now }), "dispatched");
  const posted = t.calls.filter((c) => c.options.method === "POST");
  assert.equal(posted.length, 1);
  assert.equal(
    posted[0].url,
    "https://api.github.com/repos/PhilipDelan/stock-intelligence/actions/workflows/analysis.yml/dispatches",
  );
  assert.deepEqual(JSON.parse(posted[0].options.body), { ref: "main" });
});
test("Ein frischer GitHub-Lauf verhindert eine zusätzliche Auslösung", async () => {
  const t = transport({ updated: "2026-12-01T21:52:00Z" });
  assert.equal(await tick(env, { ...t, now }), "recent");
  assert.equal(t.calls.length, 1);
});
test("Bereits laufende oder wartende Produktionsläufe werden nicht doppelt gestartet", async () => {
  for (const status of [
    "queued",
    "in_progress",
    "pending",
    "waiting",
    "requested",
  ]) {
    const t = transport({ runs: [{ status }] });
    assert.equal(await tick(env, { ...t, now }), "pending");
    assert.equal(t.calls.length, 2);
  }
});
test("Eine unerreichbare Seite oder ein ungültiges Zukunftsdatum verhindert keine Wiederherstellung", async () => {
  for (const options of [
    { pageOffline: true },
    { updated: "invalid" },
    { updated: "2027-01-01T00:00:00Z" },
  ]) {
    const t = transport(options);
    assert.equal(await tick(env, { ...t, now }), "dispatched");
  }
});
test("Fehlende oder ungültige Berechtigungen lösen keine Produktion aus", async () => {
  const t = transport();
  await assert.rejects(tick({}, { ...t, now }), /token is missing/);
  assert.equal(t.calls.length, 0);
  for (const apiStatus of [401, 403, 500]) {
    const failing = transport({ apiStatus });
    await assert.rejects(tick(env, { ...failing, now }), /run check failed/);
    assert.ok(!failing.calls.some((c) => c.options.method === "POST"));
  }
});
test("Dispatcher akzeptiert die dokumentierten API-Antworten und meldet abgelehnte Aufrufe", async () => {
  for (const dispatchStatus of [200, 204]) {
    const t = transport({ dispatchStatus });
    assert.equal(await tick(env, { ...t, now }), "dispatched");
  }
  const t = transport({ dispatchStatus: 422 });
  await assert.rejects(tick(env, { ...t, now }), /HTTP 422/);
});
test("Ein abgebrochener POST wird nicht blind wiederholt und gibt keine Geheimnisse aus", async () => {
  const t = transport();
  const fetcher = (url, options) =>
    options.method === "POST"
      ? Promise.reject(Error(env.GITHUB_ACTIONS_TOKEN))
      : t.fetcher(url, options);
  await assert.rejects(
    tick(env, { fetcher, now }),
    (error) => error.message === "Scheduler request failed or timed out",
  );
});
test("Der öffentliche Healthcheck erlaubt keinen Produktionsstart und zeigt keine Schlüssel", async () => {
  const response = await worker.fetch(
    new Request("https://example.org/health"),
    env,
  );
  assert.equal(response.status, 200);
  const body = await response.text();
  assert.ok(!body.includes(env.GITHUB_ACTIONS_TOKEN));
  assert.equal(
    (
      await worker.fetch(
        new Request("https://example.org/health", { method: "POST" }),
        env,
      )
    ).status,
    405,
  );
  assert.equal(
    (await worker.fetch(new Request("https://example.org/run"), env)).status,
    404,
  );
  assert.equal(
    (await worker.fetch(new Request("https://example.org/health"), {})).status,
    503,
  );
});
