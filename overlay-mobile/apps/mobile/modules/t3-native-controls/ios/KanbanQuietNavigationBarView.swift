import ExpoModulesCore
import UIKit

/// Lets touches through the navigation bar above the screen this is on. With the iPhone Duo's
/// vertical bar, UIKit draws the bar's buttons in there and leaves the bar itself as an empty strip
/// that still takes every touch, over whatever the screen puts at the top.
final class KanbanQuietNavigationBarView: ExpoView {
  private weak var quieted: UINavigationBar?

  required init(appContext: AppContext? = nil) {
    super.init(appContext: appContext)
    isUserInteractionEnabled = false
  }

  /// UIKit takes a covered screen out of the window, which gives the bar back to the screen on top.
  override func didMoveToWindow() {
    super.didMoveToWindow()
    let bar = window == nil ? nil : enclosingNavigationBar()
    guard bar !== quieted else { return }
    quieted?.isUserInteractionEnabled = true
    bar?.isUserInteractionEnabled = false
    quieted = bar
  }

  private func enclosingNavigationBar() -> UINavigationBar? {
    var responder: UIResponder? = next
    while let current = responder {
      if let controller = current as? UIViewController, let navigation = controller.navigationController {
        return navigation.navigationBar
      }
      responder = current.next
    }
    return nil
  }
}
