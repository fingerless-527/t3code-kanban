import { isThreadWorking } from "@t3tools/client-runtime/state/thread-inbox";
import {
  effectiveSnoozed,
  hasUnseenRunFailure,
} from "@t3tools/client-runtime/state/thread-settled";
import { hasUnseenCompletion } from "@t3tools/client-runtime/state/thread-status";
import type { EnvironmentThreadShell } from "@t3tools/client-runtime/state/shell";

import { scopedThreadKey } from "../../lib/scopedEntities";
import type { BoardColumnId } from "./kanban-layout";

/** The same columns as the web board: `confirm` there is `review` here, `viewed` is `done`. */
export type KanbanCardColumn = Exclude<BoardColumnId, "todo"> | "archived";

export type KanbanCardStatus =
  | "approval"
  | "question"
  | "plan"
  | "failed"
  | "limited"
  | "working"
  | "finished"
  | "none";

export interface KanbanCard {
  readonly key: string;
  readonly thread: EnvironmentThreadShell;
  readonly column: KanbanCardColumn;
  readonly status: KanbanCardStatus;
  readonly updatedMs: number;
  readonly workingSince: string | null;
  readonly openPullRequests: number;
  readonly startedByAgent: boolean;
}

export type KanbanScope = "human" | "all" | "agent";

const ARCHIVE_WINDOW_MS = 7 * 24 * 3_600_000;

export function threadStartedByAgent(
  thread: Pick<EnvironmentThreadShell, "id" | "workflowRun" | "source">,
): boolean {
  // Not `thread:project:`, which the web board also counts: people's own threads can have those IDs.
  return (
    String(thread.id).startsWith("thread:subagent:") ||
    thread.workflowRun !== null ||
    thread.source?.createdBy === "agent"
  );
}

function latestActivityMs(thread: EnvironmentThreadShell): number {
  return Math.max(
    0,
    ...[
      thread.latestRun?.completedAt,
      thread.latestRun?.startedAt,
      thread.latestRun?.requestedAt,
      thread.latestUserMessageAt,
      thread.updatedAt,
      thread.createdAt,
    ].flatMap((value) => {
      const parsed = value ? Date.parse(value) : Number.NaN;
      return Number.isFinite(parsed) ? [parsed] : [];
    }),
  );
}

/** A finished run nobody has opened. `null` is never opened; `undefined` is a host that can't say. */
function finishedUnseen(thread: EnvironmentThreadShell): boolean {
  if (hasUnseenCompletion(thread)) return true;
  return thread.lastVisitedAt === null && thread.latestRun?.status === "completed";
}

function cardStatus(thread: EnvironmentThreadShell): KanbanCardStatus {
  if (thread.hasPendingApprovals || thread.pendingSubagentRequest === "approval") return "approval";
  if (
    thread.hasPendingUserInput ||
    thread.pendingSubagentRequest != null ||
    (thread.pendingGuestMessageCount ?? 0) > 0
  ) {
    return "question";
  }
  if (isThreadWorking(thread)) return "working";
  if (thread.hasActionableProposedPlan) return "plan";
  if (thread.runtime?.status === "failed" || thread.latestRun?.status === "failed") {
    // A failure that has been opened is no longer news, or the column could never be emptied.
    if (thread.latestRun?.status !== "failed" || hasUnseenRunFailure(thread)) {
      return thread.runtime?.lastErrorClass === "usage_limit" ? "limited" : "failed";
    }
    return "none";
  }
  return finishedUnseen(thread) ? "finished" : "none";
}

