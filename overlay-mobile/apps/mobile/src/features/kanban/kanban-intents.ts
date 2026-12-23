import { Atom } from "effect/reactivity";
import { useEffect, useEffectEvent } from "react";
import { Platform, Settings } from "react-native";

import { appAtomRegistry } from "../../state/atom-registry";
import { useAdaptiveWorkspaceLayout } from "../layout/adaptive-workspace-context";
import { useSelectWorkspaceTab } from "../layout/workspace/useSelectWorkspaceTab";
import { parseKanbanIntentRequest } from "./kanban-intent-request";
import type { BoardColumnId } from "./kanban-layout";

// The JavaScript half of `kanban/KanbanAppIntents.swift`; the keys must match.
const REQUEST_KEY = "KanbanIntentRequest";

/** The column a one-column board shows, or null until something picks one. */
export const kanbanColumnAtom = Atom.make<BoardColumnId | null>(null).pipe(
  Atom.keepAlive,
  Atom.withLabel("mobile:kanban:column"),
);

/** Runs what Siri or Shortcuts asked for, including a request that launched the app. */
export function KanbanIntentHandler() {
  const selectTab = useSelectWorkspaceTab();
  const { startNewTask } = useAdaptiveWorkspaceLayout();
  const take = useEffectEvent(() => {
    const request = parseKanbanIntentRequest(Settings.get(REQUEST_KEY));
    if (request === null) return;
    Settings.set({ [REQUEST_KEY]: "" });
    selectTab("board");
    if (request.kind === "new") startNewTask();
    else appAtomRegistry.set(kanbanColumnAtom, request.column);
  });
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- App Intents write to the app's defaults, outside React
  useEffect(() => {
    if (Platform.OS !== "ios") return;
    take();
    const watch = Settings.watchKeys(REQUEST_KEY, () => take());
    return () => Settings.clearWatch(watch);
  }, []);
  return null;
}

/** What "Count Threads to Review" answers with while the app is closed. */
export function publishKanbanCounts(counts: { readonly review: number; readonly running: number }) {
  if (Platform.OS !== "ios") return;
  Settings.set({
    KanbanReviewCount: counts.review,
    KanbanRunningCount: counts.running,
    KanbanCountedAt: Date.now(),
  });
}
