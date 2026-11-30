export const filterDefaults = {
  search: "",
  type: "",
  country: "",
  market: "",
  sector: "",
  category: "",
  source: "",
  from: "",
  to: "",
  importance: "",
  score: "",
  confidence: "",
  direction: "",
  horizon: "",
  watch: false,
};
export function cleanFilters(value) {
  const clean = { ...filterDefaults };
  if (!value || typeof value !== "object") return clean;
  for (const key of Object.keys(clean)) {
    if (key === "watch") clean[key] = value[key] === true;
    else if (typeof value[key] === "string")
      clean[key] = value[key].slice(0, 150);
  }
  return clean;
}
export function findStock(stock, search) {
  const query = search.trim().toLocaleLowerCase("de");
  return (
    !query ||
    [stock.name, stock.symbol, stock.isin, ...stock.aliases].some((v) =>
      v.toLocaleLowerCase("de").includes(query),
    )
  );
}
export function stockMatches(stock, f, watch) {
  return (
    findStock(stock, f.search) &&
    (!f.type || (stock.instrument_type || "Aktie") === f.type) &&
    (!f.country || stock.country === f.country) &&
    (!f.market || stock.markets.includes(f.market)) &&
    (!f.sector || stock.sector === f.sector) &&
    (!f.watch || watch.has(stock.symbol))
  );
}
export function newsMatches(item, f) {
  const iso = item.published_at?.slice(0, 10);
  return (
    (!f.source || f.source === item.source) &&
    (!f.from || (iso && iso >= f.from)) &&
    (!f.to || (iso && iso <= f.to))
  );
}
export function predictionMatches(p, f) {
  const assessment = f.horizon ? p?.horizons?.[f.horizon] : p;
  return (
    (!f.horizon || !!assessment) &&
    (!f.category || p?.category === f.category) &&
    (!f.direction || assessment?.direction === f.direction) &&
    ["score", "importance", "confidence"].every(
      (k) => f[k] === "" || (Number.isFinite(p?.[k]) && p[k] >= Number(f[k])),
    )
  );
}
export function hasAnalysisFilters(f) {
  return [
    "category",
    "score",
    "importance",
    "confidence",
    "direction",
    "horizon",
  ].some((k) => f[k] !== "");
}
export function hasNewsFilters(f) {
  return !!(f.source || f.from || f.to);
}
export function validateAssessment(p) {
  if (p.assessment === undefined) return; // Historical predictions stay unchanged.
  const a = p.assessment;
  if (
    !a ||
    !a.probabilities ||
    !["direkt", "indirekt", "unklar", "keiner"].includes(a.impact) ||
    ![
      "sofort",
      "nächster Handelstag",
      "2–5 Handelstage",
      "1–4 Wochen",
      "unbekannt",
    ].includes(a.window) ||
    !["Kauf prüfen", "Verkauf prüfen", "Abwarten"].includes(a.action) ||
    [
      "brief_reason",
      "probability_reason",
      "timing_reason",
      "return_reason",
    ].some(
      (k) => typeof a[k] !== "string" || !a[k].trim() || a[k].length > 420,
    ) ||
    ["affected", "rise", "flat", "fall"].some(
      (k) =>
        a.probabilities[k] !== null &&
        (!Number.isInteger(a.probabilities[k]) ||
          a.probabilities[k] < 0 ||
          a.probabilities[k] > 100),
    )
  )
    throw Error("Ungültige Einschätzung");
  const movement = ["rise", "flat", "fall"].map((k) => a.probabilities[k]);
  if (movement.some((v) => v !== null)) {
    const expected = { positiv: 0, neutral: 1, negativ: 2 }[p.direction];
    if (
      movement.includes(null) ||
      movement.reduce((s, v) => s + v, 0) !== 100 ||
      a.window === "unbekannt" ||
      movement[expected] !== Math.max(...movement)
    )
      throw Error("Widersprüchliche Wahrscheinlichkeiten");
  }
  if (
    (a.action === "Kauf prüfen" && p.direction !== "positiv") ||
    (a.action === "Verkauf prüfen" && p.direction !== "negativ") ||
    (["unklar", "keiner"].includes(a.impact) && a.action !== "Abwarten")
  )
    throw Error("Widersprüchliche Handlungseinschätzung");
  if (
    a.impact === "keiner" &&
    (a.probabilities.affected !== 0 ||
      movement.some((v) => v !== null) ||
      a.window !== "unbekannt" ||
      p.direction !== "neutral" ||
      p.potential_pct !== null)
  )
    throw Error("Prognose ohne Betroffenheit");
}
export function validateSnapshot(data) {
  const arrays = ["stocks", "news", "predictions", "rankings"];
  if (
    !data ||
    arrays.some((k) => !Array.isArray(data[k])) ||
    !data.status ||
    !Array.isArray(data.status.feeds) ||
    !data.prices ||
    Array.isArray(data.prices) ||
    !Array.isArray(data.backtesting?.results) ||
    !Array.isArray(data.backtesting?.groups)
  )
    throw Error("Unerwartetes Dateiformat");
  for (const s of data.stocks) {
    if (
      !s ||
      ["symbol", "name", "isin", "sector", "country", "exchange"].some(
        (k) => typeof s[k] !== "string",
      ) ||
      ![s.markets, s.aliases].every(
        (a) => Array.isArray(a) && a.every((v) => typeof v === "string"),
      )
    )
      throw Error("Unvollständiger Unternehmensstammsatz");
  }
  const symbols = new Set(data.stocks.map((s) => s.symbol));
  const newsIds = new Set(data.news.map((n) => n?.id));
  if (symbols.size !== data.stocks.length || newsIds.size !== data.news.length)
    throw Error("Doppelte Datensätze");
  const validDate = (value) =>
    typeof value === "string" && Number.isFinite(Date.parse(value));
  const validScore = (value) =>
    Number.isFinite(value) && value >= 0 && value <= 100;
  const directions = ["positiv", "neutral", "negativ"];
  for (const n of data.news) {
    if (
      !n ||
      !Array.isArray(n.symbols) ||
      n.symbols.some((s) => !symbols.has(s)) ||
      ["title", "id", "source", "url"].some((k) => typeof n[k] !== "string") ||
      !validDate(n.fetched_at) ||
      (n.published_at !== null && !validDate(n.published_at)) ||
      !Array.isArray(n.references) ||
      n.references.some(
        (r) => !r || typeof r.url !== "string" || typeof r.source !== "string",
      )
    )
      throw Error("Unvollständige Nachricht");
  }
  for (const p of data.predictions) {
    if (
      !p ||
      !newsIds.has(p.news_id) ||
      !symbols.has(p.symbol) ||
      !validDate(p.created_at) ||
      !p.horizons ||
      !["1", "5", "20"].every(
        (h) =>
          directions.includes(p.horizons[h]?.direction) &&
          typeof p.horizons[h]?.reason === "string",
      ) ||
      !directions.includes(p.direction) ||
      ["summary", "reason", "quality", "priced_in", "category"].some(
        (k) => typeof p[k] !== "string",
      ) ||
      ["score", "importance", "confidence", "positive", "negative"].some(
        (k) => !validScore(p[k]),
      ) ||
      !["opportunities", "risks", "counterarguments"].every(
        (k) => Array.isArray(p[k]) && p[k].every((v) => typeof v === "string"),
      )
    )
      throw Error("Unvollständige Analyse");
    validateAssessment(p);
  }
  for (const r of data.rankings) {
    if (
      !r ||
      !symbols.has(r.symbol) ||
      !validDate(r.latest) ||
      ["score", "importance", "confidence", "positive", "negative"].some(
        (k) => !validScore(r[k]),
      )
    )
      throw Error("Ungültiges Ranking");
  }
  for (const q of Object.values(data.prices))
    if (
      !q ||
      !Array.isArray(q.history) ||
      q.history.some(
        (p) =>
          !Number.isFinite(p.close) || !Number.isFinite(Date.parse(p.date)),
      )
    )
      throw Error("Ungültige Kursreihe");
  return data;
}
export const sortOptions = [
  ["score", "Höchster Anstiegsscore"],
  ["importance", "Wichtigste Nachrichten"],
  ["positive", "Stärkste positive Signale"],
  ["negative", "Stärkste negative Signale"],
  ["confidence", "Höchste Konfidenz"],
  ["potential_pct", "Größtes Kurspotenzial"],
  ["count", "Meiste Nachrichten"],
  ["latest", "Neueste Analysen"],
];
export function compareRank(a, b, key) {
  if (key === "latest")
    return (
      (b.latest || "").localeCompare(a.latest || "") ||
      a.symbol.localeCompare(b.symbol)
    );
  return (
    (b[key] ?? -Infinity) - (a[key] ?? -Infinity) ||
    a.symbol.localeCompare(b.symbol)
  );
}
