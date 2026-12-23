import AppIntents
import Foundation

// Siri, Shortcuts, the Action button and Spotlight. An intent never carries a URL or a prompt into
// the app: it names one of the destinations below, which `kanban-intents.ts` maps to a route.

/// The app and its intents run in one process, so the standard defaults are shared with the
/// JavaScript side (React Native's `Settings`). Read there on launch and whenever it changes, so
/// a request made before JavaScript has loaded is not lost.
private enum KanbanIntentStore {
  static let request = "KanbanIntentRequest"
  static let reviewCount = "KanbanReviewCount"
  static let runningCount = "KanbanRunningCount"
  static let countedAt = "KanbanCountedAt"

  static func open(_ destination: String) {
    // The nonce makes asking for the same place twice a change.
    UserDefaults.standard.set("\(destination)#\(UUID().uuidString)", forKey: request)
  }
}

enum KanbanBoardColumn: String, AppEnum {
  case todo, running, review, done

  static let typeDisplayRepresentation = TypeDisplayRepresentation(name: "Board Column")
  static let caseDisplayRepresentations: [KanbanBoardColumn: DisplayRepresentation] = [
    .todo: "Todo",
    .running: "Running",
    .review: "Needs Review",
    .done: "Viewed",
  ]
}

struct OpenKanbanBoardIntent: AppIntent {
  static let title: LocalizedStringResource = "Open Board"
  static let description = IntentDescription("Opens the board at the column you choose.")
  static let openAppWhenRun = true

  @Parameter(title: "Column", default: .review)
  var column: KanbanBoardColumn

  static var parameterSummary: some ParameterSummary {
    Summary("Open the board at \(\.$column)")
  }

  @MainActor
  func perform() async throws -> some IntentResult {
    KanbanIntentStore.open("board/\(column.rawValue)")
    return .result()
  }
}

struct NewKanbanTaskIntent: AppIntent {
  static let title: LocalizedStringResource = "New Task"
  static let description = IntentDescription("Opens a new task, ready to write.")
  static let openAppWhenRun = true

  @MainActor
  func perform() async throws -> some IntentResult {
    KanbanIntentStore.open("new")
    return .result()
  }
}

enum KanbanIntentError: Error, CustomLocalizedStringResourceConvertible {
  case neverOpened

  var localizedStringResource: LocalizedStringResource {
    "Open Kanban once so it can count your threads."
  }
}

/// Returns the last count the board drew. It works without opening the app, so it can be stale;
/// the spoken answer says when it was counted.
struct CountThreadsToReviewIntent: AppIntent {
  static let title: LocalizedStringResource = "Count Threads to Review"
  static let description = IntentDescription(
    "Returns how many threads were waiting for you when the board was last open.")
  // What agents are doing should not be readable from a locked phone.
  static let authenticationPolicy = IntentAuthenticationPolicy.requiresLocalDeviceAuthentication

  func perform() async throws -> some IntentResult & ReturnsValue<Int> & ProvidesDialog {
    let defaults = UserDefaults.standard
    guard let countedAt = defaults.object(forKey: KanbanIntentStore.countedAt) as? Double else {
      throw KanbanIntentError.neverOpened
    }
    let review = defaults.integer(forKey: KanbanIntentStore.reviewCount)
    let running = defaults.integer(forKey: KanbanIntentStore.runningCount)
    let age = Date(timeIntervalSince1970: countedAt / 1000)
      .formatted(.relative(presentation: .named))
    return .result(
      value: review,
      dialog: "\(review) to review and \(running) running, as of \(age).")
  }
}

struct KanbanAppShortcuts: AppShortcutsProvider {
  static var appShortcuts: [AppShortcut] {
    AppShortcut(
      intent: OpenKanbanBoardIntent(),
      phrases: ["Open my \(.applicationName) board", "Show \(\.$column) in \(.applicationName)"],
      shortTitle: "Open Board",
      systemImageName: "rectangle.split.3x1")
    AppShortcut(
      intent: NewKanbanTaskIntent(),
      phrases: ["New \(.applicationName) task", "Start a task in \(.applicationName)"],
      shortTitle: "New Task",
      systemImageName: "square.and.pencil")
    AppShortcut(
      intent: CountThreadsToReviewIntent(),
      phrases: ["What needs review in \(.applicationName)"],
      shortTitle: "Threads to Review",
      systemImageName: "checkmark.circle")
  }
}
