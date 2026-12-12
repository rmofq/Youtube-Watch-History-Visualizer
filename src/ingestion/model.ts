export const PHILIPPINE_TIME_ZONE = "Asia/Manila";
export const PHILIPPINE_OFFSET_MS = 8 * 60 * 60 * 1000;

export interface WatchEvent {
  title: string;
  rawTitle: string;
  videoId: string;
  url: string;
  channelName: string | null;
  channelUrl: string | null;
  watchedAtMs: number;
  product: string;
}

export interface ParseResult {
  events: WatchEvent[];
  skipped: number;
  warnings: string[];
  lengths?: Record<string, number>;
}

export function stripWatchedPrefix(title: string): string {
  return title.startsWith("Watched ") ? title.slice("Watched ".length) : title;
}

export function extractVideoId(url: string): string | null {
  const trimmed = url.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    const v = parsed.searchParams.get("v");
    if (v) return v;
    const segments = parsed.pathname.split("/").filter(Boolean);
    const kinds = new Set(["shorts", "live", "embed", "v", "clip"]);
    for (let i = 0; i < segments.length - 1; i += 1) {
      if (kinds.has(segments[i])) return segments[i + 1];
    }
    if (parsed.hostname === "youtu.be" && segments[0]) return segments[0];
    return null;
  } catch {
    const match = trimmed.match(/[?&]v=([\w-]{6,})/) ?? trimmed.match(/youtu\.be\/([\w-]{6,})/);
    return match ? match[1] : null;
  }
}

const phPartsFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: PHILIPPINE_TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
  weekday: "short",
});

const WEEKDAY_INDEX: Record<string, number> = {
  Sun: 0,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
};

export interface PhParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
  weekday: number;
  dateKey: string;
  monthKey: string;
}

export function phParts(watchedAtMs: number): PhParts {
  const parts = phPartsFormatter.formatToParts(new Date(watchedAtMs));
  const get = (type: string): string => parts.find((p) => p.type === type)?.value ?? "";
  const year = Number(get("year"));
  const month = Number(get("month"));
  const day = Number(get("day"));
  const mm = String(month).padStart(2, "0");
  const dd = String(day).padStart(2, "0");
  return {
    year,
    month,
    day,
    hour: Number(get("hour")),
    minute: Number(get("minute")),
    second: Number(get("second")),
    weekday: WEEKDAY_INDEX[get("weekday")] ?? 0,
    dateKey: `${year}-${mm}-${dd}`,
    monthKey: `${year}-${mm}`,
  };
}

export function phWallTimeToUtcMs(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
  second: number,
): number {
  return Date.UTC(year, month - 1, day, hour, minute, second) - PHILIPPINE_OFFSET_MS;
}

export function phDateKeyToUtcRange(dateKey: string): { startMs: number; endMs: number } {
  const [y, m, d] = dateKey.split("-").map(Number);
  const startMs = phWallTimeToUtcMs(y, m, d, 0, 0, 0);
  return { startMs, endMs: startMs + 24 * 60 * 60 * 1000 };
}

export function utcRangeToPhDateKey(ms: number): string {
  return phParts(ms).dateKey;
}