export function buildKanbanCards(
  threads: ReadonlyArray<EnvironmentThreadShell>,
  now: string,
): ReadonlyArray<KanbanCard> {
  const nowMs = Date.parse(now);
  return threads
    .flatMap((thread): KanbanCard[] => {
      if (thread.archivedAt !== null) return [];
      const updatedMs = latestActivityMs(thread) || nowMs;
      const archived = thread.settledOverride === "settled" || effectiveSnoozed(thread, { now });
      if (archived && nowMs - updatedMs > ARCHIVE_WINDOW_MS) return [];
      const status = cardStatus(thread);
      return [
        {
          key: scopedThreadKey(thread.environmentId, thread.id),
          thread,
          column: archived
            ? "archived"
            : status === "working"
              ? "running"
              : status === "none"
                ? "done"
                : "review",
          status,
          updatedMs,
          workingSince:
            status === "working"
              ? (thread.runtime?.activityStartedAt ??
                thread.latestRun?.startedAt ??
                thread.latestRun?.requestedAt ??
                null)
              : null,
          openPullRequests: thread.pullRequests.filter((pr) => pr.snapshot?.state === "open")
            .length,
          startedByAgent: threadStartedByAgent(thread),
        },
      ];
    })
    .sort(
      (a, b) =>
        Number(b.thread.pinnedAt !== null) - Number(a.thread.pinnedAt !== null) ||
        b.updatedMs - a.updatedMs ||
        a.key.localeCompare(b.key),
    );
}

export function filterKanbanCards(
  cards: ReadonlyArray<KanbanCard>,
  filter: {
    readonly scope: KanbanScope;
    readonly query: string;
    readonly environmentId: string | null;
    /** `environmentId:projectId` of every project in the chosen group, or null for all. */
    readonly projectKeys: ReadonlySet<string> | null;
    readonly projectTitleOf: (card: KanbanCard) => string;
  },
): ReadonlyArray<KanbanCard> {
  const query = filter.query.trim().toLowerCase();
  return cards.filter((card) => {
    const { thread } = card;
    if (filter.scope === "human" && card.startedByAgent) return false;
    if (filter.scope === "agent" && !card.startedByAgent) return false;
    if (filter.environmentId !== null && thread.environmentId !== filter.environmentId) {
      return false;
    }
    if (
      filter.projectKeys !== null &&
      !filter.projectKeys.has(`${thread.environmentId}:${thread.projectId}`)
    ) {
      return false;
    }
    if (query === "") return true;
    return [
      thread.title,
      filter.projectTitleOf(card),
      thread.branch ?? "",
      ...thread.pullRequests.map((pr) => `#${pr.number}`),
    ]
      .join(" ")
      .toLowerCase()
      .includes(query);
  });
}

/** Marking viewed can't answer a question, so those cards stay until someone does. */
export function canMarkViewed(card: KanbanCard): boolean {
  return card.column === "review" && ["finished", "failed", "limited"].includes(card.status);
}

/**
 * The next card to triage after `currentKey`: the one below it, wrapping to the top. Opening a
 * card marks it viewed, so the current one has often left the column already.
 */
export function nextReviewCard(
  review: ReadonlyArray<KanbanCard>,
  currentKey: string | null,
): KanbanCard | null {
  const index = review.findIndex((card) => card.key === currentKey);
  const next = index < 0 ? review[0] : review[(index + 1) % review.length];
  return next === undefined || next.key === currentKey ? null : next;
}

/** The first line of a message that says something, without Markdown marks. */
export function snippetLine(raw: string | null | undefined): string | null {
  const line = (raw ?? "")
    .split(/\r?\n/)
    .map((part) =>
      part
        .replace(/^[\s>#*-]+/, "")
        .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
        .replace(/[`*_~]+/g, "")
        .trim(),
    )
    .find((part) => part.length > 0);
  if (!line) return null;
  const compact = line.replace(/\s+/g, " ");
  return compact.length > 140 ? `${compact.slice(0, 140)}…` : compact;
}

export function formatElapsed(ms: number): string {
  const seconds = Math.max(0, Math.floor(ms / 1000));
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}:${String(seconds % 60).padStart(2, "0")}`;
  return `${Math.floor(minutes / 60)}h ${minutes % 60}m`;
}

export const SLOW_RUN_MS = 10 * 60_000;
