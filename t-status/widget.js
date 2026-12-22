// T status: every MBTA (Boston) subway line, your favorite line first and flagged, with where each outage is and until when.

// ---- Setup: the line pinned to the top, with its stop map. "Blue", "Red", "Orange", "Green" or "Mattapan". ----
const FAVORITE_LINE = "Blue";

const API = "https://api-v3.mbta.com/alerts?filter%5Broute%5D=Blue,Red,Orange,Green-B,Green-C,Green-D,Green-E,Mattapan&filter%5Bdatetime%5D=NOW&fields%5Balert%5D=header,effect,active_period,informed_entity,service_effect,timeframe";
// Each line's map: its stations in order (MBTA parent stop ids) and the names at its two ends.
// Red is drawn Alewife to Ashmont, and Green as its central trunk, Kenmore to Medford/Tufts: an alert on
// the Braintree branch or the B, C, D or E branches still shows its status, but not on the map.
const ALL_LINES = [
  { id: "Blue", name: "Blue Line", short: "Blue", routes: ["Blue"], color: "#2E6BFF", ends: ["Wonderland", "Bowdoin"],
    stops: ["place-wondl", "place-rbmnl", "place-bmmnl", "place-sdmnl", "place-orhte", "place-wimnl", "place-aport", "place-mvbcl", "place-aqucl", "place-state", "place-gover", "place-bomnl"] },
  { id: "Red", name: "Red Line", short: "Red", routes: ["Red"], color: "#E03A2F", ends: ["Alewife", "Ashmont"],
    stops: ["place-alfcl", "place-davis", "place-portr", "place-harsq", "place-cntsq", "place-knncl", "place-chmnl", "place-pktrm", "place-dwnxg", "place-sstat", "place-brdwy", "place-andrw", "place-jfk", "place-shmnl", "place-fldcr", "place-smmnl", "place-asmnl"] },
  { id: "Orange", name: "Orange Line", short: "Orange", routes: ["Orange"], color: "#F28B00", ends: ["Forest Hills", "Oak Grove"],
    stops: ["place-forhl", "place-grnst", "place-sbmnl", "place-jaksn", "place-rcmnl", "place-rugg", "place-masta", "place-bbsta", "place-tumnl", "place-chncl", "place-dwnxg", "place-state", "place-haecl", "place-north", "place-ccmnl", "place-sull", "place-astao", "place-welln", "place-mlmnl", "place-ogmnl"] },
  { id: "Green", name: "Green Line", short: "Green", routes: ["Green-B", "Green-C", "Green-D", "Green-E"], color: "#00A651", ends: ["Kenmore", "Medford/Tufts"],
    stops: ["place-kencl", "place-hymnl", "place-coecl", "place-armnl", "place-boyls", "place-pktrm", "place-gover", "place-haecl", "place-north", "place-spmnl", "place-lech", "place-esomr", "place-gilmn", "place-mgngl", "place-balsq", "place-mdftf"] },
  { id: "Mattapan", name: "Mattapan Trolley", short: "Mattapan", routes: ["Mattapan"], color: "#E03A2F", ends: ["Ashmont", "Mattapan"],
    stops: ["place-asmnl", "place-cedgr", "place-butlr", "place-miltt", "place-cenav", "place-valrd", "place-capst", "place-matt"] },
];
// Station names on the maps, so a stretch named only in an alert's text ("between Airport and Government Center") can be drawn.
const STOP_NAMES = { "place-wondl": "Wonderland", "place-rbmnl": "Revere Beach", "place-bmmnl": "Beachmont", "place-sdmnl": "Suffolk Downs", "place-orhte": "Orient Heights",
  "place-wimnl": "Wood Island", "place-aport": "Airport", "place-mvbcl": "Maverick", "place-aqucl": "Aquarium", "place-state": "State", "place-gover": "Government Center", "place-bomnl": "Bowdoin",
  "place-alfcl": "Alewife", "place-davis": "Davis", "place-portr": "Porter", "place-harsq": "Harvard", "place-cntsq": "Central", "place-knncl": "Kendall/MIT", "place-chmnl": "Charles/MGH",
  "place-pktrm": "Park Street", "place-dwnxg": "Downtown Crossing", "place-sstat": "South Station", "place-brdwy": "Broadway", "place-andrw": "Andrew", "place-jfk": "JFK/UMass",
  "place-shmnl": "Savin Hill", "place-fldcr": "Fields Corner", "place-smmnl": "Shawmut", "place-asmnl": "Ashmont", "place-forhl": "Forest Hills", "place-grnst": "Green Street",
  "place-sbmnl": "Stony Brook", "place-jaksn": "Jackson Square", "place-rcmnl": "Roxbury Crossing", "place-rugg": "Ruggles", "place-masta": "Massachusetts Avenue", "place-bbsta": "Back Bay",
  "place-tumnl": "Tufts Medical Center", "place-chncl": "Chinatown", "place-haecl": "Haymarket", "place-north": "North Station", "place-ccmnl": "Community College", "place-sull": "Sullivan Square",
  "place-astao": "Assembly", "place-welln": "Wellington", "place-mlmnl": "Malden Center", "place-ogmnl": "Oak Grove", "place-kencl": "Kenmore", "place-hymnl": "Hynes Convention Center",
  "place-coecl": "Copley", "place-armnl": "Arlington", "place-boyls": "Boylston", "place-spmnl": "Science Park/West End", "place-lech": "Lechmere", "place-esomr": "East Somerville",
  "place-gilmn": "Gilman Square", "place-mgngl": "Magoun Square", "place-balsq": "Ball Square", "place-mdftf": "Medford/Tufts", "place-cedgr": "Cedar Grove", "place-butlr": "Butler",
  "place-miltt": "Milton", "place-cenav": "Central Avenue", "place-valrd": "Valley Road", "place-capst": "Capen Street", "place-matt": "Mattapan" };
