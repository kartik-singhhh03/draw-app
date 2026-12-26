"use client";

import { useState } from "react";
import styles from "../app/page.module.css";
import { useSharedBoard } from "../hooks/useSharedBoard";
import { DrawingCanvas } from "./DrawingCanvas";
import { RoomBar } from "./RoomBar";
import { Toolbar, type Tool } from "./Toolbar";

/** Connects the pieces: shared strokes, the selected tool, and the canvas. */
export function Whiteboard({ roomId }: { roomId: string }) {
  const { strokes, status, applyLocalOperation } = useSharedBoard(roomId);
  const [tool, setTool] = useState<Tool>("pen");
  const [color, setColor] = useState("#1f2937");
  const [width, setWidth] = useState(6);

  return (
    <main className={styles.page}>
      <RoomBar roomId={roomId} status={status} />
      <Toolbar
        tool={tool}
        color={color}
        width={width}
        onToolChange={setTool}
        onColorChange={setColor}
        onWidthChange={setWidth}
      />
      <DrawingCanvas
        strokes={strokes}
        tool={tool}
        color={color}
        width={width}
        isEnabled={status === "connected"}
        onStrokeFinished={(stroke) =>
          applyLocalOperation({ type: "stroke:add", stroke })
        }
        onStrokeErased={(strokeId) =>
          applyLocalOperation({ type: "stroke:delete", strokeId })
        }
      />
    </main>
  );
}
