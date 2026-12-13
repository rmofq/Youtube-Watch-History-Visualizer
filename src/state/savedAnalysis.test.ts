import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  deleteSavedAnalysesStorage,
  deleteSavedAnalysisByFingerprint,
  fingerprintEvents,
  loadSavedAnalyses,
  upsertSavedAnalysis,
  type SavedAnalysisSnapshot,
} from "./savedAnalysis";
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

describe("saved analyses list", () => {
  beforeEach(() => {
    const data = new Map<string, string>();
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => data.get(key) ?? null,
      setItem: (key: string, value: string) => data.set(key, value),
      removeItem: (key: string) => data.delete(key),
      clear: () => data.clear(),
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  function snapshot(fingerprint: string, savedAtMs: number): SavedAnalysisSnapshot {
    return {
      version: 1,
      savedAtMs,
      fingerprint,
      sourceLabel: `takeout-${fingerprint}.zip`,
      events: [event({ videoId: `vid-${fingerprint}` })],
      lengths: {},
    };
  }

  it("upserts by fingerprint, newest first, without duplicates", () => {
    upsertSavedAnalysis(snapshot("aaa", 100));
    upsertSavedAnalysis(snapshot("bbb", 300));
    const replacement = snapshot("aaa", 200);
    const saved = upsertSavedAnalysis(replacement);
    expect(saved.map((s) => s.fingerprint)).toEqual(["bbb", "aaa"]);
    expect(saved.find((s) => s.fingerprint === "aaa")?.savedAtMs).toBe(200);
    expect(loadSavedAnalyses()).toHaveLength(2);
  });

  it("migrates the legacy single-snapshot key", () => {
    const legacy = snapshot("legacy1", 42);
    localStorage.setItem("ywhv.savedAnalysis", JSON.stringify(legacy));
    const loaded = loadSavedAnalyses();
    expect(loaded.map((s) => s.fingerprint)).toEqual(["legacy1"]);
    expect(localStorage.getItem("ywhv.savedAnalyses")).toContain("legacy1");
    expect(localStorage.getItem("ywhv.savedAnalysis")).toBeNull();
  });

  it("deletes one analysis by fingerprint and all analyses on clear", () => {
    upsertSavedAnalysis(snapshot("aaa", 100));
    upsertSavedAnalysis(snapshot("bbb", 200));
    expect(deleteSavedAnalysisByFingerprint("aaa").map((s) => s.fingerprint)).toEqual(["bbb"]);
    deleteSavedAnalysesStorage();
    expect(loadSavedAnalyses()).toEqual([]);
  });
});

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
