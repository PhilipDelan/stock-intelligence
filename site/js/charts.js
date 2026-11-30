import { button, day, el, empty, fmt } from "./dom.js";

function painting(canvas, draw) {
  function update() {
    if (!canvas.isConnected) return;
    const bounds = canvas.getBoundingClientRect();
    const ratio = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.max(1, Math.round(bounds.width * ratio));
    canvas.height = Math.max(1, Math.round(bounds.height * ratio));
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.scale(ratio, ratio);
    const styles = getComputedStyle(canvas);
    draw(ctx, bounds.width, bounds.height, (name) =>
      styles.getPropertyValue("--" + name).trim(),
    );
  }
  const observer = new ResizeObserver(update);
  observer.observe(canvas);
  function detach() {
    if (!canvas.isConnected) {
      observer.disconnect();
      document.removeEventListener("si-render", detach);
    }
  }
  document.addEventListener("si-render", detach);
  requestAnimationFrame(update);
  return update;
}

// Schematische Kontinente. Die Punkte markieren die regionalen Marktgruppen.
const land = [
  [
    [-168, 68],
    [-143, 71],
    [-126, 69],
    [-112, 75],
    [-83, 72],
    [-57, 54],
    [-65, 44],
    [-79, 33],
    [-81, 25],
    [-98, 24],
    [-97, 17],
    [-82, 9],
    [-78, 8],
    [-89, 13],
    [-103, 20],
    [-112, 28],
    [-116, 32],
    [-124, 42],
    [-131, 54],
    [-151, 61],
    [-166, 59],
  ],
  [
    [-73, 82],
    [-28, 82],
    [-18, 75],
    [-30, 66],
    [-45, 59],
    [-58, 65],
  ],
  [
    [-81, 11],
    [-69, 12],
    [-59, 8],
    [-52, 4],
    [-36, -6],
    [-40, -21],
    [-51, -32],
    [-58, -38],
    [-68, -55],
    [-74, -49],
    [-73, -32],
    [-77, -13],
    [-81, -4],
  ],
  [
    [-10, 36],
    [-10, 43],
    [-1, 46],
    [-5, 49],
    [3, 51],
    [7, 54],
    [5, 59],
    [15, 69],
    [29, 72],
    [44, 68],
    [65, 70],
    [86, 75],
    [110, 76],
    [138, 72],
    [160, 69],
    [179, 65],
    [170, 56],
    [151, 52],
    [141, 44],
    [131, 42],
    [125, 31],
    [120, 23],
    [108, 21],
    [107, 11],
    [101, 4],
    [98, 14],
    [91, 22],
    [82, 19],
    [78, 7],
    [72, 18],
    [65, 24],
    [58, 24],
    [55, 18],
    [45, 12],
    [38, 21],
    [34, 29],
    [29, 36],
    [24, 39],
    [23, 35],
    [16, 40],
    [13, 37],
    [9, 44],
    [4, 43],
    [0, 38],
  ],
  [
    [-17, 15],
    [-16, 26],
    [-8, 35],
    [7, 37],
    [19, 32],
    [31, 31],
    [37, 22],
    [42, 12],
    [51, 12],
    [48, 3],
    [42, -5],
    [39, -17],
    [32, -27],
    [22, -35],
    [17, -33],
    [13, -21],
    [12, -8],
    [7, 4],
    [-2, 5],
    [-10, 5],
  ],
  [
    [113, -22],
    [114, -30],
    [124, -34],
    [133, -32],
    [145, -39],
    [153, -29],
    [153, -19],
    [145, -11],
    [139, -17],
    [130, -12],
    [122, -17],
  ],
  [
    [-8, 50],
    [-3, 50],
    [1, 53],
    [-4, 59],
    [-7, 57],
  ],
  [
    [-11, 52],
    [-7, 56],
    [-6, 52],
  ],
  [
    [129, 31],
    [135, 33],
    [141, 40],
    [145, 44],
    [142, 45],
    [138, 38],
  ],
  [
    [95, 5],
    [105, -5],
    [117, -8],
    [106, -3],
  ],
  [
    [110, 2],
    [118, 7],
    [118, -4],
    [111, -4],
  ],
  [
    [132, -2],
    [142, -3],
    [151, -10],
    [139, -8],
  ],
  [
    [167, -47],
    [175, -37],
    [179, -38],
    [172, -45],
  ],
  [
    [44, -24],
    [50, -14],
    [48, -12],
    [44, -16],
  ],
];
function inside(x, y, poly) {
  let hit = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [a, b] = poly[i],
      [c, d] = poly[j];
    if (b > y !== d > y && x < ((c - a) * (y - b)) / (d - b) + a) hit = !hit;
  }
  return hit;
}
export function regionFor(stock) {
  if (stock.markets.some((m) => /s&p|dow jones|nasdaq/i.test(m))) return 0;
  if (stock.markets.some((m) => /dax|stoxx|ftse|cac|smi/i.test(m))) return 1;
  if (stock.markets.some((m) => /nikkei|hang seng|taiwan/i.test(m))) return 2;
  return 3;
}
export function worldMap(stocks) {
  const groups = ["Nordamerika", "Europa", "Asien", "Weitere"];
  const counts = groups.map(
    (_, i) => stocks.filter((s) => regionFor(s) === i).length,
  );
  const legend = el("div", "market-list");
  groups.forEach((name, i) => {
    if (i !== 3 || counts[i])
      legend.append(
        el(
          "span",
          "market-item",
          el("i", "dot " + ["a", "b", "c", "d"][i]),
          name,
          el("b", "", fmt(counts[i], 0)),
        ),
      );
  });
  const canvas = el("canvas");
  canvas.setAttribute("aria-hidden", "true");
  const view = el("div", "", el("div", "map-wrap", canvas), legend);
  painting(canvas, (ctx, w, h, color) => {
    const k = Math.min((w - 10) / 360, (h - 8) / 145);
    const x = (lon) => w / 2 + lon * k,
      y = (lat) => h / 2 + (15 - lat) * k;
    ctx.strokeStyle = color("map-grid");
    ctx.lineWidth = 0.7;
    for (let lon = -150; lon <= 150; lon += 30) {
      ctx.beginPath();
      ctx.moveTo(x(lon), 0);
      ctx.lineTo(x(lon), h);
      ctx.stroke();
    }
    for (let lat = -45; lat <= 75; lat += 30) {
      ctx.beginPath();
      ctx.moveTo(0, y(lat));
      ctx.lineTo(w, y(lat));
      ctx.stroke();
    }
    ctx.fillStyle = color("map-dot");
    const spacing = Math.max(3.4, 2.6 * k),
      radius = Math.min(2, spacing * 0.31);
    for (let py = 2; py < h; py += spacing)
      for (let px = 2; px < w; px += spacing) {
        const lat = 15 - (py - h / 2) / k,
          lon = (px - w / 2) / k;
        if (land.some((poly) => inside(lon, lat, poly))) {
          ctx.beginPath();
          ctx.arc(px, py, radius, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    [
      [-75, 40, "accent"],
      [9, 50, "blue"],
      [128, 31, "gold"],
    ].forEach(([lon, lat, c], i) => {
      if (!counts[i]) return;
      const cx = x(lon),
        cy = y(lat);
      ctx.fillStyle = color(c);
      ctx.globalAlpha = 0.18;
      ctx.beginPath();
      ctx.arc(cx, cy, 13, 0, 2 * Math.PI);
      ctx.fill();
      ctx.globalAlpha = 0.45;
      ctx.beginPath();
      ctx.arc(cx, cy, 8, 0, 2 * Math.PI);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.beginPath();
      ctx.arc(cx, cy, 4, 0, 2 * Math.PI);
      ctx.fill();
    });
  });
  return view;
}
const periods = [
  ["1 W", 7],
  ["1 M", 31],
  ["3 M", 92],
  ["6 M", 183],
  ["1 J", 366],
  ["5 J", 1827],
];
export function priceChart(price) {
  const history = price?.history ?? [];
  if (!history.length)
    return empty(
      "Keine Kursreihe",
      "Für diese Aktie liegen noch keine freigegebenen Tageskurse vor.",
      "signal",
    );
  const canvas = el("canvas", "chart");
  canvas.tabIndex = 0;
  canvas.setAttribute("role", "img");
  canvas.setAttribute(
    "aria-label",
    "Kursverlauf. Mit den Pfeiltasten einzelne Handelstage lesen.",
  );
  const reading = el("p", "chart-reading");
  reading.setAttribute("aria-live", "polite");
  const bar = el("div", "range-bar");
  let range = 31,
    points = [],
    active = 0;
  const priceText = (v) => fmt(v, 4) + " " + price.currency;
  const update = painting(canvas, (ctx, w, h, color) => {
    if (!points.length) return;
    const left = 9,
      right = 64,
      top = 15,
      bottom = 24,
      pw = Math.max(1, w - left - right),
      ph = h - top - bottom;
    let lo = Infinity,
      hi = -Infinity;
    for (const p of points) {
      lo = Math.min(lo, p.close);
      hi = Math.max(hi, p.close);
    }
    if (lo === hi) {
      const pad = Math.max(lo * 0.01, 0.001);
      lo -= pad;
      hi += pad;
    }
    const x = (i) => left + (pw * i) / Math.max(1, points.length - 1),
      y = (v) => top + ((hi - v) * ph) / (hi - lo);
    ctx.font = "12px system-ui";
    ctx.fillStyle = color("dim");
    for (let n = 0; n <= 3; n++) {
      const val = lo + ((hi - lo) * n) / 3,
        py = y(val);
      ctx.strokeStyle = color("line");
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(left, py);
      ctx.lineTo(left + pw, py);
      ctx.stroke();
      ctx.fillText(fmt(val, 2), left + pw + 7, py + 4);
    }
    ctx.strokeStyle = color("accent");
    ctx.lineWidth = 2;
    ctx.beginPath();
    points.forEach((p, i) => {
      if (i === 0) ctx.moveTo(x(i), y(p.close));
      else ctx.lineTo(x(i), y(p.close));
    });
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x(active), y(points[active].close), 4, 0, 2 * Math.PI);
    ctx.fillStyle = color("accent");
    ctx.fill();
    ctx.fillStyle = color("dim");
    ctx.fillText(day(points[0].date), left, h - 4);
    if (points.length > 1) {
      ctx.textAlign = "right";
      ctx.fillText(day(points.at(-1).date), left + pw, h - 4);
    }
  });
  function show(index) {
    active = Math.max(0, Math.min(points.length - 1, index));
    if (!points[active]) return;
    reading.textContent =
      day(points[active].date) + " · " + priceText(points[active].close);
    update();
  }
  function change(value) {
    range = value;
    const end = Date.parse(history.at(-1).date);
    points = history.filter((p) => Date.parse(p.date) > end - range * 86400000);
    for (const node of bar.children)
      node.setAttribute(
        "aria-pressed",
        String(Number(node.dataset.days) === range),
      );
    show(points.length - 1);
  }
  periods.forEach(([label, days]) => {
    const b = button(label, () => change(days), "");
    b.dataset.days = days;
    bar.append(b);
  });
  canvas.addEventListener("pointermove", (e) => {
    const rect = canvas.getBoundingClientRect();
    show(
      Math.round(
        ((e.clientX - rect.left - 9) / Math.max(1, rect.width - 73)) *
          (points.length - 1),
      ),
    );
  });
  canvas.addEventListener("keydown", (e) => {
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      e.preventDefault();
      show(active + (e.key === "ArrowLeft" ? -1 : 1));
    }
  });
  change(range);
  return el(
    "div",
    "",
    bar,
    canvas,
    reading,
    el(
      "p",
      "meta",
      "Tages-Schlusskurse · " + price.source + " · " + price.currency,
    ),
  );
}
