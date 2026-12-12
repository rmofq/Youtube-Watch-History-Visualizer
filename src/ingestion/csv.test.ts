import { describe, expect, it } from "vitest";
import { buildWatchHistoryCsv, parseWatchHistoryCsv } from "./csv";
import type { WatchEvent } from "./model";

const events: WatchEvent[] = [
  {
    title: 'Video, with "commas" and quotes',
    rawTitle: 'Watched Video, with "commas" and quotes',
    videoId: "abc123XYZ_-",
    url: "https://www.youtube.com/watch?v=abc123XYZ_-",
    channelName: "Channel, One",
    channelUrl: "https://www.youtube.com/@channelone",
    watchedAtMs: Date.UTC(2026, 0, 15, 14, 30, 0),
    product: "YouTube",
  },
  {
    title: "Second video\nwith newline",
    rawTitle: "Watched Second video\nwith newline",
    videoId: "xyz987ABC_-",
    url: "https://youtu.be/xyz987ABC_-",
    channelName: null,
    channelUrl: null,
    watchedAtMs: Date.UTC(2026, 0, 16, 2, 0, 0),
    product: "YouTube",
  },
];

describe("watch history backup CSV round trip", () => {
  it("exports events with known lengths and parses them back", () => {
    const csv = buildWatchHistoryCsv(events, { "abc123XYZ_-": 253 });
    const result = parseWatchHistoryCsv(csv);
    expect(result.skipped).toBe(0);
    expect(result.events).toHaveLength(2);
    expect(result.events[0].title).toBe('Video, with "commas" and quotes');
    expect(result.events[0].videoId).toBe("abc123XYZ_-");
    expect(result.events[0].channelName).toBe("Channel, One");
    expect(result.events[0].watchedAtMs).toBe(events[0].watchedAtMs);
    expect(result.events[1].title).toBe("Second video\nwith newline");
    expect(result.events[1].channelName).toBeNull();
    expect(result.lengths).toEqual({ "abc123XYZ_-": 253 });
  });

  it("falls back to the Philippine-Time column when UTC is unusable", () => {
    const csv = [
      "watched_at_utc,watched_at_ph,title,video_id,url,channel_name,channel_url,length_seconds,product",
      ",2026-01-15T22:30:00,PH fallback,phvid123456,https://youtu.be/phvid123456,,,,YouTube",
    ].join("\r\n");
    const result = parseWatchHistoryCsv(csv);
    expect(result.events).toHaveLength(1);
    expect(result.events[0].watchedAtMs).toBe(Date.UTC(2026, 0, 15, 14, 30, 0));
  });

  it("rejects CSVs that are not app backup exports", () => {
    const result = parseWatchHistoryCsv("a,b,c\n1,2,3");
    expect(result.events).toHaveLength(0);
    expect(result.warnings.length).toBeGreaterThan(0);
  });

  it("skips malformed rows instead of failing the whole file", () => {
    const csv = [
      buildWatchHistoryCsv(events, {}).split("\r\n")[0],
      "not-a-date,also-not-a-date,Broken row,,,,,,",
      `${new Date(events[0].watchedAtMs).toISOString()},2026-01-15T22:30:00,Good row,good1234567,https://youtu.be/good1234567,,,,`,
    ].join("\r\n");
    const result = parseWatchHistoryCsv(csv);
    expect(result.events).toHaveLength(1);
    expect(result.events[0].title).toBe("Good row");
    expect(result.skipped).toBe(1);
  });
});
