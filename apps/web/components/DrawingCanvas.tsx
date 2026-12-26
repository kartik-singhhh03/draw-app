import { MAX_POINTS_PER_STROKE, type Point, type Stroke } from "@repo/board";
import { useCallback, useEffect, useRef, type PointerEvent } from "react";
import styles from "../app/page.module.css";
import {
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  drawBoard,
  findStrokeAt,
  toCanvasPoint,
} from "../lib/drawing";
import { createStrokeId } from "../lib/strokeId";
import type { Tool } from "./Toolbar";

interface DrawingCanvasProps {
  strokes: Stroke[];
  tool: Tool;
  color: string;
  width: number;
  isEnabled: boolean;
  onStrokeFinished: (stroke: Stroke) => void;
  onStrokeErased: (strokeId: string) => void;
}

export function DrawingCanvas({
  strokes,
  tool,
  color,
  width,
  isEnabled,
  onStrokeFinished,
  onStrokeErased,
}: DrawingCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  // The stroke being drawn right now. It stays in this browser until the
  // pointer is released. It is a ref because it changes on every pointer
  // move, and the canvas is redrawn by hand rather than by React.
  const currentStrokeRef = useRef<Stroke | null>(null);

  const redraw = useCallback(() => {
    const context = canvasRef.current?.getContext("2d");
    if (!context) return;
    const currentStroke = currentStrokeRef.current;
    drawBoard(context, currentStroke ? [...strokes, currentStroke] : strokes);
  }, [strokes]);

  // Runs whenever the shared strokes change, locally or from another user.
  useEffect(redraw, [redraw]);

  function eraseAt(point: Point) {
    const stroke = findStrokeAt(strokes, point);
    if (stroke) onStrokeErased(stroke.id);
  }

  function handlePointerDown(event: PointerEvent<HTMLCanvasElement>) {
    // Only the main mouse button or the first finger draws.
    if (!isEnabled || !event.isPrimary || event.button !== 0) return;

    // Keep receiving events if the pointer leaves the canvas mid-stroke.
    event.currentTarget.setPointerCapture(event.pointerId);

    const point = toCanvasPoint(event);
    if (tool === "eraser") {
      eraseAt(point);
      return;
    }
    currentStrokeRef.current = {
      id: createStrokeId(),
      points: [point],
      color,
      width,
    };
    redraw();
  }

  function handlePointerMove(event: PointerEvent<HTMLCanvasElement>) {
    const isPressed = event.buttons !== 0;
    if (!isEnabled || !event.isPrimary || !isPressed) return;

    if (tool === "eraser") {
      eraseAt(toCanvasPoint(event));
      return;
    }
    const currentStroke = currentStrokeRef.current;
    if (!currentStroke) return;
    if (currentStroke.points.length >= MAX_POINTS_PER_STROKE) return;
    currentStroke.points.push(toCanvasPoint(event));
    redraw();
  }

  function handlePointerUp(event: PointerEvent<HTMLCanvasElement>) {
    const finishedStroke = currentStrokeRef.current;
    if (!event.isPrimary || !finishedStroke) return;
    currentStrokeRef.current = null;
    onStrokeFinished(finishedStroke);
    redraw();
  }

  /** The browser took the pointer away, so the unfinished stroke is dropped. */
  function handlePointerCancel() {
    currentStrokeRef.current = null;
    redraw();
  }

  return (
    <canvas
      ref={canvasRef}
      className={styles.canvas}
      width={CANVAS_WIDTH}
      height={CANVAS_HEIGHT}
      data-tool={tool}
      data-enabled={isEnabled}
      aria-label="Shared drawing canvas"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerCancel}
    />
  );
}
