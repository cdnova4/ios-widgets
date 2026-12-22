// Next Train: live MBTA (Boston) arrivals at your home station when you're near it, else at the nearest subway station.
// Data loads ONLY when the refresh button is tapped. Between taps the countdowns run on the iPhone itself.
const API = "https://api-v3.mbta.com";
// Set this to your own home station: its MBTA parent stop id (place-...), name and coordinates,
// from https://api-v3.mbta.com/stops?filter[route_type]=0,1&filter[location_type]=1
const HOME = { id: "place-pktrm", name: "Park Street", lat: 42.35639, lng: -71.06242 };
const NEAR = 900; // meters from the home station that still count as home
const MIN = 60000;
const FULL = { maxWidth: "infinity", maxHeight: "infinity" };
const P = (light, dark) => ({ light, dark });
const ground = P("#FFFFFF", "#1C1C1E"), ink = P("#000000", "#FFFFFF"), gray = P("#3C3C43B3", "#EBEBF5B3"), muted = P("#3C3C4399", "#EBEBF599");
const fill2 = P("#F2F2F7", "#2C2C2E"), accent = P("#C93400", "#FF9F0A"), tint = P("#0064D2", "#0A84FF");
const LEFT = { maxWidth: "infinity", frameAlign: "leading" };
const root = { containerBackground: { linear: [ground, ground] }, tint, color: ink, lineGap: 3, padding: 4, ...FULL };
const t = (s, font, weight = "regular", o = {}) => Text(String(s), { font, weight, color: ink, lineLimit: 1, ...o });
const FORMATS = new Map(), formatOf = (locale, options) => { const key = locale + JSON.stringify(options); if (!FORMATS.has(key)) FORMATS.set(key, new Intl.DateTimeFormat(locale, options)); return FORMATS.get(key); };

