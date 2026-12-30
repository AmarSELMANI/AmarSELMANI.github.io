/* Every sentence the page writes by itself, in English and French.
   The ratings come from the engine; these functions only turn them into plain words. */
export const UI = document.documentElement.lang === "fr" ? "fr" : "en";
const FR = UI === "fr";
const NB = "\u00a0", TH = "\u202f";

export const num = (v) => (FR ? String(v).replace(".", ",") : String(v));
const kt = (v) => num(v) + NB + (FR ? "nœuds" : "knots");
const m = (v) => num(v) + NB + "m";
/* "11:00" in English, "11 h" in French */
export const hour = (h) => (FR ? h + NB + "h" : String(h).padStart(2, "0") + ":00");

const LOWER = (s) => s.charAt(0).toLowerCase() + s.slice(1);
const COUNT = FR ? { 1: "une", 2: "deux", 3: "trois", 4: "quatre", 5: "cinq" } : { 1: "one", 2: "two", 3: "three", 4: "four", 5: "five" };
const THE = { sailing: "la voile", fishing_shore: "la pêche du bord", fishing_small_boat: "la pêche en petit bateau", swimming: "la baignade" };

export const T = {
  en: {
    locale: "en-GB",
    activities: { sailing: "Sailing", fishing_shore: "Shore fishing", fishing_small_boat: "Small-boat fishing", swimming: "Swimming" },
    profiles: { beginner: "Beginner", recreational: "Regular", experienced: "Experienced" },
    ratings: { GOOD: "Good", CAUTION: "Caution", AVOID: "Avoid" },
    today: "Today", tomorrow: "Tomorrow",
    loading: "Reading the forecast…",
    failTitle: "No answer right now.",
    failText: "The forecast could not be loaded. Check your connection, then try again.",
    holes: "Part of the forecast is missing, so the bot gives no answer. Check another source.",
    chart: { gusts: "Gusts", waves: "Waves" },
    legend: (good, avoid, unit) => ["Good up to " + good, "Caution", "Avoid above " + avoid + NB + unit],
    units: { gusts: "knots", waves: "m" },
    windFrom: (dir, v) => "Wind from the " + dir + ", " + kt(v),
    windShifty: (dir, v) => "Changing wind, mostly " + dir + ", " + kt(v),
    windNone: "Almost no wind",
    compass: ["north", "northeast", "east", "southeast", "south", "southwest", "west", "northwest"],
    bars: (what, list) => what + ", hour by hour: " + list,
    ratesTitle: (city, day) => city + (day ? " tomorrow" : " today") + ", activity by activity.",
    best: { all: "Good all day", none: "No better time", at: (a, b) => "Best from " + hour(a) + " to " + hour(b), atCaution: (a, b) => "Calmer from " + hour(a) + " to " + hour(b) + ", still with caution" },
    span: (a, b) => hour(a) + " to " + hour(b),
    over: "Already over",
    parts: { morning: "Morning", midday: "Midday", afternoon: "Afternoon" },
    gustLine: (v) => "Gusts up to " + kt(v),
    waveLine: (v, s) => "Waves up to " + m(v) + (s === null ? "" : ", one every " + Math.round(s) + NB + "seconds"),
    agree: (day) => "The forecasts agree " + (day ? "about tomorrow." : "today."),
    parts2: "With the numbers behind it.", parts3: "It also says what it didn’t check.",
    disagree: (day) => "The forecasts don’t agree " + (day ? "about tomorrow." : "today."),
    modelsText: (waves, winds) => `The bot reads ${COUNT[waves] ?? waves} wave forecasts and ${COUNT[winds] ?? winds} wind forecasts. The strictest of each one counts: the highest waves and the strongest gusts.`,
    held: "When they are this far apart, the rating never goes above caution.",
    limitsOf: (activity, profile) => `The colors show the limits for ${LOWER(T.activities[activity])}, ${LOWER(T.profiles[profile])} level.`,
    counts: { waves: (v) => "Highest: " + v, gusts: (v) => "Strongest: " + v },
    models: { ewam: "Germany, regional", gwam: "Germany, global", ecmwf_wam025: "Europe", meteofrance_wave: "France", icon_eu: "Germany", ecmwf_ifs025: "Europe", ukmo_seamless: "Britain" },
    messageOf: (city) => "The message for " + city + ", written just now by the bot’s own code.",
  },
  fr: {
    locale: "fr-FR",
    activities: { sailing: "Voile", fishing_shore: "Pêche du bord", fishing_small_boat: "Pêche en petit bateau", swimming: "Baignade" },
    short: { fishing_small_boat: "Pêche en bateau" },
    profiles: { beginner: "Débutant", recreational: "Régulier", experienced: "Expérimenté" },
    ratings: { GOOD: "Favorable", CAUTION: "Prudence", AVOID: "À éviter" },
    today: "Aujourd’hui", tomorrow: "Demain",
    loading: "Lecture de la prévision…",
    failTitle: "Pas de réponse pour l’instant.",
    failText: "La prévision n’a pas pu être chargée. Vérifiez votre connexion, puis réessayez.",
    holes: "Une partie de la prévision manque, alors le bot ne donne pas de réponse. Vérifiez une autre source.",
    chart: { gusts: "Rafales", waves: "Vagues" },
    legend: (good, avoid, unit) => ["Favorable jusqu’à " + good, "Prudence", "À éviter au-delà de " + avoid + NB + unit],
    units: { gusts: "nœuds", waves: "m" },
    windFrom: (dir, v) => "Vent " + dir + ", " + kt(v),
    windShifty: (dir, v) => "Vent changeant, surtout " + dir + ", " + kt(v),
    windNone: "Presque pas de vent",
    compass: ["du nord", "du nord-est", "de l’est", "du sud-est", "du sud", "du sud-ouest", "de l’ouest", "du nord-ouest"],
    bars: (what, list) => what + ", heure par heure" + NB + ": " + list,
    ratesTitle: (city, day) => city + (day ? " demain" : " aujourd’hui") + ", activité par activité.",
    best: { all: "Bon toute la journée", none: "Pas de meilleur moment", at: (a, b) => "Le mieux" + NB + ": de " + hour(a) + " à " + hour(b), atCaution: (a, b) => "Plus calme de " + hour(a) + " à " + hour(b) + ", toujours avec prudence" },
    span: (a, b) => "De " + hour(a) + " à " + hour(b),
    over: "Déjà passé",
    parts: { morning: "Matin", midday: "Mi-journée", afternoon: "Après-midi" },
    gustLine: (v) => "Rafales jusqu’à " + kt(v),
    waveLine: (v, s) => "Vagues jusqu’à " + m(v) + (s === null ? "" : ", une toutes les " + Math.round(s) + NB + "secondes"),
    agree: (day) => "Les prévisions sont d’accord " + (day ? "pour demain." : "aujourd’hui."),
    parts2: "Avec les chiffres à l’appui.", parts3: "Il dit aussi ce qu’il n’a pas vérifié.",
    disagree: (day) => "Les prévisions ne sont pas d’accord " + (day ? "pour demain." : "aujourd’hui."),
    modelsText: (waves, winds) => `Le bot lit ${COUNT[waves] ?? waves} prévisions de vagues et ${COUNT[winds] ?? winds} prévisions de vent. C’est chaque fois la plus sévère qui compte${NB}: les vagues les plus hautes, les rafales les plus fortes.`,
    held: "Quand l’écart est aussi grand, la note ne dépasse jamais «" + NB + "prudence" + NB + "».",
    limitsOf: (activity, profile) => `Les couleurs montrent les limites pour ${THE[activity]}, niveau ${LOWER(T.profiles[profile])}.`,
    counts: { waves: (v) => "Au plus" + NB + ": " + v, gusts: (v) => "Au plus" + NB + ": " + v },
    models: { ewam: "Allemagne, régional", gwam: "Allemagne, mondial", ecmwf_wam025: "Europe", meteofrance_wave: "France", icon_eu: "Allemagne", ecmwf_ifs025: "Europe", ukmo_seamless: "Royaume-Uni" },
    messageOf: (city) => "Le message pour " + city + ", écrit à l’instant par le code du bot.",
  },
}[UI];

