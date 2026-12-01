import {
  quoteListing,
  chartListing,
  quoteWidget,
  marketSymbol,
  marketChart,
} from "./quotes.js";
import {
  a,
  badge,
  button,
  day,
  el,
  empty,
  external,
  fmt,
  icon,
  kv,
  panel,
  pct,
  select,
  signal,
  stamp,
} from "./dom.js";
import { priceChart, worldMap } from "./charts.js";
import { createSnapshotRefresh, snapshotStatus } from "./refresh.js";
import {
  cleanFilters,
  compareRank,
  filterDefaults,
  findStock,
  hasAnalysisFilters,
  hasNewsFilters,
  newsMatches,
  predictionMatches,
  sortOptions,
  stockMatches,
  validateSnapshot,
} from "./model.js";

const nav = [
  ["dashboard", "Dashboard", "dashboard"],
  ["aktien", "Aktien & ETFs", "stocks"],
  ["maerkte", "Märkte entdecken", "globe"],
  ["nachrichten", "Nachrichten", "news"],
  ["ranking", "Ranking", "rank"],
  ["backtesting", "Backtesting", "flask"],
  ["watchlist", "Watchlist", "star"],
  ["einstellungen", "Einstellungen", "sliders"],
  ["datenstatus", "Datenstatus", "pulse"],
];
const byId = (id) => document.getElementById(id);
const keyOf = (key) => "stock-intelligence.v1." + key;
function read(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(keyOf(key))) ?? fallback;
  } catch {
    return fallback;
  }
}
function save(key, value) {
  try {
    localStorage.setItem(keyOf(key), JSON.stringify(value));
  } catch {
    message("Der Browser erlaubt momentan keine dauerhafte Speicherung.");
  }
}
let feedbackTimer;
function message(text) {
  byId("feedback").textContent = text;
  clearTimeout(feedbackTimer);
  feedbackTimer = setTimeout(() => {
    byId("feedback").textContent = "";
  }, 4800);
}
const saved = read("watchlist", []);
let watch = new Set(
  Array.isArray(saved) ? saved.filter((v) => typeof v === "string") : [],
);
let filters = cleanFilters(read("filters", null));
let theme = read("theme", "dark") === "light" ? "light" : "dark";
let state,
  stockMap,
  rankMap,
  newsAnalyses,
  stockNews,
  stockPredictions,
  loadError = "";
let needsRender = false,
  lastRenderedStatus = "";
let page = 0,
  rankSort = "score",
  stockSort = "name",
  stockOrder = 1,
  groupBy = "horizon",
  backHorizon = "",
  rangeDays = "7";
const perPage = 20;
const stockHref = (s) => "#aktie/" + encodeURIComponent(s);
const dim = (text) => el("span", "meta", text);
const distinct = (items) =>
  [...new Set(items.filter(Boolean))].sort((x, y) => x.localeCompare(y, "de"));
const linkStock = (s) =>
  a(stockMap.get(s)?.name || s, stockHref(s), "stock-link");
const itemDate = (item) => item.published_at || item.fetched_at;
const availableStocks = () => state.stocks.filter((s) => s.active !== false);
const quoteStamp = (value) =>
  /^\d{4}-\d{2}-\d{2}$/.test(value) ? day(value) : stamp(value);
