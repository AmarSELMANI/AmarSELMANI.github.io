/* The screens under the chart: the four activities, the day passing, the forecasts side by side, the message.
   They wait in <template id="rest"> and join the page only when there is a complete forecast to show. */
import { T, UI, num, partAnswer, why, windWords } from "./words.js";
import { renderFallback } from "./engine/render.js";
import { drawChart } from "./chart.js";

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const TONE = { GOOD: "good", CAUTION: "caution", AVOID: "critical" };
const PARTS = ["morning", "midday", "afternoon"];
const make = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text !== undefined) n.textContent = text; return n; };
const TINY = "(max-width: 47.99rem) and (max-height: 41rem)", PHONE = "(max-width: 47.99rem), (max-height: 30rem)";
let ctx = null, mounted = [], watchers = [], said = UI;

/* ---------- in and out of the page ---------- */
export function hideRest() {
  if (!mounted.length) return;
  watchers.forEach((w) => w.disconnect()); watchers = [];
  mounted.forEach((n) => n.remove()); mounted = [];
  window.Halation?.rebind?.();
}
export function showRest(next) {
  ctx = next;
  const first = !mounted.length;
  if (first) {
    const part = $("#rest").content.cloneNode(true);
    mounted = [...part.children]; $("#leave").before(part);
    listen();
  }
  rates(); scene(); staffs(); message();
  if (first) {
    window.Halation?.rebind?.();
    const target = location.hash.length > 1 && $(location.hash);
    if (target && mounted.includes(target)) requestAnimationFrame(() => scrollTo({ top: target.getBoundingClientRect().top + scrollY, behavior: "instant" }));
  }
}
function listen() {
  for (const b of $$("#said button")) b.addEventListener("click", () => { said = b.dataset.lang; message(); window.Halation?.fit?.(); });
  for (const b of $$("#dayline button")) b.addEventListener("click", () => {
    const s = $("#day"), i = PARTS.indexOf(b.dataset.part), run = s.offsetHeight - innerHeight;
    scrollTo({ top: s.getBoundingClientRect().top + scrollY + (run * i) / (PARTS.length - 1), behavior: document.documentElement.dataset.tier === "calm" ? "instant" : "smooth" });
  });
  // The scene says which part of the day is on stage by its class; the arrow and the time line follow it.
  const steps = $$("#day .h-scene__step"), seen = new MutationObserver(turn);
  steps.forEach((s) => seen.observe(s, { attributes: true, attributeFilter: ["class"] }));
  const size = new ResizeObserver(() => { bay(); poles(); });
  [$("#day-chart"), $("#poles")].forEach((n) => size.observe(n));
  // A long message is one screen on a computer, two on a phone and three on a very small one.
  const small = [matchMedia(PHONE), matchMedia(TINY)], change = () => { message(); window.Halation?.rebind?.(); };
  small.forEach((q) => q.addEventListener("change", change));
  watchers = [seen, size, { disconnect: () => small.forEach((q) => q.removeEventListener("change", change)) }];
}

/* ---------- the four activities ---------- */
function rates() {
  const { report, windows } = ctx.view;
  $("#rates-title").textContent = T.ratesTitle(ctx.city, ctx.state.day);
  $("#rates").replaceChildren(...Object.keys(T.activities).map((id) => {
    const a = report.activities[id], b = a.best_window, li = make("li"), w = b && windows[b.key];
    li.dataset.tone = TONE[a.rating];
    li.append(make("h3", "rates__name", T.activities[id]), make("p", "rates__word", T.ratings[a.rating]), make("p", "rates__why", why(report, id)),
      make("p", "rates__best", w ? (b.rating === "GOOD" ? T.best.at : T.best.atCaution)(w.start_hour, w.end_hour) : a.rating === "GOOD" ? T.best.all : T.best.none));
    return li;
  }));
}

