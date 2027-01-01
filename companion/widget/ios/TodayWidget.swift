import SwiftUI
import WidgetKit

@main
struct TodayWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "today", provider: Provider()) { TodayView(entry: $0) }
            .configurationDisplayName("Today")
            .description("What is left to log today.")
            .supportedFamilies([.systemSmall, .systemMedium])
            .contentMarginsDisabled()
    }
}

struct Entry: TimelineEntry {
    let date: Date
    /// Nil until the app is connected to Jira.
    let reading: Reading?
}

struct Provider: TimelineProvider {
    /// Jira's search lists a new worklog late, so for a while the app knows better.
    private static let appKnows: TimeInterval = 5 * 60
    private static let refresh: TimeInterval = 30 * 60

    func placeholder(in context: Context) -> Entry {
        Entry(date: .now, reading: Reading(logged: 345, target: 480, isWorkday: true, readAt: .now))
    }

    func getSnapshot(in context: Context, completion: @escaping (Entry) -> Void) {
        completion(context.isPreview ? placeholder(in: context) : Entry(date: .now, reading: Shared.day()?.seen(at: .now)))
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<Entry>) -> Void) {
        Task {
            let now = Date.now
            guard let day = await Self.renewed(now) else {
                // The app asks for a new timeline once it is connected.
                return completion(Timeline(entries: [Entry(date: now, reading: nil)], policy: .never))
            }
            // The new day starts on time even if the system has no refresh left for it.
            let midnight = Day.calendar.date(byAdding: .day, value: 1, to: Day.calendar.startOfDay(for: now))!
            let entries = [now, midnight].map { Entry(date: $0, reading: day.seen(at: $0)) }
            completion(Timeline(entries: entries, policy: .after(now + Self.refresh)))
        }
    }

    private static func renewed(_ now: Date) async -> Day? {
        guard let before = Shared.day() else { return nil }
        var day = before
        let isToday = day.day == Day.key(now)
        if isToday && now.timeIntervalSince1970 - day.readAt / 1000 < appKnows { return day }
        guard let login = Shared.login(), let minutes = try? await readJiraDay(login, now: now) else { return day }
        if !isToday { day.waiting = 0 }
        day.day = Day.key(now)
        day.minutes = minutes
        day.readAt = now.timeIntervalSince1970 * 1000
        Shared.renew(before, with: day)
        return day
    }
}

/// The colors of src/theme.ts, with a lighter track in the dark, where iOS lightens the page.
private struct Palette {
    let page, strong, muted, line, accent, onAccent: Color

    init(_ scheme: ColorScheme) {
        let colors: [UInt32] = scheme == .dark
            ? [0x201F1C, 0xF3F1EC, 0xA8A59D, 0x4D4A43, 0xA9C4AD, 0x18201A]
            : [0xF8F7F4, 0x1F1E1B, 0x6A6861, 0xE4E2DC, 0x4F6B55, 0xFFFFFF]
        let all = colors.map { Color(red: Double($0 >> 16) / 255, green: Double($0 >> 8 & 0xFF) / 255, blue: Double($0 & 0xFF) / 255) }
        (page, strong, muted, line, accent, onAccent) = (all[0], all[1], all[2], all[3], all[4], all[5])
    }
}

private let logLink = URL(string: "yesterlog://log")!
private let todayLink = URL(string: "yesterlog://today")!

struct TodayView: View {
    let entry: Entry
    @Environment(\.colorScheme) private var scheme
    @Environment(\.widgetFamily) private var family

    var body: some View {
        let color = Palette(scheme)
        content(color)
            .padding(16)
            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
            .ground(color.page)
            // A small widget is one link; the larger one also has the button's own.
            .widgetURL(family == .systemSmall && entry.reading != nil ? logLink : todayLink)
    }

    @ViewBuilder private func content(_ color: Palette) -> some View {
        if let reading = entry.reading {
            VStack(alignment: .leading, spacing: 0) {
                Text(reading.value).font(.system(size: 25, weight: .semibold)).monospacedDigit().foregroundColor(color.strong)
                    .lineLimit(1).minimumScaleFactor(0.7)
                Text(reading.caption).font(.system(size: 14)).foregroundColor(color.muted)
                bar(reading.progress, color).padding(.top, 10)
                Spacer(minLength: 6)
                HStack(alignment: .bottom, spacing: 4) {
                    updated(reading).font(.system(size: 12)).foregroundColor(color.muted)
                    Spacer(minLength: 0)
                    if family == .systemSmall { button(color) } else { Link(destination: logLink) { button(color) } }
                }
            }
        } else {
            VStack(alignment: .leading, spacing: 4) {
                Text("Yesterlog").font(.system(size: 20, weight: .semibold)).foregroundColor(color.strong)
                Text("Open the app to connect Jira").font(.system(size: 14)).foregroundColor(color.muted)
            }
        }
    }

    private func updated(_ reading: Reading) -> Text {
        guard let readAt = reading.readAt else { return Text("Not read yet today") }
        return Text("Updated \(readAt, style: .time)")
    }

    private func bar(_ progress: Double, _ color: Palette) -> some View {
        GeometryReader { space in
            ZStack(alignment: .leading) {
                Capsule().fill(color.line)
                if progress > 0 { Capsule().fill(color.accent).frame(width: max(6, space.size.width * progress)) }
            }
        }
        .frame(height: 6)
        .accessibilityHidden(true)
    }

    private func button(_ color: Palette) -> some View {
        HStack(spacing: 6) {
            Image(systemName: "plus").font(.system(size: 16, weight: .semibold))
            if family != .systemSmall { Text("Log time").font(.system(size: 15, weight: .semibold)) }
        }
        .foregroundColor(color.onAccent)
        .padding(.horizontal, family == .systemSmall ? 0 : 16)
        .frame(minWidth: 38, minHeight: 38)
        .background(Capsule().fill(color.accent))
        .accessibilityLabel("Log time")
    }
}

private extension View {
    /// iOS 17 draws the ground itself, so it can leave it out in StandBy.
    @ViewBuilder func ground(_ color: Color) -> some View {
        if #available(iOS 17, *) { containerBackground(color, for: .widget) } else { background(color) }
    }
}
