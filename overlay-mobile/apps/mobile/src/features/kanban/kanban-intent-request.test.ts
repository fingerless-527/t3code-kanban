import { describe, expect, it } from "vite-plus/test";

import { parseKanbanIntentRequest } from "./kanban-intent-request";

describe("parseKanbanIntentRequest", () => {
  it("accepts only the app's own destinations", () => {
    expect(parseKanbanIntentRequest("new#1")).toEqual({ kind: "new" });
    expect(parseKanbanIntentRequest("board/review#2")).toEqual({ kind: "board", column: "review" });
    for (const value of ["", undefined, "board", "board/nope#1", "threads/a/b", "https://x.dev"]) {
      expect(parseKanbanIntentRequest(value)).toBeNull();
    }
  });
});
