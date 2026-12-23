import type { EnvironmentThreadShell } from "@t3tools/client-runtime/state/shell";
import { describe, expect, it } from "vite-plus/test";

import {
  buildKanbanCards,
  canMarkViewed,
  filterKanbanCards,
  formatElapsed,
  nextReviewCard,
  snippetLine,
} from "./kanban-model";

const NOW = "2026-12-22T10:00:00.000Z";
const ago = (minutes: number) => new Date(Date.parse(NOW) - minutes * 60_000).toISOString();

function thread(id: string, patch: object = {}): EnvironmentThreadShell {
  return {
    id,
    environmentId: "env",
    projectId: "project",
    title: id,
    branch: null,
    workflowRun: null,
    source: { createdBy: "user" },
    latestRun: null,
    runtime: null,
    interactionMode: "default",
    hasPendingApprovals: false,
    hasPendingUserInput: false,
    hasActionableProposedPlan: false,
    settledOverride: null,
    snoozedUntil: null,
    archivedAt: null,
    pinnedAt: null,
    pullRequests: [],
    lastVisitedAt: null,
    latestUserMessageAt: null,
    createdAt: ago(60),
    updatedAt: ago(60),
    ...patch,
  } as unknown as EnvironmentThreadShell;
}

const run = (status: string, minutes: number) => ({
  runId: "run",
  status,
  requestedAt: ago(minutes + 5),
  startedAt: ago(minutes + 5),
  completedAt: status === "running" ? null : ago(minutes),
});
const running = {
  latestRun: run("running", 1),
  runtime: { status: "running", activeRunId: "run", activityStartedAt: ago(6), lastError: null },
};

const only = (patch: object) => buildKanbanCards([thread("one", patch)], NOW)[0]!;

describe("buildKanbanCards", () => {
  it("places a thread by what it needs from you", () => {
    expect(only(running)).toMatchObject({ column: "running", status: "working" });
    expect(only({ ...running, hasPendingApprovals: true })).toMatchObject({
      column: "review",
      status: "approval",
    });
    expect(only({ latestRun: run("completed", 3) })).toMatchObject({
      column: "review",
      status: "finished",
    });
    expect(only({ latestRun: run("completed", 3), lastVisitedAt: ago(1) }).column).toBe("done");
    expect(only({ latestRun: run("completed", 3), lastVisitedAt: ago(9) }).column).toBe("review");
  });

  it("lets a failure leave the review column once it has been opened", () => {
    const failed = { latestRun: run("failed", 3), runtime: { status: "failed", lastError: "x" } };
    expect(only({ ...failed, lastVisitedAt: ago(9) }).status).toBe("failed");
    expect(only({ ...failed, lastVisitedAt: ago(1) }).column).toBe("done");
  });

  it("does not ask you to review a run you stopped, or one from a host that tracks no visits", () => {
    expect(only({ latestRun: run("interrupted", 3) }).column).toBe("done");
    expect(only({ latestRun: run("completed", 3), lastVisitedAt: undefined }).column).toBe("done");
  });

  it("keeps a week of archived threads", () => {
    const settled = { settledOverride: "settled" };
    expect(only(settled).column).toBe("archived");
    const old = { ...settled, createdAt: ago(20_000), updatedAt: ago(20_000) };
    expect(buildKanbanCards([thread("old", old)], NOW)).toEqual([]);
  });

  it("sorts pinned first, then newest", () => {
    const cards = buildKanbanCards(
      [
        thread("old", { updatedAt: ago(50) }),
        thread("new", { updatedAt: ago(5) }),
        thread("pinned", { pinnedAt: ago(1), updatedAt: ago(55) }),
      ],
      NOW,
    );
    expect(cards.map((card) => card.thread.id)).toEqual(["pinned", "new", "old"]);
  });
});

describe("triage", () => {
  const cards = buildKanbanCards(
    ["a", "b", "c"].map((id, index) =>
      thread(id, { latestRun: run("completed", index + 1), updatedAt: ago(index + 1) }),
    ),
    NOW,
  );

  it("walks the queue, wraps, and stops at the last card", () => {
    expect(nextReviewCard(cards, null)?.thread.id).toBe("a");
    expect(nextReviewCard(cards, cards[0]!.key)?.thread.id).toBe("b");
    expect(nextReviewCard(cards, cards[2]!.key)?.thread.id).toBe("a");
    expect(nextReviewCard(cards, "already-viewed")?.thread.id).toBe("a");
    expect(nextReviewCard(cards.slice(0, 1), cards[0]!.key)).toBeNull();
    expect(nextReviewCard([], "gone")).toBeNull();
  });

  it("never marks a question as viewed", () => {
    expect(canMarkViewed(only({ hasPendingUserInput: true }))).toBe(false);
    expect(canMarkViewed(cards[0]!)).toBe(true);
  });
});

describe("filterKanbanCards", () => {
  it("separates threads agents started from yours", () => {
    const cards = buildKanbanCards(
      [
        thread("mine"),
        thread("thread:project:mine-too", { source: { createdBy: "user" } }),
        thread("theirs", { source: { createdBy: "agent" } }),
      ],
      NOW,
    );
    const ids = (scope: "human" | "agent" | "all") =>
      filterKanbanCards(cards, {
        scope,
        query: "",
        environmentId: null,
        projectKeys: null,
        projectTitleOf: () => "",
      })
        .map((card) => card.thread.id)
        .sort();
    expect(ids("human")).toEqual(["mine", "thread:project:mine-too"]);
    expect(ids("agent")).toEqual(["theirs"]);
    expect(ids("all")).toEqual(["mine", "theirs", "thread:project:mine-too"]);
  });
});

describe("text", () => {
  it("takes the first line that says something", () => {
    expect(snippetLine("\n---\n## **Fixed** the [login](https://x.dev) `bug`\nmore")).toBe(
      "Fixed the login bug",
    );
    expect(snippetLine("  \n")).toBeNull();
  });
  it("formats elapsed time", () => {
    expect(formatElapsed(65_000)).toBe("1:05");
    expect(formatElapsed(3_900_000)).toBe("1h 5m");
  });
});
