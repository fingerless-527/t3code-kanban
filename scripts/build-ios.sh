#!/usr/bin/env bash
# Builds the Kanban iOS app from T3 Code's mobile source plus this repository's overlay.
#   ./scripts/build-ios.sh simulator   build for the iOS Simulator (default)
#   ./scripts/build-ios.sh device      build and sign for an iPhone or iPad; KANBAN_DEVICE=<name> also installs it
#   ./scripts/build-ios.sh prepare     stop once the Xcode project is generated
# KANBAN_T3_CONNECT=0 builds it without T3 Connect sign-in. See docs/ios.md.
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
MODE="${1:-simulator}"
# Not read from VERSION: that follows the web board, and the mobile patch moves to a new T3 Code release separately.
T3_TAG="${2:-v0.1.16}"
WORK_DIR="${T3CODE_BUILD_DIR:-$ROOT_DIR/build-tmp/ios}"
# Deleted on every run, so not a name a checkout of yours could have.
SRC_DIR="$WORK_DIR/kanban-ios-source"
PATCH_FILE="$ROOT_DIR/patches/t3code-${T3_TAG}-mobile.patch"
NEEDED_GB=25

fail() { echo "error: $*" >&2; exit 1; }

case "$MODE" in simulator | device | prepare) ;; *) fail "unknown mode '$MODE' (simulator, device or prepare)" ;; esac
[ "$(uname -s)" = Darwin ] || fail "iOS apps can only be built on a Mac."
[ -f "$PATCH_FILE" ] || fail "no mobile patch for $T3_TAG. Patches exist for: $(cd "$ROOT_DIR/patches" && ls ./*-mobile.patch)"
for tool in git node npx pod xcodebuild; do
  command -v "$tool" >/dev/null || fail "'$tool' is not installed. See docs/ios.md."
done

if [ "$MODE" = device ]; then
  : "${KANBAN_BUNDLE_ID:?Set KANBAN_BUNDLE_ID to an identifier you own, such as com.yourname.kanban}"
  : "${KANBAN_APPLE_TEAM_ID:?Set KANBAN_APPLE_TEAM_ID to your Apple team ID (Xcode > Settings > Accounts)}"
fi
export T3CODE_IOS_PERSONAL_TEAM=1
export T3CODE_IOS_PERSONAL_TEAM_BUNDLE_ID="${KANBAN_BUNDLE_ID:-dev.agentkanban.simulator}"
export KANBAN_APPLE_TEAM_ID="${KANBAN_APPLE_TEAM_ID:-}"
export APP_VARIANT=production T3CODE_MOBILE_UPDATES_ENABLED=0 EXPO_NO_GIT_STATUS=1
export LANG="${LANG:-en_US.UTF-8}"

# Running out part way leaves the Mac itself short, so check before downloading anything.
mkdir -p "$WORK_DIR"
FREE_GB="$(df -g "$WORK_DIR" | awk 'NR==2 {print $4}')"
if [ ! -d "$WORK_DIR/kanban-ios-derived" ] && [ "$FREE_GB" -lt "$NEEDED_GB" ]; then
  fail "about ${NEEDED_GB} GB free is needed and $WORK_DIR has ${FREE_GB} GB. Free some space, or set T3CODE_BUILD_DIR to a folder on another disk."
fi

echo "==> Fetching pingdotgg/t3code@$T3_TAG"
rm -rf "$SRC_DIR"
git clone --quiet --depth 1 --branch "$T3_TAG" https://github.com/pingdotgg/t3code.git "$SRC_DIR"
git -C "$SRC_DIR" apply "$PATCH_FILE"
cp -R "$ROOT_DIR/overlay-mobile/." "$SRC_DIR/"
# T3 Code publishes these identifiers so that source builds can use T3 Connect. They are not secrets.
if [ "${KANBAN_T3_CONNECT:-1}" != 0 ]; then cp "$SRC_DIR/.env.example" "$SRC_DIR/.env"; fi

echo "==> Installing dependencies"
cd "$SRC_DIR"
PNPM="$(node -p "require('./package.json').packageManager.split('+')[0]")"
CI=true npx -y "$PNPM" install --frozen-lockfile

echo "==> Generating the Xcode project"
cd "$SRC_DIR/apps/mobile"
npx expo prebuild --clean --platform ios --no-install
(cd ios && pod install)
if [ "$MODE" = prepare ]; then
  echo "Ready: open $PWD/ios/Kanban.xcworkspace"
  exit 0
fi

build() {
  xcodebuild -workspace ios/Kanban.xcworkspace -scheme Kanban -configuration Release \
    -derivedDataPath "$WORK_DIR/kanban-ios-derived" COMPILER_INDEX_STORE_ENABLE=NO -quiet "$@" build
}

echo "==> Building (the first build takes a while)"
if [ "$MODE" = simulator ]; then
  build -sdk iphonesimulator -destination 'generic/platform=iOS Simulator' \
    ARCHS="$(uname -m)" ONLY_ACTIVE_ARCH=YES
  APP="$WORK_DIR/kanban-ios-derived/Build/Products/Release-iphonesimulator/Kanban.app"
  echo "Built $APP"
  echo "Install it on the running simulator: xcrun simctl install booted \"$APP\""
else
  build -destination 'generic/platform=iOS' -allowProvisioningUpdates \
    CODE_SIGN_STYLE=Automatic DEVELOPMENT_TEAM="$KANBAN_APPLE_TEAM_ID"
  APP="$WORK_DIR/kanban-ios-derived/Build/Products/Release-iphoneos/Kanban.app"
  echo "Built $APP"
  if [ -n "${KANBAN_DEVICE:-}" ]; then
    xcrun devicectl device install app --device "$KANBAN_DEVICE" "$APP"
  else
    echo "To install it, find your device with 'xcrun devicectl list devices', then run:"
    echo "  xcrun devicectl device install app --device <name or identifier> \"$APP\""
  fi
fi
