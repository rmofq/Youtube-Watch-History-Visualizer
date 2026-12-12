import {
  extractVideoId,
  phParts,
  phWallTimeToUtcMs,
  type ParseResult,
  type WatchEvent,
} from "./model";

export const WATCH_HISTORY_CSV_HEADER = [
  "watched_at_utc",
  "watched_at_ph",
  "title",
  "video_id",
  "url",
  "channel_name",
  "channel_url",
  "length_seconds",
  "product",
] as const;

function escapeCsvField(value: string): string {
  return /[",\n\r]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}

function phWallTimeString(watchedAtMs: number): string {
  const parts = phParts(watchedAtMs);
  const pad = (n: number): string => String(n).padStart(2, "0");
  return `${parts.dateKey}T${pad(parts.hour)}:${pad(parts.minute)}:${pad(parts.second)}`;
}

export function buildWatchHistoryCsv(
  events: WatchEvent[],
  lengths: Record<string, number>,
): string {
  const sorted = [...events].sort((a, b) => a.watchedAtMs - b.watchedAtMs);
  const lines = [WATCH_HISTORY_CSV_HEADER.join(",")];
  for (const event of sorted) {
    const lengthSeconds = lengths[event.videoId];
    lines.push(
      [
        new Date(event.watchedAtMs).toISOString(),
        phWallTimeString(event.watchedAtMs),
        escapeCsvField(event.title),
        escapeCsvField(event.videoId),
        escapeCsvField(event.url),
        escapeCsvField(event.channelName ?? ""),
        escapeCsvField(event.channelUrl ?? ""),
        lengthSeconds !== undefined && Number.isFinite(lengthSeconds)
          ? String(Math.round(lengthSeconds))
          : "",
        escapeCsvField(event.product),
      ].join(","),
    );
  }
  return lines.join("\r\n");
}

function parseCsvRows(text: string): string[][] {
  const source = text.startsWith("\uFEFF") ? text.slice(1) : text;
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;
  let fieldStarted = false;
  for (let i = 0; i < source.length; i += 1) {
    const ch = source[i];
    if (inQuotes) {
      if (ch === '"') {
        if (source[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
      continue;
    }
    if (ch === '"' && field.length === 0 && !fieldStarted) {
      inQuotes = true;
      fieldStarted = true;
    } else if (ch === ",") {
      row.push(field);
      field = "";
      fieldStarted = false;
    } else if (ch === "\r") {
      if (source[i + 1] === "\n") i += 1;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
      fieldStarted = false;
    } else if (ch === "\n") {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
      fieldStarted = false;
    } else {
      field += ch;
      fieldStarted = true;
    }
  }
  if (fieldStarted || field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}

function parsePhWallTime(value: string): number | null {
  const match = value.trim().match(/^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2}))?/);
  if (!match) return null;
  const [, year, month, day, hour, minute, second] = match;
  return phWallTimeToUtcMs(
    Number(year),
    Number(month),
    Number(day),
    Number(hour),
    Number(minute),
    Number(second ?? 0),
  );
}

const COLUMN_ALIASES: Record<string, string[]> = {
  watched_at_utc: ["watched_at_utc", "watched_at", "timestamp", "time", "date"],
  watched_at_ph: ["watched_at_ph"],
  title: ["title"],
  video_id: ["video_id", "videoid", "video id", "id"],
  url: ["url", "titleurl", "title_url", "link"],
  channel_name: ["channel_name", "channel", "channelname", "channel name"],
  channel_url: ["channel_url", "channelurl", "channel url"],
  length_seconds: ["length_seconds", "length", "duration_seconds", "duration", "length (seconds)"],
  product: ["product"],
};

export function parseWatchHistoryCsv(text: string): ParseResult {
  const rows = parseCsvRows(text).filter((r) => r.some((cell) => cell.trim().length > 0));
  if (rows.length === 0) {
    return { events: [], skipped: 0, warnings: ["CSV file is empty."], lengths: {} };
  }
  const header = rows[0].map((cell) => cell.trim().toLowerCase());
  const columnIndex = new Map<string, number>();
  for (const [canonical, aliases] of Object.entries(COLUMN_ALIASES)) {
    const index = aliases.map((a) => header.indexOf(a)).find((i) => i >= 0);
    if (index !== undefined) columnIndex.set(canonical, index);
  }
  const titleIndex = columnIndex.get("title");
  const utcIndex = columnIndex.get("watched_at_utc");
  const phIndex = columnIndex.get("watched_at_ph");
  if (titleIndex === undefined || (utcIndex === undefined && phIndex === undefined)) {
    return {
      events: [],
      skipped: 0,
      warnings: [
        "This CSV is not a Youtube Watch History Visualizer backup export. Use Export backup CSV in the app, or import a Google Takeout zip / watch-history.json / watch-history.html instead.",
      ],
      lengths: {},
    };
  }
  const cell = (row: string[], canonical: string): string => {
    const index = columnIndex.get(canonical);
    return index === undefined ? "" : (row[index] ?? "").trim();
  };
  const events: WatchEvent[] = [];
  const lengths: Record<string, number> = {};
  let skipped = 0;
  for (let r = 1; r < rows.length; r += 1) {
    const row = rows[r];
    const title = (row[titleIndex] ?? "").trim();
    const utcValue = utcIndex === undefined ? "" : (row[utcIndex] ?? "").trim();
    const phValue = phIndex === undefined ? "" : (row[phIndex] ?? "").trim();
    const watchedAtMs = (utcValue ? Date.parse(utcValue) : Number.NaN) || parsePhWallTime(phValue);
    if (!title || !Number.isFinite(watchedAtMs) || watchedAtMs === null) {
      skipped += 1;
      continue;
    }
    const url = cell(row, "url");
    const videoId = cell(row, "video_id") || extractVideoId(url) || url;
    const channelName = cell(row, "channel_name");
    const channelUrl = cell(row, "channel_url");
    events.push({
      title,
      rawTitle: title,
      videoId,
      url,
      channelName: channelName || null,
      channelUrl: channelUrl || null,
      watchedAtMs,
      product: cell(row, "product") || "YouTube",
    });
    const lengthValue = Number(cell(row, "length_seconds"));
    if (Number.isFinite(lengthValue) && lengthValue > 0) {
      lengths[videoId] = Math.round(lengthValue);
    }
  }
  events.sort((a, b) => a.watchedAtMs - b.watchedAtMs);
  return { events, skipped, warnings: [], lengths };
}