function priceSource(price) {
  if (!price) return null;
  const twse = /TWSE|Taiwan Stock Exchange/i.test(price.source);
  const source = twse
    ? external(price.source, "https://data.gov.tw/en/datasets/11549")
    : el("span", "", price.source);
  const license = external(
    twse ? "Open Government Data License v1.0" : "Nutzungsbedingungen",
    price.license_url,
  );
  return el("span", "", source, " · ", license);
}
function importanceTitle(value) {
  if (value <= 20) return "Unbedeutend";
  if (value <= 40) return "Gering";
  if (value <= 60) return "Relevant";
  if (value <= 80) return "Wichtig";
  return "Sehr wichtig";
}
function scoreTitle(value) {
  if (value <= 20) return "Stark negatives Signal";
  if (value <= 40) return "Negatives Signal";
  if (value < 60) return "Neutrales Signal";
  if (value < 80) return "Positives Signal";
  return "Stark positives Signal";
}
function heading(title, summary, action) {
  return el(
    "div",
    "page-heading",
    el("div", "", el("h1", "", title), el("p", "", summary)),
    action,
  );
}
function route() {
  const parts = location.hash.slice(1).split("/");
  let symbol;
  try {
    symbol = decodeURIComponent(parts.slice(1).join("/"));
  } catch {
    symbol = "";
  }
  return [parts[0] || "dashboard", symbol];
}
function chooseTheme(next) {
  theme = next;
  document.documentElement.dataset.theme = theme;
  const name =
    theme === "dark" ? "Helles Design aktivieren" : "Dunkles Design aktivieren";
  const toggle = byId("theme");
  toggle.replaceChildren(icon(theme === "dark" ? "sun" : "moon"));
  toggle.title = name;
  toggle.setAttribute("aria-label", name);
  document.querySelector('meta[name="theme-color"]').content =
    theme === "dark" ? "#101822" : "#f9fbfb";
}
function filterForm({ settings = false } = {}) {
  const f = filters;
  const form = el("form", "filter-form"),
    fields = el("div", "grid-3");
  function field(key, label, kind, options = []) {
    let input;
    if (kind === "select")
      input = select(
        [["", "Alle"], ...options.map((v) => (Array.isArray(v) ? v : [v, v]))],
        f[key],
      );
    else {
      input = el("input");
      input.type = kind;
      input.value = f[key];
      if (kind === "number") {
        input.min = 0;
        input.max = 100;
        input.step = 1;
      }
      if (kind === "search") input.placeholder = "Name, Kürzel oder ISIN";
    }
    input.name = key;
    fields.append(el("label", "field", label, input));
  }
  field("search", "Wertpapier suchen", "search");
  field("type", "Wertpapierart", "select", ["Aktie", "ETF"]);
  field(
    "country",
    "Land",
    "select",
    distinct(state.stocks.map((s) => s.country)),
  );
  field(
    "market",
    "Markt",
    "select",
    distinct(state.stocks.flatMap((s) => s.markets)),
  );
  field(
    "sector",
    "Branche",
    "select",
    distinct(state.stocks.map((s) => s.sector)),
  );
  field(
    "category",
    "Nachrichtenkategorie",
    "select",
    distinct(state.predictions.map((p) => p.category)),
  );
  field(
    "source",
    "Quelle",
    "select",
    distinct([
      ...state.news.map((n) => n.source),
      ...state.status.feeds.map((f) => f.name),
    ]),
  );
  field("from", "Veröffentlicht ab", "date");
  field("to", "Veröffentlicht bis", "date");
  field("direction", "Signalrichtung", "select", [
    ["positiv", "Positiv"],
    ["neutral", "Neutral"],
    ["negativ", "Negativ"],
  ]);
  field("importance", "Mindestwichtigkeit", "number");
  field("score", "Mindest-Anstiegsscore", "number");
  field("confidence", "Mindestkonfidenz", "number");
  field("horizon", "Prognosezeitraum", "select", [
    ["1", "Nächster Handelstag"],
    ["5", "5 Handelstage"],
    ["20", "20 Handelstage"],
  ]);
  const only = el("input");
  only.type = "checkbox";
  only.name = "watch";
  only.checked = f.watch;
  const apply = el(
    "button",
    "button primary",
    settings ? "Einstellungen speichern" : "Filter anwenden",
  );
  apply.type = "submit";
  form.append(
    fields,
    el(
      "div",
      "form-actions",
      el("label", "check", only, "Nur Watchlist"),
      apply,
      button("Zurücksetzen", () => {
        filters = { ...filterDefaults };
        save("filters", filters);
        page = 0;
        render();
        message("Filter zurückgesetzt.");
      }),
    ),
  );
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const values = Object.fromEntries(new FormData(form));
    values.watch = only.checked;
    if (values.from && values.to && values.from > values.to) {
      message("Das Enddatum muss am oder nach dem Anfangsdatum liegen.");
      return;
    }
    filters = cleanFilters(values);
    save("filters", filters);
    page = 0;
    render();
    message("Persönliche Filter gespeichert.");
  });
  if (settings) return form;
  const count = Object.keys(f).filter((k) => f[k] !== filterDefaults[k]).length;
  return el(
    "details",
    "filters",
    el("summary", "", count ? "Filter · " + count + " aktiv" : "Filter"),
    form,
  );
}
function filteredStocks(list = availableStocks()) {
  return list.filter((s) => {
    if (!stockMatches(s, filters, watch)) return false;
    if (!hasAnalysisFilters(filters) && !hasNewsFilters(filters)) return true;
    return (stockNews.get(s.symbol) || []).some(
      (n) =>
        newsMatches(n, filters) &&
        (!hasAnalysisFilters(filters) ||
          (newsAnalyses.get(n.id) || []).some(
            (p) => p.symbol === s.symbol && predictionMatches(p, filters),
          )),
    );
  });
}
function filteredNews(watched = false) {
  return state.news.filter((n) => {
    if (!newsMatches(n, filters)) return false;
    return n.symbols.some((id) => {
      const s = stockMap.get(id);
      return (
        s &&
        (!watched || watch.has(id)) &&
        stockMatches(s, filters, watch) &&
        (!hasAnalysisFilters(filters) ||
          (newsAnalyses.get(n.id) || []).some(
            (p) => p.symbol === id && predictionMatches(p, filters),
          ))
      );
    });
  });
}
function watchButton(symbol) {
  const exists = watch.has(symbol);
  const btn = button([icon("star"), exists ? "Entfernen" : "Merken"], () => {
    if (watch.has(symbol)) watch.delete(symbol);
    else watch.add(symbol);
    save("watchlist", [...watch]);
    render();
    message(
      exists
        ? "Aktie aus der Watchlist entfernt."
        : "Aktie zur Watchlist hinzugefügt.",
    );
  });
  btn.setAttribute(
    "aria-label",
    (exists ? "Aus Watchlist entfernen: " : "Zur Watchlist hinzufügen: ") +
      symbol,
  );
  btn.setAttribute("aria-pressed", String(exists));
  return btn;
}
function table(headers, rows, label) {
  const table = el("table"),
    hrow = el("tr");
  for (const h of headers) {
    const th = el("th", "", h);
    th.scope = "col";
    hrow.append(th);
  }
  table.setAttribute("aria-label", label);
  table.append(
    el("thead", "", hrow),
    el(
      "tbody",
      "",
      rows.map((row) =>
        el(
          "tr",
          "",
          row.map((c) => el("td", "", c)),
        ),
      ),
    ),
  );
  const wrap = el("div", "table-scroll", table);
  wrap.tabIndex = 0;
  wrap.setAttribute("role", "region");
  wrap.setAttribute("aria-label", label);
  return wrap;
}
function paginate(rows, draw, countName) {
  const pages = Math.max(1, Math.ceil(rows.length / perPage));
  page = Math.min(page, pages - 1);
  const start = page * perPage,
    body = el("div", "", draw(rows.slice(start, start + perPage)));
  if (pages > 1) {
    const prev = button("Zurück", () => {
        page--;
        render();
      }),
      next = button("Weiter", () => {
        page++;
        render();
      });
    prev.disabled = page === 0;
    next.disabled = page === pages - 1;
    body.append(
      el(
        "div",
        "pager",
        dim(
          start +
            1 +
            "–" +
            Math.min(start + perPage, rows.length) +
            " von " +
            rows.length +
            " " +
            countName,
        ),
        prev,
        next,
      ),
    );
  }
  return body;
}
function metric(label, value, sub, name, tone) {
  return el(
    "div",
    "metric",
    el(
      "div",
      "metric-label",
      el("span", "icon-tile " + tone, icon(name)),
      label,
    ),
    el("strong", "metric-value", fmt(value, 0)),
    dim(sub),
  );
}
function usage(status) {
  const wrap = el("div", "usage");
  for (const [label, value, max] of [
    ["API-Anfragen", status.requests, status.request_limit],
    ["Tokenverbrauch", status.tokens, status.token_limit],
  ]) {
    const meter = el("progress", "cost-bar");
    meter.max = Math.max(1, max || 1);
    meter.value = value || 0;
    meter.setAttribute("aria-label", label);
    wrap.append(
      el(
        "div",
        "",
        el(
          "div",
          "spread",
          el("span", "", label),
          dim(fmt(value, 0) + " / " + fmt(max, 0)),
        ),
        meter,
      ),
    );
  }
  return wrap;
}
function newsLine(n, compact = false) {
  const predictions = newsAnalyses.get(n.id) || [];
  const strongest = [...predictions].sort(
    (a, b) => b.importance - a.importance,
  )[0];
  const tags = el(
    "div",
    "chip-row",
    dim(
      n.source +
        " · " +
        (n.published_at
          ? stamp(n.published_at)
          : "Veröffentlichungszeit unbekannt"),
    ),
  );
  if (strongest)
    tags.append(badge("Wichtigkeit " + fmt(strongest.importance, 0)));
  const node = el("article", "news-item", tags, el("h3", "", n.title));
  if (strongest && !strongest.assessment)
    node.append(el("p", "", strongest.summary));
  if (predictions.some((p) => p.assessment))
    node.append(
      el(
        "div",
        "assessment-list",
        ...predictions.filter((p) => p.assessment).map(assessmentSummary),
      ),
    );
  if (!compact) {
    node.append(
      el(
        "div",
        "form-actions",
        ...n.symbols.map((s) =>
          a(
            s +
              (predictions.some((p) => p.symbol === s)
                ? ""
                : " · Bezug wird geprüft"),
            stockHref(s),
            "text-link",
          ),
        ),
        external("Originalquelle", n.url),
      ),
    );
    if (n.references?.some((r) => r.url !== n.url))
      node.append(
        el(
          "details",
          "body-copy",
          el("summary", "", "Weitere Quellen"),
          ...n.references
            .filter((r) => r.url !== n.url)
            .map((r) => el("p", "", external(r.source, r.url))),
        ),
      );
    if (predictions.length)
      node.append(
        el(
          "details",
          "body-copy",
          el(
            "summary",
            "",
            predictions.length === 1 ? "KI-Analyse lesen" : "KI-Analysen lesen",
          ),
          ...predictions.map(analysis),
        ),
      );
    else
      node.append(
        dim(
          "Titel als möglicherweise relevant erkannt · KI-Auswertung ausstehend",
        ),
      );
  } else
    node.append(
      el(
        "div",
        "chip-row",
        ...n.symbols.map((s) => a(s, stockHref(s))),
        external("Originalquelle", n.url),
      ),
    );
  return node;
}
function dashboard() {
  const status = state.status;
  const period = select(
    [
      ["1", "24 Stunden"],
      ["7", "7 Tage"],
      ["30", "30 Tage"],
      ["all", "Gesamter Zeitraum"],
    ],
    rangeDays,
    (v) => {
      rangeDays = v;
      render();
    },
  );
  period.setAttribute("aria-label", "Zeitraum für Nachrichten und Signale");
  const since =
    rangeDays === "all" ? -Infinity : Date.now() - Number(rangeDays) * 86400000;
  const pred = state.predictions.filter(
    (p) => Date.parse(p.created_at) >= since,
  );
  const analyses = new Set(pred.map((p) => p.news_id));
  const news = state.news
    .filter((n) => Date.parse(itemDate(n)) >= since)
    .sort((a, b) => {
      const importance = (n) =>
        Math.max(0, ...(newsAnalyses.get(n.id) || []).map((p) => p.importance));
      return (
        importance(b) - importance(a) || itemDate(b).localeCompare(itemDate(a))
      );
    });
  const top = [...state.rankings]
    .sort((a, b) => compareRank(a, b, "score"))
    .slice(0, 5);
  const active = el(
    "div",
    "metrics",
    metric(
      "Analysierte Nachrichten",
      analyses.size,
      "Eindeutige Meldungen",
      "news",
      "",
    ),
    metric(
      "Positive Signale",
      pred.filter((p) => p.direction === "positiv").length,
      "KI-Einschätzungen",
      "up",
      "good",
    ),
    metric(
      "Negative Signale",
      pred.filter((p) => p.direction === "negativ").length,
      "KI-Einschätzungen",
      "down",
      "bad",
    ),
    metric(
      "Wertpapiere im Universum",
      availableStocks().length,
      "Aktien und ETFs",
      "layers",
      "warm",
    ),
  );
  const board = el(
    "div",
    "dash-grid",
    panel(
      "Marktübersicht",
      "Unternehmen nach regionaler Marktzuordnung",
      a("Aktien ansehen", "#aktien"),
      worldMap(availableStocks()),
    ),
    panel(
      "Top-Aktien",
      "Nach zeitgewichtetem Anstiegsscore",
      a("Zum Ranking", "#ranking"),
      top.length
        ? el(
            "ol",
            "rank-list",
            top.map((r, i) =>
              el(
                "li",
                "",
                el(
                  "div",
                  "rank-entry",
                  dim(String(i + 1).padStart(2, "0")),
                  el(
                    "div",
                    "",
                    linkStock(r.symbol),
                    el("span", "ticker", r.symbol),
                  ),
                  el("span", "right", signal(r.direction), " ", fmt(r.score)),
                ),
              ),
            ),
          )
        : empty(
            "Noch keine bewerteten Aktien",
            "Die Rangliste erscheint mit den ersten abgeschlossenen KI-Analysen.",
            "rank",
          ),
    ),
    panel(
      "Wichtige Nachrichten",
      "Nach Relevanz und Veröffentlichungszeit",
      a("Alle Nachrichten", "#nachrichten"),
      news.length
        ? el(
            "div",
            "",
            news.slice(0, 4).map((n) => newsLine(n, true)),
          )
        : empty(
            "Keine Meldungen im Zeitraum",
            "Neue zugeordnete Quellenmeldungen erscheinen nach dem Scannerlauf.",
            "news",
          ),
    ),
    panel(
      "Analysebetrieb",
      "Verbrauch am Tag des letzten Laufs (UTC)",
      a("Datenstatus", "#datenstatus"),
      usage(status),
      kv([
        ["Warteschlange", fmt(status.queue, 0)],
        ["Letzter Lauf", stamp(status.updated_at)],
      ]),
    ),
  );
  return [
    heading(
      "Dashboard",
      "Internationale Aktien, Nachrichten und KI-Signale im Überblick.",
      period,
    ),
    active,
    board,
  ];
}
function quoteInfo(s) {
  const price = state.prices[s.symbol],
    hist = price?.history ?? [],
    last = hist.at(-1),
    prev = hist.at(-2);
  const change = Number.isFinite(last?.change)
    ? last.change
    : prev && last
      ? last.close - prev.close
      : null;
  const reference = change == null ? null : last.close - change;
  const percent = reference > 0 ? (change / reference) * 100 : null;
  const stale = last && Date.now() - Date.parse(last.date) > 7 * 86400000;
  return {
    price,
    hist,
    last,
    prev,
    change,
    percent,
    label: last ? (stale ? "Veraltet" : "Tagesschluss") : "Kurs fehlt",
  };
}
function stockTable(stocks, allowSorting = true, externalQuotes = false) {
  const rows = [...stocks].sort((x, y) => {
    if (stockSort === "name")
      return stockOrder * x.name.localeCompare(y.name, "de");
    const left =
      stockSort === "price"
        ? quoteInfo(x).last?.close
        : rankMap.get(x.symbol)?.[stockSort];
    const right =
      stockSort === "price"
        ? quoteInfo(y).last?.close
        : rankMap.get(y.symbol)?.[stockSort];
    if (left == null || right == null)
      return (
        (left == null) - (right == null) || x.name.localeCompare(y.name, "de")
      );
    return (
      stockOrder *
        (typeof left === "string" ? left.localeCompare(right) : left - right) ||
      x.name.localeCompare(y.name, "de")
    );
  });
  function sortLabel(title, key) {
    if (!allowSorting) return title;
    const b = button(
      title + (stockSort === key ? (stockOrder === 1 ? " ▴" : " ▾") : ""),
      () => {
        stockOrder = stockSort === key ? -stockOrder : key === "name" ? 1 : -1;
        stockSort = key;
        page = 0;
        render();
      },
      "",
    );
    b.title = "Nach " + title + " sortieren";
    return b;
  }
  return paginate(
    rows,
    (part) =>
      table(
        [
          sortLabel("Wertpapier", "name"),
          "Typ",
          "Kurs / Tagesänderung",
          sortLabel("Wichtigkeit", "importance"),
          sortLabel("Anstiegsscore", "score"),
          sortLabel("Konfidenz", "confidence"),
          "Richtung",
          sortLabel("Meldungen", "count"),
          sortLabel("Letzte Analyse", "latest"),
          "Watchlist",
        ],
        part.map((s) => {
          const r = rankMap.get(s.symbol),
            q = quoteInfo(s);
          return [
            el("div", "", linkStock(s.symbol), el("span", "ticker", s.symbol)),
            s.instrument_type || "Aktie",
            q.last
              ? el(
                  "div",
                  "",
                  fmt(q.last.close, 4) + " " + q.price.currency,
                  el(
                    "span",
                    q.change > 0
                      ? "ticker pos"
                      : q.change < 0
                        ? "ticker neg"
                        : "ticker",
                    pct(q.percent),
                  ),
                  el("span", "ticker", q.label),
                )
              : externalQuotes && quoteListing(s)
                ? quoteWidget(s, theme)
                : a("Kurs ansehen", stockHref(s.symbol), "text-link"),
            fmt(r?.importance),
            fmt(r?.score),
            fmt(r?.confidence),
            r ? signal(r.direction) : "–",
            fmt(r?.count ?? 0, 0),
            r ? stamp(r.latest) : "–",
            watchButton(s.symbol),
          ];
        }),
        "Unternehmen mit letzten Kursen und KI-Einschätzungen",
      ),
    "Wertpapiere",
  );
}
function stockView() {
  const stocks = filteredStocks();
  return [
    heading(
      "Aktien & ETFs",
      "Konfigurierte Wertpapiere mit Kursen, Watchlist und verfügbaren KI-Analysen.",
      a("Weltweite Wertpapiersuche", "#maerkte", "button"),
    ),
    filterForm(),
    panel(
      "Analyseuniversum",
      stocks.length + " von " + availableStocks().length + " Wertpapiere",
      null,
      el(
        "p",
        "note",
        "Kurse von TradingView · Verzögert bzw. Tagesschluss. Handelsplatz und Währung stehen am Kurs. Im Watchlist-Filter sind Kurse über die Detailansicht erreichbar.",
      ),
      stocks.length
        ? stockTable(stocks, true, !filters.watch)
        : empty(
            "Keine passenden Aktien",
            "Passe die Filter an, um weitere Unternehmen einzublenden.",
            "search",
          ),
    ),
  ];
}
function marketView() {
  const [, requested] = route();
  const symbol = marketSymbol(requested) || "NASDAQ:AAPL";
  const input = el("input");
  input.name = "symbol";
  input.value = marketSymbol(requested) || "";
  input.placeholder = "z. B. NASDAQ:TSLA oder XETR:EUNL";
  input.required = true;
  input.maxLength = 51;
  const submit = el("button", "button primary", "Detailseite öffnen");
  submit.type = "submit";
  const form = el(
    "form",
    "market-symbol-form",
    el("label", "field", "Börse und Kürzel", input),
    submit,
  );
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const value = marketSymbol(input.value);
    if (!value) {
      message("Bitte Börse und Kürzel im Format NASDAQ:TSLA eingeben.");
      return;
    }
    const configured = state.stocks.find(
      (stock) =>
        quoteListing(stock)?.[0] === value ||
        chartListing(stock)?.[0] === value,
    );
    location.hash = stockHref(configured?.symbol || value);
  });
  return [
    heading(
      "Märkte entdecken",
      "Aktien, ETFs und weitere beim Datenanbieter verfügbare Wertpapiere weltweit suchen.",
    ),
    panel(
      "Weltweite Suche und Chart",
      "Klicke oben links im Chart auf den Wertpapiernamen. Dort kannst du nach Namen oder Kürzeln suchen und nach Aktien bzw. ETFs filtern.",
      null,
      form,
      marketChart(symbol, theme, true),
    ),
    el(
      "p",
      "note",
      "Das Analyseuniversum enthält " +
        state.stocks.length +
        " konfigurierte Wertpapiere. Die Suche im Chart umfasst das zusätzliche Angebot von TradingView. Datenverfügbarkeit und Verzögerung hängen vom Handelsplatz ab.",
    ),
  ];
}
function newsView() {
  const news = filteredNews().sort((a, b) =>
    itemDate(b).localeCompare(itemDate(a)),
  );
  return [
    heading("Nachrichten", "Quellenmeldungen und zugehörige KI-Analysen."),
    filterForm(),
    panel(
      "Meldungen",
      news.length + " passende Nachrichten",
      null,
      news.length
        ? paginate(
            news,
            (items) =>
              el(
                "div",
                "",
                items.map((n) => newsLine(n)),
              ),
            "Meldungen",
          )
        : empty(
            "Keine passenden Nachrichten",
            "Es liegen keine zugeordneten Meldungen für diese Auswahl vor.",
            "news",
          ),
    ),
  ];
}
function rankView() {
  const symbols = new Set(filteredStocks().map((s) => s.symbol));
  const rows = state.rankings
    .filter(
      (r) =>
        symbols.has(r.symbol) &&
        (rankSort !== "potential_pct" || Number.isFinite(r.potential_pct)),
    )
    .sort((a, b) => compareRank(a, b, rankSort));
  const sort = select(sortOptions, rankSort, (v) => {
    rankSort = v;
    page = 0;
    render();
  });
  sort.setAttribute("aria-label", "Rangliste auswählen");
  return [
    heading(
      "Ranking",
      "Aktienranglisten aus zeitgewichteten KI-Einschätzungen.",
    ),
    filterForm(),
    panel(
      "Rangliste",
      rows.length + " bewertete Aktien",
      sort,
      rows.length
        ? paginate(
            rows,
            (part) =>
              table(
                [
                  "Rang",
                  "Unternehmen",
                  "Anstiegsscore",
                  "Positiv",
                  "Negativ",
                  "Wichtigkeit",
                  "Konfidenz",
                  "Potenzial",
                  "Meldungen",
                  "Letzte Analyse",
                ],
                part.map((r, i) => [
                  page * perPage + i + 1,
                  el(
                    "div",
                    "",
                    linkStock(r.symbol),
                    el("span", "ticker", r.symbol),
                  ),
                  fmt(r.score),
                  fmt(r.positive),
                  fmt(r.negative),
                  fmt(r.importance),
                  fmt(r.confidence),
                  pct(r.potential_pct),
                  fmt(r.count, 0),
                  stamp(r.latest),
                ]),
                "Sortierte Aktienrangliste",
              ),
            "Aktien",
          )
        : empty(
            "Keine passenden Bewertungen",
            "Für diese Auswahl liegt noch kein Ranking vor.",
            "rank",
          ),
      el(
        "p",
        "note",
        "Die Werte von 0 bis 100 sind qualitative KI-Scores. Die Signalrichtung und das Alter der zugrunde liegenden Meldungen fließen in das Ranking ein.",
      ),
    ),
  ];
}
function assessmentSummary(p) {
  const a = p.assessment;
  if (!a)
    return dim(
      "Historische Analyse · neue Einschätzungsfelder noch nicht erhoben.",
    );
  const probability = (value) =>
    value == null ? "Nicht einschätzbar" : fmt(value, 0) + " % (KI-Schätzung)";
  const movement = a.probabilities;
  const potential = p.potential_pct;
  return el(
    "section",
    "assessment-card",
    el(
      "div",
      "spread",
      el("div", "chip-row", linkStock(p.symbol), signal(p.direction)),
      badge(a.action),
    ),
    dim(
      "Subjektive KI-Schätzungen · nicht statistisch kalibriert · Analyse " +
        stamp(p.created_at),
    ),
    kv([
      ["Betroffenheit · " + a.impact, probability(movement.affected)],
      [
        "Möglicher Zeitraum",
        a.window === "unbekannt" ? "Nicht einschätzbar" : a.window,
      ],
      ["Anstieg", probability(movement.rise)],
      ["Rückgang", probability(movement.fall)],
      ["Seitwärts / uneindeutig", probability(movement.flat)],
      [
        "Gewinn- / Verlustpotenzial",
        potential == null
          ? "Nicht bezifferbar"
          : pct(potential) + " bis zum genannten Kursziel",
      ],
    ]),
    el("p", "assessment-reason", a.brief_reason),
    el(
      "details",
      "assessment-limits",
      el("summary", "", "Grundlage und Unsicherheit"),
      el("p", "", a.probability_reason),
      el("p", "", a.timing_reason),
      el("p", "", a.return_reason),
      dim(
        "Subjektive, nicht statistisch kalibrierte KI-Schätzungen. Das Zeitfenster beginnt bei der Analyse am " +
          stamp(p.created_at) +
          ". Die Handlung ist eine Prüfungsidee und berücksichtigt kein persönliches Depot. Ein Kursziel ist keine zugesicherte Rendite und keine Verlustgrenze.",
      ),
    ),
  );
}
function analysis(p) {
  const noteList = (title, items) =>
    el(
      "div",
      "",
      el("h3", "", title),
      items.length
        ? el(
            "ul",
            "",
            items.map((v) => el("li", "", v)),
          )
        : el("p", "", "Keine Angabe"),
    );
  return el(
    "section",
    "body-copy",
    el(
      "div",
      "chip-row",
      linkStock(p.symbol),
      signal(p.direction),
      badge(p.category),
      dim("KI-Analyse · " + stamp(p.created_at)),
    ),
    el("p", "", p.summary),
    assessmentSummary(p),
    kv([
      [
        "Wichtigkeit",
        fmt(p.importance) + "/100 · " + importanceTitle(p.importance),
      ],
      ["Anstiegsscore", fmt(p.score) + "/100 · " + scoreTitle(p.score)],
      ["Positiver Einfluss", fmt(p.positive) + "/100"],
      ["Negativer Einfluss", fmt(p.negative) + "/100"],
      ["Konfidenz", fmt(p.confidence) + "/100"],
      [
        "Geschätztes Kurspotenzial",
        p.potential_pct == null ? "Nicht begründbar" : pct(p.potential_pct),
      ],
    ]),
    el("h3", "", "Begründung"),
    el("p", "", p.reason),
    el("h3", "", "Prognosezeiträume"),
    kv(
      ["1", "5", "20"].map((h) => [
        h === "1" ? "Nächster Handelstag" : h + " Handelstage",
        el(
          "span",
          "",
          signal(p.horizons[h]?.direction),
          " ",
          p.horizons[h]?.reason || "Keine Angabe",
        ),
      ]),
    ),
    noteList("Chancen", p.opportunities),
    noteList("Risiken", p.risks),
    noteList("Gegenargumente", p.counterarguments),
    kv([
      ["Informationsgrundlage", p.quality],
      ["Bereits eingepreist?", p.priced_in],
      ["Weitere Angaben benötigt", p.needs_info ? "Ja" : "Nein"],
    ]),
  );
}
function detail(symbol) {
  const stock =
    stockMap.get(symbol) ||
    state.stocks.find(
      (candidate) =>
        quoteListing(candidate)?.[0] === marketSymbol(symbol) ||
        chartListing(candidate)?.[0] === marketSymbol(symbol),
    );
  if (stock) symbol = stock.symbol;
  if (!stock && marketSymbol(symbol))
    return [
      heading(
        symbol,
        "Wertpapier außerhalb des konfigurierten Analyseuniversums.",
      ),
      panel(
        "Kurschart",
        "Zeiträume und Darstellung im Chart auswählen.",
        null,
        marketChart(symbol, theme),
      ),
      el(
        "p",
        "note",
        "Für dieses Wertpapier ist noch keine automatische Nachrichtenanalyse eingerichtet.",
      ),
      a("Weitere Wertpapiere suchen", "#maerkte", "button"),
    ];
  if (!stock)
    return [
      heading(
        "Aktie unbekannt",
        "Dieses Börsenkürzel gehört nicht zum aktuellen Aktienuniversum.",
        a("Zur Aktienübersicht", "#aktien", "button"),
      ),
    ];
  const q = quoteInfo(stock),
    predictions = stockPredictions.get(symbol) || [],
    news = stockNews.get(symbol) || [];
  const year = q.last
    ? q.hist.filter(
        (p) => Date.parse(p.date) > Date.parse(q.last.date) - 364 * 86400000,
      )
    : [];
  const span =
    q.last &&
    Date.parse(q.last.date) - Date.parse(q.hist[0].date) >= 364 * 86400000;
  const extremes = (key, fn) =>
    span && year.length && year.every((p) => Number.isFinite(p[key]))
      ? year.reduce((v, p) => fn(v, p[key]), year[0][key])
      : null;
  const fullNote = Number.isFinite(q.last?.change)
    ? "Die Tagesänderung stammt vom Kursanbieter."
    : "Die Änderung bezieht sich auf den vorherigen importierten Schlusskurs.";
  const performance = state.backtesting.groups.find(
    (g) => g.by === "symbol" && g.key === symbol,
  );
  const latest = predictions[0];
  const past = predictions.slice(1);
  return [
    heading(
      stock.name,
      stock.symbol + " · " + stock.exchange + " · " + stock.country,
      watchButton(symbol),
    ),
    el(
      "div",
      "stack",
      panel(
        "Kurschart",
        "Kursentwicklung mit automatischer Aktualisierung gemäß Börsenfeed.",
        null,
        chartListing(stock)
          ? marketChart(chartListing(stock)[0], theme)
          : priceChart(q.price),
        chartListing(stock) ? el("p", "note", chartListing(stock)[1]) : null,
      ),
      el(
        "div",
        "grid-2",
        panel(
          "Kurs und Tagesänderung",
          quoteListing(stock)?.[1] || "Verfügbare Notierung",
          null,
          quoteWidget(stock, theme),
        ),
        panel(
          "Wertpapierprofil",
          stock.sector,
          null,
          kv([
            ["ISIN", stock.isin],
            ["Wertpapierart", stock.instrument_type || "Aktie"],
            [
              "Abdeckung",
              stock.active === false ? "Archiviert" : "Im Aktienuniversum",
            ],
            ["Handelsplatz", stock.exchange],
            ["Märkte", stock.markets.join(" · ") || "Weitere"],
            ["Börsenzeitzone", stock.timezone],
            ["Benchmark", stock.benchmark],
            [
              "Kursstand",
              q.last ? quoteStamp(q.price.updated_at) : "Kein Kursimport",
            ],
            [
              "Änderung zum Vorkurs",
              q.change != null
                ? fmt(q.change, 4) +
                  " " +
                  q.price.currency +
                  " (" +
                  pct(q.percent) +
                  ")"
                : "–",
            ],
            ["Volumen", fmt(q.last?.volume, 0)],
            [
              "Marktkapitalisierung",
              q.last?.market_cap != null
                ? fmt(q.last.market_cap, 0) + " " + q.price.currency
                : "–",
            ],
            [
              "52-Wochen-Hoch / -Tief",
              fmt(extremes("high", Math.max), 4) +
                " / " +
                fmt(extremes("low", Math.min), 4),
            ],
          ]),
          q.price ? el("p", "note", fullNote, " ", priceSource(q.price)) : null,
        ),
      ),
      q.last
        ? panel(
            "Importierte Tageskurse",
            "Historische Reihe für Analysen und Backtesting.",
            null,
            priceChart(q.price),
          )
        : null,
      panel(
        "Aktuelle KI-Bewertung",
        latest ? stamp(latest.created_at) : "Letzte abgeschlossene Analyse",
        null,
        latest
          ? analysis(latest)
          : empty(
              "Noch keine KI-Bewertung",
              "Zugeordnete Meldungen werden vom Analyseworkflow ausgewertet.",
              "signal",
            ),
      ),
      panel(
        "Historische Bewertungen",
        past.length + " frühere Analysen",
        null,
        past.length
          ? paginate(
              past,
              (items) =>
                el(
                  "div",
                  "",
                  items.map((p) =>
                    el(
                      "details",
                      "body-copy",
                      el(
                        "summary",
                        "",
                        stamp(p.created_at) +
                          " · " +
                          p.category +
                          " · Score " +
                          p.score,
                      ),
                      analysis(p),
                    ),
                  ),
                ),
              "Analysen",
            )
          : dim("Keine früheren Bewertungen vorhanden."),
      ),
      panel(
        "Relevante Nachrichten",
        "Quellenmeldungen zu " + stock.name,
        null,
        news.length
          ? el(
              "div",
              "",
              news.map((n) => newsLine(n, true)),
            )
          : dim("Bisher keine zugeordneten Meldungen."),
      ),
      panel(
        "Historische Prognosequalität",
        "Abgeschlossene Auswertungen über alle Horizonte",
        a("Zum Backtesting", "#backtesting"),
        performance
          ? kv([
              ["Stichprobe", performance.n],
              [
                "Treffer / Fehlprognosen",
                performance.hits + " / " + performance.misses,
              ],
              ["Trefferquote", pct(performance.hit_rate)],
              ["95-%-Intervall", interval(performance.ci)],
              ["Ø Kursentwicklung", pct(performance.mean)],
            ])
          : dim("Es liegen noch keine auswertbaren Prognosen vor."),
      ),
    ),
  ];
}
const interval = (ci) =>
  Array.isArray(ci) ? pct(ci[0]) + " – " + pct(ci[1]) : "–";
