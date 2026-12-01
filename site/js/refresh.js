// Fetch the published snapshot. This does not start a server analysis or call Groq.
export function createSnapshotRefresh({
  fetcher = globalThis.fetch,
  validate,
  onData,
  onError,
  onSettled,
  timeoutMs = 15000,
}) {
  let pending = null;
  let signature = null;
  return function refresh() {
    if (pending) return pending;
    pending = (async () => {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      try {
        const response = await fetcher("data/dashboard.json", {
          cache: "no-cache",
          credentials: "omit",
          signal: controller.signal,
        });
        if (!response.ok) throw Error("Snapshot unavailable");
        const data = validate(await response.json());
        const next = JSON.stringify(data);
        onError("");
        if (next !== signature) {
          onData(data);
          signature = next;
        }
      } catch {
        onError(
          "Die veröffentlichten Daten konnten nicht nachgeladen werden. Prüfe die Netzwerkverbindung oder versuche es erneut.",
        );
      } finally {
        clearTimeout(timer);
        onSettled();
      }
    })().finally(() => {
      pending = null;
    });
    return pending;
  };
}

export function snapshotStatus(status, now = Date.now(), refreshError = "") {
  if (refreshError) return "Nachladen fehlgeschlagen";
  const updated = Date.parse(status?.updated_at);
  if (!Number.isFinite(updated)) return "Noch kein Lauf";
  if (now - updated > 60 * 60 * 1000) return "Datenstand veraltet";
  return status.state;
}
