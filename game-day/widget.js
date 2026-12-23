// Sports: a tab for each sport (NFL, NHL, NBA, MLB greyed in the off season, then college top 25 football and basketball).
// Your team's game comes first, then the rest by start time. Arrows step through the days (weeks for the NFL).
// ---- Setup ----
// Your favorite team in each league, by its ESPN abbreviation (PIT, BOS, NYY, LAL, ...). Use null for no favorite.
// Favorites lead their sport's list, and the small widget shows only their games.
const FAVORITES = { nfl: "PIT", nhl: "BOS", nba: "BOS", mlb: "NYY" };
// MLB has no games in its off season, so its tab is greyed out. Set to true when the season starts (late March).
const MLB_IN_SEASON = false;
// ----

const ESPN = "https://site.api.espn.com/apis/site/v2/sports/";
const SPORTS = [
  { id: "nfl", label: "NFL", path: "football/nfl", seg: "nfl", fav: FAVORITES.nfl },
  { id: "nhl", label: "NHL", path: "hockey/nhl", seg: "nhl", fav: FAVORITES.nhl },
  { id: "nba", label: "NBA", path: "basketball/nba", seg: "nba", fav: FAVORITES.nba },
  { id: "cfb", label: "NCAAF", path: "football/college-football", seg: "college-football", top: true },
  { id: "cbb", label: "NCAAB", path: "basketball/mens-college-basketball", seg: "mens-college-basketball", top: true },
  { id: "mlb", label: "MLB", path: "baseball/mlb", seg: "mlb", fav: FAVORITES.mlb, off: !MLB_IN_SEASON },   // off season: greyed out, last in the row
];
// The leagues with a favorite team that are playing now.
const FAV_SPORTS = SPORTS.filter(s => s.fav && !s.off);
const SP = Object.fromEntries(SPORTS.map(s => [s.id, s]));
const ET = "America/New_York", FRESH = 15 * 60000;

// Dates as whole days.
const DAY = 86400000;
const dayAt = (year, month, day) => Date.UTC(year, month - 1, day) / DAY;
const FORMATS = new Map(), formatOf = (locale, options) => { const key = locale + JSON.stringify(options); if (!FORMATS.has(key)) FORMATS.set(key, new Intl.DateTimeFormat(locale, options)); return FORMATS.get(key); };
const dayOf = (when, zone) => {
  if (typeof when === "string" && /^\d{4}-\d{2}-\d{2}([T ][\d:.]+)?$/.test(when)) return dayAt(+when.slice(0, 4), +when.slice(5, 7), +when.slice(8, 10));
  if (typeof when === "number" && Math.abs(when) < 1e7) return when;
  const date = new Date(typeof when === "number" && when >= 1e9 && when < 4e9 ? when * 1000 : when ?? NaN), p = {};
  if (isNaN(date)) return NaN;
  for (const { type, value } of formatOf("en-US", { timeZone: zone, year: "numeric", month: "numeric", day: "numeric" }).formatToParts(date)) p[type] = +value;
  return dayAt(p.year, p.month, p.day);
};
const partsOf = day => { const d = new Date(day * DAY); return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, n: d.getUTCDate(), weekday: d.getUTCDay() }; };
const sayDay = (day, locale, options = { weekday: "short", month: "short", day: "numeric" }) => formatOf(locale, { ...options, timeZone: "UTC" }).format(new Date(day * DAY));
const FULL = { maxWidth: "infinity", maxHeight: "infinity" };

// Apple's system colors: the widget background, label, secondary label, a soft fill and system red for live games.
const GROUND = { light: "#FFFFFF", dark: "#1C1C1E" }, INK = { light: "#000000", dark: "#FFFFFF" }, GRAY = { light: "#3C3C43B3", dark: "#EBEBF5B3" };
const RED = { light: "#D70015", dark: "#FF453A" }, FILL2 = { light: "#E5E5EA", dark: "#3A3A3C" };
const LEFT = { maxWidth: "infinity", frameAlign: "leading" };

// The sports day turns over at 5 AM, so last night's games stay on "Today" until morning.
const sportsDay = ctx => dayOf(ctx.now - 5 * 3600000, ET);
const ymd = day => { const p = partsOf(day); return p.year + String(p.month).padStart(2, "0") + String(p.n).padStart(2, "0"); };
// Each request gives up after 6 s, so a slow ESPN never runs a tap past the iPhone's 20 s limit (that froze the widget).
const capped = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error("ESPN is slow, try Refresh")), ms))]);
const get = async (url, name) => { const r = await capped(fetch(url), 6000); if (!r.ok) throw new Error("HTTP " + r.status + " for " + name + ": " + (await r.text()).slice(0, 200)); return r.json(); };
const hex = c => /^[0-9a-f]{6}$/i.test(c || "") ? "#" + c.toUpperCase() : "";
const lumOf = c => { const n = parseInt(c.slice(1, 7), 16), lin = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
  return 0.2126 * lin(n >> 16) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255); };
const ratio = (x, y) => { const a = lumOf(x), b = lumOf(y); return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05); };
const hueOf = c => { const n = parseInt(c.slice(1, 7), 16), r = (n >> 16) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255, hi = Math.max(r, g, b), lo = Math.min(r, g, b), d = hi - lo;
  if (d < 0.15) return -1; const h = hi === r ? ((g - b) / d) % 6 : hi === g ? (b - r) / d + 2 : (r - g) / d + 4; return (h * 60 + 360) % 360; };
