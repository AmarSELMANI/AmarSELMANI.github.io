/* The chart: the real coastline of the chosen bay, placed so that the words sit in open water
   and the town stays in view, at any screen size. No depths are drawn, because there are none in the data. */
const NS = "http://www.w3.org/2000/svg";
const node = (name, attrs) => { const n = document.createElementNS(NS, name); for (const k in attrs) n.setAttribute(k, attrs[k]); return n; };

/* coast.json counts in tens of meters, east and south of the forecast point. */
function points(flat) { const out = []; for (let i = 0; i < flat.length; i += 2) out.push([flat[i] / 100, flat[i + 1] / 100]); return out; }
/* Long straight pieces of shore get points in between, so "is the shore here?" can be asked of points alone. */
function dense(pts) {
  const out = [];
  for (let i = 1; i < pts.length; i++) {
    const [ax, ay] = pts[i - 1], [bx, by] = pts[i], n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / 0.4));
    for (let k = 0; k < n; k++) out.push([ax + ((bx - ax) * k) / n, ay + ((by - ay) * k) / n]);
  }
  return out;
}
/* What each chart should show: the middle of the bay, in kilometers from the forecast point. */
const BAY = { algiers: [5, 4], oran: [1, 1], bejaia: [6, 9], annaba: [6, 6], skikda: [4, 1], mostaganem: [2, 2] };
/* These two bays are deep: they are drawn from further away. */
const FAR = new Set(["bejaia", "annaba"]);
const cache = new Map();
function shape(coast, id) {
  if (!cache.has(id)) {
    const c = coast.cities[id], main = points(c.main);
    cache.set(id, { id, main, near: dense(main), islands: c.islands.map(points), city: [c.city[0] / 100, c.city[1] / 100] });
  }
  return cache.get(id);
}

/* The largest scale at which the shore passes under the words and the town stays above the margin. */
function place(s, W, H, keep) {
  const wide = W >= 768, first = s.main[0][0], last = s.main[s.main.length - 1][0];
  const east = Math.max(first, last), west = Math.min(first, last);
  let bestFit = null;
  const focus = BAY[s.id] || s.city;
  for (let k = wide ? Math.max(FAR.has(s.id) ? 14 : 17, W / (FAR.has(s.id) ? 100 : 74)) : 9; k >= 3; k -= 0.5) {
    for (const f of wide ? [0.7, 0.64, 0.58, 0.76, 0.52, 0.82, 0.46] : [0.5, 0.42, 0.6, 0.34, 0.68]) {
      const x = f * W - focus[0] * k, townX = s.city[0] * k + x;
      if (townX < (wide ? keep.right * 0.6 : 50) || townX > W - 50) continue;
      if (x + east * k < W || x + west * k > 0) continue; // the data stops before the edge of the screen
      let top = Infinity;
      for (const [px, py] of s.near) { const X = px * k + x; if (X > -20 && X < keep.right + 28) top = Math.min(top, py * k); }
      const y = Math.max(keep.bottom + 22 - top, keep.top + (H - keep.top) * (wide ? 0.62 : 0.4) - s.city[1] * k);
      const over = y + s.city[1] * k - (H - (wide ? 58 : 46));
      if (over <= 0) return { k, x, y };
      if (!bestFit || over < bestFit.over) bestFit = { k, x, y, over };
    }
  }
  return bestFit || { k: W / Math.min(east, -west) / 1.9, x: W * 0.6, y: H * 0.6 };
}

function inland(pts, x, y) {
  let hit = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [ax, ay] = pts[i], [bx, by] = pts[j];
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) hit = !hit;
  }
  return hit;
}

