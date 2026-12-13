import { phParts, type WatchEvent } from "../ingestion/model";

export type LengthMap = Readonly<Record<string, number>>;
export type Granularity = "day" | "week" | "month" | "year" | "hour";

export const UNKNOWN_CHANNEL = "Unknown channel";

export const MAX_LENGTH_SECONDS = 100 * 3600;

export type ProductGroup = "youtube" | "music";

export function productGroupOf(event: WatchEvent): ProductGroup {
  return /music/i.test(event.product ?? "") ? "music" : "youtube";
}

export interface BucketStat {
  key: string;
  watches: number;
  distinctVideos: number;
  rewatches: number;
  knownLengthWatches: number;
  totalLengthSeconds: number;
  avgLengthSeconds: number | null;
  channelCount: number;
}

export interface ChannelStat {
  name: string;
  url: string | null;
  watches: number;
  distinctVideos: number;
  knownLengthWatches: number;
  totalLengthSeconds: number;
  avgLengthSeconds: number | null;
}

export interface VideoStat {
  videoId: string;
  title: string;
  url: string;
  channelName: string | null;
  channelUrl: string | null;
  productGroup: ProductGroup;
  watches: number;
  lengthSeconds: number | null;
  firstWatchedAtMs: number;
}

export interface DurationBucket {
  label: string;
  minSeconds: number;
  maxSeconds: number;
  count: number;
}

export interface Overview {
  totalWatches: number;
  distinctVideos: number;
  rewatchEvents: number;
  rewatchRate: number;
  distinctChannels: number;
  activeDays: number;
  longestStreakDays: number;
  latestStreakDays: number;
  dateFromMs: number | null;
  dateToMs: number | null;
  totalLengthSeconds: number;
  knownLengthWatches: number;
  excludedLongLengthWatches: number;
  lengthCoverage: number;
  avgLengthSeconds: number | null;
  medianLengthSeconds: number | null;
  topChannelsByWatches: ChannelStat[];
  topChannelsByLength: ChannelStat[];
  mostRewatched: VideoStat[];
  longestVideos: VideoStat[];
  durationHistogram: DurationBucket[];
}

export interface EventFilter {
  fromDateKey?: string | null;
  toDateKey?: string | null;
  channelQuery?: string | null;
  productGroup?: ProductGroup | null;
  year?: number | null;
  monthKey?: string | null;
  dateKey?: string | null;
}

export function channelOf(event: WatchEvent): string {
  return event.channelName && event.channelName.trim().length > 0
    ? event.channelName
    : UNKNOWN_CHANNEL;
}

export function lengthOf(event: WatchEvent, lengths: LengthMap): number | null {
  const value = lengths[event.videoId];
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) return null;
  return value > MAX_LENGTH_SECONDS ? null : value;
}

export function filterEvents(events: readonly WatchEvent[], filter: EventFilter): WatchEvent[] {
  const query = filter.channelQuery?.trim().toLowerCase() ?? "";
  return events.filter((event) => {
    const parts = phParts(event.watchedAtMs);
    if (filter.fromDateKey && parts.dateKey < filter.fromDateKey) return false;
    if (filter.toDateKey && parts.dateKey > filter.toDateKey) return false;
    if (filter.year !== null && filter.year !== undefined && parts.year !== filter.year)
      return false;
    if (filter.monthKey && parts.monthKey !== filter.monthKey) return false;
    if (filter.dateKey && parts.dateKey !== filter.dateKey) return false;
    if (query && !channelOf(event).toLowerCase().includes(query)) return false;
    if (filter.productGroup && productGroupOf(event) !== filter.productGroup) return false;
    return true;
  });
}

interface Accumulator {
  watches: number;
  videoIds: Set<string>;
  channels: Set<string>;
  knownLengthWatches: number;
  totalLengthSeconds: number;
}

function newAccumulator(): Accumulator {
  return {
    watches: 0,
    videoIds: new Set(),
    channels: new Set(),
    knownLengthWatches: 0,
    totalLengthSeconds: 0,
  };
}

function addTo(acc: Accumulator, event: WatchEvent, lengths: LengthMap): void {
  acc.watches += 1;
  acc.videoIds.add(event.videoId);
  acc.channels.add(channelOf(event));
  const length = lengthOf(event, lengths);
  if (length !== null) {
    acc.knownLengthWatches += 1;
    acc.totalLengthSeconds += length;
  }
}

function toBucketStat(key: string, acc: Accumulator): BucketStat {
  return {
    key,
    watches: acc.watches,
    distinctVideos: acc.videoIds.size,
    rewatches: acc.watches - acc.videoIds.size,
    knownLengthWatches: acc.knownLengthWatches,
    totalLengthSeconds: acc.totalLengthSeconds,
    avgLengthSeconds:
      acc.knownLengthWatches > 0 ? acc.totalLengthSeconds / acc.knownLengthWatches : null,
    channelCount: acc.channels.size,
  };
}

