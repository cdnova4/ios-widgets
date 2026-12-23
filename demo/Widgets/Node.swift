import SwiftUI

/// One node of the tree that widget.js returns.
final class Node: @unchecked Sendable {
    let type: String, props: [String: Any], children: [Node], text: String

    init(_ raw: [String: Any]) {
        type = raw["type"] as? String ?? ""
        props = raw["props"] as? [String: Any] ?? [:]
        children = (raw["children"] as? [[String: Any]] ?? []).map(Node.init)
        text = raw["text"] as? String ?? ""
    }
    var imageURLs: [String] { (type == "Image" ? [string("url")].compactMap { $0 } : []) + children.flatMap(\.imageURLs) }

    func string(_ key: String) -> String? { props[key] as? String }
    func bool(_ key: String) -> Bool { props[key] as? Bool ?? false }
    /// A length. "infinity" is .infinity.
    func number(_ key: String) -> CGFloat? {
        if props[key] as? String == "infinity" { return .infinity }
        return (props[key] as? NSNumber).map { CGFloat($0.doubleValue) }
    }
}

enum Paint {
    /// "#RRGGBB", "#RRGGBBAA", a name, {light, dark} or {color, opacity}.
    static func color(_ x: Any?, _ scheme: ColorScheme) -> Color? {
        if let pair = x as? [String: Any] {
            if let c = pair["color"] { return color(c, scheme)?.opacity((pair["opacity"] as? NSNumber)?.doubleValue ?? 1) }
            if let stops = pair["linear"] as? [Any] { return color(stops.first, scheme) }
            return color(pair[scheme == .dark ? "dark" : "light"], scheme)
        }
        guard let s = x as? String else { return nil }
        if s.hasPrefix("#"), let n = UInt64(s.dropFirst(), radix: 16) {
            let v = s.count == 9 ? n : n << 8 | 0xFF
            return Color(.sRGB, red: Double(v >> 24 & 255) / 255, green: Double(v >> 16 & 255) / 255, blue: Double(v >> 8 & 255) / 255, opacity: Double(v & 255) / 255)
        }
        return ["clear": Color.clear, "secondary": .secondary, "primary": .primary, "red": .red, "white": .white, "black": .black, "accent": .accentColor][s]
    }

    static func align(_ s: String?) -> Alignment {
        ["leading": .leading, "trailing": .trailing, "top": .top, "bottom": .bottom, "topLeading": .topLeading, "topTrailing": .topTrailing,
         "bottomLeading": .bottomLeading, "bottomTrailing": .bottomTrailing][s ?? ""] ?? .center
    }
    static func weight(_ s: String?) -> Font.Weight {
        ["medium": .medium, "semibold": .semibold, "bold": .bold, "heavy": .heavy, "light": .light][s ?? ""] ?? .regular
    }
}