const apart = (x, y) => { if (ratio(x, y) >= 1.3) return true; const a = hueOf(x), b = hueOf(y); if (a < 0 || b < 0) return false; const d = Math.abs(a - b); return Math.min(d, 360 - d) >= 50; };
// The bar colors of a game, in light and dark mode: the team color, else its other color, else a grey, so each bar stands off the widget and from the other team.
const PAPER = { light: "#FFFFFF", dark: "#1C1C1E" }, GREYS = { light: ["#8E8E93", "#48484A"], dark: ["#636366", "#AEAEB2"] };
const colorsOf = g => { const out = { a: {}, h: {} };
  for (const m of ["light", "dark"]) { const pick = (s, avoid) => [s.c, s.c2, ...GREYS[m]].find(x => x && ratio(x, PAPER[m]) >= 1.3 && (!avoid || apart(x, avoid))) || GREYS[m][1];
    out.a[m] = pick(g.a); out.h[m] = pick(g.h, out.a[m]); }
  return out; };

// 1 game, as the widget keeps it. Its ESPN page is built from its id when shown, so the saved state stays small.
const gameOf = (e, S) => {
  const c = e.competitions?.[0], st = (c?.status || e.status)?.type || {}, list = c?.competitors || [];
  const home = list.find(x => x.homeAway === "home"), away = list.find(x => x.homeAway === "away");
  if (!home || !away) return null;
  const score = x => x.score == null ? "" : typeof x.score === "object" ? String(x.score.displayValue ?? "") : String(x.score);
  const rank = x => { const r = +x.curatedRank?.current; return r >= 1 && r <= 25 ? r : 0; };
  const side = x => ({ ab: String(x.team?.abbreviation || "").slice(0, 4), nm: String(x.team?.shortDisplayName || x.team?.location || x.team?.abbreviation || ""), c: hex(x.team?.color), c2: hex(x.team?.alternateColor), s: score(x), r: rank(x), w: x.winner === true });
  const g = { id: String(e.id), start: Date.parse(e.date), tbd: c?.timeValid === false,
    st: st.state || "pre", det: String(st.shortDetail || ""), a: side(away), h: side(home),
    fav: !!S.fav && [home, away].some(x => x.team?.abbreviation === S.fav) };
  g.pts = Math.max(0, bigScore(c, (c?.status || e.status) || {}, g, S, home, away));
  g.tv = tvOf(c);
  return g;
};
// A big game, highlighted at 3 points: national TV (not streaming) +2, a rivalry +2, each team with a winning record +1,
// both teams at .600 or better +1 more, close late in the game +2. In college, 2 ranked teams.
const NATIONAL_TV = /^(ESPN|ESPN2|ABC|TNT|truTV|TBS|NBC|FOX|CBS|NFL Network|NFL Net|Prime Video|NBA TV|NHL Network|Peacock)$/i;
const RIVALS = ["PIT-BAL", "PIT-CLE", "PIT-CIN", "DAL-PHI", "GB-CHI", "KC-LV", "NE-NYJ", "NE-BUF", "SF-SEA", "NYG-DAL", "WSH-DAL",
  "BOS-MTL", "BOS-TOR", "NYR-NYI", "NYR-NJ", "EDM-CGY", "PIT-PHI", "TOR-MTL", "BOS-NY", "BOS-LAL", "BOS-PHI", "LAL-LAC", "GS-LAL"];
// Where it's on: a national channel first, then the home team's local one, then any. Short names only ("Prime", not "Prime Video").
const TV_SHORT = { "Prime Video": "Prime", "Prime Video (Local)": "Prime", "NFL Network": "NFLN", "NBA TV": "NBATV", "NHL Network": "NHLN", "SEC Network": "SECN", "ACC Network": "ACCN", "NBA League Pass": "NBA LP", "DAZN (YES)": "DAZN/YES",
  "NBC Sports Boston": "NBC Boston", "NBC Sports Phil": "NBC Philly", "NBC Sports Philadelphia": "NBC Philly", "NBC Sports BA": "NBC Bay", "NBC Sports Bay Area": "NBC Bay",
  "Spectrum Sports Net": "Spectrum", "Spectrum Sports Net +": "Spectrum+", "Scripps Sports": "Scripps", "Altitude 2 Sports": "Altitude 2", "The Spot - MTN": "The Spot",
  "Arizona's Family 3TV": "AZ 3TV", "Arizona's Family CBS5": "AZ CBS5", "BlazerVision": "Blazers", "ClipperVision": "Clippers", "Pelicans.com": "Pelicans", "Thunder App": "Thunder" };
const tvOf = c => {
  const all = [...(c?.broadcasts || []).flatMap(b => (b.names || []).map(n => [String(b.market?.type || b.market || ""), n])),
    ...(c?.geoBroadcasts || []).map(b => [String(b.market?.type || ""), b.media?.shortName])].filter(x => x[1]);
  const pick = all.find(x => /national/i.test(x[0])) || all.find(x => /home/i.test(x[0])) || all[0];
  const n = pick ? String(pick[1]).trim() : "";
  return (TV_SHORT[n] || n).slice(0, 10);
};
// Share of games won, from a record like "18-8" or "20-9-4" (overtime losses count as losses).
const pctOf = x => { const n = String(x.records?.[0]?.summary || "").split("-").map(Number); const gp = n.reduce((p, v) => p + v, 0);
  return n.length >= 2 && n.every(v => v >= 0) && gp > 0 ? n[0] / gp : 0; };
