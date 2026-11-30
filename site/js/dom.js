const paths = {
  dashboard: "M3 3h7v8H3z M14 3h7v5h-7z M3 15h7v6H3z M14 12h7v9h-7z",
  stocks: "M4 20V8h6v12 M10 20V4h7v16 M17 11h4v9 M2 20h20",
  news: "M4 4h14v15a2 2 0 0 0 4 0V8h-4 M4 4v15a2 2 0 0 0 2 2h14 M7 8h8 M7 12h8 M7 16h5",
  rank: "M3 20V11h5v9 M9 20V5h5v15 M15 20v-7h5v7 M2 20h20",
  flask: "M9 3h6 M10 3v6L4 19q-1 2 2 2h12q3 0 2-2L14 9V3 M7 15h10",
  star: "M12 3l2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 9.6l6.2-.9z",
  sliders: "M3 6h5m5 0h8 M3 12h10m5 0h3 M3 18h2m5 0h11 M8 3v6m5 0v6m-7 0v6",
  pulse: "M2 12h5l3-8 4 16 3-8h5",
  moon: "M20 14a8.5 8.5 0 0 1-10-11 9 9 0 1 0 10 11z",
  sun: "M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0 M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5",
  menu: "M3 6h18 M3 12h18 M3 18h18",
  search: "M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0 M15 15l6 6",
  clock: "M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0 M12 7v5l3 2",
  up: "M3 17l6-6 4 4 8-10 M15 5h6v6",
  down: "M3 7l6 6 4-4 8 10 M15 19h6v-6",
  globe:
    "M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0 M3 12h18 M12 3q-8 9 0 18 8-9 0-18",
  layers: "M12 3l10 5-10 5L2 8z M3 12l9 5 9-5 M3 16l9 5 9-5",
  signal: "M3 18h3l4-8 4 5 3-10h4",
  link: "M13 4h7v7 M20 4l-10 10 M10 6H5a1 1 0 0 0-1 1v12a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-5",
  info: "M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0 M12 11v6 M12 7v.2",
  list: "M8 6h13 M8 12h13 M8 18h13 M3 6h.1 M3 12h.1 M3 18h.1",
};
export function icon(name) {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  svg.classList.add("icon");
  const path = document.createElementNS(svg.namespaceURI, "path");
  path.setAttribute("d", paths[name] || paths.info);
  svg.append(path);
  return svg;
}
export function el(tag, cls, ...children) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  children.flat().forEach((child) => {
    if (child != null)
      node.append(child instanceof Node ? child : String(child));
  });
  return node;
}
export function a(label, href, cls = "text-link") {
  const node = el("a", cls, label);
  node.href = href;
  return node;
}
export function external(label, address) {
  try {
    const url = new URL(address);
    if (url.protocol !== "https:" || url.username || url.password)
      throw Error();
    const node = a(label, url.href);
    node.rel = "noopener noreferrer";
    return node;
  } catch {
    return el("span", "meta", "Quelllink fehlt");
  }
}
export function button(label, click, cls = "button") {
  const node = el("button", cls, label);
  node.type = "button";
  node.addEventListener("click", click);
  return node;
}
export function select(entries, value, onChange) {
  const node = el("select", "select-button");
  for (const [id, label] of entries) {
    const option = el("option", "", label);
    option.value = id;
    node.append(option);
  }
  node.value = value;
  if (onChange) node.addEventListener("change", () => onChange(node.value));
  return node;
}
export const fmt = (num, digits = 1) =>
  Number.isFinite(num)
    ? num.toLocaleString("de-DE", { maximumFractionDigits: digits })
    : "–";
export const pct = (num) => (Number.isFinite(num) ? fmt(num, 2) + " %" : "–");
export const day = (date) =>
  date && Number.isFinite(Date.parse(date))
    ? new Intl.DateTimeFormat("de-DE", {
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        timeZone: "UTC",
      }).format(new Date(date))
    : "Unbekannt";
export const stamp = (date) =>
  date && Number.isFinite(Date.parse(date))
    ? new Intl.DateTimeFormat("de-DE", {
        dateStyle: "short",
        timeStyle: "short",
      }).format(new Date(date))
    : "Noch kein Lauf";
export function empty(title, text, name = "layers") {
  return el(
    "div",
    "empty",
    el("span", "icon-tile", icon(name)),
    el("strong", "", title),
    el("p", "", text),
  );
}
export function panel(title, desc, action, ...children) {
  return el(
    "section",
    "panel",
    el(
      "div",
      "section-head",
      el("div", "", el("h2", "", title), desc ? el("p", "meta", desc) : null),
      action,
    ),
    ...children,
  );
}
export function kv(entries) {
  return el(
    "dl",
    "kv",
    entries.flatMap(([name, value]) => [
      el("dt", "", name),
      el("dd", "", value ?? "Unbekannt"),
    ]),
  );
}
export const badge = (text, type = "") => el("span", "badge " + type, text);
export const signal = (direction) =>
  badge(
    { positiv: "Positiv", negativ: "Negativ", neutral: "Neutral" }[direction] ||
      "Offen",
    { positiv: "good", negativ: "bad" }[direction] || "",
  );
