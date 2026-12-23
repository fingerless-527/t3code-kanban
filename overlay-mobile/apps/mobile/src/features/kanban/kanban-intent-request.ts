import type { BoardColumnId } from "./kanban-layout";

const COLUMNS: ReadonlySet<string> = new Set<BoardColumnId>(["todo", "running", "review", "done"]);

export type KanbanIntentRequest =
  | { readonly kind: "board"; readonly column: BoardColumnId }
  | { readonly kind: "new" };

/** Only the destinations the app's own intents name; anything else in that key is ignored. */
export function parseKanbanIntentRequest(value: unknown): KanbanIntentRequest | null {
  if (typeof value !== "string") return null;
  const [destination = ""] = value.split("#");
  if (destination === "new") return { kind: "new" };
  const [place, column = ""] = destination.split("/");
  return place === "board" && COLUMNS.has(column)
    ? { kind: "board", column: column as BoardColumnId }
    : null;
}
