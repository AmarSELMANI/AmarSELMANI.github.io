/* ============================================================
   Marine Bot, live demo.
   The modules under ./engine/ are copied as they are from src/ in the algerian-coast-marine-bot repository.
   Nothing here changes a rating: this file fetches the forecast, calls buildReport and shows the result.
   ============================================================ */
import { buildReport } from "./engine/index.js";
import { collapseEnsemble } from "./engine/ensemble.js";
import { computeWindowMetrics } from "./engine/metrics.js";
import { selectWindows, localHour } from "./engine/windows.js";
import { speedToKmh, kmhToKnots, lengthToM } from "./engine/units.js";
import { T, UI, num, hour, answer, reason, deciding, subject, windWords } from "./words.js";
import { drawChart } from "./chart.js";
import { showRest, hideRest } from "./screens.js";

const el = (id) => document.getElementById(id);
const ACTIVITIES = ["sailing", "fishing_shore", "fishing_small_boat", "swimming"];
const PROFILES = ["beginner", "recreational", "experienced"];
const TONE = { GOOD: "positive", CAUTION: "caution", AVOID: "critical" };

let config = null, coast = null, data = null, view = null, turn = 0;
const state = { city: "algiers", activity: "sailing", profile: "recreational", day: 0, measure: null };

/* ---------- start ---------- */
async function boot() {
  themeToggle();
  try {
    const [thresholds, locations, runtime, i18n, shore] = await Promise.all(
      ["config/thresholds.v1.json", "config/locations.json", "config/runtime.json", "config/i18n.json", "coast.json"].map(getJson));
    config = { thresholds, locations, runtime, i18n }; coast = shore;
  } catch (e) { console.error(e); return fail(); }
  recall();
  fill("city", config.locations.locations.map((l) => [l.id, cityName(l)]));
  fill("activity", ACTIVITIES.map((a) => [a, T.short?.[a] ?? T.activities[a]]));
  fill("profile", PROFILES.map((p) => [p, T.profiles[p]]));
  // After 19:00 the day is over: the page opens on tomorrow, and there is nothing left to choose.
  const over = localHour(config.locations.timezone) >= config.thresholds.windows.day.end_hour;
  if (over) state.day = 1;
  el("days").hidden = over;
  for (const b of el("days").querySelectorAll("button")) b.addEventListener("click", () => { state.day = +b.dataset.day; show(); });
  for (const b of el("measures").querySelectorAll("button")) b.addEventListener("click", () => { state.measure = b.dataset.measure; drawHours(); });
  el("retry").addEventListener("click", load);
  new ResizeObserver(() => map()).observe(el("chart"));
  document.fonts?.ready.then(map);
  map();
  load();
}
async function getJson(path) { const r = await fetch(path, { signal: AbortSignal.timeout(20000) }); if (!r.ok) throw new Error(path + " " + r.status); return r.json(); }
const cityName = (l) => l["name_" + UI] ?? l.name_en;
const place = () => config.locations.locations.find((l) => l.id === state.city);

function fill(key, items) {
  const s = el(key);
  s.replaceChildren(...items.map(([v, label]) => new Option(label, v, false, v === state[key])));
  s.addEventListener("change", () => {
    state[key] = s.value; state.measure = null; remember();
    if (key === "city") { map(); load(); } else if (data) show();
  });
}
/* The three choices are remembered on this device only. */
function remember() { try { localStorage.setItem("mb-choice", JSON.stringify([state.city, state.activity, state.profile])); } catch (e) { /* private mode */ } }
function recall() {
  try {
    const [c, a, p] = JSON.parse(localStorage.getItem("mb-choice")) || [];
    if (config.locations.locations.some((l) => l.id === c)) state.city = c;
    if (ACTIVITIES.includes(a)) state.activity = a;
    if (PROFILES.includes(p)) state.profile = p;
  } catch (e) { /* nothing remembered */ }
}

