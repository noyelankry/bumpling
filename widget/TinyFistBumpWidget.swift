import SwiftUI
import WidgetKit

/// Written by lib/widget.ts. `weeks` and `toGo` are indexed by weeks and days since `lmp`.
struct Content: Decodable {
  struct Week: Decodable { let title, image, line, size: String }
  struct Appointment: Decodable { let day: Int; let text: String }
  struct Alert: Decodable { let from: Double; let text: String }
  let lmp: String
  let rtl: Bool
  let empty: String
  let weeks: [Week]
  let toGo: [String]
  let appointments: [Appointment]
  /// Missing in what an older app version saved.
  let alerts: [Alert]?

  static func load() -> Content? {
    let app = Bundle.main.object(forInfoDictionaryKey: "AppBundleID") as? String ?? ""
    guard let json = UserDefaults(suiteName: "group.\(app)")?.string(forKey: "widget") else { return nil }
    return try? JSONDecoder().decode(Content.self, from: Data(json.utf8))
  }
}

func daysSince(_ lmp: String, on date: Date) -> Int? {
  let parts = lmp.split(separator: "-").compactMap { Int($0) }
  let calendar = Calendar(identifier: .gregorian)
  guard parts.count == 3, let start = calendar.date(from: DateComponents(year: parts[0], month: parts[1], day: parts[2])) else { return nil }
  return calendar.dateComponents([.day], from: start, to: calendar.startOfDay(for: date)).day
}

struct Entry: TimelineEntry {
  var date = Date.now
  var number = ""
  var title = ""
  var toGo = ""
  var image = "foot"
  var line = ""
  var extra = ""
  var extraIsAppointment = false
  var alert = ""
  var rtl = false

  static let hebrew = Locale.preferredLanguages.first?.hasPrefix("he") ?? false
  static let sample = hebrew
    ? Entry(number: "28", title: "שבוע 28", toGo: "עוד 84 ימים", line: "כף רגל: בערך 5.4 ס\"מ", extra: "כ-38 ס\"מ מהראש עד הרגליים", rtl: true)
    : Entry(number: "28", title: "Week 28", toGo: "84 days to go", line: "Foot: about 5.4 cm", extra: "Around 38 cm from head to toe")

  init(number: String, title: String, toGo: String, line: String, extra: String, rtl: Bool = false) {
    (self.number, self.title, self.toGo, self.line, self.extra, self.rtl) = (number, title, toGo, line, extra, rtl)
  }

  init(_ content: Content?, on date: Date) {
    self.date = date
    rtl = content?.rtl ?? Entry.hebrew
    title = content?.empty ?? (Entry.hebrew ? "לפתוח את Tiny Fist Bump" : "Open Tiny Fist Bump")
    guard let content, let day = daysSince(content.lmp, on: date), content.toGo.indices.contains(day), content.weeks.indices.contains(day / 7) else { return }
    let week = content.weeks[day / 7]
    let appointment = content.appointments.first { $0.day >= day }
    (number, title, toGo, image, line) = (String(day / 7), week.title, content.toGo[day], week.image, week.line)
    extra = appointment?.text ?? week.size
    extraIsAppointment = appointment != nil
    alert = content.alerts?.last { $0.from <= date.timeIntervalSince1970 }?.text ?? ""
  }
}

struct Provider: TimelineProvider {
  func placeholder(in context: Context) -> Entry { .sample }

  func getSnapshot(in context: Context, completion: @escaping (Entry) -> Void) {
    let content = Content.load()
    completion(content == nil && context.isPreview ? .sample : Entry(content, on: .now))
  }

  func getTimeline(in context: Context, completion: @escaping (Timeline<Entry>) -> Void) {
    let content = Content.load(), calendar = Calendar(identifier: .gregorian), today = calendar.startOfDay(for: .now)
    let midnights = (1...14).compactMap { calendar.date(byAdding: .day, value: $0, to: today) }
    let changes = (content?.alerts ?? []).map { Date(timeIntervalSince1970: $0.from) }.filter { $0 > .now }
    let moments = Set(midnights + changes).sorted()
    completion(Timeline(entries: ([.now] + moments).map { Entry(content, on: $0) }, policy: .atEnd))
  }
}

struct WidgetView: View {
  @Environment(\.widgetFamily) private var family
  @Environment(\.widgetRenderingMode) private var mode
  let entry: Entry

  private let ink = Color(red: 0.169, green: 0.141, blue: 0.125)
  private let soft = Color(red: 0.459, green: 0.416, blue: 0.384)
  private let accent = Color(red: 0.604, green: 0.322, blue: 0.188)

