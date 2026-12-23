import AppIntents
import SwiftUI
import WidgetKit

/// A tap on a widget's button: runs the action in widget.js, then WidgetKit draws the widget again.
struct RunAction: AppIntent {
    static let title: LocalizedStringResource = "Run a widget action"
    static let isDiscoverable = false
    @Parameter(title: "Widget") var kind: String
    @Parameter(title: "Size") var family: String
    @Parameter(title: "Action") var action: String
    @Parameter(title: "Arguments") var arguments: String

    init() {}
    init(_ entry: Entry, _ action: String, _ args: [String: Any]) {
        kind = entry.kind; family = entry.family; self.action = action
        arguments = String(decoding: (try? JSONSerialization.data(withJSONObject: args)) ?? Data("{}".utf8), as: UTF8.self)
    }
    func perform() async throws -> some IntentResult {
        await Store.shared.act(kind: kind, family: family, action: action, args: arguments)
        return .result()
    }
}

/// Draws a node and its children. `k` scales the design size to this iPhone's widget size.
struct NodeView: View {
    let node: Node, entry: Entry, k: CGFloat
    @Environment(\.colorScheme) private var scheme

    var body: some View { styled(content) }

    private func kids(_ nodes: [Node]) -> some View {
        ForEach(nodes.indices, id: \.self) { NodeView(node: nodes[$0], entry: entry, k: k) }
    }
    private func paint(_ key: String) -> Color? { Paint.color(node.props[key], scheme) }
    private func size(_ key: String) -> CGFloat? { node.number(key).map { $0 * k } }

    private var content: AnyView {
        switch node.type {
        case "VStack": return AnyView(VStack(alignment: Paint.align(node.string("align")).horizontal, spacing: size("spacing")) { kids(node.children) })
        case "HStack": return AnyView(HStack(alignment: node.string("align") == "baseline" ? .firstTextBaseline : Paint.align(node.string("align")).vertical, spacing: size("spacing")) { kids(node.children) })
        case "ZStack": return AnyView(ZStack(alignment: Paint.align(node.string("align"))) { kids(node.children) })
        case "Spacer": return AnyView(Spacer(minLength: size("minLength")))
        case "Text":
            // Live text has no width of its own, so fixedSize gives it the width of a typical value.
            guard isLive, node.bool("fixedSize") else { return AnyView(text) }
            let typical = node.props["timerInterval"] != nil ? "00:00" : "00 min, 00 sec"
            return AnyView(Text(typical).fixedSize().hidden().overlay(alignment: .leading) { text.multilineTextAlignment(.leading) })
        case "Icon": return AnyView(icon)
        case "Image":
            guard let image = entry.images[node.string("url") ?? ""] else { return AnyView(Color.clear) }
            return AnyView(Image(uiImage: image).resizable().widgetAccentedRenderingMode(.desaturated).aspectRatio(contentMode: node.string("mode") == "fill" ? .fill : .fit))
        case "RoundedRectangle": return AnyView(shape(RoundedRectangle(cornerRadius: size("radius") ?? 0, style: .continuous)))
        case "Circle": return AnyView(shape(Circle()))
        case "Capsule": return AnyView(shape(Capsule()))
        case "Path":
            let line = Steps(d: node.props["d"] as? [[Any]] ?? [])
            let dash = (node.props["dash"] as? [NSNumber] ?? []).map { CGFloat($0.doubleValue) * k }
            let style = StrokeStyle(lineWidth: size("lineWidth") ?? 1, lineCap: node.string("lineCap") == "round" ? .round : .butt, dash: dash)
            return AnyView(line.stroke(paint("stroke") ?? .primary, style: style))
        case "Button":
            let off = node.bool("hidden"), action = RunAction(entry, node.string("action") ?? "", node.props["args"] as? [String: Any] ?? [:])
            return AnyView(Button(intent: action) { HStack { kids(node.children) }.contentShape(Rectangle()) }
                .buttonStyle(.plain).disabled(off).opacity(off ? 0.5 : 1))
        case "Link":
            let label = HStack { kids(node.children) }
            return node.string("url").flatMap(URL.init(string:)).map { AnyView(Link(destination: $0) { label }) } ?? AnyView(label)
        case "List": return AnyView(PagedList(node: node, entry: entry, k: k))
        default: return AnyView(EmptyView())
        }
    }

