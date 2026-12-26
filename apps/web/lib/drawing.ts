import type { Point, Stroke } from "@repo/board";
import type { PointerEvent } from "react";

// Every user has the same canvas size in "canvas units". CSS scales it to fit
// the window, so a stroke appears in the same place on every screen.
export const CANVAS_WIDTH = 1600;
export const CANVAS_HEIGHT = 900;

/** How close to a stroke's edge the eraser has to be, in canvas units. */
const ERASER_TOLERANCE = 8;

/** Converts a pointer position on the page into canvas units. */
export function toCanvasPoint(event: PointerEvent<HTMLCanvasElement>): Point {
  const rect = event.currentTarget.getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) / rect.width) * CANVAS_WIDTH,
    y: ((event.clientY - rect.top) / rect.height) * CANVAS_HEIGHT,
  };
}

/** Clears the canvas and draws every stroke, so later strokes end up on top. */
export function drawBoard(
  context: CanvasRenderingContext2D,
  strokes: Stroke[],
): void {
  context.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  for (const stroke of strokes) drawStroke(context, stroke);
}

function drawStroke(context: CanvasRenderingContext2D, stroke: Stroke): void {
  const firstPoint = stroke.points[0];
  if (!firstPoint) return;

  // Browsers do not draw a line of zero length, so a click without movement
  // would be invisible. A dot at the start of every stroke covers that case.
  context.fillStyle = stroke.color;
  context.beginPath();
  context.arc(firstPoint.x, firstPoint.y, stroke.width / 2, 0, 2 * Math.PI);
  context.fill();

  context.strokeStyle = stroke.color;
  context.lineWidth = stroke.width;
  context.lineCap = "round";
  context.lineJoin = "round";
  context.beginPath();
  for (const point of stroke.points) context.lineTo(point.x, point.y);
  context.stroke();
}

/** Returns the topmost stroke at a point, or undefined if there is none. */
export function findStrokeAt(
  strokes: Stroke[],
  point: Point,
): Stroke | undefined {
  const topmostFirst = [...strokes].reverse();
  return topmostFirst.find((stroke) => isPointOnStroke(point, stroke));
}

/** A point is on a stroke if it is close enough to any of its line segments. */
function isPointOnStroke(point: Point, stroke: Stroke): boolean {
  const maxDistance = stroke.width / 2 + ERASER_TOLERANCE;
  return stroke.points.some((segmentEnd, index) => {
    // The first point has no previous point, so it is compared to itself.
    const segmentStart = stroke.points[index - 1] ?? segmentEnd;
    return distanceToSegment(point, segmentStart, segmentEnd) <= maxDistance;
  });
}

/** Shortest distance from a point to the line segment between start and end. */
function distanceToSegment(point: Point, start: Point, end: Point): number {
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const lengthSquared = dx * dx + dy * dy;
  if (lengthSquared === 0) {
    return Math.hypot(point.x - start.x, point.y - start.y);
  }

  // How far along the segment the closest spot is: 0 = start, 1 = end.
  const projection =
    ((point.x - start.x) * dx + (point.y - start.y) * dy) / lengthSquared;
  const t = Math.max(0, Math.min(1, projection));
  return Math.hypot(point.x - (start.x + t * dx), point.y - (start.y + t * dy));
}
