import { describe, expect, it } from "vitest";
import type { WatchEvent } from "../ingestion/model";
import { phWallTimeToUtcMs } from "../ingestion/model";
import {
  bucketize,
  computeOverview,
  computeStreaks,
  filterEvents,
  hourlyDistribution,
  MAX_LENGTH_SECONDS,
  productGroupOf,
  weekKeyForDateKey,
} from "./aggregates";

function makeEvent(overrides: Partial<WatchEvent>): WatchEvent {
  return {
    title: "Video",
    rawTitle: "Watched Video",
    videoId: "vid-a",
    url: "https://www.youtube.com/watch?v=vid-a",
    channelName: "Channel A",
    channelUrl: null,
    watchedAtMs: phWallTimeToUtcMs(2026, 1, 1, 10, 0, 0),
    product: "YouTube",
    ...overrides,
  };
}

describe("bucketize", () => {
  it("buckets by Philippine day, month, and year", () => {
    const events = [
      makeEvent({ watchedAtMs: phWallTimeToUtcMs(2026, 1, 1, 23, 30, 0) }),
      makeEvent({
        videoId: "vid-b",
        url: "https://www.youtube.com/watch?v=vid-b",
        watchedAtMs: phWallTimeToUtcMs(2026, 1, 2, 0, 30, 0),
      }),
      makeEvent({
        videoId: "vid-c",
        url: "https://www.youtube.com/watch?v=vid-c",
        watchedAtMs: phWallTimeToUtcMs(2025, 12, 31, 12, 0, 0),
      }),
    ];
    expect(bucketize(events, {}, "day").map((b) => b.key)).toEqual([
      "2025-12-31",
      "2026-01-01",
      "2026-01-02",
    ]);
    expect(bucketize(events, {}, "month").map((b) => `${b.key}:${b.watches}`)).toEqual([
      "2025-12:1",
      "2026-01:2",
    ]);
    expect(bucketize(events, {}, "year").map((b) => `${b.key}:${b.watches}`)).toEqual([
      "2025:1",
      "2026:2",
    ]);
  });

  it("buckets by Monday-start week and by hour for timeline zoom", () => {
    const events = [
      makeEvent({ watchedAtMs: phWallTimeToUtcMs(2026, 1, 1, 10, 0, 0) }),
      makeEvent({ watchedAtMs: phWallTimeToUtcMs(2026, 1, 4, 12, 0, 0) }),
      makeEvent({ watchedAtMs: phWallTimeToUtcMs(2026, 1, 5, 9, 0, 0) }),
    ];
    expect(weekKeyForDateKey("2026-01-01")).toBe("2025-12-29");
    expect(weekKeyForDateKey("2026-01-04")).toBe("2025-12-29");
    expect(weekKeyForDateKey("2026-01-05")).toBe("2026-01-05");
    expect(bucketize(events, {}, "week").map((b) => `${b.key}:${b.watches}`)).toEqual([
      "2025-12-29:2",
      "2026-01-05:1",
    ]);
    const hourEvents = [
      makeEvent({ watchedAtMs: phWallTimeToUtcMs(2026, 1, 1, 10, 15, 0) }),
      makeEvent({ watchedAtMs: phWallTimeToUtcMs(2026, 1, 1, 10, 45, 0) }),
      makeEvent({ watchedAtMs: phWallTimeToUtcMs(2026, 1, 1, 23, 5, 0) }),
    ];
    expect(bucketize(hourEvents, {}, "hour").map((b) => `${b.key}:${b.watches}`)).toEqual([
      "2026-01-01T10:2",
      "2026-01-01T23:1",
    ]);
  });

  it("counts rewatches as events and tracks length coverage", () => {
    const events = [
      makeEvent({}),
      makeEvent({ watchedAtMs: phWallTimeToUtcMs(2026, 1, 1, 11, 0, 0) }),
      makeEvent({
        videoId: "vid-b",
        url: "https://www.youtube.com/watch?v=vid-b",
        watchedAtMs: phWallTimeToUtcMs(2026, 1, 1, 12, 0, 0),
      }),
    ];
    const [bucket] = bucketize(events, { "vid-a": 600 }, "day");
    expect(bucket.watches).toBe(3);
    expect(bucket.distinctVideos).toBe(2);
    expect(bucket.rewatches).toBe(1);
    expect(bucket.totalLengthSeconds).toBe(1200);
    expect(bucket.knownLengthWatches).toBe(2);
  });
});

describe("computeOverview", () => {
  it("summarizes totals, rankings, and unknown-length exclusion", () => {
    const events = [
      makeEvent({}),
      makeEvent({ watchedAtMs: phWallTimeToUtcMs(2026, 1, 2, 9, 0, 0) }),
      makeEvent({
        videoId: "vid-b",
        title: "Other",
        channelName: "Channel B",
        url: "https://www.youtube.com/watch?v=vid-b",
        watchedAtMs: phWallTimeToUtcMs(2026, 1, 2, 10, 0, 0),
      }),
      makeEvent({
        videoId: "vid-c",
        title: "No channel",
        channelName: null,
        url: "https://www.youtube.com/watch?v=vid-c",
        watchedAtMs: phWallTimeToUtcMs(2026, 1, 4, 10, 0, 0),
      }),
    ];
    const overview = computeOverview(events, { "vid-a": 300, "vid-b": 3600 });
    expect(overview.totalWatches).toBe(4);
    expect(overview.distinctVideos).toBe(3);
    expect(overview.rewatchEvents).toBe(1);
    expect(overview.totalLengthSeconds).toBe(4200);
    expect(overview.knownLengthWatches).toBe(3);
    expect(overview.lengthCoverage).toBeCloseTo(0.75);
    expect(overview.mostRewatched[0]?.videoId).toBe("vid-a");
    expect(overview.longestVideos[0]?.videoId).toBe("vid-b");
    expect(overview.topChannelsByLength[0]?.name).toBe("Channel B");
    expect(overview.distinctChannels).toBe(3);
  });
});