/* Open water for the wind, as far right as it goes and close to the height of the title. */
function water(s, v, W, H, keep, box, town) {
  const low = W >= 480 && H < 360, wide = W >= 768 || low, g = low ? 20 : wide ? 48 : 16;
  const x0 = wide ? keep.right + 40 : g, y0 = wide ? keep.top : keep.bottom + 14;
  const poly = [...s.main, [s.main[s.main.length - 1][0], 300], [s.main[0][0], 300]];
  let pick = null;
  // Only where no water is free: the place that crosses the least coast.
  for (const strict of [true, false]) {
  if (pick) break;
  for (let y = y0; y + box.h <= H - 10; y += 14) for (let x = W - g - box.w; x >= x0; x -= 16) {
    const l = (x - 14 - v.x) / v.k, r = (x + box.w + 14 - v.x) / v.k, t = (y - 10 - v.y) / v.k, b = (y + box.h + 10 - v.y) / v.k;
    const on = ([px, py]) => px > l && px < r && py > t && py < b;
    if (strict && s.near.some(on)) continue;
    const land = inland(poly, (l + r) / 2, (t + b) / 2);
    if (town.r > x - 10 && town.l < x + box.w + 10 && town.b > y - 8 && town.t < y + box.h + 8) continue;
    const cost = (land ? 5000 : 0) + (strict ? 0 : s.near.filter(on).length * 60) + (W - x - box.w) * 0.6 + Math.abs(y - y0 - (wide ? 60 : 0));
    if (!pick || cost < pick.cost) pick = { x, y, cost };
  }
  }
  return pick || { x: W - g - box.w, y: y0 };
}

const path = (pts, v, close) => pts.map(([x, y], i) => (i ? "L" : "M") + (x * v.k + v.x).toFixed(1) + " " + (y * v.k + v.y).toFixed(1)).join("") + (close ? "Z" : "");

/** Draws the bay in svg. keep: the box of the words { top, right, bottom }. wind: the element to set in open water. */
export function drawChart(svg, coast, id, name, keep, wind, note) {
  const W = svg.clientWidth, H = svg.clientHeight;
  if (!W || !H || !coast.cities[id]) return;
  const s = shape(coast, id), v = place(s, W, H, keep);
  const a = s.main[0], z = s.main[s.main.length - 1];
  const shore = path(s.main, v);
  const land = shore + `L${(z[0] * v.k + v.x).toFixed(1)} ${H + 4000}L${(a[0] * v.k + v.x).toFixed(1)} ${H + 4000}Z`;
  const cx = s.city[0] * v.k + v.x, cy = s.city[1] * v.k + v.y;
  const label = node("text", { x: cx.toFixed(1), y: (cy + 24).toFixed(1), "text-anchor": cx > W - 90 ? "end" : cx < 90 ? "start" : "middle", class: "chart__town" });
  label.textContent = name;
  // No viewBox: one unit is one pixel, so a window that changes size never stretches the bay.
  svg.replaceChildren(
    node("path", { d: land, class: "chart__land" }),
    ...s.islands.map((i) => node("path", { d: path(i, v, true), class: "chart__land chart__shore" })),
    node("path", { d: shore, class: "chart__shore" }),
    node("circle", { cx: cx.toFixed(1), cy: cy.toFixed(1), r: 4, class: "chart__dot" }),
    label
  );
  // When the words leave no room for the town, a half-hidden name would only confuse.
  if (cy > H - 34) svg.querySelectorAll(".chart__dot, .chart__town").forEach((n) => { n.style.display = "none"; });
  // The credit goes to the corner where the shore does not run through it.
  if (note) {
    note.dataset.side = "start";
    const box = note.getBoundingClientRect(), from = svg.getBoundingClientRect(), left = box.left - from.left, top = box.top - from.top - 8;
    const crossed = (x) => s.near.some(([px, py]) => { const X = px * v.k + v.x, Y = py * v.k + v.y; return X > x - 12 && X < x + box.width + 12 && Y > top && Y < H + 4; });
    if (crossed(left) && !crossed(W - left - box.width)) note.dataset.side = "end";
  }
  if (wind) {
    const half = label.getBBox(), name_ = { left: Math.min(half.x, cx - 6), right: Math.max(half.x + half.width, cx + 6) };
    const p = water(s, v, W, H, keep, { w: wind.offsetWidth, h: wind.offsetHeight }, { l: name_.left, r: name_.right, t: cy - 8, b: cy + 30 });
    wind.style.transform = `translate(${Math.round(p.x)}px, ${Math.round(p.y)}px)`;
  }
}
