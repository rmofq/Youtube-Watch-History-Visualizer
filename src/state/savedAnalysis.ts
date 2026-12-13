import type { WatchEvent } from "../ingestion/model";

const SAVED_ANALYSIS_KEY = "ywhv.savedAnalysis";
const SAVED_ANALYSES_KEY = "ywhv.savedAnalyses";

export const MAX_SAVED_ANALYSES = 10;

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

function parseSnapshot(value: unknown): SavedAnalysisSnapshot | null {
  if (
    !isRecord(value) ||
    value.version !== 1 ||
    typeof value.fingerprint !== "string" ||
    !Array.isArray(value.events) ||
    !value.events.every(isWatchEvent)
  ) {
    return null;
  }
  return {
    version: 1,
    savedAtMs: typeof value.savedAtMs === "number" ? value.savedAtMs : 0,
    fingerprint: value.fingerprint,
    sourceLabel: typeof value.sourceLabel === "string" ? value.sourceLabel : "",
    events: value.events,
    lengths: sanitizeLengths(value.lengths),
  };
}

function loadLegacySavedAnalysis(): SavedAnalysisSnapshot | null {
  try {
    const raw = localStorage.getItem(SAVED_ANALYSIS_KEY);
    if (!raw) return null;
    return parseSnapshot(JSON.parse(raw) as unknown);
  } catch {
    return null;
  }
}

function persistSavedAnalyses(list: SavedAnalysisSnapshot[]): SavedAnalysisSnapshot[] {
  let trimmed = [...list].sort((a, b) => b.savedAtMs - a.savedAtMs).slice(0, MAX_SAVED_ANALYSES);
  while (trimmed.length > 0) {
    try {
      localStorage.setItem(SAVED_ANALYSES_KEY, JSON.stringify(trimmed));
      return trimmed;
    } catch {
      trimmed = trimmed.slice(0, -1);
    }
  }
  try {
    localStorage.removeItem(SAVED_ANALYSES_KEY);
  } catch {
    // storage unavailable; nothing to persist
  }
  return [];
}

export function loadSavedAnalyses(): SavedAnalysisSnapshot[] {
  try {
    const raw = localStorage.getItem(SAVED_ANALYSES_KEY);
    if (raw) {
      const parsed: unknown = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        const seen = new Set<string>();
        const list: SavedAnalysisSnapshot[] = [];
        for (const item of parsed) {
          const snapshot = parseSnapshot(item);
          if (snapshot && !seen.has(snapshot.fingerprint)) {
            seen.add(snapshot.fingerprint);
            list.push(snapshot);
          }
        }
        return list.sort((a, b) => b.savedAtMs - a.savedAtMs);
      }
    }
  } catch {
    // fall through to legacy migration
  }
  const legacy = loadLegacySavedAnalysis();
  if (legacy) {
    persistSavedAnalyses([legacy]);
    try {
      localStorage.removeItem(SAVED_ANALYSIS_KEY);
    } catch {
      // storage unavailable; migration will retry next load
    }
    return [legacy];
  }
  return [];
}

export function loadSavedAnalysis(): SavedAnalysisSnapshot | null {
  return loadSavedAnalyses()[0] ?? null;
}

export function upsertSavedAnalysis(snapshot: SavedAnalysisSnapshot): SavedAnalysisSnapshot[] {
  const rest = loadSavedAnalyses().filter((s) => s.fingerprint !== snapshot.fingerprint);
  return persistSavedAnalyses([snapshot, ...rest]);
}

export function deleteSavedAnalysisByFingerprint(fingerprint: string): SavedAnalysisSnapshot[] {
  return persistSavedAnalyses(loadSavedAnalyses().filter((s) => s.fingerprint !== fingerprint));
}

export function deleteSavedAnalysesStorage(): void {
  try {
    localStorage.removeItem(SAVED_ANALYSES_KEY);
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
