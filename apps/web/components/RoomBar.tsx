import styles from "../app/page.module.css";
import type { ConnectionStatus } from "../hooks/useSharedBoard";

interface RoomBarProps {
  roomId: string;
  status: ConnectionStatus;
}

const STATUS_LABELS: Record<ConnectionStatus, string> = {
  connecting: "Connecting…",
  connected: "Connected",
  disconnected: "Disconnected, retrying…",
};

export function RoomBar({ roomId, status }: RoomBarProps) {
  return (
    <header className={styles.roomBar}>
      <h1 className={styles.title}>DrawWave</h1>

      {/* A plain HTML form: submitting it loads /?room=<value>. */}
      <form action="/" className={styles.group}>
        <label htmlFor="room">Room</label>
        <input
          id="room"
          name="room"
          defaultValue={roomId}
          required
          maxLength={40}
          pattern="[A-Za-z0-9_\-]+"
          title="Letters, digits, dashes and underscores"
        />
        <button type="submit">Join</button>
      </form>

      <p className={styles.status} data-status={status} role="status">
        {STATUS_LABELS[status]}
      </p>
    </header>
  );
}