/* ---------- forecast ---------- */
async function load() {
  const mine = ++turn, l = place();
  data = null; el("top").setAttribute("aria-busy", "true"); el("retry").hidden = true;
  if (!view) el("answer").textContent = T.loading;
  try {
    const got = await fetchForecast(l);
    if (mine !== turn) return;
    data = { ...got, location: l };
    show();
  } catch (e) {
    if (mine !== turn) return;
    console.error(e); fail();
  } finally { if (mine === turn) el("top").removeAttribute("aria-busy"); }
}
function fetchForecast(l) {
  const { api, ensemble } = config.runtime;
  const base = `latitude=${l.latitude}&longitude=${l.longitude}&timezone=${encodeURIComponent(config.locations.timezone)}&forecast_days=2`;
  return Promise.all([
    getJson(`${api.forecast_url}?${base}&hourly=${api.forecast_hourly}&models=${ensemble.atmospheric_models.join(",")}`),
    getJson(`${api.marine_url}?${base}&hourly=${api.marine_hourly}&models=${ensemble.marine_models.join(",")}`),
    getJson(`${api.marine_url}?${base}&hourly=${api.sea_state_hourly}`),
  ]).then(([forecast, marine, seaState]) => ({ forecast, marine, seaState }));
}
function fail() {
  view = null; hideRest();
  el("top").dataset.state = "fail";
  el("answer").textContent = T.failTitle;
  el("reason").textContent = T.failText;
  el("retry").hidden = false;
  settle();
}

/* ---------- the report for the chosen day ---------- */
function look() {
  const { forecast, marine, seaState, location } = data, { thresholds, runtime, locations } = config;
  const dates = [...new Set(forecast.hourly.time.map((t) => t.slice(0, 10)))];
  const date = dates[state.day] ?? dates[0];
  // Tomorrow has no past hours, so the engine is asked as if the day were just starting.
  const now = state.day ? new Date(date + "T00:30:00+01:00") : new Date();
  const report = buildReport({
    forecast, marine, seaState, location, thresholds, language: UI, profile: state.profile, date, now,
    marineModels: runtime.ensemble.marine_models, atmosphericModels: runtime.ensemble.atmospheric_models, timezone: locations.timezone,
  });
  // The same cautious hourly values the engine rates, for the chart and the wind.
  const f = collapseEnsemble(forecast, runtime.ensemble.atmospheric_models), m = collapseEnsemble(marine, runtime.ensemble.marine_models);
  const windows = Object.fromEntries(selectWindows({ forecast: f, marine: m, thresholds, date }).map((w) => [w.key, w]));
  const wind = (key) => computeWindowMetrics({ window: windows[key], forecast: f, marine: m, thresholds }).wind;
  const d = windows.day, one = (v, dec) => (v === null || v === undefined || Number.isNaN(v) ? null : +v.toFixed(dec));
  const byTime = new Map(m.hourly.time.map((t, i) => [t, i]));
  const hours = d.forecast_idx.map((i) => {
    const t = f.hourly.time[i], g = f.hourly.wind_gusts_10m?.[i], w = m.hourly.wave_height?.[byTime.get(t)];
    return { h: +t.slice(11, 13),
      gusts: g == null ? null : one(kmhToKnots(speedToKmh(g, f.hourly_units?.wind_gusts_10m)), 1),
      waves: w == null ? null : one(lengthToM(w, m.hourly_units?.wave_height), 2) };
  });
  return { report, windows, wind, hours, date, passed: state.day ? -1 : localHour(locations.timezone) };
}

