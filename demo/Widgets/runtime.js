// A small stand-in for the Claude app's widget runtime: just what the three widgets in this repo use.
// Node constructors build a plain JSON tree, which Renderer.swift draws with SwiftUI.
(() => {
  const isNode = x => !!x && typeof x === "object" && x.__node === true;
  const skip = k => k === null || k === undefined || typeof k === "boolean";
  const flat = list => list.flat(Infinity).filter(k => !skip(k));
  const make = (type, first) => (...args) => {
    const props = {}, kids = [];
    for (const a of args) {
      if (a && typeof a === "object" && !Array.isArray(a) && !isNode(a)) Object.assign(props, a);
      else if (first && typeof a === "string" && props[first] === undefined) props[first] = a;
      else kids.push(a);
    }
    if (type === "Text") return { __node: true, type, props, children: [], text: flat(kids).map(k => isNode(k) ? k.text || "" : String(k)).join("") };
    return { __node: true, type, props, children: flat(kids).map(k => isNode(k) ? k : { __node: true, type: "Text", props: {}, children: [], text: String(k) }) };
  };
  for (const t of ["VStack", "HStack", "ZStack", "Spacer", "Text", "RoundedRectangle", "Circle", "Capsule", "Path", "Button", "Header"]) globalThis[t] = make(t);
  globalThis.Icon = make("Icon", "name");
  globalThis.Image = make("Image", "url");
  globalThis.Link = make("Link", "url");
  let drawing = null;
  const list = make("List");
  globalThis.List = (...args) => {
    const n = list(...args);
    n.props.id = String(n.props.id ?? "list");
    n.props.page = drawing?.state.__pages?.[drawing.family + "/" + n.props.id] ?? 0;
    return n;
  };

  const say = (...a) => __log(a.map(x => typeof x === "string" || x instanceof Error ? String(x) : JSON.stringify(x)).join(" "));
  globalThis.console = { log: say, info: say, warn: say, error: say };
  globalThis.setTimeout = (fn, ms) => { __after(Number(ms) || 0, fn); return 0; };
  globalThis.fetch = (url, o = {}) => new Promise((yes, no) => __fetch(String(url), o.method || "GET",
    (status, text) => yes({ status, ok: status >= 200 && status < 300, url: String(url), text: async () => text, json: async () => JSON.parse(text) }),
    words => no(new Error(words))));
  globalThis.location = { current: () => new Promise((yes, no) => __location(json => yes(JSON.parse(json)), words => no(new Error(words)))) };

  const context = (stateJSON, ctxJSON) => ({ ...JSON.parse(ctxJSON), state: stateJSON ? JSON.parse(stateJSON) : JSON.parse(JSON.stringify(widget.initialState || {})) });
  const lock = ["circular", "rectangular", "inline"];
  const draw = ctx => {
    drawing = ctx;
    try { return { date: ctx.now, tree: lock.includes(ctx.family) ? widget.lockScreen[ctx.family](ctx) : widget.render(ctx) }; } finally { drawing = null; }
  };
  const calls = {
    describe: () => ({ hasLoad: typeof widget.load === "function", refreshMinutes: widget.refreshMinutes ?? null }),
    async run(name, argsJSON, stateJSON, ctxJSON) {
      const ctx = context(stateJSON, ctxJSON), args = JSON.parse(argsJSON);
      if (name === "__page") {
        const k = ctx.family + "/" + args.list;
        ctx.state.__pages = { ...ctx.state.__pages, [k]: args.to };
        return ctx.state;
      }
      const patch = name === "__load" ? await widget.load(ctx) : await widget.actions[name](ctx, args);
      if (patch && typeof patch === "object") Object.assign(ctx.state, patch);
      delete ctx.state.__pages; // new items start at the top
      return ctx.state;
    },
    timeline(stateJSON, ctxJSON) {
      const ctx = context(stateJSON, ctxJSON), out = [draw(ctx)];
      for (const e of (widget.timeline?.(ctx) || []).slice(0, 20)) {
        const c = context(stateJSON, ctxJSON);
        c.now = Number(e.at); Object.assign(c.state, e.state);
        if (c.now > ctx.now) out.push(draw(c));
      }
      return out;
    },
  };
  globalThis.__call = (name, args, yes, no) => {
    Promise.resolve().then(() => calls[name](...args)).then(v => yes(JSON.stringify(v)), e => no(String(e?.message || e)));
  };
})();
