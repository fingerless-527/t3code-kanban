import { requireNativeView } from "expo";
import { Platform, type ViewProps } from "react-native";

const NativeQuietNavigationBar =
  Platform.OS === "ios"
    ? requireNativeView<ViewProps>("T3NativeControls", "KanbanQuietNavigationBar")
    : null;

/** While on screen, touches pass through the empty navigation bar to what is under it. */
export function QuietNavigationBar() {
  return NativeQuietNavigationBar ? (
    <NativeQuietNavigationBar style={{ position: "absolute", width: 0, height: 0 }} />
  ) : null;
}