/* ---------- show ---------- */
function show() {
  if (!data) return;
  try { view = look(); } catch (e) { console.error(e); return fail(); }
  const { report, windows, wind } = view, a = report.activities[state.activity];
  const holes = report.data_status === "incomplete";
  const key = a.best_window?.key ?? "day", rating = a.best_window?.rating ?? a.rating;
  el("top").dataset.state = holes ? "holes" : "ready";
  el("top").dataset.tone = holes ? "" : TONE[rating];
  el("answer").textContent = holes ? T.failTitle : answer(report, state.activity, (k) => windows[k], state.day);
  el("reason").textContent = holes ? T.holes : reason(report, state.activity);
  const d = new Date(view.date + "T12:00:00").toLocaleDateString(T.locale, { weekday: "long", day: "numeric", month: "long" });
  el("date").textContent = d.charAt(0).toUpperCase() + d.slice(1);
  for (const b of el("days").querySelectorAll("button")) b.setAttribute("aria-pressed", String(+b.dataset.day === state.day));
  const w = wind(key), words = windWords(w);
  el("wind").hidden = !words;
  el("wind-words").textContent = words;
  if (w.direction_deg !== null) el("wind-arrow").style.transform = `rotate(${Math.round(w.direction_deg + 180)}deg)`;
  drawHours();
  if (holes) hideRest(); else showRest({ view, config, coast, state, city: cityName(place()), where: place() });
  settle();
}
/* The words changed length: fit the screen again, then set the chart around them. */
function settle() { window.Halation?.fit?.(); map(); }
function map() {
  const svg = el("chart"); if (!svg || !coast) return;
  const s = svg.getBoundingClientRect(), c = el("words").getBoundingClientRect(), wide = s.width >= 768;
  const nav = document.querySelector(".h-nav").offsetHeight;
  drawChart(svg, coast, state.city, cityName(place()), { top: nav + 18, right: wide ? c.right - s.left : s.width, bottom: c.bottom - s.top }, el("wind"), document.querySelector(".sheet__note"));
}

/* ---------- hour by hour ---------- */
function drawHours() {
  const best = view.windows[view.report.activities[state.activity].best_window?.key];
  const { report, hours, passed } = view, limits = config.thresholds.activities[state.activity][state.profile];
  const measure = state.measure ?? subject(deciding(report, state.activity)) ?? "gusts";
  const { good_max: good, avoid_above: avoid } = measure === "gusts" ? limits.gust_kt : limits.wave_m;
  for (const b of el("measures").querySelectorAll("button")) b.setAttribute("aria-pressed", String(b.dataset.measure === measure));
  const top = Math.max(avoid * 1.12, ...hours.map((x) => x[measure] ?? 0));
  const tone = (v) => (v > avoid ? "critical" : v > good ? "caution" : "good");
  const show = (v) => num(measure === "gusts" ? Math.round(v) : v.toFixed(2));
  el("bars").replaceChildren(...hours.map((x) => {
    const li = document.createElement("li"), v = x[measure];
    if (x.h < passed) li.dataset.past = "";
    if (best && x.h >= best.start_hour && x.h < best.end_hour) li.dataset.best = x.h === best.start_hour ? "start" : x.h === best.end_hour - 1 ? "end" : "";
    if (v === null) { li.innerHTML = `<span class="hour__n">–</span><i></i><b>${x.h}</b>`; return li; }
    li.dataset.tone = tone(v); li.style.setProperty("--v", (v / top).toFixed(4));
    li.innerHTML = `<span class="hour__n">${show(v)}</span><i></i><b>${x.h}</b>`;
    return li;
  }));
  el("bars").setAttribute("aria-label", T.bars(T.chart[measure], hours.filter((x) => x[measure] !== null).map((x) => hour(x.h) + " " + show(x[measure]) + " " + T.units[measure]).join(", ")));
  el("plot").style.setProperty("--good", (good / top).toFixed(4)); el("plot").style.setProperty("--avoid", (avoid / top).toFixed(4));
  el("bars").dataset.measure = measure;
  const words = T.legend(num(good), num(avoid), T.units[measure]);
  el("legend").replaceChildren(...["good", "caution", "critical"].map((t, i) => { const li = document.createElement("li"); li.dataset.tone = t; li.textContent = words[i]; return li; }));
}

/* ---------- light and dark ---------- */
function themeToggle() {
  const btn = document.querySelector("[data-theme-toggle]"), root = document.documentElement;
  const paint = () => {
    const light = root.dataset.theme !== "dark";
    btn.setAttribute("aria-label", light ? btn.dataset.toDark : btn.dataset.toLight);
    btn.querySelector("use").setAttribute("href", light ? "#g-moon" : "#g-sun");
  };
  paint();
  btn.addEventListener("click", () => {
    root.dataset.theme = root.dataset.theme === "dark" ? "light" : "dark";
    try { localStorage.setItem("mb-theme", root.dataset.theme); } catch (e) { /* private mode */ }
    paint();
  });
}

boot();
