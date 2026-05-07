"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { TryOnStream, ConnectionStatus } from "@/utils/webcam";
import { getTryonHttpUrl } from "@/utils/api";
import styles from "./VideoFeed.module.css";

interface VideoFeedProps {
  onFpsUpdate?: (fps: number) => void;
  onStatusChange?: (status: ConnectionStatus) => void;
}

export default function VideoFeed({ onFpsUpdate, onStatusChange }: VideoFeedProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<TryOnStream | null>(null);
  const [status, setStatus] = useState<ConnectionStatus>("disconnected");
  const [isStarted, setIsStarted] = useState(false);
  const imgRef = useRef<HTMLImageElement | null>(null);
  
  // Mediapipe references
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const poseRef = useRef<any>(null);

  useEffect(() => {
    if (typeof window !== "undefined") {
      // Dynamically load to prevent SSR issues
      Promise.all([
        import("@mediapipe/pose"),
        import("@mediapipe/drawing_utils")
      ]).then(([{ Pose, POSE_CONNECTIONS }, { drawConnectors, drawLandmarks }]) => {
        const pose = new Pose({
          locateFile: (file) => `https://cdn.jsdelivr.net/npm/@mediapipe/pose/${file}`,
        });
        pose.setOptions({
          modelComplexity: 0, // 0 for faster performance
          smoothLandmarks: true,
          minDetectionConfidence: 0.5,
          minTrackingConfidence: 0.5
        });

        pose.onResults((results) => {
          if (!canvasRef.current) return;
          const ctx = canvasRef.current.getContext("2d");
          if (!ctx) return;

          if (results.poseLandmarks) {
            drawConnectors(ctx, results.poseLandmarks, POSE_CONNECTIONS, { color: '#00FF00', lineWidth: 4 });
            drawLandmarks(ctx, results.poseLandmarks, { color: '#FF0000', lineWidth: 2, radius: 3 });
          }
        });

        poseRef.current = pose;
      });
    }
  }, []);

  const handleFrame = useCallback(
    (frameDataUrl: string, fps: number) => {
      if (!canvasRef.current) return;
      const ctx = canvasRef.current.getContext("2d");
      if (!ctx) return;

      // Load image and draw to canvas
      if (!imgRef.current) {
        imgRef.current = new Image();
      }
      const img = imgRef.current;
      img.onload = async () => {
        if (!canvasRef.current) return;
        canvasRef.current.width = img.width;
        canvasRef.current.height = img.height;
        ctx.drawImage(img, 0, 0);

        // Run pose estimation
        if (poseRef.current) {
          try {
            await poseRef.current.send({ image: img });
          } catch (err) {
            console.error("Pose detection error:", err);
          }
        }
      };
      img.src = frameDataUrl;

      onFpsUpdate?.(fps);
    },
    [onFpsUpdate]
  );

  const handleStatus = useCallback(
    (newStatus: ConnectionStatus) => {
      setStatus(newStatus);
      onStatusChange?.(newStatus);
    },
    [onStatusChange]
  );

  const startStream = useCallback(async () => {
    if (streamRef.current) {
      streamRef.current.stop();
    }

    const httpUrl = getTryonHttpUrl();
    const stream = new TryOnStream(
      { width: 640, height: 480, fps: 15 },
      { url: httpUrl }
    );

    streamRef.current = stream;

    try {
      await stream.start(handleFrame, handleStatus);
      setIsStarted(true);
    } catch (err) {
      console.error("Failed to start stream:", err);
    }
  }, [handleFrame, handleStatus]);

  const stopStream = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.stop();
      streamRef.current = null;
    }
    setIsStarted(false);
    setStatus("disconnected");

    // Clear canvas
    if (canvasRef.current) {
      const ctx = canvasRef.current.getContext("2d");
      if (ctx) {
        ctx.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height);
      }
    }
  }, []);

  useEffect(() => {
    return () => {
      streamRef.current?.stop();
    };
  }, []);

  const statusConfig: Record<ConnectionStatus, { label: string; className: string }> = {
    disconnected: { label: "Disconnected", className: styles.statusDisconnected },
    connecting: { label: "Connecting...", className: styles.statusConnecting },
    connected: { label: "Live", className: styles.statusConnected },
    error: { label: "Error", className: styles.statusError },
    camera_denied: { label: "Camera Denied", className: styles.statusError },
  };

  const currentStatus = statusConfig[status];

  return (
    <div className={styles.container}>
      {/* Status badge */}
      <div className={`${styles.statusBadge} ${currentStatus.className}`}>
        <span className={styles.statusDot} />
        {currentStatus.label}
      </div>

      {/* Video canvas */}
      <div className={styles.canvasWrapper}>
        {!isStarted && (
          <div className={styles.placeholder}>
            <div className={styles.placeholderIcon}>
              <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                <path d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
              </svg>
            </div>
            <p className={styles.placeholderText}>Click Start to begin virtual try-on</p>
          </div>
        )}
        <canvas ref={canvasRef} className={styles.canvas} />
      </div>

      {/* Controls */}
      <div className={styles.controls}>
        {!isStarted ? (
          <button className={styles.startBtn} onClick={startStream}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
              <path d="M8 5v14l11-7z" />
            </svg>
            Start Camera
          </button>
        ) : (
          <button className={styles.stopBtn} onClick={stopStream}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
              <rect x="6" y="6" width="12" height="12" rx="1" />
            </svg>
            Stop
          </button>
        )}
      </div>
    </div>
  );
}
