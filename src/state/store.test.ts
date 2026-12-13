import { beforeEach, describe, expect, it, vi } from "vitest";
import { createPinia, setActivePinia } from "pinia";
import { useHistoryStore } from "./store";

function fakeApiResponse(body: unknown): Response {
  return {
    ok: true,
    status: 200,
    json: async () => body,
    text: async () => JSON.stringify(body),
  } as Response;
}

function historyFile(): { name: string; blob: Blob } {
  const records = [
    {
      title: "Watched First video",
      titleUrl: "https://www.youtube.com/watch?v=aaaaaaaaaaa",
      subtitles: [{ name: "Channel A" }],
      time: "2026-01-01T02:00:00.000Z",
    },
    {
      title: "Watched Second video",
      titleUrl: "https://www.youtube.com/watch?v=bbbbbbbbbbb",
      subtitles: [{ name: "Channel B" }],
      time: "2026-01-01T03:00:00.000Z",
    },
  ];
  return { name: "watch-history.json", blob: new Blob([JSON.stringify(records)]) };
}

describe("negative length cache", () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.unstubAllGlobals();
  });

  it("remembers unavailable videos, skips them later, and retries on request", async () => {
    const store = useHistoryStore();
    await store.importFiles([historyFile()]);
    expect(store.importProgress).toBeNull();
    expect(store.missingLengthIds).toEqual(["aaaaaaaaaaa", "bbbbbbbbbbb"]);

    let calls = 0;
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: string) => {
        calls += 1;
        const requested = new URL(input).searchParams.get("id")?.split(",") ?? [];
        const items = requested
          .filter((id) => id === "aaaaaaaaaaa")
          .map((id) => ({ id, contentDetails: { duration: "PT1M" } }));
        return fakeApiResponse({ items });
      }),
    );
    store.setApiKey("test-key");
    await store.fetchLengths();
    expect(calls).toBe(1);
    expect(store.lengths["aaaaaaaaaaa"]).toBe(60);
    expect(store.unknownLengthIds).toEqual(["bbbbbbbbbbb"]);
    expect(store.missingLengthIds).toEqual([]);

    await store.fetchLengths();
    expect(calls).toBe(1);

    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: string) => {
        calls += 1;
        const requested = new URL(input).searchParams.get("id")?.split(",") ?? [];
        return fakeApiResponse({
          items: requested.map((id) => ({ id, contentDetails: { duration: "PT2M" } })),
        });
      }),
    );
    await store.fetchLengths({ retryUnknown: true });
    expect(calls).toBe(2);
    expect(store.lengths["bbbbbbbbbbb"]).toBe(120);
    expect(store.unknownLengthIds).toEqual([]);
  });
});