    private func shape(_ s: some InsettableShape) -> some View {
        let border = node.props["border"] as? [String: Any]
        let width = CGFloat((border?["width"] as? NSNumber)?.doubleValue ?? 0) * k
        return s.fill(paint("fill") ?? .primary).overlay { s.strokeBorder(Paint.color(border?["color"], scheme) ?? .clear, lineWidth: width) }
    }

    private var isLive: Bool { node.props["timerInterval"] != nil || node.props["date"] != nil }

    private var text: Text {
        if let span = node.props["timerInterval"] as? [NSNumber], span.count == 2 {
            let ends = span.map { Date(timeIntervalSince1970: $0.doubleValue / 1000) }
            return Text(timerInterval: ends[0]...max(ends[0], ends[1]), countsDown: node.bool("countsDown"))
        }
        if let ms = node.number("date") {
            let styles: [String: Text.DateStyle] = ["timer": .timer, "relative": .relative, "offset": .offset, "time": .time, "date": .date]
            return Text(Date(timeIntervalSince1970: ms / 1000), style: styles[node.string("style") ?? ""] ?? .relative)
        }
        return Text(node.text)
    }

    @ViewBuilder private var icon: some View {
        let style = node.string("style") ?? (["bold", "semibold"].contains(node.string("weight")) ? "bold" : ""), name = node.string("name") ?? ""
        let side = (size("font") ?? 17) * 1.2
        ZStack {
            if style == "duotone" {
                Image(name + "-duotone-back").resizable().foregroundStyle(paint("fill") ?? .secondary)
                Image(name + "-duotone-front").resizable()
            } else { Image(style.isEmpty ? name : name + "-" + style).resizable() }
        }.frame(width: side, height: side)
    }

    /// The props that every node takes, in the runtime's order.
    private func styled(_ view: AnyView) -> some View {
        var v = view
        if let f = size("font"), node.type != "Icon" { v = AnyView(v.font(.system(size: max(11, f), weight: Paint.weight(node.string("weight"))))) }
        if node.bool("monospacedDigit") { v = AnyView(v.monospacedDigit()) }
        if let c = paint("color") { v = AnyView(v.foregroundStyle(c)) }
        if let c = paint("tint") { v = AnyView(v.tint(c)) }
        if let n = node.number("lineLimit") { v = AnyView(v.lineLimit(Int(n))) }
        if let n = size("lineGap") { v = AnyView(v.lineSpacing(n)) }
        if let n = node.number("minScale") { v = AnyView(v.minimumScaleFactor(n)) }
        if let a = node.string("textAlign") { v = AnyView(v.multilineTextAlignment(a == "leading" ? .leading : a == "trailing" ? .trailing : .center)) }
        if node.string("contentTransition") == "numericText" { v = AnyView(v.contentTransition(.numericText())) }
        if node.bool("fixedSize"), !isLive { v = AnyView(v.fixedSize()) }
        if let p = size("padding") { v = AnyView(v.padding(p)) } else if let p = node.props["padding"] as? [String: NSNumber] {
            func side(_ a: String, _ b: String) -> CGFloat { CGFloat((p[a] ?? p[b])?.doubleValue ?? 0) * k }
            v = AnyView(v.padding(EdgeInsets(top: side("top", "vertical"), leading: side("leading", "horizontal"), bottom: side("bottom", "vertical"), trailing: side("trailing", "horizontal"))))
        }
        let align = Paint.align(node.string("frameAlign"))
        if size("width") != nil || size("height") != nil { v = AnyView(v.frame(width: size("width"), height: size("height"), alignment: align)) }
        if size("maxWidth") != nil || size("maxHeight") != nil { v = AnyView(v.frame(maxWidth: size("maxWidth"), maxHeight: size("maxHeight"), alignment: align)) }
        if let c = paint("background") { v = AnyView(v.background(c)) }
        if node.string("clip") == "circle" { v = AnyView(v.clipShape(Circle())) }
        if let r = size("cornerRadius") { v = AnyView(v.clipShape(RoundedRectangle(cornerRadius: r, style: .continuous))) }
        else if node.string("cornerRadius") == "concentric" { v = AnyView(v.clipShape(ContainerRelativeShape())) }
        if let o = node.number("opacity") { v = AnyView(v.opacity(o)) }
        if node.bool("privacy") { v = AnyView(v.privacySensitive()) }
        if node.bool("accentable") { v = AnyView(v.widgetAccentable()) }
        if let words = node.string("label") { v = AnyView(v.accessibilityElement(children: .combine).accessibilityLabel(words)) }
        if node.bool("hidden"), node.type != "Button" { v = AnyView(v.hidden()) }
        return v
    }
}

