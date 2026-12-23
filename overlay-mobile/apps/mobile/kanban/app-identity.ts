import type { ExpoConfig } from "expo/config";

/**
 * This build's own identity. T3 Tools' trademark policy asks forks to replace the T3 Code name,
 * wordmark and icons, so nothing here may fall back to theirs.
 */
export const KANBAN_APP_NAME = "Kanban";
export const KANBAN_SCHEME = "agentkanban";

const ICON = "./assets/kanban/app-icon.icon";
const ICON_PNG = "./assets/kanban/icon-1024.png";

/** Permission prompts name the app that asks. */
function renamePrompts<T>(value: T): T {
  if (typeof value === "string") {
    return value.replaceAll("Allow T3 Code to", `Allow ${KANBAN_APP_NAME} to`) as T;
  }
  if (Array.isArray(value)) return value.map(renamePrompts) as T;
  if (value !== null && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value).map(([key, entry]) => [key, renamePrompts(entry)]),
    ) as T;
  }
  return value;
}

export function withKanbanIdentity(config: ExpoConfig): ExpoConfig {
  const bundleIdentifier = config.ios?.bundleIdentifier;
  if (!bundleIdentifier || bundleIdentifier.startsWith("com.t3tools.")) {
    throw new Error("Set T3CODE_IOS_PERSONAL_TEAM_BUNDLE_ID to a bundle identifier you own.");
  }
  const team = process.env.KANBAN_APPLE_TEAM_ID?.trim();
  const { owner: _owner, ...rest } = config;
  const { appleTeamId: _team, associatedDomains: _domains, ...ios } = config.ios ?? {};
  return renamePrompts<ExpoConfig>({
    ...rest,
    name: KANBAN_APP_NAME,
    slug: "agent-kanban",
    scheme: KANBAN_SCHEME,
    icon: ICON_PNG,
    // T3 Code's update channel would replace this bundle with theirs, and the board with it.
    updates: { enabled: false },
    extra: {
      ...config.extra,
      // The native crash reporter reads this before any JavaScript runs. T3 Connect's settings would
      // point it at T3 Tools; `.invalid` never resolves.
      eas: { ...config.extra?.eas, observe: { endpointUrl: "https://observe.invalid" } },
    },
    ios: {
      ...ios,
      icon: ICON,
      ...(team ? { appleTeamId: team } : {}),
      entitlements: {
        "keychain-access-groups": [`$(AppIdentifierPrefix)${bundleIdentifier}`],
      },
    },
    plugins: [
      // Mods run in reverse, so first here is last to run: after expo-notifications has added its
      // push entitlement, which a free Apple ID cannot sign.
      "./plugins/withoutIosPersonalTeamCapabilities.cjs",
      ...(config.plugins ?? []),
      "./plugins/withKanbanAppIntents.cjs",
    ],
  });
}