const point = (deg) => T.compass[Math.round((((deg % 360) + 360) % 360) / 45) % 8];

export function windWords(wind) {
  if (!wind || wind.mean_kt === null || wind.mean_kt === undefined || wind.direction_deg === null) return "";
  if (wind.mean_kt < 1.5) return T.windNone;
  const shifty = typeof wind.direction_steadiness === "number" && wind.direction_steadiness < 0.6;
  return (shifty ? T.windShifty : T.windFrom)(point(wind.direction_deg), Math.round(wind.mean_kt));
}

/* ---------- the answer: one fixed sentence for each result of the engine ---------- */

const WHEN = {
  en: { morning: (a, b) => "before " + hour(b), midday: (a, b) => "between " + hour(a) + " and " + hour(b), afternoon: (a) => "after " + hour(a) },
  fr: { morning: (a, b) => "avant " + hour(b), midday: (a, b) => "entre " + hour(a) + " et " + hour(b), afternoon: (a) => "après " + hour(a) },
}[UI];

const ANSWER = {
  en: {
    go: { sailing: "Sail", fishing_shore: "Fish", fishing_small_boat: "Take the boat out", swimming: "Swim" },
    good: { sailing: "Good for sailing", fishing_shore: "Good for fishing", fishing_small_boat: "Good for small boats", swimming: "Good for swimming" },
    no: { sailing: "Don’t sail", fishing_shore: "Don’t fish from the shore", fishing_small_boat: "Keep the small boat in", swimming: "Don’t swim" },
    window: (go, when) => go + " " + when + ".",
    windowCaution: (go, when) => go + " " + when + ", with caution.",
    all: (good, day) => good + " all day" + (day ? " tomorrow" : "") + ".",
    caution: (go, day) => go + " with caution " + (day ? "tomorrow" : "today") + ".",
    avoid: (no, day) => no + " " + (day ? "tomorrow" : "today") + ".",
  },
  fr: {
    go: { sailing: "Naviguez", fishing_shore: "Pêchez", fishing_small_boat: "Sortez le bateau", swimming: "Baignez-vous" },
    good: { sailing: "Bon pour la voile", fishing_shore: "Bon pour la pêche", fishing_small_boat: "Bon pour les petits bateaux", swimming: "Bon pour la baignade" },
    no: { sailing: "Ne naviguez pas", fishing_shore: "Ne pêchez pas du bord", fishing_small_boat: "Laissez le petit bateau au port", swimming: "Ne vous baignez pas" },
    window: (go, when) => go + " " + when + ".",
    windowCaution: (go, when) => go + " " + when + ", avec prudence.",
    all: (good, day) => good + (day ? " demain, toute la journée." : " toute la journée."),
    caution: (go, day) => go + " avec prudence " + (day ? "demain" : "aujourd’hui") + ".",
    avoid: (no, day) => no + " " + (day ? "demain" : "aujourd’hui") + ".",
  },
}[UI];

