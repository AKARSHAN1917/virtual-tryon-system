"use client";

import styles from "./StatusBar.module.css";
import { ConnectionStatus } from "@/utils/webcam";

interface StatusBarProps {
  fps: number;
  connectionStatus: ConnectionStatus;
  activeGarment: string | null;
}

export default function StatusBar({
  fps,
  connectionStatus,
  activeGarment,
}: StatusBarProps) {
  return (
    <div className={styles.container}>
      <div className={styles.item}>
        <span className={styles.label}>FPS</span>
        <span className={styles.value}>{fps > 0 ? fps.toFixed(1) : "—"}</span>
      </div>

      <div className={styles.divider} />

      <div className={styles.item}>
        <span className={styles.label}>Status</span>
        <span
          className={`${styles.value} ${
            connectionStatus === "connected"
              ? styles.valueGreen
              : connectionStatus === "error"
              ? styles.valueRed
              : ""
          }`}
        >
          {connectionStatus === "connected"
            ? "Connected"
            : connectionStatus === "connecting"
            ? "Connecting..."
            : connectionStatus === "error"
            ? "Error"
            : "Offline"}
        </span>
      </div>

      <div className={styles.divider} />

      <div className={styles.item}>
        <span className={styles.label}>Garment</span>
        <span className={styles.value}>
          {activeGarment || "None"}
        </span>
      </div>

      <div className={styles.divider} />

      <div className={styles.item}>
        <span className={styles.label}>GPU</span>
        <span className={styles.value}>RTX 3050</span>
      </div>
    </div>
  );
}
