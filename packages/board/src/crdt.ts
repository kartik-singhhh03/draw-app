// A Two-Phase Set (2P-Set) CRDT for immutable drawing strokes.
// The browser and the server both run this exact code on their own replica.

export interface Point {
  x: number;
  y: number;
}

/** A finished pen stroke. It is never edited after it has been created. */
export interface Stroke {
  id: string; // "clientId:counter"
  points: Point[];
  color: string;
  width: number;
}

/** One replica of the board. Both collections only ever grow. */
export interface Board {
  addedStrokes: Map<string, Stroke>;
  deletedStrokes: Set<string>; // IDs of deleted strokes ("tombstones")
}

/** The same data as Board, as arrays, because JSON has no Map or Set. */
export interface BoardSnapshot {
  addedStrokes: Stroke[];
  deletedStrokes: string[];
}

/** One incremental change to a board. */
export type Operation =
  | { type: "stroke:add"; stroke: Stroke }
  | { type: "stroke:delete"; strokeId: string };

export function createBoard(): Board {
  return { addedStrokes: new Map(), deletedStrokes: new Set() };
}

/** Returns true if the board changed, false if the stroke was already there. */
export function addStroke(board: Board, stroke: Stroke): boolean {
  if (board.addedStrokes.has(stroke.id)) return false;
  board.addedStrokes.set(stroke.id, stroke);
  return true;
}

/**
 * Returns true if the board changed, false if the ID was already deleted.
 * The stroke does not have to exist yet: the ID is remembered, so an add that
 * arrives after its own delete stays hidden.
 */
export function deleteStroke(board: Board, strokeId: string): boolean {
  if (board.deletedStrokes.has(strokeId)) return false;
  board.deletedStrokes.add(strokeId);
  return true;
}

export function applyOperation(board: Board, operation: Operation): boolean {
  if (operation.type === "stroke:add") {
    return addStroke(board, operation.stroke);
  }
  return deleteStroke(board, operation.strokeId);
}

/** Merges another replica into this board: a set union of both collections. */
export function mergeSnapshot(board: Board, snapshot: BoardSnapshot): void {
  for (const stroke of snapshot.addedStrokes) addStroke(board, stroke);
  for (const strokeId of snapshot.deletedStrokes) deleteStroke(board, strokeId);
}

export function createSnapshot(board: Board): BoardSnapshot {
  return {
    addedStrokes: [...board.addedStrokes.values()],
    deletedStrokes: [...board.deletedStrokes],
  };
}

/**
 * Visible = added and not deleted.
 *
 * The result is sorted because a Map remembers insertion order, and replicas
 * can insert the same strokes in different orders. Without the sort, two users
 * could see overlapping strokes stacked differently.
 */
export function getVisibleStrokes(board: Board): Stroke[] {
  return [...board.addedStrokes.values()]
    .filter((stroke) => !board.deletedStrokes.has(stroke.id))
    .sort(compareStrokes);
}

/** Orders by counter first, then by client ID to break ties. */
function compareStrokes(a: Stroke, b: Stroke): number {
  const counterDifference = getCounter(a.id) - getCounter(b.id);
  if (counterDifference !== 0) return counterDifference;
  return a.id < b.id ? -1 : 1;
}

/** "client-A:12" -> 12 */
function getCounter(strokeId: string): number {
  return Number(strokeId.slice(strokeId.lastIndexOf(":") + 1));
}
