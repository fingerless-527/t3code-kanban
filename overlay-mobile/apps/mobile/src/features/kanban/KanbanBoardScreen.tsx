import { useAtom, useAtomValue } from "@effect/atom-react";
import { StackActions, useNavigation } from "@react-navigation/native";
import { scopedProjectKey, scopedThreadKey } from "../../lib/scopedEntities";
import { EnvironmentId, ThreadId } from "@t3tools/contracts";
import { useGT, useMessages } from "gt-react-native";
import { useEffect, useEffectEvent, useRef, useState, type ReactNode } from "react";
import { Settings, View, type TextInputInstance } from "react-native";
import { useKeyboardState } from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AppBar } from "../../components/ui/AppBar";
import type { AppBarMenuItem } from "../../components/ui/AppBar.types";
import { Button } from "../../components/ui/Button";
import { EmptyState } from "../../components/ui/EmptyState";
import { SearchField } from "../../components/ui/SearchField";
import { SegmentedControl } from "../../components/ui/SegmentedControl";
import { useBarInset } from "../../components/ui/useBarInset";
import {
  useNativeColumnLayoutMetrics,
  useNativeLayoutMetrics,
} from "../../native/native-layout-metrics";
import { rootStackState } from "../../lib/root-stack-reset";
import { useNowMinuteMs } from "../../lib/clock";
import { NativeScrollEdgeEffectsContext } from "../../native/NativeScrollViewMarker";
import { useProjects } from "../../state/entities";
import { threadListEnvironmentsAtom } from "../../state/presentation";
import {
  searchThreadShellsAtom,
  steadyNavigationThreadShellsAtom,
  threadEnvironment,
  useThreadListOnScreen,
} from "../../state/threads";
import { useAtomCommand } from "../../state/use-atom-command";
import { useLaunchingThreads, usePendingNewTasks } from "../../state/use-pending-new-tasks";
import { useWorkspaceState } from "../../state/workspace";
import {
  buildHomeListFilterMenuItems,
  homeListFilterEnvironments,
} from "../home/home-list-filter-menu";
import { useHomeListOptions } from "../home/home-list-options";
import { useAtomValueWhileVisible, useHomeRouteVisible } from "../home/home-route-visibility";
import { buildHomeProjectScopes, resolveHomeProjectFilterScope } from "../home/homeThreadList";
import { usePendingTaskListActions } from "../home/usePendingTaskListActions";
import { useThreadListActions } from "../home/useThreadListActions";
import {
  useHasWorkspaceConnectionStatus,
  WorkspaceConnectionTitle,
} from "../home/WorkspaceConnectionTitle";
import { useAdaptiveWorkspaceLayout } from "../layout/adaptive-workspace-context";
import { startOpeningDetail } from "../layout/workspace/useSelectWorkspaceDetail";
import {
  selectWorkspaceDetail,
  type WorkspaceDetail,
} from "../layout/workspace/workspace-detail-selection";
import { useWorkspaceTabControls } from "../layout/workspace/WorkspaceTabsContext";
import { openSettings } from "../settings/settings-navigation";
import { useThreadListNow } from "../threads/use-thread-list-now";
import { tk, useKanbanLang } from "./kanban-i18n";
import { kanbanColumnAtom, publishKanbanCounts } from "./kanban-intents";
import {
  boardHidesTitle,
  deriveBoardPlacement,
  type BoardColumnId,
  type Rect,
} from "./kanban-layout";
import {
  buildKanbanCards,
  canMarkViewed,
  filterKanbanCards,
  nextReviewCard,
  type KanbanCard,
  type KanbanScope,
} from "./kanban-model";
import { KanbanCardView, type KanbanCardAction } from "./KanbanCardView";
import { columnTitle, KanbanColumnView, type KanbanColumnAction } from "./KanbanColumnView";
import { KanbanThreadPane, type KanbanThreadRef } from "./KanbanThreadPane";
import { KanbanTodoCard } from "./KanbanTodoCard";
import { QuietNavigationBar } from "./QuietNavigationBar";