const meters = (a, b) => { const R = 6371000, r = x => x * Math.PI / 180, dLat = r(b.lat - a.lat), dLng = r(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(dLng / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(h)); };
const NAMES = { Blue: "Blue Line", Red: "Red Line", Orange: "Orange Line", "Green-B": "Green Line B", "Green-C": "Green Line C", "Green-D": "Green Line D", "Green-E": "Green Line E", Mattapan: "Mattapan Trolley" };
const codeOf = id => id.startsWith("Green-") ? "GL " + id.slice(6) : ({ Blue: "BL", Red: "RL", Orange: "OL", Mattapan: "M" })[id] || id.slice(0, 3);
const get = async (url, name) => { const r = await fetch(url); if (!r.ok) throw new Error("HTTP " + r.status + " for " + name + ": " + (await r.text()).slice(0, 200)); return r.json(); };

const minsTo = (x, now) => { const m = Math.ceil((x - now) / MIN); return m <= 1 ? "Now" : m + " min"; };
// Trains still to come, grouped by line and direction, soonest first.
const groupsOf = ctx => { const map = new Map();
  for (const x of ctx.state.trains || []) { if (x.t <= ctx.now) continue; const k = x.route + "|" + x.dir;
    if (!map.has(k)) map.set(k, { key: k, route: x.route, code: codeOf(x.route), color: x.color, on: x.on, dest: x.dest, times: [] });
    map.get(k).times.push(x.t); }
  return [...map.values()].map(g => ({ ...g, times: g.times.sort((a, b) => a - b).slice(0, 4) })).sort((a, b) => a.times[0] - b.times[0]); };

widget = {
  layout: 2,
  initialState: { at: null, station: null, trains: [], alert: null, located: null },
  actions: {
    async refresh(ctx) {
      let st = { id: HOME.id, name: HOME.name, home: true }, located = "home";
      // Only a missing location counts as "location off". A failed MBTA request throws, so the widget says the load failed.
      let p = null;
      try { p = await location.current({ maxAge: 120, precise: true }); } catch (e) { located = "off"; }
      if (p) {
        const here = { lat: p.latitude, lng: p.longitude };
        if (meters(here, HOME) > Math.max(NEAR, p.accuracy || 0)) {
          const lat = here.lat.toFixed(3), lng = here.lng.toFixed(3);
          const j = await get(API + "/stops?filter%5Blatitude%5D=" + lat + "&filter%5Blongitude%5D=" + lng + "&filter%5Bradius%5D=0.02&filter%5Broute_type%5D=0,1&sort=distance&page%5Blimit%5D=1&include=parent_station", "nearest stop");
          const s = (j.included || [])[0] || (j.data || [])[0];
          if (s) st = { id: s.id, name: (s.attributes || {}).name || "Nearest stop", home: false }; else located = "far";
          if (s) located = "near";
        }
      }
      const j = await get(API + "/predictions?filter%5Bstop%5D=" + st.id + "&filter%5Broute_type%5D=0,1&include=route&page%5Blimit%5D=40", "predictions");
      if (!Array.isArray(j.data)) throw new Error("bad predictions shape");
      const routes = new Map((j.included || []).filter(r => r.type === "route").map(r => [r.id, r.attributes || {}]));
      ctx.state.trains = j.data.flatMap(p => { const a = p.attributes || {}, id = p.relationships?.route?.data?.id, r = routes.get(id) || {};
        const when = Date.parse(a.arrival_time || a.departure_time || ""); if (!id || isNaN(when) || a.schedule_relationship === "CANCELLED" || a.schedule_relationship === "SKIPPED") return [];
        return [{ route: id, dir: a.direction_id, dest: (r.direction_destinations || [])[a.direction_id] || "", color: "#" + (r.color || "7C878E"), on: "#" + (r.text_color || "FFFFFF"), t: when }]; }).slice(0, 30);
      try { const al = await get(API + "/alerts?filter%5Bstop%5D=" + st.id + "&filter%5Broute_type%5D=0,1&filter%5Bdatetime%5D=NOW&fields%5Balert%5D=header,severity", "alerts");
        const top = (al.data || []).map(a => a.attributes || {}).sort((a, b) => (b.severity || 0) - (a.severity || 0))[0];
        ctx.state.alert = top && top.header ? String(top.header).slice(0, 200) : null; } catch (e) { ctx.state.alert = null; }
      ctx.state.station = st; ctx.state.located = located; ctx.state.at = ctx.now;
    },
  },
  timeline(ctx) { // a new picture as each train arrives, so it drops off the list. No fetch.
    const at = [...new Set((ctx.state.trains || []).map(x => x.t + 1000).filter(x => x > ctx.now && x < ctx.now + 4 * 3600000))].sort((a, b) => a - b).slice(0, 40);
    return at.map(x => ({ at: x, state: {} }));
  },
  render(ctx) {
    const f = ctx.family, W = ctx.width, H = ctx.height, s = ctx.state, wide = f === "extraWide", w = wide ? (W - 72) / 2 : W - 40;
    const st = s.station || { id: HOME.id, name: HOME.name, home: true }, groups = groupsOf(ctx), next = groups[0];
    // Why the home station is showing when it isn't because you're home: no T stop within reach, or no location.
    const note = s.at == null ? null : s.located === "far" ? "No T near you" : s.located === "off" ? "Location off" : null;
    const hm = x => formatOf(ctx.locale, { hour: "numeric", minute: "2-digit", hour12: ctx.units.hours === 12, timeZone: ctx.timeZone }).format(x).replace(/\s?[AP]M$/i, "");
    const old = s.at != null && ctx.now - s.at > 15 * MIN;
    const timer = (x, font, o = {}) => Text({ timerInterval: [Math.min(ctx.now, x), x], countsDown: true }, { font, weight: "bold", monospacedDigit: true, lineLimit: 1, color: ink, ...o });
    const badge = g => ZStack({ width: 40, height: 24, label: NAMES[g.route] || "Subway line" }, RoundedRectangle({ radius: 7, fill: g.color, width: 40, height: 24 }), t(g.code, 13, "bold", { color: g.on }));
    const again = (h = 32) => Button({ action: "refresh" }, Icon("arrow-clockwise", { label: "Refresh", font: 17, color: gray, width: 32, height: h, frameAlign: "trailing" }));
    const ago = s.at == null ? null : Text({ date: s.at, style: "relative" }, { font: 13, color: muted, lineLimit: 1, fixedSize: true });
    const empty = s.at == null ? "No times yet" : "No trains due";
    const row = (g, h, big) => Link("https://www.mbta.com/stops/" + st.id, HStack({ spacing: 10, height: h, maxWidth: "infinity" }, badge(g),
      VStack({ align: "leading", spacing: big ? 6 : 4, maxWidth: "infinity" }, t("To " + g.dest, big ? 15 : 13, "semibold", LEFT), t(g.times[1] ? "Then " + g.times.slice(1).map(hm).join(" · ") : "No later train", big ? 15 : 13, "regular", { color: gray, ...LEFT })),
      t(hm(g.times[0]), big ? 17 : 15, "bold", { monospacedDigit: true, width: 56, textAlign: "trailing", frameAlign: "trailing" })));
    const list = (h, big, title, hh = 32) => ZStack({ align: "topTrailing", ...FULL },
      groups.length ? List({ id: "trains", spacing: 0 }, Header({ height: hh, padding: { trailing: 40 } }, t(title, 17, "semibold", { minScale: 0.8, privacy: true, ...LEFT })), groups.map(g => row(g, h, big)))
        : VStack({ align: "leading", spacing: 4, ...FULL }, t(title, 17, "semibold", { height: hh, privacy: true, minScale: 0.8, padding: { trailing: 40 }, ...LEFT }), Spacer({ minLength: 0 }),
          HStack({ spacing: 12, ...LEFT }, Icon("train", { font: 48, style: "duotone", color: tint, fill: fill2, label: "Train" }),
            VStack({ align: "leading", spacing: 4 }, t(empty, 28, "bold"), t(s.at == null ? "Times load on refresh" : "None predicted now", 15, "regular", { color: gray })))),
      again(hh));

    if (f === "small") return VStack({ ...root, align: "leading", spacing: 0 },
      t(st.name, 15, "semibold", { privacy: true, minScale: 0.6, ...LEFT }), note ? t(note, 13, "semibold", { color: accent, ...LEFT }) : null, Spacer({ minLength: 4 }),
      HStack({ spacing: 6, height: 24 }, next ? [badge(next), t(next.dest, 13, "semibold", { minScale: 0.7, ...LEFT })]
        : [Icon("train", { font: 17, style: "fill", color: tint, label: "Train" }), t(s.at == null ? "Not loaded" : "None due", 13, "regular", { color: gray, ...LEFT })]),
      HStack({ spacing: 4, height: 40 }, next ? timer(next.times[0], 28, { accentable: true, ...LEFT }) : t("—", 28, "bold", { color: muted, ...LEFT }), again()),
      t(next ? "Arrives " + hm(next.times[0]) : "No times yet", 13, "regular", { color: gray, ...LEFT }));

    if (f === "medium") return VStack({ ...root, align: "leading", spacing: 0, padding: { horizontal: 4, bottom: 4, top: 2 } }, list(Math.floor((H - 70) / 2), false, !note ? st.name : s.located === "far" ? "Far from T · Home" : "No location · Home"));

    // Hero: the next train's countdown, under where it goes.
    const big = f === "extraLarge" || wide;
    const top = HStack({ spacing: 8, width: w, height: 32 }, Icon(st.home ? "house" : "map-pin", { font: 17, color: tint, style: "fill", label: st.home ? "Home" : "Nearby" }),
      t(st.name, 17, "semibold", { privacy: true, minScale: 0.7 }), Spacer({ minLength: 4 }), note ? t(note, 15, "semibold", { color: accent }) : null);
    const hero = VStack({ align: "leading", spacing: 4, width: w },
      t(next ? "Next to " + next.dest + " in" : "Next train", 15, "regular", { color: gray, ...LEFT }),
      next ? HStack({ spacing: 10 }, timer(next.times[0], 34, { accentable: true, fixedSize: true }), badge(next), Spacer({ minLength: 0 }), old ? ago : null) : t("—", 34, "bold", { color: muted }),
      t(next ? "Arrives " + hm(next.times[0]) + (s.alert ? " · Alert at this stop" : "") : empty, 15, "regular", { color: s.alert ? accent : gray, ...LEFT }));
    // A block of a new kind: what the MBTA says about this station right now.
    const alertBox = (bw, bh) => VStack({ align: "leading", spacing: 6, width: bw, height: bh, padding: 12, background: fill2, cornerRadius: "concentric" },
      HStack({ spacing: 6 }, Icon(s.alert ? "warning-circle" : "check-circle", { font: 17, style: "fill", color: s.alert ? accent : tint }), t(s.alert ? "Station alert" : "No station alerts", 15, "semibold")),
      t(s.alert || (s.at == null ? "Alerts load with the times." : "Nothing posted for this stop right now."), 13, "regular", { color: gray, lineLimit: 6, ...LEFT }), Spacer({ minLength: 0 }));
    if (wide) return HStack({ ...root, align: "top", spacing: 32 },
      VStack({ align: "leading", spacing: 16, width: w, maxHeight: "infinity" }, top, hero, Spacer({ minLength: 0 }), alertBox(w, 140)),
      VStack({ width: w, maxHeight: "infinity" }, list(Math.floor((H - 76) / 4), true, "All trains")));
    if (f === "extraLarge") return VStack({ ...root, align: "leading", spacing: 16 }, top, hero, VStack({ width: w, height: 32 + 3 * 48, spacing: 0 }, list(48, false, "All trains")), Spacer({ minLength: 0 }), alertBox(w, 140));
    return VStack({ ...root, align: "leading", spacing: 12 }, top, hero, list(Math.floor((H - 40 - 32 - 87 - 24 - 32) / 3), true, "All trains"));
  },
  extraWide: ctx => widget.render(ctx),
  lockScreen: {
    circular: ctx => { const g = groupsOf(ctx)[0]; return VStack({ spacing: 0 }, Icon("train", { font: 20, style: "fill", label: "Next train" }),
      g ? Text(minsTo(g.times[0], ctx.now), { font: 13, weight: "semibold", lineLimit: 1, minScale: 0.6 }) : Text("None", { font: 13, weight: "semibold", lineLimit: 1, minScale: 0.6 })); },
    rectangular: ctx => { const g = groupsOf(ctx)[0], st = ctx.state.station || HOME;
      return VStack({ align: "leading", spacing: 0, maxWidth: "infinity", frameAlign: "leading" }, Text(st.name, { font: 15, weight: "semibold", lineLimit: 1, minScale: 0.6, privacy: true }),
        Text(g ? "To " + g.dest : "No trains due", { font: 15, lineLimit: 1 }),
        g ? Text(minsTo(g.times[0], ctx.now) + (g.times[1] ? ", then " + minsTo(g.times[1], ctx.now) : ""), { font: 15, lineLimit: 1 }) : Text("Refresh for times", { font: 15, lineLimit: 1, color: "secondary" })); },
    inline: ctx => { const g = groupsOf(ctx)[0]; return Text(g ? "Train " + minsTo(g.times[0], ctx.now) : "No trains due"); },
  },
};
