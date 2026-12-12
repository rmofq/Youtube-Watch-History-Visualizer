import { BlobReader, TextWriter, ZipReader, type FileEntry } from "@zip.js/zip.js";
import { parseWatchHistoryCsv } from "./csv";
import {
  extractVideoId,
  phWallTimeToUtcMs,
  stripWatchedPrefix,
  type ParseResult,
  type WatchEvent,
} from "./model";

export interface InputFile {
  blob: Blob;
  name: string;
}

const MAX_ENTRY_BYTES = 512 * 1024 * 1024;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function asString(value: unknown): string | null {
  return typeof value === "string" && value.length > 0 ? value : null;
}

function eventFromFields(fields: {
  rawTitle: string;
  url: string;
  channelName: string | null;
  channelUrl: string | null;
  watchedAtMs: number;
  product: string;
}): WatchEvent {
  const videoId = extractVideoId(fields.url) ?? fields.url;
  return {
    title: stripWatchedPrefix(fields.rawTitle),
    rawTitle: fields.rawTitle,
    videoId,
    url: fields.url,
    channelName: fields.channelName,
    channelUrl: fields.channelUrl,
    watchedAtMs: fields.watchedAtMs,
    product: fields.product,
  };
}

export function parseWatchHistoryJson(text: string): ParseResult {
  const warnings: string[] = [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(text) as unknown;
  } catch {
    return { events: [], skipped: 0, warnings: ["watch-history.json is not valid JSON."] };
  }
  if (!Array.isArray(parsed)) {
    return { events: [], skipped: 0, warnings: ["watch-history.json is not a JSON array."] };
  }
  const events: WatchEvent[] = [];
  let skipped = 0;
  for (const item of parsed) {
    if (!isRecord(item)) {
      skipped += 1;
      continue;
    }
    const rawTitle = asString(item.title);
    const time = asString(item.time);
    const watchedAtMs = time ? Date.parse(time) : Number.NaN;
    if (!rawTitle || !Number.isFinite(watchedAtMs)) {
      skipped += 1;
      continue;
    }
    const url = asString(item.titleUrl) ?? "";
    let channelName: string | null = null;
    let channelUrl: string | null = null;
    if (Array.isArray(item.subtitles) && item.subtitles.length > 0) {
      const first: unknown = item.subtitles[0];
      if (isRecord(first)) {
        channelName = asString(first.name);
        channelUrl = asString(first.url);
      }
    }
    const product = Array.isArray(item.products) ? (asString(item.products[0]) ?? "") : "";
    events.push(eventFromFields({ rawTitle, url, channelName, channelUrl, watchedAtMs, product }));
  }
  events.sort((a, b) => a.watchedAtMs - b.watchedAtMs);
  return { events, skipped, warnings };
}

const HTML_ENTITIES: Record<string, string> = {
  "&amp;": "&",
  "&lt;": "<",
  "&gt;": ">",
  "&quot;": '"',
  "&#39;": "'",
  "&apos;": "'",
  "&nbsp;": " ",
};

export function decodeHtmlEntities(text: string): string {
  return text.replace(/&(amp|lt|gt|quot|#39|apos|nbsp);|&#(\d+);/g, (match, _named, code) => {
    if (code) return String.fromCodePoint(Number(code));
    return HTML_ENTITIES[match] ?? match;
  });
}

function stripTags(html: string): string {
  return decodeHtmlEntities(html.replace(/<[^>]*>/g, " "))
    .replace(/\s+/g, " ")
    .trim();
}

const MONTH_INDEX: Record<string, number> = {
  jan: 0,
  feb: 1,
  mar: 2,
  apr: 3,
  may: 4,
  jun: 5,
  jul: 6,
  aug: 7,
  sep: 8,
  sept: 8,
  oct: 9,
  nov: 10,
  dec: 11,
};