export function bucketize(
  events: readonly WatchEvent[],
  lengths: LengthMap,
  granularity: Granularity,
): BucketStat[] {
  const buckets = new Map<string, Accumulator>();
  for (const event of events) {
    const parts = phParts(event.watchedAtMs);
    const key =
      granularity === "day"
        ? parts.dateKey
        : granularity === "week"
          ? weekKeyForDateKey(parts.dateKey)
          : granularity === "hour"
            ? `${parts.dateKey}T${String(parts.hour).padStart(2, "0")}`
            : granularity === "month"
              ? parts.monthKey
              : String(parts.year);
    let acc = buckets.get(key);
    if (!acc) {
      acc = newAccumulator();
      buckets.set(key, acc);
    }
    addTo(acc, event, lengths);
  }
  return [...buckets.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, acc]) => toBucketStat(key, acc));
}

function dateKeyToDayNumber(dateKey: string): number {
  const [y, m, d] = dateKey.split("-").map(Number);
  return Math.round(Date.UTC(y, m - 1, d) / 86400000);
}

export function dayNumberToDateKey(dayNumber: number): string {
  return new Date(dayNumber * 86400000).toISOString().slice(0, 10);
}

export function weekKeyForDateKey(dateKey: string): string {
  const dayNumber = dateKeyToDayNumber(dateKey);
  const weekday = new Date(dayNumber * 86400000).getUTCDay();
  const offsetToMonday = (weekday + 6) % 7;
  return dayNumberToDateKey(dayNumber - offsetToMonday);
}

export function computeStreaks(events: readonly WatchEvent[]): { longest: number; latest: number } {
  const days = [...new Set(events.map((e) => phParts(e.watchedAtMs).dateKey))].sort();
  if (days.length === 0) return { longest: 0, latest: 0 };
  let longest = 1;
  let run = 1;
  for (let i = 1; i < days.length; i += 1) {
    if (dateKeyToDayNumber(days[i]) - dateKeyToDayNumber(days[i - 1]) === 1) {
      run += 1;
    } else {
      run = 1;
    }
    longest = Math.max(longest, run);
  }
  return { longest, latest: run };
}

const DURATION_BUCKETS: { label: string; minSeconds: number; maxSeconds: number }[] = [
  { label: "<1m", minSeconds: 0, maxSeconds: 60 },
  { label: "1–5m", minSeconds: 60, maxSeconds: 300 },
  { label: "5–15m", minSeconds: 300, maxSeconds: 900 },
  { label: "15–30m", minSeconds: 900, maxSeconds: 1800 },
  { label: "30–60m", minSeconds: 1800, maxSeconds: 3600 },
  { label: "1h+", minSeconds: 3600, maxSeconds: Number.POSITIVE_INFINITY },
];