  var body: some View {
    layout
      .environment(\.layoutDirection, entry.rtl ? .rightToLeft : .leftToRight)
      .containerBackground(for: .widget) { Color(red: 1, green: 0.976, blue: 0.957) }
      .widgetURL(entry.alert.isEmpty ? nil : URL(string: "tinyfistbump:///notifications"))
  }

  @ViewBuilder private var layout: some View {
    switch family {
    case .accessoryInline:
      Text([entry.title, entry.toGo].filter { !$0.isEmpty }.joined(separator: " · "))
    case .accessoryCircular:
      ZStack {
        AccessoryWidgetBackground()
        VStack(spacing: 0) {
          picture(30)
          if !entry.number.isEmpty { Text(entry.number).font(.system(size: 17, weight: .semibold, design: .rounded)) }
        }
      }
    case .accessoryRectangular:
      HStack(spacing: 8) {
        picture(40)
        VStack(alignment: .leading, spacing: 0) {
          Text(entry.title).font(.headline)
          if !entry.toGo.isEmpty { Text(entry.toGo).font(.subheadline) }
          if !entry.alert.isEmpty { Text(entry.alert).font(.caption.weight(.semibold)) }
        }
        .lineLimit(1).minimumScaleFactor(0.7)
        Spacer(minLength: 0)
      }
    case .systemMedium:
      HStack(spacing: 18) {
        picture(entry.extraIsAppointment ? 88 : 108)
        VStack(alignment: .leading, spacing: 0) {
          heading
          if !entry.line.isEmpty || !entry.extra.isEmpty || !entry.alert.isEmpty {
            Rectangle().fill(ink.opacity(0.1)).frame(height: 1).padding(.vertical, entry.extraIsAppointment ? 5 : 8)
          }
          // A reminder takes the size's place, or the comparison's when an appointment is shown.
          if !entry.alert.isEmpty && entry.extraIsAppointment { alertRow }
          else if !entry.line.isEmpty { Text(entry.line).font(.system(size: 14, weight: .medium)).lineLimit(2) }
          if !entry.alert.isEmpty && !entry.extraIsAppointment { alertRow.padding(.top, 3) }
          else if !entry.extra.isEmpty {
            HStack(alignment: .firstTextBaseline, spacing: 5) {
              if entry.extraIsAppointment { Image(systemName: "calendar").font(.system(size: 12)) }
              Text(entry.extra).font(.system(size: 13)).lineLimit(entry.extraIsAppointment ? 2 : 1)
            }
            .foregroundStyle(soft).padding(.top, 3)
          }
        }
        .minimumScaleFactor(0.8)
        Spacer(minLength: 0)
      }
      .foregroundStyle(ink)
    default:
      VStack(alignment: .leading, spacing: 0) {
        picture(entry.alert.isEmpty ? 74 : 54)
        Spacer(minLength: 4)
        heading
        if !entry.alert.isEmpty { alertRow.padding(.top, 2) }
      }
      .minimumScaleFactor(0.8)
      .frame(maxWidth: .infinity, alignment: .leading)
      .foregroundStyle(ink)
    }
  }

  private var alertRow: some View {
    HStack(alignment: .firstTextBaseline, spacing: 4) {
      Image(systemName: "bell.fill").font(.system(size: 11)).accessibilityHidden(true)
      Text(entry.alert).font(.system(size: 13, weight: .semibold)).lineLimit(1)
    }
    .foregroundStyle(accent)
  }

  /// Poppins has no Hebrew letters.
  private var titleFont: Font {
    entry.title.range(of: "\\p{Hebrew}", options: .regularExpression) == nil ? .custom("Poppins-SemiBold", size: 20) : .system(size: 20, weight: .semibold)
  }

  @ViewBuilder private var heading: some View {
    Text(entry.title).font(titleFont).lineLimit(entry.toGo.isEmpty ? 2 : 1)
    if !entry.toGo.isEmpty { Text(entry.toGo).font(.system(size: 14)).foregroundStyle(soft).lineLimit(1) }
  }

  /// The pen line alone where iOS recolours the widget: the lock screen and tinted home screens.
  private func picture(_ size: CGFloat) -> some View {
    Group {
      if mode == .fullColor { Image(entry.image).resizable() } else { Image(entry.image + "-line").renderingMode(.template).resizable() }
    }
    .scaledToFit().frame(width: size, height: size).accessibilityHidden(true)
  }
}

@main
struct TinyFistBumpWidget: Widget {
  var body: some WidgetConfiguration {
    StaticConfiguration(kind: "week", provider: Provider()) { WidgetView(entry: $0) }
      .configurationDisplayName("Tiny Fist Bump")
      .description(Entry.hebrew ? "השבוע שלך, והגודל המשוער של התינוק" : "Your week, and baby's estimated size")
      .supportedFamilies([.systemSmall, .systemMedium, .accessoryCircular, .accessoryRectangular, .accessoryInline])
  }
}