export function parseHtmlPhDate(text: string): number | null {
  const iso = text.match(/(\d{4})-(\d{2})-(\d{2})[T ](\d{1,2}):(\d{2})(?::(\d{2}))?/);
  if (iso) {
    return phWallTimeToUtcMs(
      Number(iso[1]),
      Number(iso[2]),
      Number(iso[3]),
      Number(iso[4]),
      Number(iso[5]),
      Number(iso[6] ?? 0),
    );
  }
  const monthFirst = text.match(
    /(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*\.?\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{4})(?:,?\s+(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(AM|PM))?/i,
  );
  const dayFirst =
    monthFirst ??
    text.match(
      /(\d{1,2})(?:st|nd|rd|th)?\s+(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*\.?,?\s+(\d{4})(?:,?\s+(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(AM|PM))?/i,
    );
  if (!dayFirst) return null;
  const isMonthFirst = monthFirst !== null;
  const monthWord = (isMonthFirst ? dayFirst[1] : dayFirst[2]).toLowerCase();
  const month = MONTH_INDEX[monthWord.slice(0, monthWord.startsWith("sept") ? 4 : 3)];
  if (month === undefined) return null;
  const day = Number(isMonthFirst ? dayFirst[2] : dayFirst[1]);
  const year = Number(dayFirst[3]);
  let hour = Number(dayFirst[4] ?? 0);
  const minute = Number(dayFirst[5] ?? 0);
  const second = Number(dayFirst[6] ?? 0);
  const ampm = dayFirst[7]?.toUpperCase();
  if (ampm === "PM" && hour < 12) hour += 12;
  if (ampm === "AM" && hour === 12) hour = 0;
  return phWallTimeToUtcMs(year, month + 1, day, hour, minute, second);
}

export function parseWatchHistoryHtml(text: string): ParseResult {
  const warnings: string[] = [
    "HTML history timestamps are interpreted as Philippine Time; unparsable rows are skipped.",
  ];
  const anchorRe = /<a\s[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi;
  const matches = [...text.matchAll(anchorRe)];
  const events: WatchEvent[] = [];
  let skipped = 0;
  for (let i = 0; i < matches.length; i += 1) {
    const match = matches[i];
    const url = decodeHtmlEntities(match[1]).replace(/&amp;/g, "&");
    if (!/(youtube\.com\/(watch|shorts|live)|youtu\.be\/)/i.test(url)) continue;
    const segmentEnd = matches[i + 1]
      ? matches[i + 1].index
      : Math.min(text.length, match.index + match[0].length + 1200);
    const following = stripTags(text.slice(match.index + match[0].length, segmentEnd));
    const watchedAtMs = parseHtmlPhDate(following);
    const rawTitle = stripTags(match[2]);
    if (!rawTitle || watchedAtMs === null) {
      skipped += 1;
      continue;
    }
    const lines = following.split(
      /\s{2,}|(?=Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec\s+\d)/i,
    );
    const dateLine = lines.find((line) => parseHtmlPhDate(line) !== null);
    const channelCandidate = lines
      .map((line) => line.trim())
      .find(
        (line) =>
          line.length > 0 && line !== dateLine && !/^watched\b/i.test(line) && line !== "YouTube",
      );
    events.push(
      eventFromFields({
        rawTitle,
        url,
        channelName: channelCandidate ?? null,
        channelUrl: null,
        watchedAtMs,
        product: "YouTube",
      }),
    );
  }
  events.sort((a, b) => a.watchedAtMs - b.watchedAtMs);
  return { events, skipped, warnings };
}

async function blobStartsWithZipMagic(blob: Blob): Promise<boolean> {
  const head = new Uint8Array(await blob.slice(0, 4).arrayBuffer());
  return head[0] === 0x50 && head[1] === 0x4b;
}

async function readZipEntryText(
  blob: Blob,
): Promise<{ text: string; kind: "json" | "html" | "csv" }> {
  const reader = new ZipReader(new BlobReader(blob));
  try {
    const entries = await reader.getEntries();
    const basename = (name: string): string => name.split(/[\\/]/).pop()?.toLowerCase() ?? "";
    const fileEntries = entries.filter((e): e is FileEntry => "getData" in e);
    const jsonEntry = fileEntries.find((e) => basename(e.filename) === "watch-history.json");
    const htmlEntry = fileEntries.find((e) => basename(e.filename) === "watch-history.html");
    const csvEntry = fileEntries.find((e) => basename(e.filename).endsWith(".csv"));
    const entry = jsonEntry ?? htmlEntry ?? csvEntry;
    if (!entry) {
      throw new Error(
        "No watch-history.json, watch-history.html, or backup CSV (.csv) found in this zip.",
      );
    }
    if (entry.uncompressedSize > MAX_ENTRY_BYTES) {
      throw new Error("The watch history entry is larger than the supported 512 MB limit.");
    }
    const kind = jsonEntry ? "json" : htmlEntry ? "html" : "csv";
    return { text: await entry.getData(new TextWriter()), kind };
  } finally {
    await reader.close();
  }
}

export async function parseInputFile(input: InputFile): Promise<ParseResult> {
  const lowerName = input.name.toLowerCase();
  const isZip = lowerName.endsWith(".zip") || (await blobStartsWithZipMagic(input.blob));
  if (isZip) {
    const { text, kind } = await readZipEntryText(input.blob);
    if (kind === "csv") return parseWatchHistoryCsv(text);
    return kind === "html" ? parseWatchHistoryHtml(text) : parseWatchHistoryJson(text);
  }
  const text = await input.blob.text();
  if (lowerName.endsWith(".html") || lowerName.endsWith(".htm")) {
    return parseWatchHistoryHtml(text);
  }
  if (lowerName.endsWith(".csv")) {
    return parseWatchHistoryCsv(text);
  }
  return parseWatchHistoryJson(text);
}

export async function parseInputFiles(inputs: InputFile[]): Promise<ParseResult> {
  const all: ParseResult = { events: [], skipped: 0, warnings: [], lengths: {} };
  for (const input of inputs) {
    const result = await parseInputFile(input);
    all.events.push(...result.events);
    all.skipped += result.skipped;
    all.warnings.push(...result.warnings);
    if (result.lengths) Object.assign(all.lengths ?? {}, result.lengths);
  }
  all.events.sort((a, b) => a.watchedAtMs - b.watchedAtMs);
  return all;
}
