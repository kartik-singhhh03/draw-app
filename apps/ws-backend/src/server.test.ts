// Integration tests: a real server and real WebSocket connections.

import type { ClientMessage, ServerMessage } from "@repo/board";
import assert from "node:assert/strict";
import { once } from "node:events";
import type { AddressInfo } from "node:net";
import { after, before, test } from "node:test";
import { WebSocket, type WebSocketServer } from "ws";
import { startServer } from "./server";

let server: WebSocketServer;
let serverUrl: string;

before(async () => {
  server = startServer(0); // port 0 = let the OS pick a free port
  await once(server, "listening");
  serverUrl = `ws://localhost:${(server.address() as AddressInfo).port}`;
});

after(() => {
  for (const client of server.clients) client.terminate();
  server.close();
});

/** A small test client that records every message it receives. */
async function connect(roomId: string) {
  const socket = new WebSocket(`${serverUrl}/?room=${roomId}`);
  const received: ServerMessage[] = [];
  socket.on("message", (data) => received.push(JSON.parse(data.toString())));

  async function waitForMessages(count: number) {
    while (received.length < count) await once(socket, "message");
    return received;
  }

  await waitForMessages(1); // the snapshot
  return {
    received,
    waitForMessages,
    send: (message: ClientMessage) => socket.send(JSON.stringify(message)),
    sendText: (text: string) => socket.send(text),
    close: async () => {
      socket.close();
      await once(socket, "close");
    },
  };
}

function addMessage(id: string): ClientMessage {
  const stroke = { id, points: [{ x: 1, y: 2 }], color: "#000000", width: 4 };
  return { type: "stroke:add", stroke };
}

test("a new client first receives a snapshot of an empty room", async () => {
  const client = await connect("empty");
  assert.deepEqual(client.received, [
    { type: "snapshot", snapshot: { addedStrokes: [], deletedStrokes: [] } },
  ]);
});

test("adds and deletes reach other clients but are not echoed back", async () => {
  const alice = await connect("shared");
  const bob = await connect("shared");
  const add = addMessage("alice:1");
  const remove: ClientMessage = { type: "stroke:delete", strokeId: "alice:1" };

  alice.send(add);
  alice.send(remove);
  const bobMessages = await bob.waitForMessages(3);
  assert.deepEqual(bobMessages.slice(1), [
    { type: "operation", operation: add },
    { type: "operation", operation: remove },
  ]);

  // Bob replies. If Alice's own messages had been echoed, she would have
  // received them before this one.
  bob.send(addMessage("bob:1"));
  const aliceMessages = await alice.waitForMessages(2);
  assert.deepEqual(aliceMessages.slice(1), [
    { type: "operation", operation: addMessage("bob:1") },
  ]);
});

test("a late joiner gets existing strokes in the snapshot", async () => {
  const alice = await connect("late");
  const bob = await connect("late");
  alice.send(addMessage("alice:1"));
  await bob.waitForMessages(2);

  const carol = await connect("late");
  const snapshot = carol.received[0];
  assert.equal(snapshot?.type, "snapshot");
  assert.deepEqual(snapshot, {
    type: "snapshot",
    snapshot: {
      addedStrokes: [
        { id: "alice:1", points: [{ x: 1, y: 2 }], color: "#000000", width: 4 },
      ],
      deletedStrokes: [],
    },
  });
});

test("duplicate and invalid messages are not broadcast", async () => {
  const alice = await connect("noise");
  const bob = await connect("noise");
  alice.send(addMessage("alice:1"));
  alice.send(addMessage("alice:1"));
  alice.sendText("this is not json");
  alice.sendText('{"type":"stroke:add"}');
  alice.send(addMessage("alice:2"));

  const bobMessages = await bob.waitForMessages(3);
  assert.deepEqual(bobMessages.slice(1), [
    { type: "operation", operation: addMessage("alice:1") },
    { type: "operation", operation: addMessage("alice:2") },
  ]);
});

test("updates stay inside their own room", async () => {
  const alice = await connect("room-1");
  const aliceRoommate = await connect("room-1");
  const bob = await connect("room-2");
  const bobRoommate = await connect("room-2");

  alice.send(addMessage("alice:1"));
  await aliceRoommate.waitForMessages(2); // the server has broadcast it by now
  bobRoommate.send(addMessage("carol:1"));

  // Had Alice's stroke leaked into room-2, Bob would have received it first.
  const bobMessages = await bob.waitForMessages(2);
  assert.deepEqual(bobMessages[1], {
    type: "operation",
    operation: addMessage("carol:1"),
  });
});

test("the board survives a client disconnecting and rejoining", async () => {
  const alice = await connect("rejoin");
  const bob = await connect("rejoin");
  alice.send(addMessage("alice:1"));
  await bob.waitForMessages(2);
  await alice.close();
  bob.send(addMessage("bob:1")); // must not fail with Alice gone
  await bob.close();

  const returning = await connect("rejoin");
  const text = JSON.stringify(returning.received[0]);
  assert.ok(text.includes("alice:1") && text.includes("bob:1"));
});

test("a connection without a valid room is closed", async () => {
  const socket = new WebSocket(`${serverUrl}/?room=not%20valid`);
  const [code] = await once(socket, "close");
  assert.equal(code, 1008);
});
