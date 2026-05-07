"use client";

import { useEffect, useState, useCallback } from "react";
import {
  fetchGarments,
  selectGarment,
  deselectGarment,
  getGarmentThumbnailUrl,
  Garment,
} from "@/utils/api";
import styles from "./GarmentSelector.module.css";

interface GarmentSelectorProps {
  onGarmentChange?: (garmentId: string | null) => void;
}

export default function GarmentSelector({ onGarmentChange }: GarmentSelectorProps) {
  const [garments, setGarments] = useState<Garment[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [switching, setSwitching] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Effect moved below loadGarments

  const loadGarments = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchGarments();
      setGarments(data);
    } catch {
      setError("Cannot connect to backend");
      // Set fallback garments for UI preview
      setGarments([
        { id: "lab_03", display_name: "Lab Coat 03", thumbnail: "" },
        { id: "lab_04", display_name: "Lab Coat 04", thumbnail: "" },
        { id: "lab_07", display_name: "Lab Coat 07", thumbnail: "" },
        { id: "jin_17", display_name: "Jacket 17", thumbnail: "" },
        { id: "jin_18", display_name: "Jacket 18", thumbnail: "" },
        { id: "jin_22", display_name: "Jacket 22", thumbnail: "" },
      ]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadGarments();
  }, []);

  const handleSelect = useCallback(
    async (garmentId: string) => {
      if (switching) return;

      if (activeId === garmentId) {
        // Deselect
        setSwitching(true);
        try {
          await deselectGarment();
          setActiveId(null);
          onGarmentChange?.(null);
        } catch {
          console.error("Failed to deselect garment");
        } finally {
          setSwitching(false);
        }
        return;
      }

      setSwitching(true);
      try {
        await selectGarment(garmentId);
        setActiveId(garmentId);
        onGarmentChange?.(garmentId);
      } catch {
        console.error("Failed to select garment:", garmentId);
      } finally {
        setSwitching(false);
      }
    },
    [activeId, switching, onGarmentChange]
  );

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <h2 className={styles.title}>Garments</h2>
        <span className={styles.count}>{garments.length} items</span>
      </div>

      {error && <div className={styles.error}>{error}</div>}

      {switching && (
        <div className={styles.switchingBanner}>
          <div className={styles.spinner} />
          Loading model...
        </div>
      )}

      <div className={styles.grid}>
        {/* No garment option */}
        <button
          className={`${styles.card} ${activeId === null ? styles.cardActive : ""}`}
          onClick={() => {
            if (activeId !== null) {
              handleSelect(activeId); // deselect current
            }
          }}
          disabled={switching || activeId === null}
        >
          <div className={styles.cardThumb}>
            <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
              <circle cx="12" cy="12" r="10" />
              <line x1="4.93" y1="4.93" x2="19.07" y2="19.07" />
            </svg>
          </div>
          <span className={styles.cardLabel}>None</span>
        </button>

        {garments.map((g) => (
          <button
            key={g.id}
            className={`${styles.card} ${activeId === g.id ? styles.cardActive : ""}`}
            onClick={() => handleSelect(g.id)}
            disabled={switching}
          >
            <div className={styles.cardThumb}>
              {g.thumbnail ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={getGarmentThumbnailUrl(g.id)}
                  alt={g.display_name}
                  className={styles.thumbImg}
                  onError={(e) => {
                    (e.target as HTMLImageElement).style.display = "none";
                  }}
                />
              ) : (
                <div className={styles.thumbPlaceholder}>
                  <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                    <path d="M20.38 3.46L16 2 12 5.5 8 2 3.62 3.46a2 2 0 00-1.34 2.23l.58 3.47a1 1 0 00.99.84H6v10c0 1.1.9 2 2 2h8a2 2 0 002-2V10h2.15a1 1 0 00.99-.84l.58-3.47a2 2 0 00-1.34-2.23z" />
                  </svg>
                </div>
              )}
            </div>
            <span className={styles.cardLabel}>{g.display_name}</span>
            {activeId === g.id && (
              <div className={styles.activeBadge}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z" />
                </svg>
              </div>
            )}
          </button>
        ))}
      </div>

      {loading && (
        <div className={styles.loadingOverlay}>
          <div className={styles.spinner} />
        </div>
      )}
    </div>
  );
}
