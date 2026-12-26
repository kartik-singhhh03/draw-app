# DrawWave

A minimal real-time collaborative whiteboard. Everyone who opens the same room sees the same board. Strokes are synchronized over WebSockets using a small, hand-written Two-Phase Set (2P-Set) CRDT.

This is a learning project, not a production-grade collaboration engine. See [Limitations](#limitations).

## Run it

You need Node.js 20.9 or newer and pnpm 9 (`npm install -g pnpm@9`).

```sh
pnpm install
pnpm dev
```

This starts the web app on http://localhost:3000 and the WebSocket server on port 8080. Open http://localhost:3000/?room=demo in two browser tabs and draw in one of them.

| Command            | What it does                                |
| ------------------ | ------------------------------------------- |
| `pnpm dev`         | Runs the web app and the WebSocket server   |
| `pnpm build`       | Builds everything                           |
| `pnpm test`        | Builds, then runs the CRDT and server tests |
| `pnpm check-types` | Type-checks everything                      |
| `pnpm lint`        | Lints the web app                           |

Two optional environment variables, only needed outside local development:

- `PORT`: the WebSocket server's port when you run it with `node dist/index.js` (default 8080).
- `NEXT_PUBLIC_WS_URL`: the server address the browser connects to, for example `wss://draw.example.com`. It is read when the web app is built.

## How it fits together

```text
 Browser tab A                   Node.js server                  Browser tab B
 Board replica   -- operation ->  Room "demo"    -- operation -> Board replica
 Canvas          <- operation --  Board replica  <- operation -- Canvas
                 <- snapshot ---  (in memory)    --- snapshot ->
```

```text
packages/board/src/
  crdt.ts                the 2P-Set CRDT, used by both the browser and the server
  messages.ts            WebSocket message types and validation
apps/ws-backend/src/
  server.ts              rooms, snapshots and broadcasting
  index.ts               starts the server
apps/web/
  app/page.tsx           reads the room ID from the URL
  components/            Whiteboard, RoomBar, Toolbar, DrawingCanvas
  hooks/useSharedBoard.ts  WebSocket connection and the browser's board replica
  lib/drawing.ts         canvas drawing and eraser hit-testing
  lib/strokeId.ts        creates "clientId:counter" stroke IDs
```

`packages/eslint-config` and `packages/typescript-config` hold shared settings.

`apps/http-backend`, `packages/common`, `packages/backend-common`, `packages/db` and `packages/ui` are leftovers from an earlier version. They are not part of the pnpm workspace and DrawWave does not use them.

## The CRDT

Each replica holds two collections that only ever grow:

```ts
addedStrokes: Map<string, Stroke>;
deletedStrokes: Set<string>; // IDs only
```

- A stroke is visible if it is in `addedStrokes` and its ID is not in `deletedStrokes`.
- Merging two replicas is a set union of both collections.
- Union gives the same result in any order, any grouping, and with any number of repeats, so all replicas that have received the same operations show the same board.
- Deleting wins permanently. A deleted ID is never used again.

Visible strokes are sorted by the counter in their ID, then by client ID, so overlapping strokes are stacked the same way on every screen.

### Why there are no timestamps or vector clocks

Those are for deciding which of two conflicting changes came first. Here nothing conflicts: strokes never change, every ID is unique, and a delete always beats an add. There is no "which came first?" question to answer.

## Messages

A client joins a room by connecting to `ws://localhost:8080/?room=<roomId>`.

| Direction        | Message                                                                |
| ---------------- | ---------------------------------------------------------------------- |
| Client to server | `{ "type": "stroke:add", "stroke": { id, points, color, width } }`     |
| Client to server | `{ "type": "stroke:delete", "strokeId": "..." }`                       |
| Server to client | `{ "type": "snapshot", "snapshot": { addedStrokes, deletedStrokes } }` |
| Server to client | `{ "type": "operation", "operation": <one of the client messages> }`   |

The snapshot is sent once, on joining. After that only individual operations are sent. Invalid messages are ignored.

## Limitations

- Strokes are immutable. Moving, recoloring or simultaneously editing the same stroke is not supported.
- There is no undo of a delete, because a 2P-Set can never re-add a deleted ID.
- Rooms live in the server's memory. **Restarting the server loses every board.**
- Offline editing and durable operation replay are not implemented. Drawing is disabled while disconnected, and a stroke sent at the moment a connection drops can be lost.
- Deleted strokes and their IDs are kept until the server restarts, and rooms are never removed, so memory use only grows.
- Stacking order follows each user's own stroke counter, not real time. A new user's first stroke can therefore appear underneath someone else's tenth.
- Strokes appear to others when the pointer is released, not while they are being drawn.
- There is no authentication or rate limiting. Anyone who knows a room ID can draw and erase in it.
- Stroke IDs use `crypto.randomUUID()`, which browsers only allow on `localhost` or HTTPS.

### Why there is no Redis

There is one server process, and every client in a room is connected to it. It can reach all of them with a loop over a `Set`. With several server instances, two users in the same room could be connected to different ones, and the instances would need a way to pass operations to each other, such as Redis Pub/Sub.
