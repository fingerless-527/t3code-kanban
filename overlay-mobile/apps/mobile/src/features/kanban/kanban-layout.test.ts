import { describe, expect, it } from "vite-plus/test";

import {
  boardHidesTitle,
  deriveBoardPlacement,
  type BoardLayoutInput,
  type Rect,
} from "./kanban-layout";

// iPhone Duo in points: 466 x 678 closed, 669 x 951 open.
const DUO_UPRIGHT = { width: 669, height: 951, top: 110 };
const DUO_SIDEWAYS = { width: 890, height: 669, top: 80 };
const BOOK_FOLD: Rect = { x: 425, y: 0, width: 40, height: 669 };
const LAPTOP_FOLD: Rect = { x: 0, y: 455, width: 669, height: 40 };

const place = (input: Partial<BoardLayoutInput> & typeof DUO_UPRIGHT) =>
  deriveBoardPlacement({
    folds: [],
    detailOpen: false,
    keyboardOpen: false,
    dockHeight: 0,
    ...input,
  });

function rects(placement: ReturnType<typeof deriveBoardPlacement>): Rect[] {
  const board =
    placement.board.kind === "single"
      ? [placement.board.rect]
      : placement.board.columns.map((column) => column.rect);
  return placement.detail ? [...board, placement.detail] : board;
}

const overlaps = (a: Rect, b: Rect) =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

describe("deriveBoardPlacement", () => {
  it("shows one column on a closed Duo and on a phone, and never a thread beside it", () => {
    for (const size of [
      { width: 466, height: 678, top: 100 },
      { width: 402, height: 874, top: 110 },
      { width: 874, height: 402, top: 60, detailOpen: true },
    ]) {
      expect(place({ ...size, detailOpen: true }).detail).toBeNull();
    }
    expect(place({ width: 466, height: 678, top: 100 }).board.kind).toBe("single");
  });

  it("shows all four columns on an open Duo, whichever way up", () => {
    for (const size of [DUO_UPRIGHT, DUO_SIDEWAYS]) {
      const { board } = place(size);
      expect(board.kind === "columns" && board.columns.map((column) => column.id).sort()).toEqual([
        "done",
        "review",
        "running",
        "todo",
      ]);
    }
  });

  it("puts a thread beside the board on an open Duo", () => {
    for (const size of [DUO_UPRIGHT, DUO_SIDEWAYS]) {
      const placement = place({ ...size, detailOpen: true });
      expect(placement.board.kind).toBe("single");
      expect(placement.detail?.width).toBeGreaterThanOrEqual(320);
    }
  });

  it("splits a book at the fold", () => {
    const board = place({ ...DUO_SIDEWAYS, folds: [BOOK_FOLD] });
    expect(board.pose).toBe("book");
    const thread = place({ ...DUO_SIDEWAYS, folds: [BOOK_FOLD], detailOpen: true });
    expect(thread.detail?.x).toBe(BOOK_FOLD.x + BOOK_FOLD.width);
  });

  it("keeps what is happening on the upright half of a laptop pose", () => {
    const placement = place({ ...DUO_UPRIGHT, folds: [LAPTOP_FOLD] });
    expect(placement.pose).toBe("laptop");
    if (placement.board.kind !== "columns") throw new Error("expected columns");
    const upper = placement.board.columns.filter((column) => column.rect.y < LAPTOP_FOLD.y);
    expect(upper.map((column) => column.id)).toEqual(["running", "review"]);
  });

  it("never puts anything on the fold or outside the window", () => {
    for (const detailOpen of [false, true]) {
      for (const [size, fold] of [
        [DUO_SIDEWAYS, BOOK_FOLD],
        [DUO_UPRIGHT, LAPTOP_FOLD],
      ] as const) {
        const placed = rects(place({ ...size, folds: [fold], detailOpen }));
        for (const [index, rect] of placed.entries()) {
          expect(overlaps(rect, fold)).toBe(false);
          expect(rect.x).toBeGreaterThanOrEqual(0);
          expect(rect.y).toBeGreaterThanOrEqual(size.top);
          expect(rect.x + rect.width).toBeLessThanOrEqual(size.width);
          expect(rect.y + rect.height).toBeLessThanOrEqual(size.height);
          for (const other of placed.slice(index + 1)) expect(overlaps(rect, other)).toBe(false);
        }
      }
    }
  });

  it("gives a laptop-pose thread the whole window while the keyboard covers its half", () => {
    const placement = place({
      ...DUO_UPRIGHT,
      folds: [LAPTOP_FOLD],
      detailOpen: true,
      keyboardOpen: true,
    });
    expect(placement.detail).toEqual({ x: 0, y: 110, width: 669, height: 841 });
  });

  it("stacks a book's columns where a half is too narrow for two", () => {
    // Split View gives the app part of the screen, so a half can be this narrow.
    const { board } = place({ ...DUO_SIDEWAYS, width: 800, folds: [{ ...BOOK_FOLD, x: 380 }] });
    if (board.kind !== "columns") throw new Error("expected columns");
    expect(board.columns.every((column) => column.rect.width >= 188)).toBe(true);
    expect(new Set(board.columns.map((column) => column.rect.x)).size).toBe(2);
  });

  it("keeps a laptop-pose thread's composer clear of the floating tabs", () => {
    const laptop = { ...DUO_UPRIGHT, folds: [LAPTOP_FOLD], detailOpen: true };
    const bottom = (rect: Rect | null) => (rect ? rect.y + rect.height : 0);
    expect(bottom(place({ ...laptop, dockHeight: 84 }).detail)).toBe(951 - 84);
    // Beside the board the thread starts right of them.
    const beside = place({ ...DUO_UPRIGHT, detailOpen: true, dockHeight: 84 });
    expect(bottom(beside.detail)).toBe(951);
  });

  it("ignores a fold that would leave a sliver", () => {
    const edge = { x: 100, y: 0, width: 40, height: 669 };
    expect(place({ ...DUO_SIDEWAYS, folds: [edge] }).pose).toBe("flat");
  });
});

describe("boardHidesTitle", () => {
  it("drops the title only where a side bar holds the buttons", () => {
    expect(boardHidesTitle({ verticalBarEdge: "right" })).toBe(true);
    expect(boardHidesTitle({ verticalBarEdge: "none" })).toBe(false);
    expect(boardHidesTitle(null)).toBe(false);
  });
});
