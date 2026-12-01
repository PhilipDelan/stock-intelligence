// An independent clock for the existing GitHub pipeline. No Groq key is needed.
const REPO = "PhilipDelan/stock-intelligence";
const API = `https://api.github.com/repos/${REPO}/actions/workflows/analysis.yml`;
const SNAPSHOT =
  "https://philipdelan.github.io/stock-intelligence/data/dashboard.json";
const RUNNING = new Set([
  "queued",
  "in_progress",
  "waiting",
  "pending",
  "requested",
]);

export async function tick(
  env,
  { fetcher = globalThis.fetch, now = Date.now() } = {},
) {
  if (!env.GITHUB_ACTIONS_TOKEN) throw Error("GitHub Actions token is missing");
  async function request(url, options = {}, authenticated = false) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15000);
    try {
      return await fetcher(url, {
        ...options,
        redirect: "error",
        signal: controller.signal,
        headers: {
          "User-Agent": "StockIntelligence-Scheduler/1.0",
          ...(authenticated
            ? {
                Accept: "application/vnd.github+json",
                "X-GitHub-Api-Version": "2026-03-10",
                Authorization: `Bearer ${env.GITHUB_ACTIONS_TOKEN}`,
              }
            : {}),
          ...options.headers,
        },
      });
    } catch {
      throw Error("Scheduler request failed or timed out");
    } finally {
      clearTimeout(timer);
    }
  }
  // This public request never receives the GitHub credential. A failed/stale page
  // must not prevent recovery, but a recent successful run avoids duplicate work.
  try {
    const response = await request(SNAPSHOT, { cache: "no-store" });
    if (response.ok) {
      const data = await response.json();
      const age = now - Date.parse(data.status?.updated_at);
      if (Number.isFinite(age) && age >= 0 && age < 12 * 60 * 1000)
        return "recent";
    }
  } catch {
    /* Continue with GitHub when the public page is unavailable. */
  }

  const runs = await request(`${API}/runs?per_page=10`, {}, true);
  if (!runs.ok) throw Error(`GitHub run check failed (HTTP ${runs.status})`);
  let data;
  try {
    data = await runs.json();
  } catch {
    throw Error("Invalid GitHub run response");
  }
  if (!Array.isArray(data.workflow_runs))
    throw Error("Invalid GitHub run response");
  if (data.workflow_runs.some((run) => RUNNING.has(run.status)))
    return "pending";

  // Never retry an ambiguous POST: the next tick first checks for a queued run.
  const dispatched = await request(
    `${API}/dispatches`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ref: "main" }),
    },
    true,
  );
  if (![200, 204].includes(dispatched.status))
    throw Error(`GitHub dispatch failed (HTTP ${dispatched.status})`);
  return "dispatched";
}

export default {
  async scheduled(controller, env) {
    const result = await tick(env);
    console.log(`Stock Intelligence scheduler: ${result}`);
  },
  async fetch(request, env) {
    if (new URL(request.url).pathname !== "/health")
      return new Response("Not found", { status: 404 });
    if (request.method !== "GET")
      return new Response("Method not allowed", { status: 405 });
    const configured = Boolean(env.GITHUB_ACTIONS_TOKEN);
    return Response.json(
      { configured, repository: REPO, schedule: "7,22,37,52 * * * *" },
      { status: configured ? 200 : 503 },
    );
  },
};
