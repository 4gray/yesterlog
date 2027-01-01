import Foundation

/// What the widget knows about today. The app writes it (src/widget.ts), `readJiraDay` renews it.
struct Day: Codable, Equatable {
    /// Not used here, but the app takes a reading back only from the site it is connected to.
    var site: String
    var day: String
    var minutes: Int
    var waiting: Int
    var target: Int
    var workingDays: [Int]
    /// When these numbers last matched Jira, in milliseconds.
    var readAt: Double

    static func key(_ date: Date) -> String {
        let parts = calendar.dateComponents([.year, .month, .day], from: date)
        return String(format: "%04d-%02d-%02d", parts.year!, parts.month!, parts.day!)
    }

    /// Jira's and the app's days are Gregorian whatever calendar the phone shows.
    static var calendar: Calendar {
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = .current
        return calendar
    }

    /// The same numbers as seen at `date`: another day starts with nothing logged.
    func seen(at date: Date) -> Reading {
        let isKnown = day == Day.key(date)
        // Calendar counts from Sunday as 1, Yesterlog from Monday as 1.
        let weekday = (Day.calendar.component(.weekday, from: date) + 5) % 7 + 1
        return Reading(
            logged: isKnown ? minutes + waiting : 0,
            target: target,
            isWorkday: workingDays.contains(weekday),
            readAt: isKnown ? Date(timeIntervalSince1970: readAt / 1000) : nil
        )
    }
}

struct Reading {
    let logged: Int
    let target: Int
    let isWorkday: Bool
    /// Nil when the last reading is from another day.
    let readAt: Date?

    var left: Int { max(0, target - logged) }
    var isOwed: Bool { isWorkday && left > 0 }
    var progress: Double { target > 0 ? min(1, Double(logged) / Double(target)) : 1 }

    var value: String { isOwed ? duration(left) : isWorkday ? "All logged" : "Day off" }
    var caption: String {
        if isOwed { return "to log today" }
        if isWorkday { return "\(duration(logged)) today" }
        return logged > 0 ? "\(duration(logged)) logged" : "Nothing to log"
    }
}

/// 105 is "1h 45m", 120 is "2h", 30 is "30m": as src/time.ts writes it.
func duration(_ minutes: Int) -> String {
    let (hours, rest) = minutes.quotientAndRemainder(dividingBy: 60)
    if hours == 0 { return "\(rest)m" }
    return rest == 0 ? "\(hours)h" : String(format: "%dh %02dm", hours, rest)
}
