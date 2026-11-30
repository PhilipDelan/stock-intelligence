import { el, external } from "./dom.js";

// Match by ISIN so an alternate listing never silently becomes an ADR or CFD.
// GETTEX listings use EUR and are explicitly identified below.
const listings = {
  IE00B4L5Y983: ["XETR:EUNL", "Xetra · EUR · Tagesschluss"],
  IE00B5BMR087: ["XETR:SXR8", "Xetra · EUR · Tagesschluss"],
  IE00BK5BQT80: ["XETR:VWCE", "Xetra · EUR · Tagesschluss"],
  IE00B3RBWM25: ["XETR:VGWL", "Xetra · EUR · Tagesschluss"],
  IE00BKM4GZ66: ["XETR:IS3N", "Xetra · EUR · Tagesschluss"],
  IE00BF4RFH31: ["XETR:IUSN", "Xetra · EUR · Tagesschluss"],
  US78462F1030: ["AMEX:SPY", "NYSE Arca · USD"],
  US46090E1038: ["NASDAQ:QQQ", "Nasdaq · USD"],
  TW0002330008: ["TWSE:2330", "Taiwan Stock Exchange · TWD"],

  US0378331005: ["NASDAQ:AAPL", "Nasdaq · USD"],
  US5949181045: ["NASDAQ:MSFT", "Nasdaq · USD"],
  US67066G1040: ["NASDAQ:NVDA", "Nasdaq · USD"],
  US0231351067: ["NASDAQ:AMZN", "Nasdaq · USD"],
  US02079K3059: ["NASDAQ:GOOGL", "Nasdaq · USD"],
  US30303M1027: ["NASDAQ:META", "Nasdaq · USD"],
  US46625H1005: ["NYSE:JPM", "NYSE · USD"],
  US7170811035: ["NYSE:PFE", "NYSE · USD"],
  DE0007164600: ["XETR:SAP", "Xetra · EUR · Tagesschluss"],
  DE0007236101: ["XETR:SIE", "Xetra · EUR · Tagesschluss"],
  DE0007493991: ["XETR:SAX", "Xetra · EUR · Tagesschluss"],
  DE000A1PHFF7: ["XETR:BOSS", "Xetra · EUR · Tagesschluss"],
  DE000BASF111: ["XETR:BAS", "Xetra · EUR · Tagesschluss"],
  CH0038863350: ["SIX:NESN", "SIX · CHF · Tagesschluss"],
  CH0012005267: ["SIX:NOVN", "SIX · CHF · Tagesschluss"],
  CH0010645932: ["SIX:GIVN", "SIX · CHF · Tagesschluss"],
  FR0000121972: ["GETTEX:SND", "Alternative Notierung · gettex · EUR"],
  FR0000120271: ["GETTEX:TOTB", "Alternative Notierung · gettex · EUR"],
  GB00BP6MXD84: ["GETTEX:R6C0", "Alternative Notierung · gettex · EUR"],
  GB0005405286: ["GETTEX:HBC1", "Alternative Notierung · gettex · EUR"],
  JP3633400001: ["GETTEX:TOM", "Alternative Notierung · gettex · EUR"],
  JP3435000009: ["GETTEX:SON1", "Alternative Notierung · gettex · EUR"],
  KYG875721634: ["GETTEX:NNND", "Alternative Notierung · gettex · EUR"],
  KYG017191142: ["GETTEX:2RR", "Alternative Notierung · gettex · EUR"],
};

export function quoteListing(stock) {
  return Object.hasOwn(listings, stock.isin) ? listings[stock.isin] : null;
}

function loadQuoteComponent() {
  if (document.getElementById("quote-component-loader")) return;
  const loader = document.createElement("script");
  loader.id = "quote-component-loader";
  loader.type = "module";
  loader.src = "https://widgets.tradingview-widget.com/w/en/tv-tickers.js";
  loader.addEventListener("error", () => {
    document.documentElement.classList.add("quote-load-error");
  });
  document.head.append(loader);
}

