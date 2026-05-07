"use client";

import { useState, useCallback } from "react";
import Header from "@/components/Header";
import VideoFeed from "@/components/VideoFeed";
import GarmentSelector from "@/components/GarmentSelector";
import StatusBar from "@/components/StatusBar";
import { ConnectionStatus } from "@/utils/webcam";
import styles from "./page.module.css";

export default function Home() {
  const [fps, setFps] = useState(0);
  const [connectionStatus, setConnectionStatus] =
    useState<ConnectionStatus>("disconnected");
  const [activeGarment, setActiveGarment] = useState<string | null>(null);

  const handleFpsUpdate = useCallback((newFps: number) => {
    setFps(newFps);
  }, []);

  const handleStatusChange = useCallback((status: ConnectionStatus) => {
    setConnectionStatus(status);
  }, []);

  const handleGarmentChange = useCallback((garmentId: string | null) => {
    setActiveGarment(garmentId);
  }, []);

  return (
    <div className={styles.page}>
      <Header />

      <main className={styles.main}>
        {/* Video Feed — takes most of the space */}
        <div className={styles.videoSection}>
          <VideoFeed
            onFpsUpdate={handleFpsUpdate}
            onStatusChange={handleStatusChange}
          />
        </div>

        {/* Sidebar — garment selector */}
        <aside className={styles.sidebar}>
          <div className={styles.sidebarInner}>
            <GarmentSelector onGarmentChange={handleGarmentChange} />
          </div>
        </aside>
      </main>

      {/* Bottom status bar */}
      <footer className={styles.footer}>
        <StatusBar
          fps={fps}
          connectionStatus={connectionStatus}
          activeGarment={activeGarment}
        />
      </footer>
    </div>
  );
}
