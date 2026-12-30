import ExpoModulesCore
import WidgetKit

public class WidgetDataModule: Module {
  public func definition() -> ModuleDefinition {
    Name("WidgetData")

    // What the widget shows, as JSON; null empties it.
    Function("set") { (json: String?) in
      let shared = UserDefaults(suiteName: "group.\(Bundle.main.bundleIdentifier ?? "")")
      guard shared?.string(forKey: "widget") != json else { return }
      shared?.set(json, forKey: "widget")
      WidgetCenter.shared.reloadAllTimelines()
    }
  }
}
