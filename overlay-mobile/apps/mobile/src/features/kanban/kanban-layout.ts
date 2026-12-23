/**
 * Where the board's columns and an open thread go in each window and Duo pose. Geometry only, so
 * every pose is testable without a device; docs/ios.md in the kanban repository has the table.
 */
export type BoardColumnId = "todo" | "running" | "review" | "done";

export interface Rect {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

export interface BoardColumnPlacement {
  readonly id: BoardColumnId;
  readonly rect: Rect;
}

export interface BoardPlacement {
  readonly pose: "flat" | "book" | "laptop";
  readonly board:
    | { readonly kind: "single"; readonly rect: Rect }
    | { readonly kind: "columns"; readonly columns: ReadonlyArray<BoardColumnPlacement> };
  /** Null when a thread was asked for but there is no room beside the board. */
  readonly detail: Rect | null;
}

export interface BoardLayoutInput {
  readonly width: number;
  readonly height: number;
  /** Where content starts, below the bar. */
  readonly top: number;
  /** The fold, when the screen is part-folded, in the same coordinates. */
  readonly folds: ReadonlyArray<Rect>;
  readonly detailOpen: boolean;
  /** The keyboard covers the lower half of a laptop pose, so a thread there needs all the room. */
  readonly keyboardOpen: boolean;
  /** Height of a tab bar floating over the bottom left, 0 where tabs sit elsewhere. */
  readonly dockHeight: number;
}

/**
 * The Duo's side bar holds the board's buttons, so a title would have the strip above the board to
 * itself. Elsewhere the buttons are in that strip and it stays.
 */
export function boardHidesTitle(
  metrics: { readonly verticalBarEdge: "none" | "left" | "right" } | null,
): boolean {
  return metrics !== null && metrics.verticalBarEdge !== "none";
}

export const BOARD_MARGIN = 16;
export const BOARD_GAP = 12;
const MIN_COLUMN_WIDTH = 188;
/** Two rows need room for a header and at least two cards each. */
const MIN_GRID_HEIGHT = 560;
const MIN_PANE_WIDTH = 280;
const MIN_PANE_HEIGHT = 220;
/** The narrowest window that holds a list beside a readable thread, or two columns side by side. */
export const MIN_SPLIT_WIDTH = 600;

const ALL: ReadonlyArray<BoardColumnId> = ["todo", "running", "review", "done"];

function row(ids: ReadonlyArray<BoardColumnId>, area: Rect): ReadonlyArray<BoardColumnPlacement> {
  const width = (area.width - BOARD_MARGIN * 2 - BOARD_GAP * (ids.length - 1)) / ids.length;
  return ids.map((id, index) => ({
    id,
    rect: {
      x: area.x + BOARD_MARGIN + index * (width + BOARD_GAP),
      y: area.y,
      width,
      height: area.height,
    },
  }));
}

/** One above the other, for a half too narrow for two columns. */
function stack(ids: ReadonlyArray<BoardColumnId>, area: Rect): ReadonlyArray<BoardColumnPlacement> {
  const height = (area.height - BOARD_GAP * (ids.length - 1)) / ids.length;
  return ids.flatMap((id, index) =>
    row([id], { ...area, y: area.y + index * (height + BOARD_GAP), height }),
  );
}

function fits(count: number, width: number): boolean {
  return width >= BOARD_MARGIN * 2 + BOARD_GAP * (count - 1) + MIN_COLUMN_WIDTH * count;
}

type Halves = { readonly pose: "book" | "laptop"; readonly first: Rect; readonly second: Rect };

function halvesAround(fold: Rect, area: Rect): Halves | null {
  const bottom = area.y + area.height;
  if (fold.height >= fold.width) {
    const first = { ...area, width: fold.x - area.x };
    const x = fold.x + fold.width;
    const second = { ...area, x, width: area.x + area.width - x };
    return first.width >= MIN_PANE_WIDTH && second.width >= MIN_PANE_WIDTH
      ? { pose: "book", first, second }
      : null;
  }
  const first = { ...area, height: fold.y - area.y };
  const y = fold.y + fold.height;
  const second = { ...area, y, height: bottom - y };
  return first.height >= MIN_PANE_HEIGHT && second.height >= MIN_PANE_HEIGHT
    ? { pose: "laptop", first, second }
    : null;
}

export function deriveBoardPlacement(input: BoardLayoutInput): BoardPlacement {
  const area: Rect = {
    x: 0,
    y: input.top,
    width: input.width,
    height: Math.max(0, input.height - input.top),
  };
  const halves = input.folds.reduce<Halves | null>(
    (found, fold) => found ?? halvesAround(fold, area),
    null,
  );

  // Once the screen is folded every branch returns: nothing below knows to keep off the fold.
  if (halves?.pose === "book") {
    if (input.detailOpen) {
      return {
        pose: "book",
        board: { kind: "single", rect: halves.first },
        detail: halves.second,
      };
    }
    const half = (ids: readonly [BoardColumnId, BoardColumnId], rect: Rect) =>
      fits(2, rect.width) ? row(ids, rect) : stack(ids, rect);
    return {
      pose: "book",
      board: {
        kind: "columns",
        columns: [
          ...half(["todo", "running"], halves.first),
          ...half(["review", "done"], halves.second),
        ],
      },
      detail: null,
    };
  }

  if (halves?.pose === "laptop") {
    const { second } = halves;
    const detail = input.detailOpen
      ? input.keyboardOpen
        ? area
        : // This is the one thread that spans the window's bottom left, where the tab bar floats.
          { ...second, height: second.height - input.dockHeight }
      : null;
    if (!fits(2, area.width)) {
      return { pose: "laptop", board: { kind: "single", rect: halves.first }, detail };
    }
    // The upright half faces you, so what is happening goes there and what you touch goes below.
    const upper = row(["running", "review"], halves.first);
    return {
      pose: "laptop",
      board: {
        kind: "columns",
        columns: detail ? upper : [...upper, ...row(["todo", "done"], halves.second)],
      },
      detail,
    };
  }

  if (input.detailOpen && area.width >= MIN_SPLIT_WIDTH && area.height >= 2 * MIN_PANE_HEIGHT) {
    const width = Math.min(380, Math.max(MIN_PANE_WIDTH, Math.round(area.width * 0.36)));
    return {
      pose: "flat",
      board: { kind: "single", rect: { ...area, width } },
      detail: { ...area, x: width, width: area.width - width },
    };
  }

  if (fits(4, area.width)) {
    return { pose: "flat", board: { kind: "columns", columns: row(ALL, area) }, detail: null };
  }
  if (area.width >= MIN_SPLIT_WIDTH && area.height >= MIN_GRID_HEIGHT) {
    const height = (area.height - BOARD_GAP) / 2;
    return {
      pose: "flat",
      board: {
        kind: "columns",
        columns: [
          ...row(["running", "review"], { ...area, height }),
          ...row(["todo", "done"], { ...area, y: area.y + height + BOARD_GAP, height }),
        ],
      },
      detail: null,
    };
  }
  return { pose: "flat", board: { kind: "single", rect: area }, detail: null };
}