/** report: the engine's report. win(key) gives { start_hour, end_hour }. day: 0 today, 1 tomorrow. */
export function answer(report, activity, win, day) {
  const a = report.activities[activity], best = a.best_window;
  if (best) {
    const w = win(best.key), when = WHEN[best.key](w.start_hour, w.end_hour);
    return (best.rating === "GOOD" ? ANSWER.window : ANSWER.windowCaution)(ANSWER.go[activity], when);
  }
  if (a.rating === "GOOD") return ANSWER.all(ANSWER.good[activity], day);
  if (a.rating === "CAUTION") return ANSWER.caution(ANSWER.go[activity], day);
  return ANSWER.avoid(ANSWER.no[activity], day);
}

/** One part of the day, for the scene: the same three cases, said about the morning, midday or the afternoon. */
const PART = {
  en: { the: { morning: "The morning", midday: "Midday", afternoon: "The afternoon" }, in: { morning: "in the morning", midday: "at midday", afternoon: "in the afternoon" },
    good: { sailing: " is good for sailing.", fishing_shore: " is good for fishing.", fishing_small_boat: " is good for small boats.", swimming: " is good for swimming." }, care: " with caution " },
  fr: { the: { morning: "Le matin", midday: "La mi-journée", afternoon: "L’après-midi" }, in: { morning: "le matin", midday: "à la mi-journée", afternoon: "l’après-midi" },
    good: { sailing: " convient à la voile.", fishing_shore: " convient à la pêche.", fishing_small_boat: " convient aux petits bateaux.", swimming: " convient à la baignade." }, care: " avec prudence " },
}[UI];
export function partAnswer(rating, activity, key) {
  if (rating === "GOOD") return PART.the[key] + PART.good[activity];
  if (rating === "CAUTION") return ANSWER.go[activity] + PART.care + PART.in[key] + ".";
  return ANSWER.no[activity] + " " + PART.in[key] + ".";
}

