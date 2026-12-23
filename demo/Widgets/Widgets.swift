import SwiftUI
import WidgetKit

extension WidgetFamily {
    var name: String {
        switch self {
        case .systemSmall: "small"
        case .systemMedium: "medium"
        case .accessoryCircular: "circular"
        case .accessoryRectangular: "rectangular"
        case .accessoryInline: "inline"
        default: "large"
        }
    }
}

struct Provider: TimelineProvider {
    let kind: String
    func placeholder(in context: Context) -> Entry { Entry(date: .now, kind: kind, family: context.family.name, tree: nil, images: [:], error: nil) }
    func getSnapshot(in context: Context, completion: @escaping (Entry) -> Void) {
        let family = context.family.name, size = context.displaySize
        Task { completion(await Store.shared.timeline(kind: kind, family: family, size: size).entries[0]) }
    }
    func getTimeline(in context: Context, completion: @escaping (Timeline<Entry>) -> Void) {
        let family = context.family.name, size = context.displaySize
        Task {
            let t = await Store.shared.timeline(kind: kind, family: family, size: size)
            completion(Timeline(entries: t.entries, policy: t.next.map { .after($0) } ?? .never))
        }
    }
}

struct WidgetView: View {
    let entry: Entry
    @Environment(\.colorScheme) private var scheme
    var body: some View {
        GeometryReader { room in
            let onLockScreen = ["circular", "rectangular", "inline"].contains(entry.family), k = Store.scale(entry.family, room.size)
            if let tree = entry.tree {
                NodeView(node: tree, entry: entry, k: k)
                    .padding(onLockScreen ? 0 : 16 * k)
                    .frame(width: room.size.width, height: room.size.height)
                    .overlay(alignment: .bottom) {
                        if entry.error != nil, !onLockScreen { Text("Couldn't load").font(.system(size: 11)).foregroundStyle(.secondary).padding(.bottom, 3) }
                    }
            }
        }.containerBackground(for: .widget) { Paint.color(entry.tree?.props["containerBackground"], scheme) ?? Color.clear }
    }
}

private func make(_ kind: String, _ name: String, _ about: String) -> some WidgetConfiguration {
    StaticConfiguration(kind: kind, provider: Provider(kind: kind)) { entry in
        if entry.family == "inline" { Text(entry.tree?.text ?? name).containerBackground(.clear, for: .widget) } else { WidgetView(entry: entry) }
    }
    .configurationDisplayName(name).description(about).contentMarginsDisabled()
    .supportedFamilies([.systemSmall, .systemMedium, .systemLarge, .accessoryCircular, .accessoryRectangular, .accessoryInline])
}

struct GameDay: Widget { var body: some WidgetConfiguration { make("game-day", "Game Day", "Every game, your teams first") } }
struct NextTrain: Widget { var body: some WidgetConfiguration { make("next-train", "Next Train", "Live MBTA arrivals") } }
struct TStatus: Widget { var body: some WidgetConfiguration { make("t-status", "T Status", "MBTA subway status") } }

@main struct HostedWidgets: WidgetBundle {
    var body: some Widget { GameDay(); NextTrain(); TStatus() }
}
