import UIKit
import WidgetKit

/// One drawn moment of a widget.
struct Entry: TimelineEntry {
    let date: Date
    let kind: String, family: String
    let tree: Node?
    let images: [String: UIImage]
    let error: String?
}

/// Keeps each widget's state, and runs its load(), actions and render(), one at a time.
actor Store {
    static let shared = Store()
    private var tail: [String: Task<Void, Never>] = [:]
    private let defaults = UserDefaults.standard

    private func inTurn<T: Sendable>(_ kind: String, _ work: @escaping @Sendable () async -> T) async -> T {
        let before = tail[kind]
        let mine = Task { await before?.value; return await work() }
        tail[kind] = Task { _ = await mine.value }
        return await mine.value
    }

    /// The design size of each family: every iPhone shows the same picture, larger or smaller.
    static func scale(_ family: String, _ size: CGSize) -> CGFloat {
        switch family {
        case "small": return min(size.width / 162, size.height / 162)
        case "medium": return min(size.width / 342, size.height / 162)
        case "large": return min(size.width / 342, size.height / 358)
        default: return 1
        }
    }

    private func contextJSON(_ family: String, _ size: CGSize, _ error: String? = nil) -> String {
        let k = Self.scale(family, size)
        var c: [String: Any] = ["family": family, "width": Double(size.width / k), "height": Double(size.height / k), "now": (Date().timeIntervalSince1970 * 1000).rounded(),
            "locale": Locale.current.identifier(.bcp47), "timeZone": TimeZone.current.identifier, "process": "widget", "isPreview": false,
            "units": ["temperature": "fahrenheit", "system": "us", "hours": 12]]
        if let error { c["loadError"] = error }
        return String(decoding: try! JSONSerialization.data(withJSONObject: c), as: UTF8.self)
    }

    func act(kind: String, family: String, action: String, args: String) async {
        await inTurn(kind) { await self.run(kind, family, CGSize(width: 342, height: 358), action, args) }
    }

    private func run(_ kind: String, _ family: String, _ size: CGSize, _ action: String, _ args: String) async {
        do {
            let state = try await Engine(kind: kind).call("run", [action, args, defaults.string(forKey: "state." + kind) ?? "", contextJSON(family, size)])
            defaults.set(state, forKey: "state." + kind)
            defaults.removeObject(forKey: "error." + kind)
        } catch {
            print("[\(kind)] \(action) failed:", error.localizedDescription)
            defaults.set(error.localizedDescription, forKey: "error." + kind)
        }
    }

    func timeline(kind: String, family: String, size: CGSize) async -> (entries: [Entry], next: Date?) {
        await inTurn(kind) { await self.draw(kind, family, size) }
    }

    private func draw(_ kind: String, _ family: String, _ size: CGSize) async -> ([Entry], Date?) {
        do {
            struct About: Decodable { let hasLoad: Bool; let refreshMinutes: Double? }
            let about = try JSONDecoder().decode(About.self, from: Data(try await Engine(kind: kind).call("describe").utf8))
            let every = (about.refreshMinutes ?? 60) * 60
            if about.hasLoad, Date().timeIntervalSince1970 - defaults.double(forKey: "loaded." + kind) > every {
                await run(kind, family, size, "__load", "{}")
                if defaults.string(forKey: "error." + kind) == nil { defaults.set(Date().timeIntervalSince1970, forKey: "loaded." + kind) }
            }
            let error = defaults.string(forKey: "error." + kind)
            let json = try await Engine(kind: kind).call("timeline", [defaults.string(forKey: "state." + kind) ?? "", contextJSON(family, size, error)])
            let drawn = try JSONSerialization.jsonObject(with: Data(json.utf8)) as? [[String: Any]] ?? []
            var entries: [Entry] = [], images: [String: UIImage] = [:]
            for d in drawn {
                guard let raw = d["tree"] as? [String: Any], let at = d["date"] as? Double else { continue }
                let tree = Node(raw)
                for url in tree.imageURLs where images[url] == nil { images[url] = await Self.picture(url) }
                entries.append(Entry(date: Date(timeIntervalSince1970: at / 1000), kind: kind, family: family, tree: tree, images: images, error: error))
            }
            return (entries, about.hasLoad ? Date().addingTimeInterval(every) : nil)
        } catch {
            print("[\(kind)] render failed:", error.localizedDescription)
            return ([Entry(date: .now, kind: kind, family: family, tree: nil, images: [:], error: error.localizedDescription)], Date().addingTimeInterval(60))
        }
    }

    /// Images are fetched before the render, and kept small: a widget has little memory.
    private static func picture(_ address: String) async -> UIImage? {
        let file = URL.cachesDirectory.appending(path: address.filter { $0.isLetter || $0.isNumber } + ".png")
        if let data = try? Data(contentsOf: file) { return UIImage(data: data) }
        guard let url = URL(string: address), let (data, _) = try? await URLSession.shared.data(from: url), let image = UIImage(data: data) else { return nil }
        let k = min(1, 120 / max(image.size.width, image.size.height)), box = CGSize(width: image.size.width * k, height: image.size.height * k)
        let format = UIGraphicsImageRendererFormat(); format.scale = 1
        let png = UIGraphicsImageRenderer(size: box, format: format).pngData { _ in image.draw(in: CGRect(origin: .zero, size: box)) }
        try? png.write(to: file)
        return UIImage(data: png)
    }
}