/* ---------- the reason ---------- */

const N = "(-?[\\d.]+)";
const past = FR
  ? { hi: (s, l) => s + ", au-delà de la limite de " + l + ".", mid: (s, l) => s + ". Jusqu’à " + l + ", ce serait bon.", lo: (s, l) => s + ", sous la limite de " + l + ".", lomid: (s, l) => s + ". À partir de " + l + ", ce serait bon." }
  : { hi: (s, l) => s + ", past the limit of " + l + ".", mid: (s, l) => s + ". Up to " + l + " would be good.", lo: (s, l) => s + ", below the limit of " + l + ".", lomid: (s, l) => s + ". From " + l + " it would be good." };
const deg = (v) => num(v) + NB + "°C", ms = (v) => num(v) + NB + "m/s", pct = (v) => num(v) + (FR ? NB : "") + "%", sec = (v) => num(v) + NB + (FR ? "secondes" : "seconds");
const SAY = {
  "maximum gust": [(v) => (FR ? "Des rafales répétées de " : "Repeated gusts of ") + kt(v), kt],
  "maximum wave height": [(v) => (FR ? "Les vagues atteignent " : "Waves reach ") + m(v), m],
  "surface current": [(v) => (FR ? "Le courant atteint " : "The current reaches ") + ms(v), ms],
  "sea temperature": [(v) => (FR ? "La mer est à " : "The sea is at ") + deg(v), deg],
  "rain probability": [(v) => (FR ? "Le risque de pluie est de " : "The chance of rain is ") + pct(v), pct],
  "mean wind": [(v) => (FR ? "Le vent souffle à " : "The wind blows at ") + kt(v), kt],
};
const UNIT = "(?: kt| m| s| m/s| ?°C| ?%)?";
const CRIT = "(maximum gust|mean wind|maximum wave height|surface current|sea temperature|rain probability)";
const topic = (s) => (FR ? { wave: "la hauteur des vagues", gust: "les rafales" } : { wave: "the waves", gust: "the gusts" })[s];

const RULES = [
  [new RegExp("^" + CRIT + " " + N + UNIT + " exceeds the AVOID limit of " + N), (r) => past.hi(SAY[r[1]][0](r[2]), SAY[r[1]][1](r[3]))],
  [new RegExp("^" + CRIT + " " + N + UNIT + " is above the GOOD limit of " + N), (r) => past.mid(SAY[r[1]][0](r[2]), SAY[r[1]][1](r[3]))],
  [new RegExp("^" + CRIT + " " + N + UNIT + " is below the AVOID limit of " + N), (r) => past.lo(SAY[r[1]][0](r[2]), SAY[r[1]][1](r[3]))],
  [new RegExp("^" + CRIT + " " + N + UNIT + " is below the GOOD limit of " + N), (r) => past.lomid(SAY[r[1]][0](r[2]), SAY[r[1]][1](r[3]))],
  [new RegExp("^wave period " + N), (r) => (FR ? "Une vague toutes les " + sec(r[1]) + TH + ": elles sont trop rapprochées." : "A wave every " + sec(r[1]) + ": they come too close together.")],
  [new RegExp("^Gusts hold at " + N + " kt or above, past the " + N + " kt (high-risk|caution)"), (r) => (r[3] === "caution" ? past.mid : past.hi)(SAY["maximum gust"][0](r[1]), kt(r[2]))],
  [new RegExp("^Waves reach " + N + " m, above the " + N + " m (high-risk|caution)"), (r) => (r[3] === "caution" ? past.mid : past.hi)(SAY["maximum wave height"][0](r[1]), m(r[2]))],
  [new RegExp("^" + N + " m waves at (?:only )?" + N + " s"), (r) => (FR ? "Des vagues de " + m(r[1]) + " toutes les " + sec(r[2]) + TH + ": courtes et creuses." : "Waves of " + m(r[1]) + " every " + sec(r[2]) + ": short and steep.")],
  [new RegExp("^Forecast surface current of " + N + " m/s exceeds the " + N), (r) => past.hi(SAY["surface current"][0](r[1]), ms(r[2]))],
  [/^Thunderstorms are forecast/, () => (FR ? "Des orages sont prévus." : "Thunderstorms are forecast.")],
  [/^(\d+) of (\d+) forecast models show thunderstorms/, (r) => (FR ? `${r[1]} prévision${r[1] > 1 ? "s" : ""} sur ${r[2]} annonce${r[1] > 1 ? "nt" : ""} des orages.` : `${r[1]} of ${r[2]} forecasts show${r[1] > 1 ? "" : "s"} thunderstorms.`)],
  [/^Heavy rain or showers/, () => (FR ? "De fortes pluies sont prévues." : "Heavy rain is forecast.")],
  [new RegExp("^Sea temperature of " + N + " °C is below the " + N + " °C (comfort )?threshold"), (r) => (r[3] ? past.lomid : past.lo)(SAY["sea temperature"][0](r[1]), deg(r[2]))],
  [/^The (\d+) forecast models disagree materially on (.+?)\. The rating/, (r) => {
    const t = [/wave/.test(r[2]) && topic("wave"), /gust/.test(r[2]) && topic("gust")].filter(Boolean).join(FR ? " et " : " and ");
    return FR ? "Les prévisions ne sont pas d’accord sur " + t + ", alors le bot reste prudent." : "The forecasts disagree about " + t + ", so the bot stays cautious.";
  }],
  [new RegExp("^Mean wind of " + N + " kt is very light"), (r) => (FR ? "Très peu de vent, " + kt(r[1]) + TH + ": plutôt au moteur." : "Very little wind, " + kt(r[1]) + ": more motor than sail.")],
  [/^Essential forecast data is missing/, () => T.holes],
  [/^Rating capped at \w+: (.+) unavailable/, () => (FR ? "Une donnée manque, alors le bot reste prudent." : "One reading is missing, so the bot stays cautious.")],
];

