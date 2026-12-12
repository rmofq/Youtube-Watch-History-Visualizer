import type { WatchEvent } from "../ingestion/model";

const SAVED_ANALYSIS_KEY = "ywhv.savedAnalysis";

export interface SavedAnalysisSnapshot {
  version: 1;
  savedAtMs: number;
  fingerprint: string;
  sourceLabel: string;
  events: WatchEvent[];
  lengths: Record<string, number>;
}

export interface SavedAnalysisInfo {
  savedAtMs: number;
  fingerprint: string;
  sourceLabel: string;
  eventCount: number;
}

export function fingerprintEvents(events: WatchEvent[]): string {
  const canonical = [...events]
    .sort(
      (a, b) =>
        a.watchedAtMs - b.watchedAtMs ||
        a.videoId.localeCompare(b.videoId) ||
        a.title.localeCompare(b.title),
    )
    .map(
      (e) =>
        `${e.videoId}\u001f${e.watchedAtMs}\u001f${e.title}\u001f${e.channelName ?? ""}\u001f${e.url}`,
    )
    .join("\u001e");
  let hash1 = 0xdeadbeef;
  let hash2 = 0x41c6ce57;
  for (let i = 0; i < canonical.length; i += 1) {
    const ch = canonical.charCodeAt(i);
    hash1 = Math.imul(hash1 ^ ch, 2654435761);
    hash2 = Math.imul(hash2 ^ ch, 1597334677);
  }
  hash1 =
    Math.imul(hash1 ^ (hash1 >>> 16), 2246822507) ^ Math.imul(hash2 ^ (hash2 >>> 13), 3266489909);
  hash2 =
    Math.imul(hash2 ^ (hash2 >>> 16), 2246822507) ^ Math.imul(hash1 ^ (hash1 >>> 13), 3266489909);
  const combined = 4294967296 * (2097151 & hash2) + (hash1 >>> 0);
  return `${combined.toString(16)}:${canonical.length}`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function sanitizeLengths(value: unknown): Record<string, number> {
  if (!isRecord(value)) return {};
  const lengths: Record<string, number> = {};
  for (const [id, seconds] of Object.entries(value)) {
    if (typeof seconds === "number" && Number.isFinite(seconds) && seconds > 0) {
      lengths[id] = seconds;
    }
  }
  return lengths;
}

function isWatchEvent(value: unknown): value is WatchEvent {
  return (
    isRecord(value) &&
    typeof value.title === "string" &&
    typeof value.rawTitle === "string" &&
    typeof value.videoId === "string" &&
    typeof value.url === "string" &&
    (typeof value.channelName === "string" || value.channelName === null) &&
    (typeof value.channelUrl === "string" || value.channelUrl === null) &&
    typeof value.watchedAtMs === "number" &&
    Number.isFinite(value.watchedAtMs) &&
    typeof value.product === "string"
  );
}

export function loadSavedAnalysis(): SavedAnalysisSnapshot | null {
  try {
    const raw = localStorage.getItem(SAVED_ANALYSIS_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (
      !isRecord(parsed) ||
      parsed.version !== 1 ||
      typeof parsed.fingerprint !== "string" ||
      !Array.isArray(parsed.events) ||
      !parsed.events.every(isWatchEvent)
    ) {
      return null;
    }
    return {
      version: 1,
      savedAtMs: typeof parsed.savedAtMs === "number" ? parsed.savedAtMs : 0,
      fingerprint: parsed.fingerprint,
      sourceLabel: typeof parsed.sourceLabel === "string" ? parsed.sourceLabel : "",
      events: parsed.events,
      lengths: sanitizeLengths(parsed.lengths),
    };
  } catch {
    return null;
  }
}

export function saveSavedAnalysis(snapshot: SavedAnalysisSnapshot): boolean {
  try {
    localStorage.setItem(SAVED_ANALYSIS_KEY, JSON.stringify(snapshot));
    return true;
  } catch {
    return false;
  }
}

export function deleteSavedAnalysisStorage(): void {
  try {
    localStorage.removeItem(SAVED_ANALYSIS_KEY);
  } catch {
    // storage unavailable; nothing to delete
  }
}

export function toSavedAnalysisInfo(
  snapshot: SavedAnalysisSnapshot | null,
): SavedAnalysisInfo | null {
  if (!snapshot) return null;
  return {
    savedAtMs: snapshot.savedAtMs,
    fingerprint: snapshot.fingerprint,
    sourceLabel: snapshot.sourceLabel,
    eventCount: snapshot.events.length,
  };
}
