import SwiftUI
import WidgetKit

// A word on the lock screen, a new one every hour. There is nothing to configure.
// words.json (made by mobile/widget-words.mjs, not in git) holds the address, a key that can only
// read words, and a first list, so the widget has a word before its first request.
private struct Bundled: Codable {
    var url = ""
    var key = ""
    var words: [Word] = []
}

private let bundled: Bundled = Bundle.main.url(forResource: "words", withExtension: "json")
    .flatMap { try? Data(contentsOf: $0) }
    .flatMap { try? JSONDecoder().decode(Bundled.self, from: $0) } ?? Bundled()

private let file = URL.applicationSupportDirectory.appending(path: "words.json")

private func saved() -> Store {
    if let data = try? Data(contentsOf: file), let store = try? JSONDecoder().decode(Store.self, from: data), !store.words.isEmpty {
        return store
    }
    return Store(at: 0, words: bundled.words)
}

private func load(now: Date) async -> Store {
    let store = saved()
    let minutes = -TimeZone.current.secondsFromGMT(for: now) / 60 // as getTimezoneOffset() in JavaScript
    guard store.isStale(now), let url = URL(string: "\(bundled.url)?tz=\(minutes)") else { return store }
    var request = URLRequest(url: url, cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: 10)
    request.setValue("Bearer \(bundled.key)", forHTTPHeaderField: "Authorization")
    struct Reply: Codable { var words: [Word] }
    guard let (data, _) = try? await URLSession.shared.data(for: request),
          let reply = try? JSONDecoder().decode(Reply.self, from: data), !reply.words.isEmpty
    else { return store } // no network: the saved words go on
    let fresh = store.updated(with: reply.words, now: now)
    try? FileManager.default.createDirectory(at: file.deletingLastPathComponent(), withIntermediateDirectories: true)
    try? JSONEncoder().encode(fresh).write(to: file, options: .atomic)
    return fresh
}

struct WordEntry: TimelineEntry {
    let date: Date
    let word: Word?
}

struct Provider: TimelineProvider {
    private func entry(_ store: Store, _ date: Date) -> WordEntry { WordEntry(date: date, word: store.word(at: Store.hour(date))) }

    func placeholder(in context: Context) -> WordEntry { entry(saved(), .now) }

    func getSnapshot(in context: Context, completion: @escaping (WordEntry) -> Void) { completion(entry(saved(), .now)) }

    func getTimeline(in context: Context, completion: @escaping (Timeline<WordEntry>) -> Void) {
        Task {
            let now = Date.now
            let store = await load(now: now)
            // A day of entries: iOS changes the word on the hour without waking the widget
            let first = Date(timeIntervalSince1970: Double(Store.hour(now)) * 3600)
            let entries = [entry(store, now)] + (1...24).map { entry(store, first.addingTimeInterval(Double($0) * 3600)) }
            completion(Timeline(entries: entries, policy: .after(now.addingTimeInterval((store.isStale(now) ? 1 : 6) * 3600))))
        }
    }
}

struct WordView: View {
    @Environment(\.widgetFamily) private var family
    let word: Word?

    var body: some View {
        Group {
            if let word {
                if family == .accessoryInline {
                    Text("\(word.nikud) · \(word.he)")
                } else {
                    let lock = family == .accessoryRectangular
                    VStack(alignment: .leading, spacing: lock ? 0 : 6) {
                        Text(word.nikud).font(.system(size: lock ? 22 : 30, weight: .bold))
                        if !word.ar.isEmpty { Text(word.ar).font(.system(size: lock ? 16 : 22)) }
                        Text(word.he).font(.system(size: lock ? 14 : 17)).opacity(0.85)
                    }
                    .lineLimit(1)
                    .minimumScaleFactor(0.5)
                    .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
                }
            } else {
                Text("אין מילים, פתח את האפליקציה")
            }
        }
        .environment(\.layoutDirection, .rightToLeft)
        .containerBackground(.background, for: .widget)
    }
}

@main
struct YallaWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "YallaWord", provider: Provider()) { WordView(word: $0.word) }
            .configurationDisplayName("מילה בערבית")
            .description("מילה אחרת בכל שעה")
            .supportedFamilies([.accessoryRectangular, .accessoryInline, .systemSmall])
    }
}
