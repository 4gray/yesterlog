import WidgetKit

// WidgetKit has no interface for other languages.
@_cdecl("yesterlog_reload_widgets")
public func reloadWidgets() {
    WidgetCenter.shared.reloadAllTimelines()
}