export function quoteWidget(stock, theme) {
  const listing = quoteListing(stock);
  if (!listing)
    return el("span", "meta", "Keine externe Kursanzeige zugeordnet");
  loadQuoteComponent();
  const ticker = el("tv-tickers", "compact-ticker");
  ticker.setAttribute("symbols", listing[0]);
  ticker.setAttribute("theme", theme === "light" ? "light" : "dark");
  ticker.setAttribute("direction", "vertical");
  ticker.setAttribute("item-size", "compact");
  ticker.setAttribute("hide-chart", "");
  ticker.setAttribute("hide-logo", "");
  ticker.setAttribute("transparent", "");
  ticker.setAttribute("aria-label", stock.name + " · Kurs und Tagesänderung");
  const source = external(
    listing[1].replace("Alternative Notierung · ", "") +
      (listing[1].startsWith("Alternative") ? " · alternativ" : ""),
    "https://www.tradingview.com/symbols/" + listing[0].replace(":", "-") + "/",
  );
  source.classList.add("quote-venue");
  source.title = "Handelsplatz, Währung und Datenstand bei TradingView";
  return el("div", "quote-widget", ticker, source);
}

const intradayIsins = new Set([
  "DE0007164600",
  "DE0007236101",
  "DE000BASF111",
  "DE000A1PHFF7",
  "DE0007493991",
  "IE00B4L5Y983",
  "IE00B5BMR087",
  "IE00BK5BQT80",
  "IE00B3RBWM25",
  "IE00BKM4GZ66",
  "IE00BF4RFH31",
]);
export function chartListing(stock) {
  const listing = quoteListing(stock);
  if (listing && intradayIsins.has(stock.isin)) {
    return [
      listing[0].replace("XETR:", "GETTEX:"),
      "Alternative Notierung · gettex · EUR · Intraday",
    ];
  }
  return listing;
}

export function marketSymbol(value) {
  if (typeof value !== "string") return null;
  const symbol = value.trim().toUpperCase();
  return /^[A-Z0-9_]{2,20}:[A-Z0-9][A-Z0-9._!/-]{0,29}$/.test(symbol)
    ? symbol
    : null;
}

export function chartUrl(symbol, theme, allowSearch = false) {
  const valid = marketSymbol(symbol);
  if (!valid) throw Error("Ungültiges Börsenkürzel");
  const address = new URL(
    "https://www.tradingview-widget.com/embed-widget/advanced-chart/",
  );
  address.searchParams.set("locale", "de");
  address.hash = encodeURIComponent(
    JSON.stringify({
      symbol: valid,
      interval: "15",
      timezone: "Europe/Berlin",
      theme: theme === "light" ? "light" : "dark",
      style: "1",
      allow_symbol_change: allowSearch,
      autosize: true,
      withdateranges: true,
      hide_side_toolbar: false,
      hide_top_toolbar: false,
      save_image: false,
      support_host: "https://www.tradingview.com",
    }),
  );
  return address.href;
}

export function marketChart(symbol, theme, allowSearch = false) {
  const frame = el("iframe", "market-chart");
  frame.src = chartUrl(symbol, theme, allowSearch);
  frame.title = "Interaktiver Kurschart · " + symbol;
  frame.referrerPolicy = "no-referrer";
  frame.setAttribute(
    "sandbox",
    "allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox",
  );
  return el(
    "div",
    "market-chart-wrap",
    frame,
    el(
      "p",
      "quote-caption",
      external(
        "Chart von TradingView",
        "https://www.tradingview.com/symbols/" + symbol.replace(":", "-") + "/",
      ),
      " · Automatische Aktualisierung gemäß Datenfeed. Echtzeit, indikative Daten, Verzögerung oder Tagesschluss sind im Chart gekennzeichnet.",
    ),
  );
}