/* ---------- the day passes ---------- */
function scene() {
  const { report, windows, passed } = ctx.view, id = ctx.state.activity;
  PARTS.forEach((key) => {
    const w = windows[key], r = report.windows.find((x) => x.key === key), step = $(`#day [data-part-step="${key}"]`), rating = r.ratings[id];
    $("h2", step).textContent = partAnswer(rating, id, key);
    const over = passed >= w.end_hour;
    $(".when", step).textContent = T.span(w.start_hour, w.end_hour) + (over ? ". " + T.over + "." : "");
    const lines = [];
    if (r.wind_gust_kt !== null) lines.push(T.gustLine(r.wind_gust_kt));
    if (r.wave_max_m !== null) lines.push(T.waveLine(r.wave_max_m, r.wave_period_s ?? null));
    $("ul", step).replaceChildren(...lines.map((x) => make("li", "", x)));
    const b = $(`#dayline [data-part="${key}"]`);
    b.dataset.tone = TONE[rating]; b.style.flexGrow = w.end_hour - w.start_hour;
    $("b", b).textContent = T.parts[key]; $("span", b).textContent = T.ratings[rating];
  });
  turn(); bay();
}
function turn() {
  if (!ctx || !mounted.length) return;
  const at = Math.max(0, $$("#day .h-scene__step").findIndex((s) => s.classList.contains("is-active"))), key = PARTS[at];
  const wind = ctx.view.wind(key), words = windWords(wind);
  $("#day-words").textContent = words;
  if (wind.direction_deg !== null) $("#day-arrow").style.transform = `rotate(${nearest(Math.round(wind.direction_deg + 180))}deg)`;
  $$("#dayline button").forEach((b) => b.setAttribute("aria-current", String(b.dataset.part === key)));
}
/* The arrow takes the short way round. */
let last = 0;
function nearest(deg) { last += ((((deg - last) % 360) + 540) % 360) - 180; return last; }
function bay() {
  if (!ctx || !mounted.length) return;
  const svg = $("#day-chart"), s = svg.getBoundingClientRect(), c = $("#day .h-scene__steps").getBoundingClientRect(), wide = s.width >= 768;
  drawChart(svg, ctx.coast, ctx.state.city, ctx.city, { top: $(".h-nav").offsetHeight + 18, right: wide ? c.right - s.left : s.width, bottom: c.bottom - s.top }, $("#day-wind"), null);
}

