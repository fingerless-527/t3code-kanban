# Kanban for iPhone, iPad and iPhone Duo

The board as a native app. It is T3 Code's open source mobile app with a Board tab added and set as
the home screen, so pairing, live threads, approvals, questions, diffs and voice input all work as
they do there. It is an unofficial build with its own name, icon and bundle identifier, and installs
next to the official T3 Code app.

There is no App Store download. You build it on a Mac and install it on your own device.

It is built from T3 Code v0.1.16, which can be older than the version the web board supports.

## Build it

You need:

- a Mac with Xcode 27.1 or later (the first with the iPhone Duo's hinge APIs), opened once so it can
  finish installing
- Node 22.23 or later, and CocoaPods (`brew install node cocoapods`)
- about 25 GB of free disk space for the first build. To build on another disk, set
  `T3CODE_BUILD_DIR=/Volumes/YourDisk/kanban-build`

For the simulator:

```bash
./scripts/build-ios.sh simulator
```

For your own iPhone or iPad, turn on Developer Mode on it (Settings > Privacy & Security), then:

```bash
export KANBAN_BUNDLE_ID=com.yourname.kanban   # any identifier you own
export KANBAN_APPLE_TEAM_ID=ABCDE12345        # Xcode > Settings > Accounts
./scripts/build-ios.sh device
```

Set `KANBAN_DEVICE` to the device's name to install it in the same step. An app signed with a free
Apple ID stops opening after 7 days; build it again to renew it.

Set `KANBAN_T3_CONNECT=0` to build without T3 Connect sign-in.

`./scripts/build-ios.sh prepare` stops once the Xcode project exists, if you would rather press Run.

## Connect it

### All your computers, with T3 Connect

Sign in once and every computer on your T3 Connect account is added by itself. It works away from home,
with no codes to scan.

1. On each computer, turn on **T3 Connect** in T3 Code under **Settings > Sharing & access**, or run
   `t3 connect`. The desktop app also reaches computers in other ways, such as SSH; those appear here
   only once T3 Connect is on. A computer listed as "Activity publishing only" under **T3 Account** is on
   the account but can't be opened from the app until its T3 Connect tunnel is on, or you pair with it.
2. In the app, open **Settings > T3 Account**, enter the email address of the same account and type in the
   code it sends you. This also works if you normally sign in with Google, GitHub, Apple or Microsoft. The
   app leaves those buttons out because T3's sign-in service only accepts them from apps it has registered.

This uses T3 Tools' own service and the public settings they provide for source builds. A free account
holds three computers.

### One computer, by pairing

On your computer, open **Sharing & access** in T3 Code or run `t3 pair`. In the app, choose **Add
environment** and scan the code. The computer has to be reachable from the phone: the same network,
or a VPN such as Tailscale. Repeat for each computer.

The first time, iOS asks whether Kanban may find devices on your local network. Choose **Allow**; the
app then finishes pairing by itself. If you chose otherwise, turn on **Local Network** for Kanban in the
Settings app and pair again. Addresses on Tailscale don't need it.

## The board on each screen

| Screen | Board | With a thread open |
| --- | --- | --- |
| iPhone, or a closed Duo | One column, with a switcher | The thread covers the board |
| Duo open, sideways | Four columns | Review list beside the thread |
| Duo open, upright | Two by two | Review list beside the thread |
| Duo half-folded like a book | Two columns on each side of the fold | List on the left page, thread on the right |
| Duo half-folded like a laptop | Running and Needs review stand up; Todo and Viewed lie flat | Board above, thread below. Typing gives the thread the whole screen, with the composer above the fold |
| iPad | Four columns | Review list beside the thread |

<p>
  <img src="../assets/ios-duo-book.png" width="66%" alt="Half-folded like a book: the review queue on the left page, a live thread with its composer on the right" />
  <img src="../assets/ios-duo-cover.png" width="32%" alt="Closed: the Needs review column on the cover display" />
</p>

On the Duo the board has no title, because its buttons are in the side bar and the columns can use the
space. If a computer drops out, a label at the bottom of the board says so; tap it for your environments.

Nothing is placed across the fold. Closing the Duo with a thread open carries on with that thread on
the cover display, and opening it puts the thread back beside the board.

## Triage

- Tap a card to open its thread. Opening a finished thread marks it viewed.
- The check on a card marks it viewed without opening it.
- **Next to review** marks the open thread viewed and opens the next one.
- Touch and hold a card to archive, pin or rename it, or mark it unread.
- **Todo** holds tasks you have written but not sent. They are T3 Code drafts saved on this device, so
  they don't sync with the web board's Todo column.

The board shows threads from every connected computer, including those your agents started. To narrow it,
choose who started them, a computer or a project under **Filter board**.

Three things differ from the web board. That one hides threads agents started until you ask for them.
Here, a failed run leaves **Needs review** once you have opened it, and a run you stopped yourself goes
straight to **Viewed**.

## Siri and Shortcuts

| Action | What it does |
| --- | --- |
| Open Board | Opens the board at the column you choose |
| New Task | Opens a new task, ready to write |
| Count Threads to Review | Returns the number waiting for you when the board was last open. Needs the device unlocked |

## What this build leaves out

It is made to be signed with any Apple ID, so it has no push notifications, widgets, Live Activities
or share extension. It sends no crash reports to T3 Tools. It never installs T3 Code's over-the-air updates, which would
replace the board.

## How it is put together

| Path | What |
| --- | --- |
| [`overlay-mobile/`](../overlay-mobile) | New files, copied over T3 Code's source |
| [`patches/t3code-v0.1.16-mobile.patch`](../patches/t3code-v0.1.16-mobile.patch) | Small edits to T3 Code's files: the tab, the header and the branding |
| `…/src/features/kanban/kanban-layout.ts` | Where columns and the thread go, for every size and fold |
| `…/src/features/kanban/kanban-model.ts` | Which column a thread belongs in |
| `…/kanban/KanbanAppIntents.swift` | The Siri and Shortcuts actions |
| `…/kanban/app-identity.ts` | The app's own name, icon and identifiers |

To run the tests, build once, then:

```bash
cd build-tmp/ios/kanban-ios-source/apps/mobile
npx vp test run --project unit src/features/kanban
```

T3 Code's test suite needs the Node version named in its `package.json`.