const bigScore = (c, status, g, S, home, away) => {
  if (S.top) return g.a.r && g.h.r ? 3 : 0;
  let p = 0;
  const nets = [...(c?.broadcasts || []).filter(b => /^national$/i.test(String(b.market || ""))).flatMap(b => b.names || []),
    ...(c?.geoBroadcasts || []).filter(b => /^national$/i.test(String(b.market?.type || ""))).map(b => b.media?.shortName)];
  if (nets.some(n => NATIONAL_TV.test(String(n || "").trim()))) p += 2;
  if (RIVALS.includes(g.a.ab + "-" + g.h.ab) || RIVALS.includes(g.h.ab + "-" + g.a.ab)) p += 2;
  const ph = pctOf(home), pa = pctOf(away);
  p += (ph > 0.5 ? 1 : 0) + (pa > 0.5 ? 1 : 0) + (ph >= 0.6 && pa >= 0.6 ? 1 : 0);
  const d = Math.abs((+g.a.s || 0) - (+g.h.s || 0)), per = +status.period || 0;
  if (g.st === "in" && (S.id === "nhl" ? per >= 3 && d <= 1 : S.id === "nfl" ? per >= 4 && d <= 8 : per >= 4 && d <= 6)) p += 2;
  return p;
};
// Fantasy football: every player on both Sleeper rosters, by NFL team (a fixed pull from Dec 16, 2026).
// [league, last name, NFL team, starter]. Starters are listed first wherever they play.
const LEAGUES = [{ name: "League 1", color: { light: "#0F766E", dark: "#2DD4BF" } }, { name: "League 2", color: { light: "#7E22CE", dark: "#C084FC" } }];
const FANTASY = [
  [0, "Allen", "BUF", 1], [0, "McCaffrey", "SF", 1], [0, "Taylor", "IND", 1], [0, "London", "ATL", 1], [0, "Collins", "HOU", 1], [0, "Moore", "BUF", 1],
  [0, "Kelce", "KC", 1], [0, "Bryant", "DEN", 1], [0, "Skattebo", "NYG", 1], [0, "Cousins", "MIN", 1],
  [0, "Hurleman", "PIT", 0], [0, "Hall", "NYJ", 0], [0, "Johnson", "NO", 0], [0, "Smith", "GB", 0], [0, "Watson", "CLE", 0], [0, "Rudolph", "PIT", 0],
  [0, "Klare", "LAR", 0], [0, "Mixon", "SEA", 0], [0, "Virgil", "ARI", 0], [0, "Sampson", "CLE", 0], [0, "Diggs", "WSH", 0], [0, "Fields", "NYG", 0],
  [0, "McCarthy", "NYG", 0], [0, "Croskey-Merritt", "WSH", 0], [0, "Dart", "NYG", 0], [0, "Tucker", "LV", 0], [0, "Kraft", "GB", 0], [0, "Douglas", "MIA", 0],
  [0, "Shough", "NO", 0], [0, "Samuel", "SF", 0], [0, "Wilson", "ARI", 0], [0, "Washington", "MIA", 0], [0, "Gadsden", "LAC", 0],
  [1, "Nix", "DEN", 1], [1, "Brooks", "CAR", 1], [1, "Allgeier", "ARI", 1], [1, "Pittman", "PIT", 1], [1, "Bryant", "DEN", 1], [1, "Mayer", "LV", 1],
  [1, "Bech", "LV", 1], [1, "Reichard", "MIN", 1], [1, "D/ST", "DEN", 1],
  [1, "Coleman", "BUF", 0], [1, "Vaki", "DET", 0], [1, "Ward", "TEN", 0], [1, "Hunter", "JAX", 0], [1, "Mendoza", "LV", 0], [1, "Love", "ARI", 0],
  [1, "Williams", "WSH", 0], [1, "Hibner", "BAL", 0], [1, "Stowers", "PHI", 0], [1, "Mixon", "SEA", 0], [1, "Goedert", "PHI", 0], [1, "Aiyuk", "WSH", 0],
  [1, "Pierce", "IND", 0], [1, "Addison", "MIN", 0]];
const fanOf = (S, ab) => S.id !== "nfl" ? [] : FANTASY.filter(f => f[2] === ab).sort((x, y) => y[3] - x[3]).map(f => ({ lg: f[0], n: f[1], s: f[3] }));
// A heat scale for the flame: every point is its own step, from pale yellow (1 point) to deep red (7 or more).
// Light mode uses deeper shades so each still reads on white. The flame also grows a little with the score.
const HEAT = [null,
  { light: "#A38A00", dark: "#FEF08A" }, { light: "#C27803", dark: "#FDE047" }, { light: "#E0690A", dark: "#FDBA74" },
  { light: "#E2401C", dark: "#FB923C" }, { light: "#DC2626", dark: "#F87171" }, { light: "#B91C1C", dark: "#EF4444" }, { light: "#7F1D1D", dark: "#DC2626" }];
