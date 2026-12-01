import assert from "node:assert/strict";
import { test } from "node:test";
import { createSnapshotRefresh, snapshotStatus } from "../site/js/refresh.js";

const response = (data) => ({ ok: true, json: async () => data });
function reader(fetcher, extra = {}) {
  const updates = [],
    errors = [];
  let checks = 0;
  const refresh = createSnapshotRefresh({
    fetcher,
    validate: (data) => {
      if (!Number.isInteger(data.version)) throw Error();
      return data;
    },
    onData: (data) => updates.push(data),
    onError: (error) => errors.push(error),
    onSettled: () => {
      checks += 1;
    },
    ...extra,
  });
  return { refresh, updates, errors, checks: () => checks };
}

test("Neue veröffentlichte Daten werden übernommen; gleiche Daten bauen die Ansicht nicht neu auf", async () => {
  let version = 1;
  const state = reader(async (url, options) => {
    assert.equal(url, "data/dashboard.json");
    assert.equal(options.cache, "no-cache");
    assert.equal(options.credentials, "omit");
    return response({ version });
  });
  await state.refresh();
  await state.refresh();
  assert.deepEqual(state.updates, [{ version: 1 }]);
  version = 2;
  await state.refresh();
  assert.deepEqual(state.updates, [{ version: 1 }, { version: 2 }]);
});

test("Netzwerkfehler erhalten den letzten gültigen Datenstand und eine spätere Prüfung erholt sich", async () => {
  let online = true;
  const state = reader(async () => {
    if (!online) throw Error("private error details");
    return response({ version: 1 });
  });
  await state.refresh();
  online = false;
  await state.refresh();
  assert.equal(state.updates.length, 1);
  assert.match(state.errors.at(-1), /nicht nachgeladen/);
  assert.ok(!state.errors.at(-1).includes("private error details"));
  online = true;
  await state.refresh();
  assert.equal(state.errors.at(-1), "");
  assert.equal(state.updates.length, 1);
});

test("HTTP- und Validierungsfehler ersetzen keine gültigen Daten", async () => {
  let next = response({ version: 1 });
  const state = reader(async () => next);
  await state.refresh();
  for (const bad of [{ ok: false }, response({ version: "invalid" })]) {
    next = bad;
    await state.refresh();
    assert.equal(state.updates.length, 1);
    assert.notEqual(state.errors.at(-1), "");
  }
});

test("Zeitgleiche Tab- und Timerabfragen teilen eine Anfrage", async () => {
  let complete,
    calls = 0;
  const state = reader(() => {
    calls += 1;
    return new Promise((resolve) => {
      complete = resolve;
    });
  });
  const first = state.refresh();
  const second = state.refresh();
  assert.equal(first, second);
  complete(response({ version: 1 }));
  await first;
  assert.equal(calls, 1);
  assert.equal(state.checks(), 1);
});

test("Eine hängende Anfrage wird abgebrochen und blockiert die nächste Prüfung nicht", async () => {
  let hanging = true;
  const state = reader(
    (url, { signal }) =>
      hanging
        ? new Promise((resolve, reject) =>
            signal.addEventListener("abort", () => reject(Error("timeout"))),
          )
        : Promise.resolve(response({ version: 2 })),
    { timeoutMs: 10 },
  );
  await state.refresh();
  assert.notEqual(state.errors.at(-1), "");
  hanging = false;
  await state.refresh();
  assert.deepEqual(state.updates, [{ version: 2 }]);
});

test("Die Statusanzeige bewertet das Alter des Abrufs statt das gespeicherte Aktuell zu übernehmen", () => {
  const status = { updated_at: "2026-12-01T08:43:21Z", state: "Aktuell" };
  assert.equal(
    snapshotStatus(status, Date.parse("2026-12-01T09:00:00Z")),
    "Aktuell",
  );
  assert.equal(
    snapshotStatus(status, Date.parse("2026-12-01T22:00:00Z")),
    "Datenstand veraltet",
  );
  assert.equal(
    snapshotStatus(status, Date.now(), "Network error"),
    "Nachladen fehlgeschlagen",
  );
  assert.equal(snapshotStatus({ updated_at: null }), "Noch kein Lauf");
});
