import assert from "node:assert/strict";
import { test } from "node:test";
import {
  cleanFilters,
  compareRank,
  filterDefaults,
  findStock,
  newsMatches,
  predictionMatches,
  stockMatches,
  validateSnapshot,
  validateAssessment,
} from "../site/js/model.js";
import { regionFor } from "../site/js/charts.js";

const stock = {
  name: "Testunternehmen",
  symbol: "TEST",
  isin: "TEST-ISIN",
  sector: "Testbranche",
  country: "Testland",
  exchange: "Testbörse",
  markets: ["DAX"],
  aliases: ["Beispiel AG"],
};
test("Neue Einschätzungen trennen fehlende Werte und widersprüchliche Prozentangaben", () => {
  const p = {
    direction: "positiv",
    potential_pct: null,
    assessment: {
      impact: "direkt",
      action: "Kauf prüfen",
      window: "nächster Handelstag",
      brief_reason: "Testgrund.",
      probability_reason: "Subjektiv.",
      timing_reason: "Unsicher.",
      return_reason: "Unbekannt.",
      probabilities: { affected: 80, rise: 60, flat: 25, fall: 15 },
    },
  };
  assert.doesNotThrow(() => validateAssessment(p));
  assert.doesNotThrow(() => validateAssessment({}));
  const bad = structuredClone(p);
  bad.assessment.probabilities.rise = 101;
  assert.throws(() => validateAssessment(bad));
  bad.assessment.probabilities = {
    affected: null,
    rise: 40,
    flat: null,
    fall: 60,
  };
  assert.throws(() => validateAssessment(bad));
  bad.assessment.probabilities = {
    affected: null,
    rise: null,
    flat: null,
    fall: null,
  };
  bad.assessment.window = "unbekannt";
  assert.doesNotThrow(() => validateAssessment(bad));
  bad.assessment.action = "Verkauf prüfen";
  assert.throws(() => validateAssessment(bad));
});
test("Suche erkennt ISIN, Alias und Kürzel unabhängig von der Schreibweise", () => {
  for (const query of ["test-isin", "BEISPIEL", "TeST"])
    assert.equal(findStock(stock, query), true);
  assert.equal(findStock(stock, "Unbekannt"), false);
});
test("Markt, Branche, Land und lokale Watchlist werden gemeinsam gefiltert", () => {
  const f = {
    ...filterDefaults,
    market: "DAX",
    sector: stock.sector,
    country: stock.country,
    watch: true,
  };
  assert.equal(stockMatches(stock, f, new Set([stock.symbol])), true);
  assert.equal(
    stockMatches(stock, { ...f, market: "MDAX" }, new Set([stock.symbol])),
    false,
  );
  assert.equal(stockMatches(stock, f, new Set()), false);
});
test("Ungültige gespeicherte Filter werden auf unterstützte Typen begrenzt", () => {
  assert.deepEqual(
    cleanFilters({ watch: "true", sector: ["Test"], unknown: "x" }),
    filterDefaults,
  );
  assert.equal(cleanFilters({ search: "x".repeat(999) }).search.length, 150);
});
test("Nachrichtenfilter schließen unbekannte Veröffentlichungsdaten nur bei Zeitfilter aus", () => {
  const item = { source: "Testquelle", published_at: null };
  assert.equal(newsMatches(item, filterDefaults), true);
  assert.ok(!newsMatches(item, { ...filterDefaults, from: "2025-01-01" }));
  assert.ok(
    newsMatches(
      { ...item, published_at: "2025-01-01T10:00:00Z" },
      { ...filterDefaults, from: "2025-01-01", to: "2025-01-01" },
    ),
  );
});
test("Horizontfilter verwendet die ausgewählte Einzelprognose und alle Mindestwerte", () => {
  const p = {
    category: "Regulierung",
    score: 67,
    importance: 42,
    confidence: 77,
    direction: "positiv",
    horizons: { 20: { direction: "negativ" } },
  };
  const f = {
    ...filterDefaults,
    direction: "negativ",
    horizon: "20",
    score: "67",
    importance: "42",
    confidence: "77",
  };
  assert.equal(predictionMatches(p, f), true);
  assert.equal(predictionMatches(p, { ...f, horizon: "" }), false);
  assert.equal(predictionMatches(p, { ...f, score: "68" }), false);
  assert.equal(
    predictionMatches(undefined, { ...filterDefaults, confidence: "0" }),
    false,
  );
});
test("Numerische Rankings erhalten echte Nullwerte, fehlende Werte stehen am Ende", () => {
  const rows = [
    { symbol: "XX", potential_pct: null },
    { symbol: "ZZ", potential_pct: 0 },
    { symbol: "AA", potential_pct: -2 },
  ];
  assert.deepEqual(
    rows
      .sort((a, b) => compareRank(a, b, "potential_pct"))
      .map((r) => r.symbol),
    ["ZZ", "AA", "XX"],
  );
});
test("Falscher Datenstand und fehlerhafte Kursreihen werden erkannt", () => {
  const data = {
    stocks: [stock],
    news: [],
    predictions: [],
    rankings: [],
    prices: {},
    backtesting: { results: [], groups: [] },
    status: { feeds: [] },
  };
  assert.equal(validateSnapshot(data), data);
  assert.throws(() => validateSnapshot({}));
  assert.throws(() => validateSnapshot({ ...data, stocks: [{}] }));
  assert.throws(() =>
    validateSnapshot({
      ...data,
      prices: { TEST: { history: [{ date: "unbekannt", close: 54 }] } },
    }),
  );
});
test("Die regionale Zuordnung verwendet die konfigurierten Märkte", () => {
  for (const [market, index] of [
    ["Dow Jones", 0],
    ["SDAX", 1],
    ["Taiwan", 2],
    ["Weitere", 3],
  ])
    assert.equal(regionFor({ ...stock, markets: [market] }), index);
});

