// Gives the lock screen's Stop button a job: end the whole reading.
//
// react-native-ios-alarmkit 0.7.6 schedules alarms with stopIntent: nil,
// so Stop silences only the first clip and the rest of the reading keeps
// arriving as notifications. AlarmKit takes a LiveActivityIntent for Stop,
// and its perform() runs inside our app, so it can drop those clips.
//
// Runs on postinstall (EAS installs before every build). Safe to run twice.
const fs = require("fs");
const path = require("path");

const file = path.join(__dirname, "..", "node_modules", "react-native-ios-alarmkit", "ios", "HybridAlarmKit.swift");
if (!fs.existsSync(file)) process.exit(0);
let src = fs.readFileSync(file, "utf8");
if (src.includes("QueStopIntent")) process.exit(0);

const call = "let config = try self.parseConfiguration(configJson)";
const decl = "private func parseConfiguration(_ json: String) throws -> AlarmManager.AlarmConfiguration<EmptyMetadata> {";
const stop = "stopIntent: nil,";
for (const s of [call, decl, stop]) {
  if (!src.includes(s)) {
    console.warn(`[patch-alarmkit] library changed, not patched (missing: ${s})`);
    process.exit(0);
  }
}

src = src
  .replace(call, "let config = try self.parseConfiguration(configJson, alarmID: id)")
  .replace(decl, "private func parseConfiguration(_ json: String, alarmID: String = \"\") throws -> AlarmManager.AlarmConfiguration<EmptyMetadata> {")
  .replace(stop, "stopIntent: QueStopIntent(alarmID: alarmID),");

src = src.replace("import ActivityKit", "import ActivityKit\nimport AppIntents\nimport UserNotifications") + `

// Added by scripts/patch-alarmkit.js
#if canImport(AlarmKit)
@available(iOS 26.0, *)
public struct QueStopIntent: LiveActivityIntent {
  public static let title: LocalizedStringResource = "Stop alarm"
  public static let openAppWhenRun: Bool = false

  @Parameter(title: "alarmID")
  public var alarmID: String

  public init() { self.alarmID = "" }
  public init(alarmID: String) { self.alarmID = alarmID }

  public func perform() async throws -> some IntentResult {
    if let id = UUID(uuidString: alarmID) { try? AlarmManager.shared.stop(id: id) }

    // The reading's remaining clips are Que alarm notifications due in the
    // next few minutes. Later alarms are further out and stay untouched.
    let center = UNUserNotificationCenter.current()
    let soon = Date().addingTimeInterval(15 * 60)
    let pending = await center.pendingNotificationRequests()
    let dropping = pending.filter { req in
      guard QueStopIntent.isAlarm(req.content.userInfo) else { return false }
      let next = (req.trigger as? UNTimeIntervalNotificationTrigger)?.nextTriggerDate()
        ?? (req.trigger as? UNCalendarNotificationTrigger)?.nextTriggerDate()
      return next.map { $0 <= soon } ?? false
    }.map { $0.identifier }
    center.removePendingNotificationRequests(withIdentifiers: dropping)

    let shown = await center.deliveredNotifications()
    center.removeDeliveredNotifications(withIdentifiers: shown
      .filter { QueStopIntent.isAlarm($0.request.content.userInfo) }
      .map { $0.request.identifier })
    return .result()
  }

  // expo-notifications keeps our data dictionary under "body".
  static func isAlarm(_ info: [AnyHashable: Any]) -> Bool {
    let data = (info["body"] as? [String: Any]) ?? (info as? [String: Any]) ?? [:]
    return (data["type"] as? String) == "alarm"
  }
}
#endif
`;
fs.writeFileSync(file, src);
console.log("[patch-alarmkit] Stop now ends the whole reading");
