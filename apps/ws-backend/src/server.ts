import {
  applyOperation,
  createBoard,
  createSnapshot,
  isValidRoomId,
  parseClientMessage,
  type Board,
  type Operation,
  type ServerMessage,
} from "@repo/board";
import { WebSocket, WebSocketServer } from "ws";

interface Room {
  board: Board; // the server's own replica of this room's board
  clients: Set<WebSocket>;
}

const MAX_MESSAGE_BYTES = 1024 * 1024;

export function startServer(port: number): WebSocketServer {
  const rooms = new Map<string, Room>();
  const server = new WebSocketServer({ port, maxPayload: MAX_MESSAGE_BYTES });

  server.on("connection", (socket, request) => {
    // Without an "error" listener, one bad connection would crash the process.
    // ws closes the socket after an error, so "close" does the cleanup.
    socket.on("error", (error) => {
      console.warn("Socket error:", error.message);
    });

    const roomId = getRoomId(request.url);
    if (roomId === null) {
      socket.close(1008, "Missing or invalid room ID");
      return;
    }

    const room = getOrCreateRoom(rooms, roomId);
    joinRoom(room, socket);

    socket.on("message", (data) => {
      handleMessage(room, socket, data.toString());
    });
    socket.on("close", () => {
      room.clients.delete(socket);
    });
  });

  return server;
}

/** Clients choose a room in the URL: ws://localhost:8080/?room=demo */
function getRoomId(requestUrl = "/"): string | null {
  const query = requestUrl.split("?")[1];
  const roomId = new URLSearchParams(query).get("room");
  return isValidRoomId(roomId) ? roomId : null;
}

function getOrCreateRoom(rooms: Map<string, Room>, roomId: string): Room {
  let room = rooms.get(roomId);
  if (!room) {
    room = { board: createBoard(), clients: new Set() };
    rooms.set(roomId, room);
  }
  return room;
}

/**
 * Both lines run in the same event-loop turn, so no operation can be processed
 * between them. The new client gets every stroke either in the snapshot or as
 * a later operation.
 */
function joinRoom(room: Room, socket: WebSocket): void {
  room.clients.add(socket);
  send(socket, { type: "snapshot", snapshot: createSnapshot(room.board) });
}

function handleMessage(room: Room, sender: WebSocket, text: string): void {
  const operation = parseClientMessage(text);
  if (operation === null) {
    console.warn("Ignored an invalid message");
    return;
  }

  // A duplicate does not change the board, so nobody needs to hear about it.
  const boardChanged = applyOperation(room.board, operation);
  if (boardChanged) broadcast(room, sender, operation);
}

/** Sends an operation to everyone in the room except the client it came from. */
function broadcast(room: Room, sender: WebSocket, operation: Operation): void {
  for (const client of room.clients) {
    if (client !== sender) send(client, { type: "operation", operation });
  }
}

function send(socket: WebSocket, message: ServerMessage): void {
  if (socket.readyState === WebSocket.OPEN) {
    socket.send(JSON.stringify(message));
  }
}