const SWITCHER_ORDER: ReadonlyArray<BoardColumnId> = ["todo", "running", "review", "done"];
const SCOPE_KEY = "KanbanScope";
const WIDE_LIST = 560;
const SEARCH_ROW_HEIGHT = 60;
/** Level with the side bar beside it, clear of the display's rounded corner. */
const UNTITLED_TOP_GAP = 12;
const NEXT_BUTTON_ROOM = 56;
/** The empty bar still reaches down over the first cards, and would blur them. */
const NO_TOP_BLUR = { top: "hidden", bottom: "hidden", left: "hidden", right: "hidden" } as const;

function savedScope(): KanbanScope {
  const saved: unknown = Settings.get(SCOPE_KEY);
  return saved === "human" || saved === "agent" ? saved : "all";
}

function refKey(ref: KanbanThreadRef | null): string | null {
  return ref === null
    ? null
    : scopedThreadKey(EnvironmentId.make(ref.environmentId), ThreadId.make(ref.threadId));
}

/** A host whose clock runs ahead would leave a card unseen if this said only "now". */
function viewedAt(card: KanbanCard): string {
  const finishedMs = Date.parse(card.thread.latestRun?.completedAt ?? "") || 0;
  return new Date(Math.max(Date.now(), finishedMs)).toISOString();
}

function Placed(props: { readonly rect: Rect; readonly children: ReactNode }) {
  const { x, y, width, height } = props.rect;
  return (
    <View style={{ position: "absolute", left: x, top: y, width, height }}>{props.children}</View>
  );
}