/// The steps of a Path, from 0 to 1 in its frame.
struct Steps: Shape {
    let d: [[Any]]
    func path(in r: CGRect) -> Path {
        var p = Path()
        for step in d {
            guard step.count >= 3, let x = step[1] as? NSNumber, let y = step[2] as? NSNumber else { continue }
            let at = CGPoint(x: r.minX + r.width * x.doubleValue, y: r.minY + r.height * y.doubleValue)
            if step[0] as? String == "M" { p.move(to: at) } else { p.addLine(to: at) }
        }
        return p
    }
}

/// Shows as many rows as fit, with page arrows on the Header's line, or under the rows when there is no Header.
struct PagedList: View {
    let node: Node, entry: Entry, k: CGFloat

    var body: some View {
        GeometryReader { room in
            let header = node.children.first { $0.type == "Header" }, rows = node.children.filter { $0.type != "Header" }
            let gap = (node.number("spacing") ?? 6) * k, rowHeight = (rows.first?.number("height") ?? rows.first?.children.first?.number("height") ?? 44) * k
            let left = room.size.height - (header?.number("height") ?? 0) * k
            let fit = { (h: CGFloat) in max(1, min(12, Int((h + gap + 0.5) / (rowHeight + gap)))) }
            let paged = rows.count > fit(left), n = paged && header == nil ? fit(left - 24 * k) : fit(left)
            let pages = max(1, (rows.count + n - 1) / n), page = min(max(0, Int(node.number("page") ?? 0)), pages - 1)
            VStack(alignment: .leading, spacing: 0) {
                if let header { HeaderLine(header: header, entry: entry, k: k) { if paged { arrows(page, pages) } } }
                VStack(spacing: gap) {
                    ForEach(Array(rows[(page * n)..<min(rows.count, page * n + n)].enumerated()), id: \.offset) { NodeView(node: $0.element, entry: entry, k: k) }
                }.id(page).transition(.push(from: .bottom))
                if header == nil, paged {
                    Spacer(minLength: 0)
                    HStack { Spacer(); arrows(page, pages) }.frame(height: 24 * k)
                }
            }.frame(width: room.size.width, height: room.size.height, alignment: .topLeading)
        }
    }

    private func arrows(_ page: Int, _ pages: Int) -> some View {
        HStack(spacing: 0) {
            arrow("caret-up-bold", "Previous page", page - 1, page > 0)
            arrow("caret-down-bold", "Next page", page + 1, page < pages - 1)
        }
    }
    private func arrow(_ name: String, _ label: String, _ to: Int, _ on: Bool) -> some View {
        let w: CGFloat = entry.family == "small" ? 25 : 36
        return Button(intent: RunAction(entry, "__page", ["list": node.string("id") ?? "list", "to": to])) {
            Image(name).resizable().frame(width: 15 * k, height: 15 * k).frame(width: w * k, height: 24 * k).contentShape(Rectangle())
        }.buttonStyle(.plain).disabled(!on).opacity(on ? 0.7 : 0.25).accessibilityLabel(label)
    }
}

struct HeaderLine<Arrows: View>: View {
    let header: Node, entry: Entry, k: CGFloat
    @ViewBuilder let arrows: Arrows
    var body: some View {
        let trailing = ((header.props["padding"] as? [String: NSNumber])?["trailing"]?.doubleValue ?? 0) * k
        HStack(spacing: (header.number("spacing") ?? 8) * k) {
            ForEach(header.children.indices, id: \.self) { NodeView(node: header.children[$0], entry: entry, k: k) }
            arrows
        }.padding(.trailing, trailing).frame(maxWidth: .infinity).frame(height: (header.number("height") ?? 32) * k)
    }
}