/** One of the engine's sentences, in plain words. Anything unknown stays as the engine wrote it. */
export function plain(sentence) {
  for (const [re, f] of RULES) { const r = String(sentence).match(re); if (r) return f(r); }
  return sentence;
}

/** The sentence that decided the rating: the strictest one, not simply the first. */
export function deciding(report, activity) {
  const a = report.activities[activity], limits = a.limits || [];
  const severe = new Set(report.flags.filter((f) => f.severity === "high_risk").map((f) => f.reason));
  const storm = limits.find((l) => /^Thunderstorms/.test(l)) ?? report.flags.find((f) => /^Thunderstorms/.test(f.reason) && f.affects?.includes(activity))?.reason;
  if (storm) return storm;
  return (a.rating === "AVOID" && limits.find((l) => /AVOID limit/.test(l) || severe.has(l))) || limits[0] || null;
}

/** What the deciding sentence is about, so the hourly chart can show it. */
export function subject(sentence) {
  if (/wave/i.test(sentence || "") && !/gust/i.test(sentence)) return "waves";
  return /gust/i.test(sentence || "") ? "gusts" : null;
}

/** Why an activity has its rating, without the better time: the table says that beside it. */
export function why(report, activity) {
  const s = deciding(report, activity), x = report.metrics;
  return s ? plain(s) : FR ? `Des rafales jusqu’à ${kt(x.wind.gust_max_kt)} et des vagues jusqu’à ${m(x.waves.max_m)}.` : `Gusts up to ${kt(x.wind.gust_max_kt)}, waves up to ${m(x.waves.max_m)}.`;
}

export function reason(report, activity) {
  const a = report.activities[activity], best = a.best_window, about = subject(deciding(report, activity));
  const dayWave = report.metrics.waves.max_m, dayGust = report.metrics.wind.gust_max_kt;
  if (best && about) {
    const w = report.windows.find((x) => x.key === best.key);
    if (about === "waves" && w.wave_max_m < dayWave) return FR ? `Les vagues ne dépassent pas ${m(w.wave_max_m)} à ce moment-là. Le reste de la journée, elles atteignent ${m(dayWave)}.` : `Waves stay at ${m(w.wave_max_m)} or less then. The rest of the day they reach ${m(dayWave)}.`;
    if (about === "gusts" && w.wind_gust_kt < dayGust) return FR ? `Les rafales ne dépassent pas ${kt(w.wind_gust_kt)} à ce moment-là. Le reste de la journée, elles atteignent ${kt(dayGust)}.` : `Gusts stay at ${kt(w.wind_gust_kt)} or less then. The rest of the day they reach ${kt(dayGust)}.`;
  }
  return why(report, activity);
}