export function computeOverview(events: readonly WatchEvent[], lengths: LengthMap): Overview {
  const videoIds = new Set<string>();
  const channels = new Set<string>();
  let totalLengthSeconds = 0;
  let knownLengthWatches = 0;
  let excludedLongLengthWatches = 0;
  const knownLengths: number[] = [];
  const channelAcc = new Map<
    string,
    { watches: number; videos: Set<string>; known: number; length: number; url: string | null }
  >();
  const videoAcc = new Map<string, VideoStat>();

  for (const event of events) {
    videoIds.add(event.videoId);
    const channelName = channelOf(event);
    channels.add(channelName);
    const rawLength = lengths[event.videoId];
    if (typeof rawLength === "number" && rawLength > MAX_LENGTH_SECONDS) {
      excludedLongLengthWatches += 1;
    }
    const length = lengthOf(event, lengths);
    if (length !== null) {
      totalLengthSeconds += length;
      knownLengthWatches += 1;
      knownLengths.push(length);
    }
    let ch = channelAcc.get(channelName);
    if (!ch) {
      ch = {
        watches: 0,
        videos: new Set(),
        known: 0,
        length: 0,
        url: event.channelUrl && event.channelUrl.trim().length > 0 ? event.channelUrl : null,
      };
      channelAcc.set(channelName, ch);
    }
    if (!ch.url && event.channelUrl && event.channelUrl.trim().length > 0) {
      ch.url = event.channelUrl;
    }
    ch.watches += 1;
    ch.videos.add(event.videoId);
    if (length !== null) {
      ch.known += 1;
      ch.length += length;
    }
    let video = videoAcc.get(event.videoId);
    if (!video) {
      video = {
        videoId: event.videoId,
        title: event.title,
        url: event.url,
        channelName: event.channelName,
        channelUrl: event.channelUrl,
        productGroup: productGroupOf(event),
        watches: 0,
        lengthSeconds: length,
        firstWatchedAtMs: event.watchedAtMs,
      };
      videoAcc.set(event.videoId, video);
    }
    if (!video.channelUrl && event.channelUrl) video.channelUrl = event.channelUrl;
    video.watches += 1;
    if (video.lengthSeconds === null) video.lengthSeconds = length;
    video.firstWatchedAtMs = Math.min(video.firstWatchedAtMs, event.watchedAtMs);
  }

  const channelStats: ChannelStat[] = [...channelAcc.entries()].map(([name, acc]) => ({
    name,
    url: acc.url,
    watches: acc.watches,
    distinctVideos: acc.videos.size,
    knownLengthWatches: acc.known,
    totalLengthSeconds: acc.length,
    avgLengthSeconds: acc.known > 0 ? acc.length / acc.known : null,
  }));
  const byWatches = [...channelStats].sort((a, b) => b.watches - a.watches);
  const byLength = [...channelStats].sort((a, b) => b.totalLengthSeconds - a.totalLengthSeconds);
  const videos = [...videoAcc.values()];
  const mostRewatched = videos
    .filter((v) => v.watches > 1)
    .sort((a, b) => b.watches - a.watches)
    .slice(0, 15);
  const longestVideos = videos
    .filter((v) => v.lengthSeconds !== null)
    .sort((a, b) => (b.lengthSeconds ?? 0) - (a.lengthSeconds ?? 0))
    .slice(0, 15);

  const histogram: DurationBucket[] = DURATION_BUCKETS.map((b) => ({ ...b, count: 0 }));
  for (const event of events) {
    const length = lengthOf(event, lengths);
    if (length === null) continue;
    const bucket = histogram.find((b) => length >= b.minSeconds && length < b.maxSeconds);
    if (bucket) bucket.count += 1;
  }

  const streaks = computeStreaks(events);
  const sortedLengths = [...knownLengths].sort((a, b) => a - b);
  const median =
    sortedLengths.length === 0
      ? null
      : sortedLengths.length % 2 === 1
        ? sortedLengths[Math.floor(sortedLengths.length / 2)]
        : (sortedLengths[sortedLengths.length / 2 - 1] + sortedLengths[sortedLengths.length / 2]) /
          2;

  return {
    totalWatches: events.length,
    distinctVideos: videoIds.size,
    rewatchEvents: events.length - videoIds.size,
    rewatchRate: events.length > 0 ? (events.length - videoIds.size) / events.length : 0,
    distinctChannels: channels.size,
    activeDays: new Set(events.map((e) => phParts(e.watchedAtMs).dateKey)).size,
    longestStreakDays: streaks.longest,
    latestStreakDays: streaks.latest,
    dateFromMs: events.length > 0 ? Math.min(...events.map((e) => e.watchedAtMs)) : null,
    dateToMs: events.length > 0 ? Math.max(...events.map((e) => e.watchedAtMs)) : null,
    totalLengthSeconds,
    knownLengthWatches,
    excludedLongLengthWatches,
    lengthCoverage: events.length > 0 ? knownLengthWatches / events.length : 0,
    avgLengthSeconds: knownLengthWatches > 0 ? totalLengthSeconds / knownLengthWatches : null,
    medianLengthSeconds: median,
    topChannelsByWatches: byWatches.slice(0, 15),
    topChannelsByLength: byLength.slice(0, 15),
    mostRewatched,
    longestVideos,
    durationHistogram: histogram,
  };
}

export function hourWeekdayMatrix(events: readonly WatchEvent[]): number[][] {
  const matrix: number[][] = Array.from({ length: 7 }, () => Array.from({ length: 24 }, () => 0));
  for (const event of events) {
    const parts = phParts(event.watchedAtMs);
    matrix[parts.weekday][parts.hour] += 1;
  }
  return matrix;
}

export function hourlyDistribution(events: readonly WatchEvent[]): number[] {
  const hours = hourWeekdayMatrix(events);
  return Array.from({ length: 24 }, (_, h) => hours.reduce((sum, row) => sum + row[h], 0));
}

export function weekdayDistribution(events: readonly WatchEvent[]): number[] {
  const hours = hourWeekdayMatrix(events);
  return hours.map((row) => row.reduce((a, b) => a + b, 0));
}

export function availableYears(events: readonly WatchEvent[]): number[] {
  return [...new Set(events.map((e) => phParts(e.watchedAtMs).year))].sort((a, b) => a - b);
}

export function eventsOnDay(events: readonly WatchEvent[], dateKey: string): WatchEvent[] {
  return filterEvents(events, { dateKey }).sort((a, b) => a.watchedAtMs - b.watchedAtMs);
}