function backtesting() {
  const data = state.backtesting;
  const groups = [
    ["horizon", "Zeithorizont"],
    ["category", "Nachrichtenkategorie"],
    ["sector", "Branche"],
    ["score", "Anstiegsscore"],
    ["symbol", "Aktie"],
    ["all", "Gesamt"],
  ];
  const grouping = select(groups, groupBy, (v) => {
    groupBy = v;
    render();
  });
  grouping.setAttribute("aria-label", "Statistische Gruppierung");
  const horizons = select(
    [
      ["", "Alle Horizonte"],
      ["1", "1 Handelstag"],
      ["5", "5 Handelstage"],
      ["20", "20 Handelstage"],
    ],
    backHorizon,
    (v) => {
      backHorizon = v;
      page = 0;
      render();
    },
  );
  horizons.setAttribute("aria-label", "Ergebnishorizont filtern");
  const groupTitle = (key) =>
    groupBy === "horizon"
      ? key === "1"
        ? "1 Handelstag"
        : key + " Handelstage"
      : key;
  const grouped = data.groups
    .filter((g) => g.by === groupBy)
    .sort((a, b) =>
      String(a.key).localeCompare(String(b.key), "de", { numeric: true }),
    );
  const chart = el("div", "bars");
  for (const g of grouped.filter((g) => Number.isFinite(g.hit_rate))) {
    const bar = el("meter");
    bar.min = 0;
    bar.max = 100;
    bar.value = g.hit_rate;
    bar.setAttribute("aria-label", groupTitle(g.key) + " Trefferquote");
    chart.append(el("div", "bar-row", groupTitle(g.key), bar, pct(g.hit_rate)));
  }
  const results = [...data.results]
    .filter((r) => !backHorizon || String(r.horizon) === backHorizon)
    .sort((a, b) => b.date.localeCompare(a.date));
  const description =
    "Trefferquoten und 95-%-Wilson-Intervalle erscheinen ab " +
    data.minimum_sample +
    " Auswertungen je Gruppe.";
  const resultsById = new Map(
    data.results.map((r) => [r.id + "|" + r.horizon, r]),
  );
  const rows = [];
  for (const p of [...state.predictions].sort((a, b) =>
    b.created_at.localeCompare(a.created_at),
  )) {
    for (const h of backHorizon ? [backHorizon] : ["1", "5", "20"])
      rows.push([p, h, resultsById.get(p.id + "|" + h)]);
  }
  return [
    heading(
      "Backtesting",
      "Historische Prognosen im Vergleich zur beobachteten Kursentwicklung.",
    ),
    el(
      "div",
      "stack",
      panel(
        "Trefferquoten",
        description,
        grouping,
        chart.childElementCount
          ? chart
          : empty(
              "Zu wenige abgeschlossene Auswertungen",
              description,
              "flask",
            ),
        grouped.length
          ? table(
              [
                "Gruppe",
                "Stichprobe",
                "Treffer",
                "Fehlprognosen",
                "Trefferquote",
                "95-%-Intervall",
                "Ø Rendite",
                "Median",
                "Ø Benchmark",
                "Benchmark-Paare",
              ],
              grouped.map((g) => [
                groupTitle(g.key),
                g.n,
                g.hits,
                g.misses,
                pct(g.hit_rate),
                interval(g.ci),
                pct(g.mean),
                pct(g.median),
                pct(g.benchmark_mean),
                fmt(g.benchmark_n, 0),
              ]),
              "Backtest-Statistik",
            )
          : null,
      ),
      panel(
        "Prognosehistorie",
        results.length + " abgeschlossene Auswertungen für diesen Zeitraum",
        horizons,
        rows.length
          ? paginate(
              rows,
              (part) =>
                table(
                  [
                    "Unternehmen",
                    "Erstellt",
                    "Horizont",
                    "Prognose",
                    "Ausgang",
                    "Auswertungstag",
                    "Rendite",
                    "Benchmark",
                  ],
                  part.map(([p, h, r]) => [
                    linkStock(p.symbol),
                    stamp(p.created_at),
                    h + " HT",
                    signal(p.horizons[h]?.direction),
                    r ? (r.hit ? "Treffer" : "Fehlprognose") : "Ausstehend",
                    r ? day(r.date) : "–",
                    pct(r?.return_pct),
                    pct(r?.benchmark_pct),
                  ]),
                  "Prognosen und tatsächliche Ergebnisse",
                ),
              "Prognosehorizonte",
            )
          : empty(
              "Keine historischen Prognosen",
              "Jede abgeschlossene KI-Analyse wird mit ihrem Erstellungszeitpunkt gespeichert.",
              "clock",
            ),
      ),
      panel(
        "Auswertungsmethode",
        "Handelssitzungen und Datenqualität",
        null,
        el(
          "p",
          "body-copy",
          "Die Messung beginnt mit der ersten verfügbaren Börseneröffnung nach der Prognose und endet mit dem Schlusskurs der 1., 5. oder 20. Sitzung. Sie verwendet bereinigte Kurse und fortlaufende Sitzungsnummern. Zwischen −0,5 % und +0,5 % gilt die Entwicklung als neutral. Eine Benchmark wird nur bei vergleichbaren Sitzungen und gleicher Währung einbezogen.",
        ),
      ),
    ),
  ];
}
function watchView() {
  const list = filteredStocks(state.stocks.filter((s) => watch.has(s.symbol)));
  const input = el("input");
  input.type = "file";
  input.accept = ".json,application/json";
  input.hidden = true;
  input.addEventListener("change", async () => {
    const file = input.files?.[0];
    if (!file) return;
    if (file.size > 262144) {
      message("Datei zu groß. Maximal 256 KB importieren.");
      return;
    }
    try {
      const obj = JSON.parse(await file.text());
      const symbols = Array.isArray(obj)
        ? obj
        : obj?.version === 1
          ? obj.symbols
          : null;
      if (
        !Array.isArray(symbols) ||
        symbols.length > 5000 ||
        symbols.some((s) => typeof s !== "string" || s.length > 40)
      )
        throw Error();
      const added = symbols.filter((s) => stockMap.has(s));
      watch = new Set([...watch, ...added]);
      save("watchlist", [...watch]);
      render();
      message(
        added.length +
          " gültige Einträge übernommen. " +
          (symbols.length - added.length) +
          " unbekannte Einträge übersprungen.",
      );
    } catch {
      message(
        "Ungültige Watchlist-Datei. Erwartet wird eine JSON-Liste mit Börsenkürzeln.",
      );
    }
  });
  const download = button("Exportieren", () => {
    const data = JSON.stringify(
      { version: 1, symbols: [...watch].sort() },
      null,
      2,
    );
    const url = URL.createObjectURL(
      new Blob([data], { type: "application/json" }),
    );
    const link = a("Watchlist exportieren", url);
    link.download = "stock-intelligence-watchlist.json";
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });
  const news = filteredNews(true).sort((a, b) =>
    itemDate(b).localeCompare(itemDate(a)),
  );
  const choices = availableStocks()
    .filter((s) => !watch.has(s.symbol))
    .sort((a, b) => a.name.localeCompare(b.name, "de"));
  const picker = select(
    [
      ["", "Aktie auswählen"],
      ...choices.map((s) => [s.symbol, s.name + " (" + s.symbol + ")"]),
    ],
    "",
  );
  picker.setAttribute("aria-label", "Aktie zur Watchlist hinzufügen");
  const add = button("Hinzufügen", () => {
    if (!stockMap.has(picker.value)) return;
    watch.add(picker.value);
    save("watchlist", [...watch]);
    render();
    message("Aktie hinzugefügt.");
  });
  add.disabled = true;
  picker.addEventListener("change", () => {
    add.disabled = !picker.value;
  });
  return [
    heading(
      "Watchlist",
      "Deine gespeicherten Aktien und ihre aktuellen Nachrichten.",
      el(
        "div",
        "chip-row",
        input,
        button("Importieren", () => input.click()),
        download,
      ),
    ),
    filterForm(),
    el(
      "div",
      "stack",
      panel(
        "Beobachtete Aktien",
        list.length + " Unternehmen in der aktuellen Auswahl",
        null,
        el("div", "toolbar", el("div", "chip-row", picker, add)),
        list.length
          ? stockTable(list)
          : empty(
              "Keine Aktien in der Auswahl",
              "Mit der Aktienauswahl kannst du Unternehmen lokal in deiner Watchlist speichern.",
              "star",
            ),
      ),
      panel(
        "Nachrichten deiner Watchlist",
        news.length + " passende Meldungen",
        null,
        news.length
          ? el(
              "div",
              "",
              news.map((n) => newsLine(n, true)),
            )
          : dim("Keine passenden Quellenmeldungen."),
      ),
    ),
  ];
}
function settings() {
  const themes = select(
    [
      ["dark", "Dunkel"],
      ["light", "Hell"],
    ],
    theme,
    (v) => {
      chooseTheme(v);
      save("theme", v);
      render();
    },
  );
  themes.setAttribute("aria-label", "Farbschema");
  return [
    heading(
      "Einstellungen",
      "Ansicht und Filter werden lokal in diesem Browser gespeichert.",
    ),
    el(
      "div",
      "stack",
      panel("Darstellung", "Farbschema für alle Ansichten", themes),
      panel(
        "Persönliche Filter",
        "Gilt für Aktienübersicht, Nachrichten, Ranking und Watchlist.",
        null,
        filterForm({ settings: true }),
      ),
    ),
  ];
}
function statusView() {
  const s = state.status,
    markets = distinct(availableStocks().flatMap((v) => v.markets));
  const latestAnalysis = state.predictions.reduce(
    (latest, p) => (p.created_at > latest ? p.created_at : latest),
    "",
  );
  return [
    heading("Datenstatus", "Workflow, Quellenabdeckung und API-Verbrauch."),
    el(
      "div",
      "stack",
      el(
        "div",
        "grid-2",
        panel(
          "Analyseworkflow",
          stateLabel(),
          button("Daten neu laden", load),
          kv([
            ["Letzter Lauf", stamp(s.updated_at)],
            [
              "Letzte KI-Analyse",
              latestAnalysis ? stamp(latestAnalysis) : "Noch keine Analyse",
            ],
            ["Intervall", "15 Minuten · geplanter Workflow"],
            ["Warteschlange", fmt(s.queue, 0)],
            [
              "Offene KI-Auswertungen",
              s.queue
                ? "Meldungen warten auf das verfügbare Kontingent"
                : "Keine offenen geeigneten Meldungen",
            ],
            ["Zur Prüfung", fmt(s.quarantined ?? 0, 0)],
            [
              "Von KI verworfene Zuordnungen",
              fmt(s.rejected_assignments ?? 0, 0),
            ],
          ]),
          stateLabel() === "Datenstand veraltet"
            ? el(
                "p",
                "note",
                "Der letzte Quellenabruf liegt mehr als eine Stunde zurück. Der geplante GitHub-Lauf ist überfällig; die angezeigten Daten stammen weiterhin vom letzten erfolgreichen Abruf.",
              )
            : null,
          loadError
            ? el(
                "p",
                "note",
                loadError + " Der zuletzt geladene Datenstand bleibt sichtbar.",
              )
            : null,
          el(
            "p",
            "note",
            "Diese Seite prüft jede Minute und beim Zurückkehren in den Tab auf neu veröffentlichte Daten. Der Quellenabruf und die KI-Auswertung laufen getrennt auf GitHub. Eine leere Warteschlange löst keine KI-Anfrage aus.",
          ),
          s.note ? el("p", "note", s.note) : null,
        ),
        panel(
          "Groq-Kontingent",
          "Anfragen und Token am Tag des letzten Laufs (UTC)",
          null,
          usage(s),
          kv([
            ["Limit pro Durchlauf", fmt(s.run_limit, 0)],
            [
              "Kosten bei Groq Free",
              "0 € · tatsächlicher Tarif in der Groq-Konsole",
            ],
          ]),
        ),
      ),
      panel(
        "RSS-Quellen",
        "Ergebnis der letzten Abfrage",
        null,
        s.feeds.length
          ? table(
              [
                "Quelle",
                "Titel geprüft",
                "Verworfen",
                "Kandidaten",
                "Abrufstatus",
              ],
              s.feeds.map((f) => [
                f.name,
                f.seen == null ? "–" : fmt(f.seen, 0),
                f.discarded == null ? "–" : fmt(f.discarded, 0),
                fmt(f.count, 0),
                f.error || "Erfolgreich",
              ]),
              "RSS-Quellenstatus",
            )
          : dim("Der erste Abruf steht noch aus."),
        el(
          "p",
          "note",
          external(
            "Contains public sector information licensed under the Open Government Licence v3.0.",
            "https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/",
          ),
        ),
      ),
      panel(
        "Titelprüfung und Analyse",
        "Zuerst wird ausschließlich die RSS-Überschrift geprüft.",
        null,
        el(
          "p",
          "",
          "Titel ohne erkennbaren Bezug zu den konfigurierten Aktien oder ETFs werden sofort verworfen. Unternehmensnamen und Branchenereignisse liefern zunächst nur Kandidaten. Die KI prüft den wirtschaftlichen Bezug je Wertpapier und verwirft Fehlzuordnungen. RSS-Beschreibungen und Artikeltexte werden nicht ausgewertet.",
        ),
        el(
          "p",
          "note",
          "Die Titelprüfung ist eine Heuristik und kann relevante Meldungen übersehen. Die KI-Abdeckung umfasst " +
            availableStocks().length +
            " konfigurierte Wertpapiere. Warteschlange und Tagesbudget bestimmen, wann ein Kandidat analysiert wird.",
        ),
      ),
      panel(
        "Marktabdeckung",
        "Manuell gepflegte Teilauswahl. Ein Unternehmen kann mehreren Märkten zugeordnet sein.",
        null,
        table(
          ["Markt", "Konfigurierte Unternehmen"],
          markets.map((m) => [
            m,
            availableStocks().filter((s) => s.markets.includes(m)).length,
          ]),
          "Aktuelle Marktabdeckung",
        ),
      ),
      panel(
        "Kursdaten",
        "Tageskurse aus freigegebenen Quellen",
        null,
        s.price_error ? el("p", "note", s.price_error) : null,
        Object.keys(state.prices).length
          ? table(
              ["Symbol", "Quelle und Lizenz", "Stand"],
              Object.entries(state.prices).map(([symbol, p]) => [
                symbol,
                priceSource(p),
                quoteStamp(p.updated_at),
              ]),
              "Kursquellen",
            )
          : dim(
              "Zurzeit sind keine Kursreihen für die öffentliche Anzeige importiert.",
            ),
      ),
    ),
  ];
}
function groupRecords(rows, keys) {
  const index = new Map();
  for (const row of rows)
    for (const key of keys(row)) {
      if (!index.has(key)) index.set(key, []);
      index.get(key).push(row);
    }
  return index;
}
function stateLabel() {
  if (!state) return "Daten ausstehend";
  return snapshotStatus(state.status, Date.now(), loadError);
}
const renderViews = {
  dashboard,
  aktien: stockView,
  maerkte: marketView,
  nachrichten: newsView,
  ranking: rankView,
  backtesting,
  watchlist: watchView,
  einstellungen: settings,
  datenstatus: statusView,
};
function render() {
  const [id, symbol] = route();
  const entry = nav.find((n) => n[0] === id);
  const current = id === "aktie" ? "aktien" : id;
  const label =
    id === "aktie"
      ? stockMap?.get(symbol)?.symbol || "Aktiendetail"
      : entry?.[1] || "Seite unbekannt";
  document.title = label + " · Stock Intelligence";
  for (const link of byId("nav").querySelectorAll("a")) {
    if (link.hash === "#" + current) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  }
  byId("breadcrumb").replaceChildren(
    icon(id === "aktie" ? "stocks" : entry?.[2] || "info"),
    el("span", "parent", "Arbeitsbereich"),
    el("span", "separator", "/"),
    el("b", "", label),
  );
  const status = stateLabel();
  lastRenderedStatus = status;
  const statusLink = a("Datenstatus", "#datenstatus", "text-link");
  byId("side-status").replaceChildren(
    el(
      "strong",
      "",
      el("i", "status-dot" + (status === "Aktuell" ? " ok" : "")),
      status,
    ),
    statusLink,
  );
  let content;
  if (loadError && !state)
    content = [
      heading(
        "Daten nicht verfügbar",
        "Der Datenstand konnte nicht geladen werden.",
      ),
      panel("Ladefehler", loadError, button("Erneut versuchen", load)),
    ];
  else if (!state)
    content = [el("p", "loading", "Marktdaten werden geladen …")];
  else if (id === "aktie") content = detail(symbol);
  else if (Object.hasOwn(renderViews, id)) content = renderViews[id]();
  else
    content = [
      heading(
        "Seite unbekannt",
        "Öffne eine Ansicht aus der Navigation.",
        a("Zum Dashboard", "#dashboard", "button"),
      ),
    ];
  byId("main").replaceChildren(...content);
  document.dispatchEvent(new Event("si-render"));
}
const load = createSnapshotRefresh({
  validate: validateSnapshot,
  onData(data) {
    stockMap = new Map(data.stocks.map((s) => [s.symbol, s]));
    rankMap = new Map(data.rankings.map((r) => [r.symbol, r]));
    newsAnalyses = groupRecords(data.predictions, (p) => [p.news_id]);
    stockNews = groupRecords(
      [...data.news].sort((a, b) => itemDate(b).localeCompare(itemDate(a))),
      (n) => n.symbols,
    );
    stockPredictions = groupRecords(
      [...data.predictions].sort((a, b) =>
        b.created_at.localeCompare(a.created_at),
      ),
      (p) => [p.symbol],
    );
    state = data;
    needsRender = true;
  },
  onError(error) {
    if (error !== loadError) needsRender = true;
    loadError = error;
  },
  onSettled() {
    if (needsRender || stateLabel() !== lastRenderedStatus) render();
    needsRender = false;
  },
});
function closeMenu() {
  byId("workspace").classList.remove("menu-open");
  byId("menu").setAttribute("aria-expanded", "false");
  byId("menu").setAttribute("aria-label", "Navigation öffnen");
}
function search() {
  const results = byId("search-results");
  results.replaceChildren();
  const query = byId("search").value.trim();
  if (!query || !state) {
    results.hidden = true;
    return;
  }
  const stocks = state.stocks.filter((s) => findStock(s, query)).slice(0, 8);
  if (stocks.length)
    for (const s of stocks)
      results.append(a(s.name + " · " + s.symbol, stockHref(s.symbol), ""));
  const qualified = marketSymbol(query);
  if (qualified)
    results.append(a("Chart öffnen · " + qualified, stockHref(qualified), ""));
  results.append(a("Weltweite Aktien- und ETF-Suche öffnen", "#maerkte", ""));
  if (!stocks.length && !qualified)
    results.append(
      el("p", "meta", "Weitere Namen findest du über die Suche im Chart."),
    );
  results.hidden = false;
}
function init() {
  const navEl = byId("nav");
  nav.forEach(([id, label, name], i) => {
    if (id === "dashboard" || id === "watchlist")
      navEl.append(
        el("p", "nav-label", id === "dashboard" ? "Analyse" : "Arbeitsplatz"),
      );
    const node = a("", "#" + id, "nav-item");
    node.replaceChildren(icon(name), label);
    navEl.append(node);
  });
  byId("menu").append(icon("menu"));
  byId("menu").addEventListener("click", () => {
    const open = byId("workspace").classList.toggle("menu-open");
    byId("menu").setAttribute("aria-expanded", String(open));
    byId("menu").setAttribute(
      "aria-label",
      open ? "Navigation schließen" : "Navigation öffnen",
    );
  });
  navEl.addEventListener("click", closeMenu);
  byId("theme").addEventListener("click", () => {
    chooseTheme(theme === "dark" ? "light" : "dark");
    save("theme", theme);
    render();
  });
  byId("global-search").querySelector("label").prepend(icon("search"));
  byId("search").addEventListener("input", search);
  byId("search").addEventListener("focus", search);
  byId("global-search").addEventListener("submit", (e) => {
    e.preventDefault();
    const first = byId("search-results").querySelector("a");
    if (first) first.click();
  });
  byId("search-results").addEventListener("click", () => {
    byId("search-results").hidden = true;
    byId("search").value = "";
  });
  document.addEventListener("click", (e) => {
    if (!byId("global-search").contains(e.target))
      byId("search-results").hidden = true;
    if (!byId("sidebar").contains(e.target) && !byId("menu").contains(e.target))
      closeMenu();
  });
  byId("global-search").addEventListener("focusout", (e) => {
    if (!e.currentTarget.contains(e.relatedTarget))
      byId("search-results").hidden = true;
  });
  document.addEventListener("keydown", (e) => {
    if (
      e.key === "/" &&
      !e.ctrlKey &&
      !e.metaKey &&
      !e.altKey &&
      !["INPUT", "SELECT", "TEXTAREA"].includes(document.activeElement.tagName)
    ) {
      e.preventDefault();
      byId("search").focus();
    }
    if (e.key === "Escape") {
      byId("search-results").hidden = true;
      closeMenu();
    }
  });
  document.querySelector(".skip").addEventListener("click", (e) => {
    e.preventDefault();
    byId("main").focus();
  });
  addEventListener("hashchange", () => {
    page = 0;
    closeMenu();
    byId("search-results").hidden = true;
    render();
    byId("main").focus({ preventScroll: true });
    scrollTo(0, 0);
  });
  chooseTheme(theme);
  render();
  load();
  setInterval(() => {
    if (!document.hidden) load();
  }, 60000);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) load();
  });
  addEventListener("focus", () => {
    if (!document.hidden) load();
  });
}
init();