/* ---------- the forecasts side by side: two harbor staffs painted with the limits ---------- */
function staffs() {
  const { report } = ctx.view, u = report.uncertainty, { activity, profile, day } = ctx.state;
  const apart = report.flags.some((f) => f.code === "FORECAST_UNCERTAIN");
  $("#models-title").textContent = (apart ? T.disagree : T.agree)(day);
  $("#models-text").textContent = T.modelsText(Object.keys(u.per_model_wave_max_m).length, Object.keys(u.per_model_gust_max_kt).length) + (apart ? " " + T.held : "");
  $("#models-limits").textContent = T.limitsOf(activity, profile);
  poles();
}
const NS = "http://www.w3.org/2000/svg";
const draw = (name, attrs, text) => { const n = document.createElementNS(NS, name); for (const k in attrs) n.setAttribute(k, attrs[k]); if (text !== undefined) n.textContent = text; return n; };
function poles() {
  if (!ctx || !mounted.length) return;
  const { report } = ctx.view, u = report.uncertainty, limits = ctx.config.thresholds.activities[ctx.state.activity][ctx.state.profile];
  staff($("#pole-waves"), u.per_model_wave_max_m, limits.wave_m, 0.5, "waves");
  staff($("#pole-gusts"), u.per_model_gust_max_kt, limits.gust_kt, 5, "gusts");
}
function staff(fig, values, { good_max: good, avoid_above: avoid }, tick, kind) {
  const svg = $("svg", fig), W = svg.clientWidth, H = svg.clientHeight, list = Object.entries(values).filter(([, v]) => v !== null).sort((a, b) => b[1] - a[1]);
  if (!W || !H || !list.length) return;
  const strict = list[0][1], show = (v) => num(v) + "\u00a0" + T.units[kind];
  $("strong", fig).textContent = T.counts[kind](show(strict));
  const max = Math.max(avoid * 1.25, strict * 1.08), top = 10, foot = H - 10, y = (v) => foot - ((foot - top) * v) / max;
  const roomy = W > 260, low = W >= 190 && H < list.length * 38 + 24, tight = low || W < 150, x = roomy ? 34 : 28, w = roomy ? 34 : tight ? 16 : 22, out = [];
  // A narrow phone keeps the country only; the full name stays in the description.
  const who = (id) => { const n = T.models[id] ?? id; return W < 190 ? n.split(",")[0] : n; };
  const zone = (a, b, tone) => out.push(draw("rect", { x, width: w, y: y(b).toFixed(1), height: (y(a) - y(b)).toFixed(1), class: "pole", "data-tone": tone }));
  zone(0, good, "good"); zone(good, avoid, "caution"); zone(avoid, max, "critical");
  const every = (max / tick) * 18 > foot - top ? tick * 2 : tick;
  for (let v = 0; v <= max + 1e-9; v += every) out.push(draw("path", { d: `M${x - 5} ${y(v).toFixed(1)}h5`, class: "pole__tick" }), draw("text", { x: x - 9, y: (y(v) + 4).toFixed(1), class: "pole__n" }, num(+v.toFixed(1))));
  // Labels keep a clear distance from each other; a thin line ties each one to its height on the staff.
  // On a low screen the model's name sits beside its figure instead of under it.
  const gap = low ? 21 : Math.max(30, Math.min(38, (foot - top - 24) / Math.max(1, list.length - 1))), at = list.map(([, v]) => y(v));
  at[0] = Math.max(at[0], top + 8);
  for (let i = 1; i < at.length; i++) at[i] = Math.max(at[i], at[i - 1] + gap);
  const spill = at[at.length - 1] - (foot - (low ? 2 : 16));
  if (spill > 0) { at[at.length - 1] -= spill; for (let i = at.length - 2; i >= 0; i--) at[i] = Math.min(at[i], at[i + 1] - gap); }
  const lx = x + w + (roomy ? 46 : tight ? 12 : 18);
  list.forEach(([id, v], i) => {
    const c = v === strict ? "is-strict" : "";
    out.push(draw("path", { d: `M${x + w} ${y(v).toFixed(1)}L${lx - 6} ${at[i].toFixed(1)}`, class: "pole__lead " + c }));
    const name = draw(low ? "tspan" : "text", low ? { dx: 6, class: "pole__who" } : { x: lx, y: (at[i] + 19).toFixed(1), class: "pole__who" }, who(id));
    const figure = draw("text", { x: lx, y: (at[i] + (low ? 5 : 3)).toFixed(1), class: "pole__v " + c }, show(v));
    if (low) figure.append(name);
    out.push(figure, ...(low ? [] : [name]));
  });
  svg.setAttribute("aria-label", $("figcaption span", fig).textContent + ". " + list.map(([id, v]) => (T.models[id] ?? id) + ": " + show(v)).join(", "));
  svg.replaceChildren(...out);
}

/* ---------- the message ---------- */
function message() {
  if (!ctx || !mounted.length) return;
  const report = { ...ctx.view.report, language: said };
  // The engine names the place in the language of the message.
  report.location = { ...report.location, name: ctx.where["name_" + said] ?? report.location.name };
  const html = renderFallback(report, ctx.config.i18n), blocks = html.split("\n\n");
  $$("#said button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.lang === said)));
  $("#message-of").textContent = T.messageOf(ctx.city);
  const at = (word) => blocks.findIndex((b) => b.includes("<b>" + ctx.config.i18n[said][word]));
  const cuts = matchMedia(TINY).matches ? [at("swimming"), at("key_forecast") + 1] : matchMedia(PHONE).matches ? [at("key_forecast")] : [];
  const pieces = [0, ...cuts].map((from, i) => blocks.slice(from, cuts[i]));
  const more = $$(".msg--more");
  more.slice(pieces.length - 1).forEach((n) => { mounted = mounted.filter((x) => x !== n); n.remove(); });
  for (let i = more.length; i < pieces.length - 1; i++) {
    const part = $("#rest-message").content.cloneNode(true), n = part.firstElementChild;
    mounted.push(n); ($$(".msg--more").at(-1) ?? $("#message")).after(part);
  }
  $$(".msg--more").forEach((n, i, all) => { const end = i === all.length - 1; $("h2", n).textContent = end ? T.parts3 : T.parts2; n.setAttribute("aria-label", end ? T.parts3 : T.parts2); $(".msg__note", n).hidden = !end; });
  $$(".msg .bubble").forEach((n, i) => { n.lang = said; n.replaceChildren(...pieces[i].map((b) => { const p = make("p"); p.innerHTML = b.replace(/\n/g, "<br>"); return p; })); });
}