// The favorite comes first; the others keep their order.
const LINES = [...ALL_LINES.filter(L => L.id === FAVORITE_LINE), ...ALL_LINES.filter(L => L.id !== FAVORITE_LINE)];
const FAV = LINES[0], FAV_STOPS = FAV.stops;
const LEVEL = { SUSPENSION: 3, SHUTTLE: 3, DELAY: 2, DETOUR: 2, SERVICE_CHANGE: 1, STATION_CLOSURE: 1, STOP_CLOSURE: 1, SCHEDULE_CHANGE: 1 };
const WORD = { SUSPENSION: "Suspended", SHUTTLE: "Shuttles", DELAY: "Delays", DETOUR: "Detour", SERVICE_CHANGE: "Changes", STATION_CLOSURE: "Stop closed", STOP_CLOSURE: "Stop closed", SCHEDULE_CHANGE: "Changes" };
const SHORT = ["OK", "Minor", "Delay", "Down"];

// from start.js, as they are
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
const sayDay = (day, locale, options = { weekday: "short", month: "short", day: "numeric" }) => formatOf(locale, { ...options, timeZone: "UTC" }).format(new Date(day * DAY));
const FULL = { maxWidth: "infinity", maxHeight: "infinity" };
// Apple's system colors: the widget background, label, secondary label, and orange for trouble.
const ground = { light: "#FFFFFF", dark: "#1C1C1E" }, ink = { light: "#000000", dark: "#FFFFFF" }, gray = { light: "#3C3C43B3", dark: "#EBEBF5B3" }, muted = gray;
const accent = { light: "#C93400", dark: "#FF9F0A" }, fill2 = { light: "#F2F2F7", dark: "#2C2C2E" }, blueTint = { light: "#0064D2", dark: "#0A84FF" };
const t = (s, font, weight, o = {}) => Text(String(s), { font, weight, color: ink, lineLimit: 1, ...o });
const root = { containerBackground: ground, tint: blueTint, color: ink, lineGap: 3, padding: 4, ...FULL };
const CODE = { Blue: "BL", Red: "RL", Orange: "OL", Green: "GL", Mattapan: "M" };
const onColor = c => { const n = parseInt(c.slice(1), 16), lin = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
  const L = 0.2126 * lin(n >> 16) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255); return 1.05 / (L + 0.05) >= (L + 0.05) / 0.05 ? "#FFFFFF" : "#000000"; };
const LEFT = { maxWidth: "infinity", frameAlign: "leading", textAlign: "leading" };

