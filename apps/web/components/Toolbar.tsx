import { MAX_STROKE_WIDTH } from "@repo/board";
import styles from "../app/page.module.css";

export type Tool = "pen" | "eraser";

interface ToolbarProps {
  tool: Tool;
  color: string;
  width: number;
  onToolChange: (tool: Tool) => void;
  onColorChange: (color: string) => void;
  onWidthChange: (width: number) => void;
}

export function Toolbar({
  tool,
  color,
  width,
  onToolChange,
  onColorChange,
  onWidthChange,
}: ToolbarProps) {
  return (
    <div className={styles.toolbar} role="toolbar" aria-label="Drawing tools">
      <div className={styles.group}>
        <button
          type="button"
          aria-pressed={tool === "pen"}
          onClick={() => onToolChange("pen")}
        >
          Pen
        </button>
        <button
          type="button"
          aria-pressed={tool === "eraser"}
          onClick={() => onToolChange("eraser")}
        >
          Eraser
        </button>
      </div>

      <label className={styles.group}>
        Color
        <input
          type="color"
          value={color}
          onChange={(event) => onColorChange(event.target.value)}
        />
      </label>

      <label className={styles.group}>
        Size
        <input
          type="range"
          min={1}
          max={MAX_STROKE_WIDTH}
          value={width}
          onChange={(event) => onWidthChange(Number(event.target.value))}
        />
        <output className={styles.sizeValue}>{width}</output>
      </label>
    </div>
  );
}