export function KanbanBoardScreen(props: { readonly headerTrailing?: ReactNode }) {
  const gt = useGT();
  const m = useMessages();
  const lang = useKanbanLang();
  const navigation = useNavigation();
  const visible = useHomeRouteVisible();
  const { startNewTask } = useAdaptiveWorkspaceLayout();
  const bottomInset = useWorkspaceTabControls()?.bottomClearance ?? 0;
  const safeArea = useSafeAreaInsets();

  // ── Data ──────────────────────────────────────────────────────────────────────────────────
  const [query, setQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const searchInput = useRef<TextInputInstance>(null);
  const closeSearch = () => {
    setQuery("");
    setSearchOpen(false);
  };
  const [scope, setScope] = useState<KanbanScope>(savedScope);
  const [archived, setArchived] = useState(false);
  const searching = query.trim() !== "";
  useThreadListOnScreen(visible && !searching);
  const threads = useLaunchingThreads(
    useAtomValueWhileVisible(
      searching ? searchThreadShellsAtom : steadyNavigationThreadShellsAtom,
      visible,
    ),
  );
  const projects = useProjects();
  const { environments: workspaceEnvironments, state: catalog } = useWorkspaceState();
  const machines = useAtomValue(
    threadListEnvironmentsAtom,
    (state) => state.machineByEnvironmentId,
  );
  const environments = homeListFilterEnvironments(workspaceEnvironments, machines);
  const { options, setSelectedEnvironmentId, setSelectedProjectKey } = useHomeListOptions(
    new Set(environments.map((environment) => environment.environmentId)),
  );
  const projectScopes = buildHomeProjectScopes(
    {
      projects,
      environmentId: options.selectedEnvironmentId,
      projectGroupingMode: options.projectGroupingMode,
    },
    m,
  );
  const projectScope = resolveHomeProjectFilterScope(projectScopes, projects, options);
  const projectsByKey = new Map(
    projects.map((project) => [scopedProjectKey(project.environmentId, project.id), project]),
  );
  const projectOf = (card: KanbanCard) =>
    projectsByKey.get(scopedProjectKey(card.thread.environmentId, card.thread.projectId)) ?? null;
  const environmentLabels = new Map(
    environments.map((environment) => [environment.environmentId, environment.label]),
  );

  const now = useThreadListNow(threads);
  const nowMs = useNowMinuteMs(visible);
  const everyCard = buildKanbanCards(threads, now);
  const cards = filterKanbanCards(everyCard, {
    scope,
    query,
    environmentId: options.selectedEnvironmentId,
    projectKeys: projectScope
      ? new Set(projectScope.projects.map((project) => `${project.environmentId}:${project.id}`))
      : null,
    projectTitleOf: (card) => projectOf(card)?.title ?? "",
  });
  const running = cards.filter((card) => card.column === "running");
  const review = cards.filter((card) => card.column === "review");
  const done = cards.filter((card) => card.column === (archived ? "archived" : "done"));
  const tasks = usePendingNewTasks().filter(
    (task) =>
      (options.selectedEnvironmentId === null ||
        task.environmentId === options.selectedEnvironmentId) &&
      (projectScope === null ||
        projectScope === undefined ||
        projectScope.projects.some(
          (project) =>
            project.environmentId === task.environmentId && project.id === task.projectId,
        )) &&
      (!searching || task.title.toLowerCase().includes(query.trim().toLowerCase())),
  );
  const counts: Readonly<Record<BoardColumnId, number>> = {
    todo: tasks.length,
    running: running.length,
    review: review.length,
    done: done.length,
  };

  // Unfiltered, so a search or a project filter doesn't change Siri's answer.
  const reviewTotal = everyCard.filter((card) => card.column === "review").length;
  const runningTotal = everyCard.filter((card) => card.column === "running").length;
  const countsKnown = visible && !catalog.isLoadingConnections && !catalog.hasPendingShellSnapshot;
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- mirrors the counts into the app's defaults for App Intents
  useEffect(() => {
    if (countsKnown) publishKanbanCounts({ review: reviewTotal, running: runningTotal });
  }, [countsKnown, reviewTotal, runningTotal]);

  // ── Layout ────────────────────────────────────────────────────────────────────────────────
  const [selected, setSelected] = useState<KanbanThreadRef | null>(null);
  const selectedKey = refKey(selected);
  const column = useNativeColumnLayoutMetrics();
  const root = useNativeLayoutMetrics();
  const barInset = useBarInset();
  const untitled = root !== null && boardHidesTitle(root);
  const boardTop = untitled ? root.safeArea.top + UNTITLED_TOP_GAP : barInset;
  const top = boardTop + (searchOpen ? SEARCH_ROW_HEIGHT : 0);
  const hasConnectionStatus = useHasWorkspaceConnectionStatus();
  const keyboardOpen = useKeyboardState((keyboard) => keyboard.isVisible);
  const [measured, setMeasured] = useState({ width: 0, height: 0 });
  // The tabs' own clearance is only this large where they float over the page.
  const dockHeight = Math.max(0, bottomInset - 16);
  const docked = !keyboardOpen && dockHeight >= safeArea.bottom + 64;
  const place = (detailOpen: boolean) =>
    deriveBoardPlacement({
      width: measured.width,
      height: measured.height,
      top,
      folds: (column?.reservedRegions ?? []).filter((region) => region.kind === "division"),
      detailOpen,
      // The search field's keyboard is not the thread's.
      keyboardOpen: keyboardOpen && !searchOpen,
      dockHeight: docked ? dockHeight : 0,
    });
  const placement = place(selected !== null);
  // Read from the window, not this view: UIKit stops laying the board out while a thread covers it,
  // and unfolding has to be noticed then too.
  const roomForThread =
    root === null
      ? place(true).detail !== null
      : deriveBoardPlacement({
          width: root.width - root.safeArea.left - root.safeArea.right,
          height: root.height,
          // The same start as the board itself: a short window can fit one and not the other, and a
          // thread opened beside a board with no room for it would not show at all.
          top: Math.max(top, root.safeArea.top),
          folds: root.reservedRegions
            .filter((region) => region.kind === "division")
            .map((region) => ({ ...region, x: region.x - root.safeArea.left })),
          detailOpen: true,
          keyboardOpen: false,
          dockHeight: 0,
        }).detail !== null;

  // ── Opening threads ───────────────────────────────────────────────────────────────────────
  // Dispatched here rather than through the workspace's selectDetail, which switches to Chats:
  // a thread opened from the board goes over it, so Back returns to the board.
  const cover = (params: ReactNavigation.RootParamList["Thread"]) => {
    const detail: WorkspaceDetail = { name: "Thread", params };
    startOpeningDetail(detail);
    navigation.dispatch(selectWorkspaceDetail(detail));
  };
  const openThread = (ref: KanbanThreadRef) => {
    if (!roomForThread) {
      cover(ref);
      return;
    }
    startOpeningDetail({ name: "Thread", params: ref });
    setSelected(ref);
  };
  const { openPendingTask, confirmDeletePendingTask } = usePendingTaskListActions(cover);

  // Folding and unfolding keep the open thread: beside the board where there's room, over it
  // where there isn't.
  const hadRoom = useRef(roomForThread);
  const followFold = useEffectEvent(() => {
    if (!roomForThread) {
      if (selected === null) return;
      setSelected(null);
      cover(selected);
      return;
    }
    const state = rootStackState(navigation);
    const covering = state?.routes[state.index];
    if (state === undefined || covering?.name !== "Thread" || state.index !== 1) return;
    const params = covering.params as Partial<KanbanThreadRef> | undefined;
    // An unsent task has no thread to show beside the board yet.
    if (!params?.environmentId || !params.threadId) return;
    navigation.dispatch(StackActions.popToTop());
    setSelected({ environmentId: params.environmentId, threadId: params.threadId });
  });
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- the hinge moves outside React and the open thread has to move with it
  useEffect(() => {
    if (hadRoom.current === roomForThread) return;
    hadRoom.current = roomForThread;
    followFold();
  }, [roomForThread]);

  // ── Card actions ──────────────────────────────────────────────────────────────────────────
  const actions = useThreadListActions();
  const visitThread = useAtomCommand(threadEnvironment.visit, { reportFailure: false });
  const markViewed = (targets: ReadonlyArray<KanbanCard>) => {
    for (const card of targets.filter(canMarkViewed)) {
      void visitThread({
        environmentId: card.thread.environmentId,
        input: {
          threadId: card.thread.id,
          visitedAt: viewedAt(card),
        },
      });
    }
  };
  const handleAction = (card: KanbanCard, action: KanbanCardAction) => {
    const { thread } = card;
    switch (action) {
      case "open":
        openThread({ environmentId: thread.environmentId, threadId: thread.id });
        return;
      case "viewed":
        markViewed([card]);
        return;
      case "unread":
        void actions.markThreadsUnread([thread]);
        return;
      case "archive":
        void actions.settleThread(thread);
        return;
      case "restore":
        void actions.unsettleThread(thread);
        return;
      case "pin":
        void actions.pinThread(thread);
        return;
      case "unpin":
        void actions.unpinThread(thread);
        return;
      case "rename":
        actions.renameThread(thread);
        return;
    }
  };

  const next = nextReviewCard(review, selectedKey);
  const goToNext = () => {
    const current = review.find((card) => card.key === selectedKey);
    if (current) markViewed([current]);
    if (next) openThread({ environmentId: next.thread.environmentId, threadId: next.thread.id });
    else setSelected(null);
  };

  // ── Rendering ─────────────────────────────────────────────────────────────────────────────
  const [chosenColumn, setChosenColumn] = useAtom(kanbanColumnAtom);
  const shownColumn: BoardColumnId =
    chosenColumn ?? (review.length > 0 ? "review" : running.length > 0 ? "running" : "todo");
  const markable = review.filter(canMarkViewed);
  const columnAction = (id: BoardColumnId): KanbanColumnAction | null => {
    if (id === "todo") {
      return { label: tk(lang, "新任务", "New task"), icon: "plus", onPress: startNewTask };
    }
    if (id === "review" && markable.length > 0) {
      return {
        label: tk(lang, "全部标为已查看", "Mark all viewed"),
        icon: "checkmark",
        onPress: () => markViewed(markable),
      };
    }
    if (id === "done") {
      return {
        label: archived
          ? tk(lang, "显示已查看", "Show viewed")
          : tk(lang, "显示已归档", "Show archived"),
        icon: "archivebox",
        onPress: () => setArchived(!archived),
      };
    }
    return null;
  };

  const renderColumn = (id: BoardColumnId, rect: Rect, header: boolean) => {
    // Only what reaches the bottom of the window scrolls under the tab bar.
    const reachesBottom = rect.y + rect.height >= measured.height - 1;
    const shared = {
      id,
      lang,
      archived,
      header,
      searching,
      action: columnAction(id),
      cardsPerRow: rect.width >= WIDE_LIST ? (2 as const) : (1 as const),
      bottomInset: reachesBottom ? Math.max(bottomInset, safeArea.bottom + 16) : 12,
    };
    if (id === "todo") {
      return (
        <KanbanColumnView
          {...shared}
          items={tasks}
          renderItem={(task) => (
            <KanbanTodoCard
              task={task}
              lang={lang}
              nowMs={nowMs}
              projectTitle={
                task.projectTitle ??
                projectsByKey.get(scopedProjectKey(task.environmentId, task.projectId))?.title ??
                tk(lang, "未分类", "No project")
              }
              onOpen={() => openPendingTask(task)}
              onDelete={() => confirmDeletePendingTask(task)}
            />
          )}
        />
      );
    }
    return (
      <KanbanColumnView
        {...shared}
        items={id === "running" ? running : id === "review" ? review : done}
        renderItem={(card) => (
          <KanbanCardView
            card={card}
            lang={lang}
            nowMs={nowMs}
            project={projectOf(card)}
            environmentLabel={
              environments.length > 1
                ? (environmentLabels.get(card.thread.environmentId) ?? null)
                : null
            }
            selected={card.key === selectedKey}
            onAction={handleAction}
          />
        )}
      />
    );
  };

  const scopeItem = (value: KanbanScope, title: string): AppBarMenuItem => ({
    id: `scope:${value}`,
    title,
    selected: scope === value,
    onPress: () => {
      setScope(value);
      Settings.set({ [SCOPE_KEY]: value });
    },
  });
  const filtered =
    scope !== "all" || options.selectedEnvironmentId !== null || projectScope != null;
  const menu = {
    title: tk(lang, "筛选看板", "Filter board"),
    icon: filtered
      ? ("line.3.horizontal.decrease.circle.fill" as const)
      : ("line.3.horizontal.decrease" as const),
    items: [
      {
        id: "scope",
        title: tk(lang, "来源", "Started by"),
        items: [
          scopeItem("all", tk(lang, "全部", "Everyone")),
          scopeItem("human", tk(lang, "我", "Me")),
          scopeItem("agent", tk(lang, "智能体", "Agents")),
        ],
      },
      ...buildHomeListFilterMenuItems(
        {
          environments,
          projects: projectScopes
            .filter((group) => !group.archived)
            .map((group) => ({ key: group.key, label: group.title })),
          selectedEnvironmentId: options.selectedEnvironmentId,
          selectedProjectKey: projectScope?.key ?? null,
          onEnvironmentChange: setSelectedEnvironmentId,
          onProjectChange: setSelectedProjectKey,
        },
        m,
      ),
    ],
  };

  const single = placement.board.kind === "single" ? placement.board.rect : null;
  const singleAction = single ? columnAction(shownColumn) : null;
  return (
    <View
      collapsable={false}
      className="flex-1 bg-screen"
      onLayout={({ nativeEvent: { layout } }) =>
        setMeasured((current) =>
          current.width === layout.width && current.height === layout.height
            ? current
            : { width: layout.width, height: layout.height },
        )
      }
    >
      <AppBar
        title={untitled ? "" : tk(lang, "看板", "Board")}
        menus={[menu]}
        // Not the bar's own search: on the Duo that sits at the foot of the side bar, under the tabs.
        // As an action it shares one menu with the filter there, which a Live Activity leaves room for.
        actions={[
          {
            icon: "magnifyingglass",
            accessibilityLabel: tk(lang, "搜索看板", "Search board"),
            onPress: () => (searchOpen ? closeSearch() : setSearchOpen(true)),
          },
        ]}
        trailing={props.headerTrailing}
        hideBottomBorder
      />
      {untitled ? <QuietNavigationBar /> : null}
      {measured.width === 0 ? null : !catalog.hasConnections && !catalog.isLoadingConnections ? (
        <View className="flex-1 justify-center">
          <EmptyState
            variant="plain"
            title={tk(lang, "连接一台电脑", "Connect a computer")}
            detail={tk(
              lang,
              "看板显示你电脑上 T3 Code 里的线程。",
              "The board shows the threads in T3 Code on your computers.",
            )}
            actionLabel={tk(lang, "添加环境", "Add environment")}
            onAction={() => navigation.navigate("ConnectionsNew")}
          />
        </View>
      ) : (
        <>
          {searchOpen ? (
            <Placed rect={{ x: 0, y: boardTop, width: measured.width, height: SEARCH_ROW_HEIGHT }}>
              <View
                className="flex-1 flex-row items-center gap-1 self-center px-4"
                style={{ width: Math.min(measured.width, 560) }}
              >
                <SearchField
                  inputRef={searchInput}
                  value={query}
                  onChangeText={setQuery}
                  onClear={() => setQuery("")}
                  placeholder={gt({ context: "search field placeholder" })`Search`}
                  accessibilityLabel={tk(lang, "搜索看板", "Search board")}
                  clearAccessibilityLabel={tk(lang, "清除搜索", "Clear search")}
                />
                <View className="self-center">
                  <Button tone="text" size="compact" label={gt`Cancel`} onPress={closeSearch} />
                </View>
              </View>
            </Placed>
          ) : null}
          <NativeScrollEdgeEffectsContext value={untitled ? NO_TOP_BLUR : undefined}>
            {placement.board.kind === "columns"
              ? placement.board.columns.map(({ id, rect }) => (
                  <Placed key={id} rect={rect}>
                    {renderColumn(id, rect, true)}
                  </Placed>
                ))
              : null}
            {single ? (
              <Placed rect={single}>
                <View className="flex-1 px-4">
                  <SegmentedControl
                    className="pb-3 pt-1"
                    role="tab"
                    options={SWITCHER_ORDER.map((id) => ({
                      value: id,
                      label:
                        counts[id] > 0 &&
                        (id === "review" || (id !== "done" && single.width >= 340))
                          ? `${switcherLabel(id, lang)} ${counts[id]}`
                          : switcherLabel(id, lang),
                      accessibilityLabel: `${columnTitle(id, lang, archived)}, ${counts[id]}`,
                    }))}
                    selected={shownColumn}
                    onSelect={setChosenColumn}
                  />
                  {singleAction && shownColumn !== "todo" ? (
                    <View className="flex-row justify-end pb-2">
                      <Button
                        size="compact"
                        tone="text"
                        label={singleAction.label}
                        icon={singleAction.icon}
                        onPress={singleAction.onPress}
                      />
                    </View>
                  ) : null}
                  <View className="flex-1">{renderColumn(shownColumn, single, false)}</View>
                  {selected && next && !keyboardOpen ? (
                    <View className="pt-2" style={{ paddingBottom: Math.max(bottomInset, 12) }}>
                      <Button
                        fullWidth
                        tone="primary"
                        icon="checkmark"
                        label={tk(
                          lang,
                          `下一个（剩 ${review.length}）`,
                          `Next to review (${review.length})`,
                        )}
                        onPress={goToNext}
                      />
                    </View>
                  ) : null}
                </View>
              </Placed>
            ) : null}
          </NativeScrollEdgeEffectsContext>
          {selected && placement.detail ? (
            <Placed rect={placement.detail}>
              <KanbanThreadPane
                thread={selected}
                onOpen={openThread}
                onClose={() => setSelected(null)}
              />
            </Placed>
          ) : null}
        </>
      )}
      {untitled && hasConnectionStatus ? (
        // The title shows this elsewhere. Over the board, so columns don't jump on each reconnect,
        // but never over an open thread's composer or the Next to review button.
        <View
          pointerEvents="box-none"
          className="absolute items-center justify-end px-4"
          style={{
            left: 0,
            top: 0,
            width: placement.detail && single ? single.width : measured.width,
            height:
              (placement.detail && single ? single.y + single.height : measured.height) -
              Math.max(safeArea.bottom, 12) -
              (selected && next ? NEXT_BUTTON_ROOM : 0),
          }}
        >
          <View className="max-w-full rounded-full border border-border bg-card px-4 py-2">
            <WorkspaceConnectionTitle
              brand={null}
              onPress={() => openSettings(navigation, "SettingsEnvironments")}
            />
          </View>
        </View>
      ) : null}
    </View>
  );
}

function switcherLabel(id: BoardColumnId, lang: "zh" | "en"): string {
  return id === "review" ? tk(lang, "待确认", "Review") : columnTitle(id, lang, false);
}
