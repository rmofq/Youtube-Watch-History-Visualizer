import { describe, expect, it } from "vitest";
import { parseWatchHistoryHtml, parseWatchHistoryJson } from "./takeout";
import { extractVideoId, phParts } from "./model";

describe("parseWatchHistoryJson", () => {
  it("strips the Watched prefix, keeps rewatches, and tolerates missing subtitles", () => {
    const json = JSON.stringify([
      {
        header: "YouTube",
        title: "Watched First Video",
        titleUrl: "https://www.youtube.com/watch?v=abc123XYZ_-",
        subtitles: [{ name: "Channel One", url: "https://www.youtube.com/channel/UC1" }],
        time: "2026-01-01T16:30:00.000Z",
        products: ["YouTube"],
        activityControls: ["YouTube watch history"],
      },
      {
        header: "YouTube",
        title: "Watched First Video",
        titleUrl: "https://www.youtube.com/watch?v=abc123XYZ_-",
        time: "2026-01-02T01:00:00.000Z",
        products: ["YouTube"],
        activityControls: ["YouTube watch history"],
      },
      {
        header: "YouTube",
        title: "Watched a Short",
        titleUrl: "https://www.youtube.com/shorts/short12345",
        subtitles: [{ name: "Channel Two", url: "https://www.youtube.com/channel/UC2" }],
        time: "not-a-date",
        products: ["YouTube"],
        activityControls: ["YouTube watch history"],
      },
    ]);
    const result = parseWatchHistoryJson(json);
    expect(result.events).toHaveLength(2);
    expect(result.skipped).toBe(1);
    expect(result.events[0].title).toBe("First Video");
    expect(result.events[0].videoId).toBe("abc123XYZ_-");
    expect(result.events[0].channelName).toBe("Channel One");
    expect(result.events[1].channelName).toBeNull();
    expect(result.events[1].videoId).toBe("abc123XYZ_-");
  });

  it("returns a warning for non-JSON and non-array input", () => {
    expect(parseWatchHistoryJson("nope").warnings.length).toBeGreaterThan(0);
    expect(parseWatchHistoryJson("{}").events).toHaveLength(0);
  });
});

describe("parseWatchHistoryHtml", () => {
  it("extracts PH-local timestamped entries", () => {
    const html = `
      <div class="content-cell">
        Watched <a href="https://www.youtube.com/watch?v=xyz987ABC_-">Some Video</a><br>
        Html Channel<br>
        Dec 12, 2026, 9:41:22 PM
      </div>`;
    const result = parseWatchHistoryHtml(html);
    expect(result.events).toHaveLength(1);
    expect(result.events[0].title).toBe("Some Video");
    expect(result.events[0].videoId).toBe("xyz987ABC_-");
    const parts = phParts(result.events[0].watchedAtMs);
    expect(parts.dateKey).toBe("2026-12-12");
    expect(parts.hour).toBe(21);
  });
});

describe("extractVideoId and Philippine Time parts", () => {
  it("extracts ids from watch, shorts, and youtu.be urls", () => {
    expect(extractVideoId("https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=42s")).toBe("dQw4w9WgXcQ");
    expect(extractVideoId("https://www.youtube.com/shorts/abc123XYZ")).toBe("abc123XYZ");
    expect(extractVideoId("https://youtu.be/abc123XYZ")).toBe("abc123XYZ");
    expect(extractVideoId("https://example.invalid/page")).toBeNull();
  });

  it("buckets a UTC instant into the correct Philippine calendar day", () => {
    expect(phParts(Date.parse("2026-01-01T16:30:00.000Z")).dateKey).toBe("2026-01-02");
    expect(phParts(Date.parse("2026-01-01T15:59:00.000Z")).dateKey).toBe("2026-01-01");
    expect(phParts(Date.parse("2026-01-01T15:59:00.000Z")).hour).toBe(23);
  });
});
