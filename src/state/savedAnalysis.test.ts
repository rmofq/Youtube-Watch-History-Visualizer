import { describe, expect, it } from "vitest";
import { fingerprintEvents } from "./savedAnalysis";
import type { WatchEvent } from "../ingestion/model";

function event(overrides: Partial<WatchEvent>): WatchEvent {
  return {
    title: "Video",
    rawTitle: "Watched Video",
    videoId: "abc123XYZ_-",
    url: "https://www.youtube.com/watch?v=abc123XYZ_-",
    channelName: "Channel",
    channelUrl: null,
    watchedAtMs: 1700000000000,
    product: "YouTube",
    ...overrides,
  };
}

describe("fingerprintEvents", () => {
  it("is stable regardless of event order", () => {
    const a = event({ videoId: "aaa111AAA_-", watchedAtMs: 1 });
    const b = event({ videoId: "bbb222BBB_-", watchedAtMs: 2 });
    expect(fingerprintEvents([a, b])).toBe(fingerprintEvents([b, a]));
  });

  it("changes when the underlying data changes", () => {
    const a = event({});
    expect(fingerprintEvents([a])).not.toBe(fingerprintEvents([event({ title: "Other" })]));
    expect(fingerprintEvents([a])).not.toBe(
      fingerprintEvents([a, event({ videoId: "extra1234_-", watchedAtMs: 2 })]),
    );
  });
});