describe("overlong livestreams, products, and channel urls", () => {
  it("excludes lengths over 100 hours from totals, coverage, and longest lists", () => {
    const liveId = "live-stream-1";
    const events = [
      makeEvent({
        videoId: liveId,
        title: "LIVE: rolling coverage",
        channelName: "WION",
        url: `https://www.youtube.com/watch?v=${liveId}`,
      }),
      makeEvent({
        videoId: liveId,
        title: "LIVE: rolling coverage",
        channelName: "WION",
        url: `https://www.youtube.com/watch?v=${liveId}`,
        watchedAtMs: phWallTimeToUtcMs(2026, 1, 1, 11, 0, 0),
      }),
      makeEvent({
        videoId: "vid-normal",
        title: "Normal video",
        channelName: "Channel A",
        url: "https://www.youtube.com/watch?v=vid-normal",
        watchedAtMs: phWallTimeToUtcMs(2026, 1, 1, 12, 0, 0),
      }),
    ];
    const overview = computeOverview(events, {
      [liveId]: 4000 * 3600,
      "vid-normal": 600,
    });
    expect(overview.totalLengthSeconds).toBe(600);
    expect(overview.knownLengthWatches).toBe(1);
    expect(overview.excludedLongLengthWatches).toBe(2);
    expect(overview.lengthCoverage).toBeCloseTo(1 / 3);
    expect(overview.longestVideos.map((v) => v.videoId)).toEqual(["vid-normal"]);
    expect(overview.topChannelsByLength[0]?.name).toBe("Channel A");
    expect(overview.topChannelsByWatches[0]?.name).toBe("WION");
    expect(bucketize(events, { [liveId]: 4000 * 3600 }, "day")[0].totalLengthSeconds).toBe(0);
  });

  it("keeps a length of exactly 100 hours", () => {
    const events = [makeEvent({})];
    const overview = computeOverview(events, { "vid-a": MAX_LENGTH_SECONDS });
    expect(overview.totalLengthSeconds).toBe(MAX_LENGTH_SECONDS);
    expect(overview.excludedLongLengthWatches).toBe(0);
  });

  it("separates YouTube Music from YouTube and surfaces channel urls", () => {
    const events = [
      makeEvent({ channelUrl: "https://www.youtube.com/@channel-a" }),
      makeEvent({
        videoId: "song-1",
        title: "A song",
        url: "https://music.youtube.com/watch?v=song-1",
        channelName: "Some Artist",
        channelUrl: "https://www.youtube.com/channel/UCartist",
        product: "YouTube Music",
        watchedAtMs: phWallTimeToUtcMs(2026, 1, 1, 11, 0, 0),
      }),
      makeEvent({
        videoId: "song-1",
        title: "A song",
        url: "https://music.youtube.com/watch?v=song-1",
        channelName: "Some Artist",
        channelUrl: "https://www.youtube.com/channel/UCartist",
        product: "YouTube Music",
        watchedAtMs: phWallTimeToUtcMs(2026, 1, 1, 12, 0, 0),
      }),
    ];
    expect(productGroupOf(events[1])).toBe("music");
    expect(productGroupOf(events[0])).toBe("youtube");
    expect(filterEvents(events, { productGroup: "music" })).toHaveLength(2);
    expect(filterEvents(events, { productGroup: "youtube" })).toHaveLength(1);
    const overview = computeOverview(events, {});
    expect(overview.topChannelsByWatches.find((c) => c.name === "Channel A")?.url).toBe(
      "https://www.youtube.com/@channel-a",
    );
    expect(overview.mostRewatched[0]?.channelUrl).toBe("https://www.youtube.com/channel/UCartist");
    expect(overview.mostRewatched[0]?.productGroup).toBe("music");
  });
});

describe("streaks, distribution, and filters", () => {
  it("computes consecutive-day streaks in Philippine time", () => {
    const days = [1, 2, 3, 5, 6];
    const events = days.map((day) =>
      makeEvent({ watchedAtMs: phWallTimeToUtcMs(2026, 3, day, 8, 0, 0) }),
    );
    expect(computeStreaks(events)).toEqual({ longest: 3, latest: 2 });
    expect(hourlyDistribution(events)[8]).toBe(5);
  });

  it("filters by date range and channel substring", () => {
    const events = [
      makeEvent({
        channelName: "Cooking Daily",
        watchedAtMs: phWallTimeToUtcMs(2026, 5, 1, 8, 0, 0),
      }),
      makeEvent({
        videoId: "vid-b",
        channelName: "Tech Talk",
        url: "https://www.youtube.com/watch?v=vid-b",
        watchedAtMs: phWallTimeToUtcMs(2026, 5, 2, 8, 0, 0),
      }),
    ];
    expect(filterEvents(events, { channelQuery: "cook" })).toHaveLength(1);
    expect(filterEvents(events, { fromDateKey: "2026-05-02" })).toHaveLength(1);
    expect(filterEvents(events, { year: 2026, monthKey: "2026-05" })).toHaveLength(2);
  });
});
