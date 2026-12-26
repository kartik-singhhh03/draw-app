import assert from "node:assert/strict";
import { test } from "node:test";
import {
  addStroke,
  applyOperation,
  createBoard,
  createSnapshot,
  deleteStroke,
  getVisibleStrokes,
  mergeSnapshot,
  type Board,
  type Operation,
  type Stroke,
} from "./crdt";

function makeStroke(id: string): Stroke {
  return { id, points: [{ x: 1, y: 2 }], color: "#000000", width: 4 };
}

function visibleIds(board: Board): string[] {
  return getVisibleStrokes(board).map((stroke) => stroke.id);
}

function boardFromOperations(operations: Operation[]): Board {
  const board = createBoard();
  for (const operation of operations) applyOperation(board, operation);
  return board;
}

/** Every possible ordering of a list. */
function permutations(operations: Operation[]): Operation[][] {
  if (operations.length <= 1) return [operations];
  return operations.flatMap((first, index) => {
    const rest = operations.filter((_, otherIndex) => otherIndex !== index);
    return permutations(rest).map((ordering) => [first, ...ordering]);
  });
}

test("adding a stroke makes it visible", () => {
  const board = createBoard();
  const stroke = makeStroke("client-A:1");
  assert.equal(addStroke(board, stroke), true);
  assert.deepEqual(getVisibleStrokes(board), [stroke]);
});

test("two different strokes are both visible", () => {
  const board = createBoard();
  addStroke(board, makeStroke("client-A:1"));
  addStroke(board, makeStroke("client-A:2"));
  assert.deepEqual(visibleIds(board), ["client-A:1", "client-A:2"]);
});

test("applying the same add twice changes nothing the second time", () => {
  const board = createBoard();
  assert.equal(addStroke(board, makeStroke("client-A:1")), true);
  assert.equal(addStroke(board, makeStroke("client-A:1")), false);
  assert.deepEqual(visibleIds(board), ["client-A:1"]);
});

test("deleting a stroke hides only that stroke", () => {
  const board = createBoard();
  addStroke(board, makeStroke("client-A:1"));
  addStroke(board, makeStroke("client-A:2"));
  assert.equal(deleteStroke(board, "client-A:1"), true);
  assert.deepEqual(visibleIds(board), ["client-A:2"]);
});

test("a delete that arrives before its add still wins", () => {
  const board = createBoard();
  deleteStroke(board, "client-A:1");
  addStroke(board, makeStroke("client-A:1"));
  assert.deepEqual(visibleIds(board), []);
});

test("applying the same delete twice changes nothing the second time", () => {
  const board = createBoard();
  addStroke(board, makeStroke("client-A:1"));
  assert.equal(deleteStroke(board, "client-A:1"), true);
  assert.equal(deleteStroke(board, "client-A:1"), false);
  assert.deepEqual(visibleIds(board), []);
});

test("concurrent adds in different orders give the same drawing order", () => {
  const fromA: Operation = {
    type: "stroke:add",
    stroke: makeStroke("client-A:1"),
  };
  const fromB: Operation = {
    type: "stroke:add",
    stroke: makeStroke("client-B:1"),
  };
  const replicaA = boardFromOperations([fromA, fromB]);
  const replicaB = boardFromOperations([fromB, fromA]);
  assert.deepEqual(getVisibleStrokes(replicaA), getVisibleStrokes(replicaB));
  assert.deepEqual(visibleIds(replicaA), ["client-A:1", "client-B:1"]);
});

test("replicas converge for every ordering of adds, deletes and duplicates", () => {
  const operations: Operation[] = [
    { type: "stroke:add", stroke: makeStroke("client-A:1") },
    { type: "stroke:add", stroke: makeStroke("client-A:2") },
    { type: "stroke:add", stroke: makeStroke("client-B:1") },
    { type: "stroke:add", stroke: makeStroke("client-B:1") },
    { type: "stroke:delete", strokeId: "client-A:1" },
    { type: "stroke:delete", strokeId: "client-A:1" },
  ];
  for (const ordering of permutations(operations)) {
    const board = boardFromOperations(ordering);
    assert.deepEqual(visibleIds(board), ["client-B:1", "client-A:2"]);
  }
});

test("merging snapshots is a union, in either direction", () => {
  const replicaA = createBoard();
  addStroke(replicaA, makeStroke("client-A:1"));
  addStroke(replicaA, makeStroke("client-A:2"));

  const replicaB = createBoard();
  addStroke(replicaB, makeStroke("client-B:1"));
  deleteStroke(replicaB, "client-A:1");

  const snapshotA = createSnapshot(replicaA);
  const snapshotB = createSnapshot(replicaB);
  mergeSnapshot(replicaA, snapshotB);
  mergeSnapshot(replicaB, snapshotA);

  assert.deepEqual(visibleIds(replicaA), ["client-B:1", "client-A:2"]);
  assert.deepEqual(getVisibleStrokes(replicaA), getVisibleStrokes(replicaB));

  // Merging the same snapshot again changes nothing.
  mergeSnapshot(replicaA, snapshotB);
  assert.deepEqual(visibleIds(replicaA), ["client-B:1", "client-A:2"]);
});

test("a snapshot survives being sent as JSON", () => {
  const original = createBoard();
  addStroke(original, makeStroke("client-A:1"));
  addStroke(original, makeStroke("client-A:2"));
  deleteStroke(original, "client-A:2");

  const received = createBoard();
  mergeSnapshot(received, JSON.parse(JSON.stringify(createSnapshot(original))));
  assert.deepEqual(received, original);
});

test("counters are compared as numbers, so 10 comes after 9", () => {
  const board = createBoard();
  addStroke(board, makeStroke("client-A:10"));
  addStroke(board, makeStroke("client-A:9"));
  assert.deepEqual(visibleIds(board), ["client-A:9", "client-A:10"]);
});