const ptsOf = g => typeof g.pts === "number" ? g.pts : g.big ? 3 : 0;
const urlOf = (g, S) => "https://www.espn.com/" + S.seg + "/game/_/gameId/" + g.id;
// Your team first, then by start time. College tabs keep only games with a top 25 team.
const gamesFrom = (j, S) => (j.events || []).map(e => gameOf(e, S)).filter(g => g && (!S.top || g.a.r || g.h.r));
const order = games => games.sort((x, y) => (y.fav - x.fav) || (x.start - y.start)).slice(0, 15);   // 15 rows at most, so the List stays under the iPhone's limit
const keyOf = (ctx, off = ctx.state.off || 0) => (SP[ctx.state.sport] || SP.nfl).id + ":" + ymd(sportsDay(ctx) + off);
const entryOf = ctx => (ctx.state.days || {})[keyOf(ctx)];
// The newest day first, 10 days kept. Today's slate of every league always stays.
const save = (ctx, key, games) => { const old = Object.entries(ctx.state.days || {}).filter(([k]) => k !== key).sort((x, y) => y[1].at - x[1].at);
  const today = ymd(sportsDay(ctx)), keep = old.filter(([k]) => k.endsWith(today)), rest = old.filter(([k]) => !k.endsWith(today));
  ctx.state.days = Object.fromEntries([[key, { at: ctx.now, games }], ...keep, ...rest].slice(0, 10)); };
const fresh = ctx => { const e = entryOf(ctx); return !!e && (ctx.now - e.at < FRESH || (e.games.length > 0 && e.games.every(g => g.st === "post"))); };
// Every league goes day by day: 1 small ESPN request per day, never a whole week at once.
const rangeOf = () => [-3, 7];

// What the status column says: "7:00 PM", "Sun 1:00 PM", "2H 12:04", "Final/OT".
const clockOf = (g, ctx) => formatOf(ctx.locale, { hour: "numeric", minute: "2-digit", timeZone: ctx.timeZone }).format(new Date(g.start));
// A live game's period and clock: ["2H", "12:04"], ["3rd", "5:31"], ["Halftime", ""].
const liveParts = g => { const m = g.det.split(" - "); return m.length === 2 ? [m[1].replace(/^(\d)\w\w Half$/, "$1H"), m[0]] : [g.det, ""]; };
const statusOf = (g, ctx, week) => g.st === "pre"
  ? [week ? formatOf(ctx.locale, { weekday: "short", timeZone: ctx.timeZone }).format(new Date(g.start)) : "", g.tbd ? "TBD" : clockOf(g, ctx)]
  : g.st === "in" ? liveParts(g) : [g.det.split("/")[0] || "Final", g.det.split("/")[1] || ""];
const sayGame = (g, ctx, week) => (g.a.r ? g.a.r + " " : "") + g.a.nm + " " + (g.st === "pre" ? "at" : g.a.s + ", ") + " " + (g.h.r ? g.h.r + " " : "") + g.h.nm + (g.st === "pre" ? "" : " " + g.h.s) + ", " + statusOf(g, ctx, week).filter(Boolean).join(" ") + (g.tv && g.st !== "post" ? ", on " + g.tv : "");

// Your teams' games for the small and Lock Screen widgets: each favorite's game today or its next one, soonest first.
// A league's own scoreboard of today is newer than the morning's schedule, so it wins when it has the game.
const favsOf = ctx => { const st = ctx.state, today = sportsDay(ctx), todayKey = ymd(today);
  return FAV_SPORTS.map(L => { const s = (st.favs || {})[L.id]; if (!s) return null;
    const live = ((st.days || {})[L.id + ":" + todayKey]?.games || []).find(g => g.id === s.id);
    return { g: live || s, L }; }).filter(x => x && (x.g.st !== "post" || dayOf(x.g.start, ET) === today)).sort((x, y) => x.g.start - y.g.start); };

