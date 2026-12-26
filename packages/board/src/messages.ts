// The WebSocket message format, and validation of everything clients send.

import type { BoardSnapshot, Operation, Point, Stroke } from "./crdt";

/** Clients send bare operations: "stroke:add" or "stroke:delete". */
export type ClientMessage = Operation;

export type ServerMessage =
  | { type: "snapshot"; snapshot: BoardSnapshot }
  | { type: "operation"; operation: Operation };

export const MAX_POINTS_PER_STROKE = 10_000;
export const MAX_STROKE_WIDTH = 50;

const ROOM_ID_PATTERN = /^[A-Za-z0-9_-]{1,40}$/;
const STROKE_ID_PATTERN = /^[A-Za-z0-9-]{1,64}:[0-9]{1,15}$/;
const COLOR_PATTERN = /^#[0-9a-fA-F]{6}$/;

export function isValidRoomId(value: unknown): value is string {
  return typeof value === "string" && ROOM_ID_PATTERN.test(value);
}

/** Parses raw text from a client. Returns null if anything about it is invalid. */
export function parseClientMessage(text: string): ClientMessage | null {
  let message: unknown;
  try {
    message = JSON.parse(text);
  } catch {
    return null;
  }

  if (!isObject(message)) return null;

  if (message.type === "stroke:add" && isValidStroke(message.stroke)) {
    return { type: "stroke:add", stroke: message.stroke };
  }
  if (message.type === "stroke:delete" && isValidStrokeId(message.strokeId)) {
    return { type: "stroke:delete", strokeId: message.strokeId };
  }
  return null;
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isValidStrokeId(value: unknown): value is string {
  return typeof value === "string" && STROKE_ID_PATTERN.test(value);
}

function isValidPoint(value: unknown): value is Point {
  return (
    isObject(value) && Number.isFinite(value.x) && Number.isFinite(value.y)
  );
}

function isValidStroke(value: unknown): value is Stroke {
  return (
    isObject(value) &&
    isValidStrokeId(value.id) &&
    typeof value.color === "string" &&
    COLOR_PATTERN.test(value.color) &&
    typeof value.width === "number" &&
    value.width > 0 &&
    value.width <= MAX_STROKE_WIDTH &&
    Array.isArray(value.points) &&
    value.points.length > 0 &&
    value.points.length <= MAX_POINTS_PER_STROKE &&
    value.points.every(isValidPoint)
  );
}
