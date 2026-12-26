import {
  applyOperation,
  createBoard,
  getVisibleStrokes,
  mergeSnapshot,
  type Operation,
  type ServerMessage,
  type Stroke,
} from "@repo/board";
import { useEffect, useRef, useState } from "react";

export type ConnectionStatus = "connecting" | "connected" | "disconnected";

const RECONNECT_DELAY_MS = 2000;

/** Keeps this browser's replica of a room's board in sync with the server. */
export function useSharedBoard(roomId: string) {
  // The CRDT replica. React renders `strokes`, which is derived from it.
  const boardRef = useRef(createBoard());
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const [status, setStatus] = useState<ConnectionStatus>("connecting");

  // Set only while the socket is open AND the snapshot has arrived.
  const readySocketRef = useRef<WebSocket | null>(null);

  useEffect(() => {
    let socket: WebSocket;
    let reconnectTimer: ReturnType<typeof setTimeout>;
    let isStopped = false;

    function connect() {
      setStatus("connecting");
      socket = new WebSocket(getServerUrl(roomId));
      socket.onmessage = (event) => {
        if (!isStopped) handleServerMessage(JSON.parse(event.data));
      };
      // Also fires when a connection attempt fails.
      socket.onclose = () => {
        if (isStopped) return;
        readySocketRef.current = null;
        setStatus("disconnected");
        reconnectTimer = setTimeout(connect, RECONNECT_DELAY_MS);
      };
    }

    function handleServerMessage(message: ServerMessage) {
      if (message.type === "snapshot") {
        // Each connection starts from an empty replica plus the server's
        // state. Work done offline is not supported, so nothing is kept.
        boardRef.current = createBoard();
        mergeSnapshot(boardRef.current, message.snapshot);
        readySocketRef.current = socket;
        setStatus("connected");
      } else {
        applyOperation(boardRef.current, message.operation);
      }
      setStrokes(getVisibleStrokes(boardRef.current));
    }

    connect();

    return () => {
      isStopped = true;
      clearTimeout(reconnectTimer);
      readySocketRef.current = null;
      socket.close();
    };
  }, [roomId]);

  /** Applies this user's change immediately, then tells the server about it. */
  function applyLocalOperation(operation: Operation) {
    const socket = readySocketRef.current;
    if (!socket || socket.readyState !== WebSocket.OPEN) return;

    const boardChanged = applyOperation(boardRef.current, operation);
    if (!boardChanged) return;
    setStrokes(getVisibleStrokes(boardRef.current));
    socket.send(JSON.stringify(operation));
  }

  return { strokes, status, applyLocalOperation };
}

function getServerUrl(roomId: string): string {
  const baseUrl =
    process.env.NEXT_PUBLIC_WS_URL ?? `ws://${window.location.hostname}:8080`;
  return `${baseUrl}/?room=${encodeURIComponent(roomId)}`;
}
