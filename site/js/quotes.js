import { el, external } from "./dom.js";

// Match by ISIN so an alternate listing never silently becomes an ADR or CFD.
// GETTEX listings use EUR and are explicitly identified below.
const listings = {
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

export function quoteUrl(stock, theme) {
  const listing = quoteListing(stock);
  if (!listing) return null;
  // This is the iframe URL emitted by TradingView's official single-quote embed.
  const address = new URL(
    "https://www.tradingview-widget.com/embed-widget/single-quote/",
  );
  address.searchParams.set("locale", "de");
  address.hash = encodeURIComponent(
    JSON.stringify({
      symbol: listing[0],
      width: "100%",
      height: 101,
      colorTheme: theme === "light" ? "light" : "dark",
      isTransparent: false,
    }),
  );
  return address.href;
}

export function quoteWidget(stock, theme) {
  const listing = quoteListing(stock);
  if (!listing)
    return el("span", "meta", "Keine externe Kursanzeige zugeordnet");
  const frame = el("iframe", "quote-frame");
  frame.src = quoteUrl(stock, theme);
  frame.title = stock.name + " · Kurs und Tagesänderung · TradingView";
  frame.loading = "lazy";
  frame.referrerPolicy = "no-referrer";
  frame.setAttribute(
    "sandbox",
    "allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox",
  );
  const source = external(
    "TradingView",
    "https://www.tradingview.com/symbols/" + listing[0].replace(":", "-") + "/",
  );
  return el(
    "div",
    "quote-widget",
    frame,
    el("div", "quote-caption", listing[1], " · von ", source),
  );
}
