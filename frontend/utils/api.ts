/**
 * API client for the Virtual Try-On backend.
 */

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

export interface Garment {
  id: string;
  display_name: string;
  thumbnail: string;
}

export interface HealthStatus {
  status: string;
  model_ready: boolean;
  current_garment: string | null;
}

export async function fetchGarments(): Promise<Garment[]> {
  const res = await fetch(`${API_BASE}/api/garments`);
  if (!res.ok) throw new Error("Failed to fetch garments");
  const data = await res.json();
  return data.garments;
}

export async function selectGarment(garmentId: string): Promise<void> {
  const res = await fetch(`${API_BASE}/api/garments/select`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ garment_id: garmentId }),
  });
  if (!res.ok) throw new Error("Failed to select garment");
}

export async function deselectGarment(): Promise<void> {
  const res = await fetch(`${API_BASE}/api/garments/deselect`, {
    method: "POST",
  });
  if (!res.ok) throw new Error("Failed to deselect garment");
}

export async function fetchHealth(): Promise<HealthStatus> {
  const res = await fetch(`${API_BASE}/api/health`);
  if (!res.ok) throw new Error("Failed to fetch health");
  return res.json();
}

export function getGarmentThumbnailUrl(garmentId: string): string {
  return `${API_BASE}/api/garments/${garmentId}/thumbnail`;
}

export function getTryonHttpUrl(): string {
  return `${API_BASE}/tryon`;
}
