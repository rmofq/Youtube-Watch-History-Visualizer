import { describe, expect, it } from "vitest";
import {
  channelHue,
  channelInitials,
  formatLengthSeconds,
  monthLabel,
  summaryTitle,
  videoThumbnailUrl,
} from "./format";

describe("visualization format helpers", () => {
  it("formats lengths compactly", () => {
    expect(formatLengthSeconds(45)).toBe("45s");
    expect(formatLengthSeconds(754)).toBe("12m 34s");
    expect(formatLengthSeconds(3723)).toBe("1h 2m");
    expect(formatLengthSeconds(null)).toBe("—");
  });

  it("builds the summary heading from a manually entered name", () => {
    expect(summaryTitle("Juan")).toBe("Juan's Watch History");
    expect(summaryTitle("  maria@gmail.com ")).toBe("maria@gmail.com's Watch History");
    expect(summaryTitle("   ")).toBe("My Watch History");
  });

  it("labels months readably", () => {
    expect(monthLabel("2026-12")).toBe("Dec 2026");
  });

  it("builds thumbnail URLs only for plain video IDs", () => {
    expect(videoThumbnailUrl("abc123XYZ_-")).toBe(
      "https://i.ytimg.com/vi/abc123XYZ_-/mqdefault.jpg",
    );
    expect(videoThumbnailUrl("https://youtu.be/abc123XYZ_-")).toBeNull();
    expect(videoThumbnailUrl("")).toBeNull();
  });

  it("generates a local placeholder thumbnail for synthetic demo videos", () => {
    const url = videoThumbnailUrl("demo-1001");
    expect(url?.startsWith("data:image/svg+xml")).toBe(true);
    expect(url).toContain("DEMO%20VIDEO");
    expect(videoThumbnailUrl("demo-1002")).not.toBe(url);
  });

  it("derives stable channel monograms and hues", () => {
    expect(channelInitials("Synthetic Cooking")).toBe("SC");
    expect(channelInitials("MrBeast")).toBe("M");
    expect(channelInitials("  ")).toBe("?");
    expect(channelHue("Synthetic Cooking")).toBe(channelHue("Synthetic Cooking"));
    expect(channelHue("Synthetic Cooking")).not.toBe(channelHue("Synthetic Travel"));
  });
});