test("Nachrichten mit ungültigen Zeiten und unbekannten Aktien werden abgefangen", () => {
  const data = {
    stocks: [stock],
    news: [],
    predictions: [],
    rankings: [],
    prices: {},
    backtesting: { results: [], groups: [] },
    status: { feeds: [] },
  };
  const news = {
    id: "fixture",
    title: "Test",
    source: "Mock",
    url: "https://example.org",
    symbols: ["TEST"],
    fetched_at: "2026-11-30T12:00:00Z",
    published_at: null,
    references: [],
  };
  assert.equal(validateSnapshot({ ...data, news: [news] }).news.length, 1);
  assert.throws(() =>
    validateSnapshot({ ...data, news: [{ ...news, fetched_at: null }] }),
  );
  assert.throws(() =>
    validateSnapshot({ ...data, news: [{ ...news, symbols: ["UNKNOWN"] }] }),
  );
});

test("Kurswidgets prüfen die ISIN und kennzeichnen alternative Handelsplätze", async () => {
  const { quoteListing } = await import("../site/js/quotes.js");
  assert.equal(quoteListing({ isin: "US0378331005" })[0], "NASDAQ:AAPL");
  assert.match(quoteListing({ isin: "KYG017191142" })[1], /gettex.*EUR/);
  assert.equal(quoteListing({ isin: "UNBEKANNT", symbol: "AAPL" }), null);
});

test("Chartadressen ermöglichen Suche und Intradaydaten ohne fremde Anweisungen", async () => {
  const { marketSymbol, chartUrl, chartListing } = await import(
    "../site/js/quotes.js"
  );
  assert.equal(marketSymbol(" nasdaq:tsla "), "NASDAQ:TSLA");
  for (const bad of [
    "javascript:alert(1)",
    "NASDAQ:AAPL<script>",
    "https://evil.org",
    "AAPL",
    "",
    null,
  ])
    assert.equal(marketSymbol(bad), null);
  const url = new URL(chartUrl("NASDAQ:TSLA", "dark", true));
  assert.equal(url.origin, "https://www.tradingview-widget.com");
  assert.equal(url.pathname, "/embed-widget/advanced-chart/");
  const settings = JSON.parse(decodeURIComponent(url.hash.slice(1)));
  assert.equal(settings.allow_symbol_change, true);
  assert.equal(settings.interval, "15");
  assert.equal(chartListing({ isin: "IE00B4L5Y983" })[0], "GETTEX:EUNL");
  assert.equal(chartListing({ isin: "DE000BASF111" })[0], "GETTEX:BAS");
});

test("Wertpapierfilter unterscheiden Aktien und ETFs", () => {
  assert.equal(
    stockMatches(stock, { ...filterDefaults, type: "ETF" }, new Set()),
    false,
  );
  assert.equal(
    stockMatches(
      { ...stock, instrument_type: "ETF" },
      { ...filterDefaults, type: "ETF" },
      new Set(),
    ),
    true,
  );
});
