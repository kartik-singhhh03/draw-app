import assert from "node:assert/strict";
import { test } from "node:test";
import { isValidRoomId, parseClientMessage } from "./messages";

const validStroke = {
  id: "client-A:1",
  points: [{ x: 1, y: 2 }],
  color: "#ff0000",
  width: 4,
};

function parse(message: unknown) {
  return parseClientMessage(JSON.stringify(message));
}

test("valid add and delete messages are accepted", () => {
  const add = { type: "stroke:add", stroke: validStroke };
  const remove = { type: "stroke:delete", strokeId: "client-A:1" };
  assert.deepEqual(parse(add), add);
  assert.deepEqual(parse(remove), remove);
});

test("invalid messages are rejected", () => {
  assert.equal(parseClientMessage("not json"), null);
  assert.equal(parse(null), null);
  assert.equal(parse({ type: "unknown" }), null);
  assert.equal(parse({ type: "stroke:delete" }), null);
  assert.equal(parse({ type: "stroke:delete", strokeId: "no-counter" }), null);

  const badStrokes = [
    { ...validStroke, id: "" },
    { ...validStroke, points: [] },
    { ...validStroke, points: [{ x: "1", y: 2 }] },
    { ...validStroke, color: "red" },
    { ...validStroke, width: 0 },
    { ...validStroke, width: 1000 },
  ];
  for (const stroke of badStrokes) {
    assert.equal(parse({ type: "stroke:add", stroke }), null);
  }
});

test("room IDs allow only letters, digits, dashes and underscores", () => {
  assert.equal(isValidRoomId("team-room_1"), true);
  assert.equal(isValidRoomId(""), false);
  assert.equal(isValidRoomId("has spaces"), false);
  assert.equal(isValidRoomId(null), false);
});