// Where an outage is, read from the alert's own words: "between X and Y" or "from X to Y".
// A station name: capitalized words, no periods, so "...Government Center. Trains may hold" stops at "Center".
const NAME = "([A-Z][\\w'\\/-]*(?: [A-Z][\\w'\\/-]*)*)";
const spanOf = at => { const h = String(at.header || "");
  const m = h.match(new RegExp("between " + NAME + " and " + NAME)) || h.match(new RegExp("from " + NAME + " to " + NAME)); return m ? [m[1], m[2]] : null; };
const shorten = s => s.replace(/Heights/g, "Hts").replace(/Center/g, "Ctr").replace(/Square/g, "Sq");
// Shown in place of the stretch when the alert clearly covers only part of a line but its wording can't be read,
// so a change in the MBTA's phrasing shows up as a visible message, not a blank.
const UNREAD = "Can't read location";
const whereOf = (at, stops) => {
  const span = spanOf(at);
  if (span) return shorten(span[0] + " – " + span[1]);
  if (/CLOSURE/.test(at.effect || "")) return shorten(String(at.service_effect || ""));
  return (LEVEL[at.effect] || 0) >= 2 && stops.length ? UNREAD : "";
};
// The stops of a line between 2 station names, for alerts that name a stretch but list no stops.
const key = s => s.toLowerCase().replace(/[^a-z0-9]/g, "");
const stopsBetween = (L, span) => { if (!span) return [];
  const at = n => L.stops.findIndex(id => { const a = key(STOP_NAMES[id] || ""), b = key(n); return a && b && (a.startsWith(b) || b.startsWith(a)); });
  const i = at(span[0]), j = at(span[1]); if (i < 0 || j < 0) return [];
  return L.stops.slice(Math.min(i, j), Math.max(i, j) + 1); };
const activeAt = (a, now) => !a.periods.length || a.periods.some(([s, e]) => s <= now && (e == null || now < e));
const untilOf = (a, ctx) => {
  const p = a.periods.find(([s, e]) => s <= ctx.now && (e == null || ctx.now < e)), end = p && p[1], z = ctx.timeZone, today = dayOf(ctx.now, z);
  if (!end) return a.frame && a.frame !== "ongoing" ? a.frame[0].toUpperCase() + a.frame.slice(1) : "Ongoing";
  const hour = +formatOf("en-US", { hour: "numeric", hourCycle: "h23", timeZone: z }).format(new Date(end));
  if (hour < 5) { const n = dayOf(end - 6 * 3600000, z) - today; return n <= 0 ? "Thru tonight" : n === 1 ? "Thru tomorrow" : "Thru " + sayDay(today + n, ctx.locale, n < 7 ? { weekday: "long" } : { month: "short", day: "numeric" }); }
  const n = dayOf(end, z) - today, time = formatOf(ctx.locale, { hour: "numeric", minute: "2-digit", timeZone: z }).format(new Date(end));
  return "Until " + (n === 0 ? "" : n === 1 ? "tmrw " : sayDay(today + n, ctx.locale, { weekday: "short" }) + " ") + time;
};
const alertsOf = (L, ctx) => (ctx.state.alerts || []).filter(a => a.routes.some(r => L.routes.includes(r)) && activeAt(a, ctx.now)).sort((a, b) => LEVEL[b.effect] - LEVEL[a.effect]);
const itemOf = (L, a, ctx) => { const where = a.where, until = untilOf(a, ctx); return { id: a.id, L, a, level: LEVEL[a.effect], word: WORD[a.effect], where, until, meta: [where, until].filter(Boolean).join(" · ") }; };
// Every disruption is 1 item. The favorite line always comes first, also when it runs.
const itemsOf = ctx => {
  if (ctx.state.at == null) return [{ id: "fav", L: FAV, level: 0, word: "Checking", where: "", until: "", meta: "One moment" }];
  const fav = alertsOf(FAV, ctx).map(a => itemOf(FAV, a, ctx));
  const rest = LINES.slice(1).flatMap(L => alertsOf(L, ctx).map(a => itemOf(L, a, ctx))).sort((x, y) => y.level - x.level);
  return [...(fav.length ? fav : [{ id: "fav", L: FAV, level: 0, word: "Running", where: "", until: "No alerts", meta: "No alerts" }]), ...rest];
};
const levelOf = (L, ctx) => Math.max(0, ...alertsOf(L, ctx).map(a => LEVEL[a.effect]));
const urlOf = L => "https://www.mbta.com/schedules/" + L.id + "/alerts";

