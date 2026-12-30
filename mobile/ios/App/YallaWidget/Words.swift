import Foundation

// The words of the lock-screen widget: which word belongs to which hour. Foundation only, so
// tests/unit/ios-widget.test.ts can run it on the Mac.
struct Word: Codable, Equatable {
    var hour: Int // hours since 1970, UTC
    var he: String
    var nikud: String
    var ar: String
}

struct Store: Codable {
    var at: Double = 0 // when the words came from the site, seconds since 1970
    var words: [Word] = []

    static func hour(_ date: Date) -> Int { Int(floor(date.timeIntervalSince1970 / 3600)) }

    /// Ask the site again: the list is half a day old, or it ends in less than a day.
    func isStale(_ now: Date) -> Bool {
        now.timeIntervalSince1970 - at > 12 * 3600 || (words.map(\.hour).max() ?? 0) < Store.hour(now) + 24
    }

    /// The word on the screen now stays until its hour ends.
    func updated(with new: [Word], now: Date) -> Store {
        guard !new.isEmpty else { return self }
        let hour = Store.hour(now)
        let current = words.filter { $0.hour == hour }
        return Store(at: now.timeIntervalSince1970, words: current + new.filter { current.isEmpty || $0.hour != hour })
    }

    /// After the list ends (a long time with no network) the same words go round again.
    func word(at hour: Int) -> Word? {
        words.first { $0.hour == hour } ?? (words.isEmpty ? nil : words[abs(hour) % words.count])
    }
}