widget = {
  layout: 2,
  initialState: { sport: "nfl", off: 0, days: {}, dayOf: null },
  // iOS wakes the widget about hourly, but it goes online by itself only once a day: the first wake after 5 AM.
  // Live scores come when you tap Refresh, a tab or an arrow.
  refreshMinutes: 60,
  async load(ctx) {
    const st = ctx.state, S = SP[st.sport] || SP.nfl, today = sportsDay(ctx);
    if (typeof st.off !== "number") st.off = 0;
    if (!st.days || typeof st.days !== "object") st.days = {};
    // Each reply also brings its league's logo, kept for the tab.
    const fetchDay = async (L, d) => { const j = await get(ESPN + L.path + "/scoreboard?dates=" + ymd(today + d), L.id + " day"), u = j.leagues?.[0]?.logos?.[0]?.href;
      if (/^https:\/\/a\.espncdn\.com\//.test(u || "")) { if (!st.logos || typeof st.logos !== "object") st.logos = {}; st.logos[L.id] = u; }
      return order(gamesFrom(j, L)); };
    // The first load of a sports day gets today's games for every league AT ONCE (in parallel), so the tabs switch with no waiting,
    // and opens on the first league, in tab order, that plays today. An off-season league is asked once that day, for its logo.
    // Each favorite team's next game, from its own schedule: the small widget shows these.
    const fetchFav = async L => { const j = await get(ESPN + L.path + "/teams/" + L.fav.toLowerCase() + "/schedule", L.id + " favorite");
      const gs = (j.events || []).map(e => gameOf(e, L)).filter(g => g && dayOf(g.start, ET) >= today).sort((x, y) => x.start - y.start);
      return gs[0] || null; };
    const saveFavs = got => { st.favs = st.favs && typeof st.favs === "object" ? st.favs : {};
      FAV_SPORTS.forEach((L, i) => { if (got[i].status === "fulfilled") st.favs[L.id] = got[i].value; }); };
    // Refresh on the small widget: new scores for each favorite's league, nothing else.
    if (ctx.manual && ctx.family === "small" && st.dayOf === today) {
      const got = await Promise.allSettled(FAV_SPORTS.map(fetchFav));
      if (!got.some(r => r.status === "fulfilled")) throw new Error("ESPN did not answer");
      saveFavs(got);
      await Promise.allSettled(FAV_SPORTS.filter(L => st.favs[L.id] && dayOf(st.favs[L.id].start, ET) === today)
        .map(async L => save(ctx, L.id + ":" + ymd(today), await fetchDay(L, 0))));
      return;
    }
    if (st.dayOf !== today) {
      const on = SPORTS.filter(s => !s.off), off = SPORTS.filter(s => s.off && !(st.logos || {})[s.id]);
      const [got, favGot] = await Promise.all([Promise.allSettled([...on, ...off].map(L => fetchDay(L, 0))), Promise.allSettled(FAV_SPORTS.map(fetchFav))]);
      if (!got.slice(0, on.length).some(r => r.status === "fulfilled")) throw new Error("ESPN did not answer");
      saveFavs(favGot);
      st.dayOf = today; st.off = 0; let first = null;
      on.forEach((L, i) => { if (got[i].status !== "fulfilled") return; save(ctx, L.id + ":" + ymd(today), got[i].value); if (!first && got[i].value.length) first = L.id; });
      if (first) { st.sport = first; return; }
      // No league plays today: the NFL's next days with games, up to a week ahead, also in parallel.
      st.sport = "nfl";
      const ahead = await Promise.allSettled([1, 2, 3, 4, 5, 6, 7].map(d => fetchDay(SP.nfl, d)));
      const d = ahead.findIndex(r => r.status === "fulfilled" && r.value.length);
      if (d >= 0) { st.off = d + 1; save(ctx, keyOf(ctx), ahead[d].value); }
      return;
    }
    // A widget updated in the middle of the day has no favorites yet: get them now, not tomorrow morning.
    if (!st.favs && FAV_SPORTS.length) saveFavs(await Promise.allSettled(FAV_SPORTS.map(fetchFav)));
    if (!ctx.manual && entryOf(ctx)) return;   // same day, no tap: keep what is shown
    // Refresh and the day arrows load 1 day of 1 league.
    if (!S.off) save(ctx, keyOf(ctx), await fetchDay(S, st.off));
  },
  actions: {
    // A tab shows what the morning load already got: no request, so it switches at once. Refresh gets live scores.
    async pick(ctx, args) { const S = SP[args?.sport]; if (!S || S.off) return; ctx.state.sport = S.id; ctx.state.off = 0;
      if (entryOf(ctx)) return; ctx.manual = true; await widget.load(ctx); },
    async cycle(ctx) { const on = SPORTS.filter(s => !s.off), i = on.findIndex(s => s.id === ctx.state.sport); await widget.actions.pick(ctx, { sport: on[(i + 1) % on.length].id }); },
    async day(ctx, args) { const [lo, hi] = rangeOf(ctx); ctx.state.off = Math.max(lo, Math.min(hi, (ctx.state.off || 0) + (args?.dir || 0))); if (!fresh(ctx)) ctx.manual = true; await widget.load(ctx); },
    async refresh(ctx) { ctx.manual = true; await widget.load(ctx); },
  },
  leftOut: { small: ["pick", "day", "refresh"], medium: ["cycle"], large: ["cycle"], extraLarge: ["cycle"] },
  relevantNow(ctx) { return (entryOf(ctx)?.games || []).some(g => g.st === "in" || (g.st === "pre" && g.start > ctx.now && g.start - ctx.now < 3600000)); },
  // A new picture when the sports day turns over at 5 AM.
  timeline(ctx) { const at = (sportsDay(ctx) + 1) * DAY + 10 * 3600000; return [{ at: at > ctx.now ? at : at + DAY, state: {} }]; },
  render(ctx) {
    const f = ctx.family, W = ctx.width, H = ctx.height, st = ctx.state, off = st.off || 0, S = SP[st.sport] || SP.nfl, week = !!S.week;
    const entry = entryOf(ctx), games = entry?.games || [], [lo, hi] = rangeOf(ctx);
    const t = (s, font, weight, o = {}) => Text(String(s), { font, weight, color: INK, lineLimit: 1, ...o });
    const root = { containerBackground: GROUND, tint: RED, color: INK, lineGap: 3, padding: 4, ...FULL };
    const day = sportsDay(ctx) + off, tight = f === "small" || f === "medium";
    const head = off === 0 ? "Today" : off === -1 ? "Yesterday" : off === 1 ? "Tomorrow" : sayDay(day, ctx.locale);
    const emptyWords = !entry ? (ctx.loadError ? "Scores again soon" : "Getting games") : S.top ? "No top 25 games" : week ? "No games this week" : "No games";
    // A team's mark: a bar of its color, then its abbreviation (2 nodes, laid flat in the row).
    const badge = (s, fill, w) => [RoundedRectangle({ radius: 2, fill, width: 4, height: 16 }),
      Text(s.ab, { font: 13, weight: "bold", color: INK, width: w - 9, frameAlign: "leading", lineLimit: 1, minScale: 0.7 })];
    const dim = (g, s) => g.st === "post" && !s.w && (g.a.w || g.h.w);
    const score = (g, s, font) => t(s.s, font, "bold", { color: dim(g, s) ? GRAY : INK, monospacedDigit: true, fixedSize: true, contentTransition: "numericText", hidden: g.st === "pre" });
    const rank = s => s.r ? t(s.r, 12, "regular", { color: GRAY, monospacedDigit: true, width: 16, frameAlign: "trailing" }) : null;
    const liveDot = g => g.st === "in" ? Circle({ fill: RED, width: 7, height: 7 }) : null;
    const topColor = g => g.st === "in" ? RED : INK;
    // The tabs: 1 for each sport. The open one is bold with a red bar under it; MLB is dim in its off season.
    const tabs = h => HStack({ spacing: 4, height: h, maxWidth: "infinity" }, SPORTS.map(s => { const on = s.id === S.id;
      return Button({ action: "pick", args: { sport: s.id }, hidden: !!s.off, maxWidth: "infinity" },
        VStack({ spacing: 3, maxWidth: "infinity", height: h, ...(on ? { label: "Selected" } : s.off ? { label: "Off season" } : {}) },
          (st.logos || {})[s.id]
            ? ZStack({ width: 25, height: 25 }, Circle({ fill: on ? { light: "#C7C7CC", dark: "#FFFFFF" } : { light: "#E5E5EA", dark: "#8E8E93" } }), Image(st.logos[s.id], { mode: "fit", width: 18, height: 18, label: s.label, opacity: on ? 1 : s.off ? 0.3 : 0.5 }))
            : Text(s.label, { font: 13, weight: on ? "bold" : "semibold", color: on ? INK : GRAY, lineLimit: 1, minScale: 0.8, height: 25 }),
          Capsule({ fill: RED, width: 22, height: 3, hidden: !on }))); }));
    const unit = week ? "week" : "day";
    // The day (or week) sits between its own arrows; the page arrows that the iPhone adds go at the right, then Refresh.
    const prev = Button({ action: "day", args: { dir: -1 }, hidden: off <= lo }, Icon("caret-left", { font: 17, weight: "bold", color: INK, width: 32, height: 32, label: "Previous " + unit }));
    const next = Button({ action: "day", args: { dir: 1 }, hidden: off >= hi }, Icon("caret-right", { font: 17, weight: "bold", color: INK, width: 32, height: 32, label: "Next " + unit }));
    const refresh = Button({ action: "refresh" }, Icon("arrow-clockwise", { font: 17, color: GRAY, width: 32, height: 32, label: "Refresh" }));
    const dayText = t(head, 17, "semibold", { width: 84, minScale: 0.7 });
    const empty = tight
      ? HStack({ spacing: 8, ...FULL, frameAlign: "leading" }, Icon(S.top ? "trophy" : "calendar-blank", { font: 20, style: "duotone", color: INK, fill: RED }), t(emptyWords, 15, "semibold", { minScale: 0.8, ...LEFT }))
      : VStack({ align: "leading", spacing: 6, ...FULL, frameAlign: "topLeading", padding: { top: 8 } }, Icon(S.top ? "trophy" : "calendar-blank", { font: 28, style: "duotone", color: INK, fill: RED }),
        t(emptyWords, 17, "semibold", LEFT), t(S.top ? "Games with a ranked team" : "Use the arrows for other " + unit + "s", 15, "regular", { color: GRAY, ...LEFT }));
    const dayBar = HStack({ spacing: 0, height: 32, maxWidth: "infinity" }, prev, dayText, next, Spacer({ minLength: 8 }), refresh);
    // Medium: the page arrows sit on the day line. Large sizes: the List has no Header, so iOS puts its page arrows
    // on their own line under the games, within thumb reach and away from Refresh.
    const board = (row, rh, low) => !games.length ? VStack({ spacing: 0, ...FULL }, dayBar, empty)
      : low ? VStack({ spacing: 0, ...FULL }, dayBar, List({ id: "games", spacing: 0 }, games.map(g => row(g, rh))))
      : ZStack({ align: "topTrailing", ...FULL }, List({ id: "games", spacing: 0 }, Header({ height: 32, spacing: 0, padding: { trailing: 40 } }, prev, dayText, next, Spacer({ minLength: 8 })), games.map(g => row(g, rh))), refresh);
    // Medium: 1 line a game. "PIT 21  BAL 17   Final"
    // Fantasy players of a team: a dot and the first last name in the league's color, then +n for the rest.
    const fanLgs = list => [...new Set(list.map(f => f.lg))];
    const fanNames = list => { const n = [...new Set(list.map(f => f.n))]; return n[0] + (n.length > 1 ? " +" + (n.length - 1) : ""); };
    const gameFan = g => [...fanOf(S, g.a.ab), ...fanOf(S, g.h.ab)].sort((x, y) => y.s - x.s);
    const say = g => sayGame(g, ctx, week) + (ptsOf(g) ? ", big game score " + ptsOf(g) : "") + (gameFan(g).length ? ", your players: " + [...new Set(gameFan(g).map(f => f.n))].join(", ") : "");
    const flame = (g, font) => { const p = Math.min(7, ptsOf(g));
      return Icon("fire", { font: font - 2 + Math.ceil(p / 2), style: "fill", color: HEAT[Math.max(1, p)], width: font + 3, frameAlign: "center", label: "Big game, " + p + " points", hidden: !p }); };
    // A thin bar in the league's color down the left of a row with your fantasy players.
    const accent = (g, h) => { const l = fanLgs(gameFan(g)); return Capsule({ fill: l.length ? LEAGUES[l[0]].color : "clear", width: 3, height: Math.max(12, h - 14), hidden: !l.length }); };
    const row1 = (g, h) => { const k = colorsOf(g), cell = (s, fill) => HStack({ spacing: 5 }, rank(s), badge(s, fill, 46), score(g, s, 15));
      return Link(urlOf(g, S), HStack({ spacing: 8, height: h, maxWidth: "infinity", label: say(g) }, accent(g, h), cell(g.a, k.a), cell(g.h, k.h), Spacer({ minLength: 4 }),
        g.tv && (g.st === "pre" || (g.st === "in" && !(g.a.r || g.h.r))) ? t(g.tv, 12, "regular", { color: GRAY, minScale: 0.75 }) : null,
        flame(g, 13),
        g.st === "in" ? HStack({ spacing: 4 }, liveDot(g), t(liveParts(g)[0], 13, "semibold", { color: RED }), t(liveParts(g)[1], 13, "regular", { color: GRAY, monospacedDigit: true, hidden: !liveParts(g)[1] }))
          : t(statusOf(g, ctx, week).filter(Boolean).join(g.st === "post" ? "/" : " "), 13, g.st === "pre" ? "regular" : "semibold", { color: g.st === "pre" ? GRAY : INK }))); };
    // Large: 2 lines a game, like Apple Sports, with the status at the right.
    const line = (g, s, fill) => { const f = fanOf(S, s.ab);
      // A team with your players shows them in place of its nickname (the abbreviation still names the team).
      return HStack({ spacing: 6, maxWidth: "infinity" }, ...badge(s, fill, 46), rank(s),
        f.length ? t("\u25CF " + fanNames(f), 13, "semibold", { color: LEAGUES[fanLgs(f)[0]].color, minScale: 0.8, ...LEFT })
          : t(s.nm, 13, s.ab === S.fav ? "bold" : "semibold", { color: dim(g, s) ? GRAY : INK, ...LEFT }),
        score(g, s, 15)); };
    const status2 = g => { const [a, b] = statusOf(g, ctx, week);
      return VStack({ align: "trailing", spacing: 3, width: 82 }, HStack({ spacing: 4 }, flame(g, 12), t((g.st === "in" ? "● " : "") + (a || b), 13, "semibold", { color: topColor(g) })),
        t([a ? b : "", g.st === "post" ? "" : g.tv].filter(Boolean).join(" · "), 12, "regular", { color: GRAY, minScale: 0.74, hidden: !((a && b) || (g.st !== "post" && g.tv)) })); };
    const row2 = (g, h) => { const k = colorsOf(g);
      return Link(urlOf(g, S), HStack({ spacing: 10, height: h, maxWidth: "infinity", label: say(g) }, accent(g, h),
        VStack({ align: "leading", spacing: 4, maxWidth: "infinity" }, line(g, g.a, k.a), line(g, g.h, k.h)), status2(g))); };

    if (f === "small") {
      // Small: only your favorite teams (FAVORITES at the top), each one's game today or its next game, soonest first.
      // A league's own scoreboard of today is newer than the morning's schedule, so it wins when it has the game.
      const today = sportsDay(ctx), mine = favsOf(ctx);
      // Your teams first, then the open sport's games (its button switches sports), each game once.
      const seen = new Set(mine.map(x => x.L.id + x.g.id));
      // Small has no day arrows, so it always shows today's slate, whatever day a larger size was stepped to.
      const todays = (st.days || {})[S.id + ":" + ymd(today)]?.games || games;
      const favs = [...mine.map(x => ({ ...x, fav: true })), ...todays.filter(g => !seen.has(S.id + g.id)).map(g => ({ g, L: S }))];
      const on = SPORTS.filter(s => !s.off), nextSport = on[(on.findIndex(s => s.id === S.id) + 1) % on.length];
      const sline = (g, s, fill) => HStack({ spacing: 4, maxWidth: "infinity" }, ...badge(s, fill, s.ab.length > 3 ? 46 : 38), Spacer({ minLength: 0 }), score(g, s, 13));
      // The status column: the time, the period or "Final" on top. Under it the league (and the day, if not today) for your teams, the channel for the rest.
      const two = (g, L, mine) => { const other = dayOf(g.start, ET) !== today, wd = formatOf(ctx.locale, { weekday: "short", timeZone: ctx.timeZone }).format(new Date(g.start));
        if (g.st === "pre") return [g.tbd ? "TBD" : clockOf(g, ctx), !mine && g.tv ? g.tv : L.label + (other ? " " + wd : "")];
        if (g.st === "in") return [liveParts(g)[0], L.label];
        return [g.det.split("/")[0] || "Final", L.label]; };
      const srow = ({ g, L, fav }, h) => { const k = colorsOf(g), [a, b] = two(g, L, fav);
        return HStack({ spacing: 4, height: h, maxWidth: "infinity", label: L.label + ": " + sayGame(g, ctx, false) }, VStack({ spacing: 4, maxWidth: "infinity" }, sline(g, g.a, k.a), sline(g, g.h, k.h)),
          VStack({ align: "trailing", spacing: 2, width: 50 }, t(a, 13, "semibold", { color: topColor(g), minScale: 0.7 }), t(b, 12, "regular", { color: GRAY, minScale: 0.7 }))); };
      const go = Button({ action: "cycle" }, Icon("arrows-left-right", { font: 15, weight: "bold", color: INK, width: 32, height: 32, background: FILL2, clip: "circle", label: "Next sport, " + nextSport.label }));
      return ZStack({ ...root, padding: 0, align: "topTrailing" }, favs.length
        ? List({ id: "favs", spacing: 0 }, Header({ height: 32, padding: { trailing: 40 } }, t(S.label, 15, "semibold", { minScale: 0.7, ...LEFT })), favs.map(x => srow(x, Math.floor((H - 64) / 2))))
        : VStack({ align: "leading", spacing: 4, ...FULL }, t(S.label, 15, "semibold", { height: 32, padding: { trailing: 40 }, ...LEFT }),
          t(emptyWords, 15, "semibold", { color: GRAY, lineLimit: 2, ...LEFT }), Spacer({ minLength: 0 })), go);
    }
    if (f === "medium") return VStack({ ...root, padding: 0, spacing: 0 }, tabs(32), board(row1, Math.floor((H - 96) / 2)));
    if (f === "extraWide") { const cw = (W - 72) / 2, g = games[0], k = g && colorsOf(g);
      const big = (s, fill) => HStack({ spacing: 8, maxWidth: "infinity" }, ...badge(s, fill, 52), rank(s), t(s.nm, 20, "semibold", { color: dim(g, s) ? GRAY : INK, ...LEFT }), score(g, s, 28));
      return HStack({ ...root, align: "top", spacing: 32 },
        VStack({ align: "leading", spacing: 16, width: cw, maxHeight: "infinity" }, tabs(32),
          g ? Link(urlOf(g, S), VStack({ align: "leading", spacing: 10, maxWidth: "infinity", label: sayGame(g, ctx, week) }, t(g.fav ? "Your team" : head, 15, "semibold", { color: GRAY }), big(g.a, k.a), big(g.h, k.h),
            HStack({ spacing: 6 }, liveDot(g), t(statusOf(g, ctx, week).filter(Boolean).join(" "), 15, "semibold", { color: topColor(g) })))) : empty, Spacer({ minLength: 0 })),
        VStack({ width: cw, maxHeight: "infinity" }, board(row2, Math.min(56, Math.floor((H - 96) / 5)), true)));
    }
    // Large and extra large: the tabs, then the games.
    const n = f === "extraLarge" ? 8 : 4;
    return VStack({ ...root, spacing: 8 }, tabs(32), f === "large" ? board(row2, Math.min(56, Math.floor((H - 150) / n)), true) : board(row2, Math.min(56, Math.floor((H - 112) / n))));
  },
  extraWide: ctx => widget.render(ctx),
  lockScreen: {
    // Your teams only, like the small widget: the soonest game of a favorite.
    circular: ctx => { const x = favsOf(ctx)[0], g = x && x.g;
      return VStack({ spacing: 0 }, Text(g ? x.L.fav : "Teams", { font: 13, weight: "bold", lineLimit: 1 }),
        Text(g ? (g.st === "pre" ? (g.tbd ? "TBD" : clockOf(g, ctx).split(/[\s\u202f]/)[0]) : g.a.s + "-" + g.h.s) : "–", { font: 15, weight: "semibold", lineLimit: 1, minScale: 0.6 })); },
    rectangular: ctx => { const x = favsOf(ctx)[0], g = x && x.g;
      return VStack({ align: "leading", spacing: 0, maxWidth: "infinity", frameAlign: "leading" },
        Text(g ? x.L.label : "My teams", { font: 15, weight: "semibold", lineLimit: 1, minScale: 0.6 }),
        Text(g ? g.a.ab + " " + (g.st === "pre" ? "at " : g.a.s + " · ") + g.h.ab + (g.st === "pre" ? "" : " " + g.h.s) : "No games coming up", { font: 15, lineLimit: 1, minScale: 0.6 }),
        Text(g ? statusOf(g, ctx, dayOf(g.start, ET) !== sportsDay(ctx)).filter(Boolean).join(" ") : "", { font: 15, lineLimit: 1, minScale: 0.6, color: "secondary" })); },
    inline: ctx => { const x = favsOf(ctx)[0], g = x && x.g;
      return Text(g ? x.L.label + ": " + g.a.ab + (g.st === "pre" ? " at " : " " + g.a.s + "-" + g.h.s + " ") + g.h.ab : "No games for my teams"); },
  },
};