widget = {
  layout: 2,
  initialState: { alerts: null, at: null },
  refreshMinutes: 15,
  async load(ctx) {
    const r = await fetch(API);
    if (!r.ok) throw new Error("HTTP " + r.status + " for alerts: " + (await r.text()).slice(0, 200));
    const j = await r.json();
    if (!Array.isArray(j.data)) throw new Error("bad alerts shape");
    ctx.state.alerts = j.data.map(a => {
      const at = a.attributes || {}, ents = at.informed_entity || [];
      if (!LEVEL[at.effect]) return null;
      const L = LINES.find(L => ents.some(e => L.routes.includes(e.route)));
      const listed = [...new Set(ents.map(e => e.stop).filter(s => s && s.startsWith("place-")))];
      // The stops come from the alert's list, else from the stretch its text names, else none (the map then marks the whole line only for a suspension).
      const stops = listed.length ? listed : L ? stopsBetween(L, spanOf(at)) : [];
      return { id: String(a.id), line: L ? L.name : "", effect: at.effect, routes: [...new Set(ents.map(e => e.route).filter(Boolean))], stops,
        where: whereOf(at, listed), frame: String(at.timeframe || ""), periods: (at.active_period || []).map(p => [p.start ? Date.parse(p.start) : 0, p.end ? Date.parse(p.end) : null]) };
    }).filter(Boolean).slice(0, 12);
    ctx.state.at = ctx.now;
  },
  actions: { async refresh(ctx) { await widget.load(ctx); } },
  leftOut: { small: ["refresh"] },
  timeline(ctx) {
    const times = (ctx.state.alerts || []).flatMap(a => a.periods.flat()).filter(x => x && x > ctx.now && x < ctx.now + DAY).sort((a, b) => a - b);
    return [...new Set(times)].slice(0, 6).map(x => ({ at: x + 1000, state: {} }));
  },
  render(ctx) {
    const f = ctx.family, W = ctx.width, H = ctx.height, wide = f === "extraWide", w = wide ? (W - 72) / 2 : W - 40;
    const items = itemsOf(ctx), top = items[0];
    const stale = ctx.state.at != null && ctx.now - ctx.state.at > 30 * 60000;
    const tone = i => i.level >= 2 ? accent : i.level === 1 ? ink : gray;
    // The motif: each line is a strip in its own color. A disrupted line is broken into pieces.
    // The motif: an Apple Maps style line badge in the line's color. A disrupted line gets an orange warning badge on its corner.
    const badge = (L, level, h, fs = 13) => { const w = Math.round(h * 1.5);
      return ZStack({ align: "topTrailing", width: w + 8, height: h + 8, label: L.name + (level >= 2 ? ", disrupted" : level ? ", alert" : ", running") },
        ZStack({ width: w, height: h, frameAlign: "bottomLeading", maxWidth: "infinity", maxHeight: "infinity" }, RoundedRectangle({ radius: h * 0.28, fill: L.color, width: w, height: h }),
          Text(CODE[L.id], { font: fs, weight: "bold", color: onColor(L.color) })),
        null); };
    const strip = (L, level, h, fs = 13) => badge(L, level, Math.max(20, Math.min(26, h - 10)), fs);
    const flat = (L, level) => badge(L, level, 20);
    const mark = i => i.level >= 2 ? Icon("warning-circle", { font: 17, style: "fill", color: accent, label: "Disrupted" }) : null;
    const again = Button({ action: "refresh" }, Icon("arrow-clockwise", { label: "Refresh", font: 17, color: gray, width: 32, height: 32, frameAlign: "trailing" }));
    const lines4 = HStack({ spacing: 5, label: "Line status: " + LINES.slice(0, 4).map(L => L.short + " " + SHORT[levelOf(L, ctx)]).join(", ") }, LINES.slice(0, 4).map(L => flat(L, levelOf(L, ctx))));
    const ago = stale ? Text({ date: ctx.state.at, style: "relative", font: 13, color: muted, lineLimit: 1, fixedSize: true }) : null;
    // A row has 1 line for where and until: a long stretch keeps "where" and drops "until" (the hero shows both on 2 lines).
    const rowW = (f === "extraWide" ? (W - 72) / 2 : W - 40) - 56;
    const rowMeta = (i, size) => i.meta.length * size * 0.62 <= rowW ? i.meta : i.where || i.until;
    const row = (i, h, size) => Link(urlOf(i.L), HStack({ spacing: 10, height: h, maxWidth: "infinity" }, strip(i.L, i.level, h, size),
      VStack({ align: "leading", spacing: size > 13 ? 8 : 6, maxWidth: "infinity" },
        HStack({ spacing: 6 }, t(i.L.name, size, "semibold"), Spacer({ minLength: 4 }), t(i.word, size, "semibold", { color: tone(i) }), mark(i)),
        t(rowMeta(i, size), size, "regular", { color: gray, ...LEFT }))));
    const list = (rows, h, size, title, o = {}, hh = 32) => ZStack({ align: "topTrailing", maxWidth: "infinity", maxHeight: "infinity", ...o },
      List({ id: "alerts", spacing: 0 }, Header({ height: hh, spacing: 8, padding: { trailing: f === "small" ? 0 : 40 } }, t(title, f === "small" ? 15 : 17, "semibold", { minScale: 0.8, ...LEFT })), rows.map(i => row(i, h, size))),
      f === "small" ? null : Button({ action: "refresh" }, Icon("arrow-clockwise", { label: "Refresh", font: 17, color: gray, width: 32, height: hh, frameAlign: "trailing" })));
    const count = items.filter(i => i.level >= 1).length;
    const title = count ? count + (count === 1 ? " alert" : " alerts") : "All running";

    if (f === "small") {
      const h = H - 68, say = ["OK", "alert", "delays", "down"];
      return VStack({ ...root, align: "leading", spacing: 0, padding: { horizontal: 4, bottom: 4 } }, List({ id: "alerts", spacing: 0 }, Header({ height: 32 }, t("T status", 15, "semibold", LEFT)),
        items.map(i => HStack({ spacing: 0, height: h, maxWidth: "infinity", align: "top" },
          VStack({ align: "leading", spacing: 6, maxWidth: "infinity", maxHeight: "infinity" }, HStack({ spacing: 6 }, flat(i.L, i.level), t(i.L.short, 15, "semibold", { color: gray })), Spacer({ minLength: 0 }),
            t(i.word, 20, "bold", { color: tone(i), minScale: 0.6 }),
            t(items.filter(x => x.L === i.L).length > 1 ? i.where || i.until : i.until, 15, "regular", { minScale: 0.6, ...LEFT }))))));
    }
    if (f === "medium") return VStack({ ...root, align: "leading", spacing: 0, padding: { horizontal: 4, bottom: 4 } }, list(items, Math.floor((H - 68) / 2), 13, title));

    // The favorite line as a map: its stops, the cut part dashed in amber. Dots shrink a little on long lines.
    const favLevel = levelOf(FAV, ctx), n = FAV_STOPS.length, dot = n > 14 ? 8 : 10;
    const map = bw => {
      const hit = new Set(alertsOf(FAV, ctx).filter(a => LEVEL[a.effect] >= 2).flatMap(a => a.stops.length ? a.stops : LEVEL[a.effect] >= 3 ? FAV_STOPS : []));
      const seg = cut => FAV_STOPS.slice(0, -1).flatMap((s, k) => (hit.has(s) && hit.has(FAV_STOPS[k + 1])) === cut ? [["M", k / (n - 1), 0.5], ["L", (k + 1) / (n - 1), 0.5]] : []);
      const ok = seg(false), cut = seg(true);
      return VStack({ align: "leading", spacing: 4, width: bw, label: favLevel >= 2 ? FAV.name + " map, cut " + top.where : FAV.name + " map, all running" },
        ZStack({ width: bw, height: 12 },
          ok.length ? Path({ d: ok, width: bw - dot, height: 12, stroke: FAV.color, lineWidth: 4, lineCap: "round" }) : null,
          cut.length ? Path({ d: cut, width: bw - dot, height: 12, stroke: accent, lineWidth: 3, dash: [4, 4] }) : null,
          HStack({ spacing: (bw - n * dot) / (n - 1) }, FAV_STOPS.map(s => Circle({ fill: hit.has(s) ? ground : FAV.color, border: { color: hit.has(s) ? accent : FAV.color, width: 2 }, width: dot, height: dot })))),
        HStack({ width: bw }, Text(FAV.ends[0], { font: 13, color: muted }), Spacer(), Text(FAV.ends[1], { font: 13, color: muted })));
    };
    const big = f === "extraLarge" || wide;
    const hero = VStack({ align: "leading", spacing: 8, width: w },
      HStack({ spacing: 8, width: w }, badge(LINES[0], 0, big ? 24 : 20, big ? 15 : 13), t(FAV.name, 15, "semibold", { color: gray }), big ? ago : null, Spacer({ minLength: 4 }), big ? null : t(top.word, 20, "bold", { color: tone(top), accentable: true, minScale: 0.7 }), big ? null : mark(top)),
      big ? HStack({ spacing: 8, ...LEFT }, t(top.word, 28, "bold", { color: tone(top), accentable: true, minScale: 0.7 }), mark(top)) : null,
      map(w), HStack({ spacing: 8, width: w, align: "top" }, t(top.meta, 15, "regular", { color: gray, lineLimit: 2, ...LEFT }), big ? null : ago));
    const rest = items.slice(1);
    // All the lines as tiles: each line's badge and its state.
    const board = (bw, bh) => HStack({ spacing: 8, width: bw, height: bh }, LINES.filter(L => L.id !== "Mattapan").slice(0, 4).map(L => { const lv = levelOf(L, ctx); return VStack({ spacing: 6, maxWidth: "infinity", maxHeight: "infinity", background: fill2, cornerRadius: 12 },
      badge(L, lv, 24, 15), HStack({ spacing: 4 }, lv >= 2 ? Icon("warning-circle", { font: 17, style: "fill", color: accent }) : null, t(SHORT[lv], 15, "semibold", { color: lv >= 2 ? accent : lv ? ink : gray }))); }));
    if (wide) return HStack({ ...root, align: "top", spacing: 32 },
      VStack({ align: "leading", spacing: 16, width: w, maxHeight: "infinity" }, hero, Spacer({ minLength: 0 }), board(w, 120)),
      VStack({ width: w, maxHeight: "infinity" }, list(rest, Math.floor((H - 76) / 4), 15, "Other alerts")));
    if (f === "extraLarge") return VStack({ ...root, align: "leading", spacing: 16 }, hero, VStack({ width: w, height: 32 + 3 * 52, spacing: 0 }, list(rest, 52, 13, "Other alerts")), Spacer({ minLength: 0 }), board(w, 76));
    return VStack({ ...root, align: "leading", spacing: 16 }, hero, list(rest, Math.floor((H - 40 - 100 - 16 - 32) / 3), 13, "Other alerts"));
  },
  extraWide: ctx => widget.render(ctx),
  lockScreen: {
    circular: ctx => { const lv = levelOf(LINES[0], ctx); return VStack({ spacing: 0 }, Icon(lv >= 2 ? "warning" : "train", { font: 20, style: "fill", label: FAV.name }), Text(SHORT[lv], { font: 13, weight: "semibold", lineLimit: 1, minScale: 0.6 })); },
    rectangular: ctx => { const i = itemsOf(ctx)[0]; return VStack({ align: "leading", spacing: 0, maxWidth: "infinity", frameAlign: "leading" },
      Text(FAV.name + ": " + i.word, { font: 15, weight: "semibold", lineLimit: 1, minScale: 0.6 }), Text(i.where || i.until, { font: 15, lineLimit: 1, minScale: 0.6 }), Text(i.where ? i.until : "", { font: 15, lineLimit: 1, minScale: 0.6, color: "secondary" })); },
    inline: ctx => Text(FAV.short + ": " + itemsOf(ctx)[0].word),
  },
};
