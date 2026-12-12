import { describe, expect, it, vi } from "vitest";
import {
  fetchLengthsViaDataApi,
  parseIso8601DurationSeconds,
  resolveLengthProvider,
} from "./videoLengths";

describe("resolveLengthProvider", () => {
  it("defaults to yt-dlp on desktop and the Data API on the web", () => {
    expect(resolveLengthProvider("auto", { isTauri: true, hasApiKey: false })).toBe("ytdlp");
    expect(resolveLengthProvider("auto", { isTauri: true, hasApiKey: true })).toBe("ytdlp");
    expect(resolveLengthProvider("auto", { isTauri: false, hasApiKey: true })).toBe("dataApi");
    expect(resolveLengthProvider("auto", { isTauri: false, hasApiKey: false })).toBeNull();
  });

  it("honors explicit choices in the desktop exe", () => {
    expect(resolveLengthProvider("dataApi", { isTauri: true, hasApiKey: true })).toBe("dataApi");
    expect(resolveLengthProvider("dataApi", { isTauri: true, hasApiKey: false })).toBeNull();
    expect(resolveLengthProvider("ytdlp", { isTauri: true, hasApiKey: true })).toBe("ytdlp");
  });

  it("rejects yt-dlp outside the desktop exe", () => {
    expect(resolveLengthProvider("ytdlp", { isTauri: false, hasApiKey: true })).toBeNull();
    expect(resolveLengthProvider("dataApi", { isTauri: false, hasApiKey: true })).toBe("dataApi");
  });
});

describe("parseIso8601DurationSeconds", () => {
  it("parses YouTube contentDetails durations", () => {
    expect(parseIso8601DurationSeconds("PT4M13S")).toBe(253);
    expect(parseIso8601DurationSeconds("PT1H2M3S")).toBe(3723);
    expect(parseIso8601DurationSeconds("P1DT2H")).toBe(93600);
    expect(parseIso8601DurationSeconds("PT45S")).toBe(45);
    expect(parseIso8601DurationSeconds("P0D")).toBeNull();
    expect(parseIso8601DurationSeconds("garbage")).toBeNull();
  });
});

function fakeResponse(body: unknown, ok = true, status = 200): Response {
  return {
    ok,
    status,
    json: async () => body,
    text: async () => JSON.stringify(body),
  } as Response;
}

describe("fetchLengthsViaDataApi", () => {
  it("batches 50 ids per request and reports unknowns", async () => {
    const ids = Array.from({ length: 120 }, (_, i) => `vid-${i}`);
    const fetchFn = vi.fn(async (input: string) => {
      const url = new URL(input);
      const requested = url.searchParams.get("id")?.split(",") ?? [];
      const items = requested
        .filter((id) => id !== "vid-7")
        .map((id) => ({ id, contentDetails: { duration: "PT10M" } }));
      return fakeResponse({ items });
    });
    const result = await fetchLengthsViaDataApi(ids, "test-key", { fetchFn, concurrency: 1 });
    expect(fetchFn).toHaveBeenCalledTimes(3);
    expect(Object.keys(result.lengths)).toHaveLength(119);
    expect(result.lengths["vid-0"]).toBe(600);
    expect(result.unknownIds).toEqual(["vid-7"]);
  });

  it("surfaces quota errors instead of retrying forever", async () => {
    const fetchFn = vi.fn(async () =>
      fakeResponse({ error: { errors: [{ reason: "quotaExceeded" }] } }, true),
    );
    const fetchFnQuota = vi.fn(async () =>
      fakeResponse(
        { error: { errors: [{ reason: "quotaExceeded" }] }, ok: false } as unknown,
        false,
        403,
      ),
    );
    void fetchFn;
    await expect(
      fetchLengthsViaDataApi(["vid-1"], "test-key", { fetchFn: fetchFnQuota }),
    ).rejects.toThrow(/quota/i);
  });
});
