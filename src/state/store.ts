import { computed, ref } from "vue";
import { defineStore } from "pinia";
import { generateDemoEvents, generateDemoLengths } from "../ingestion/demo";
import {
  parseInputFiles,
  type InputFile,
  type ParsePhase,
  type ParseProgress,
} from "../ingestion/takeout";
import {
  cancelYtDlpLengths,
  fetchLengthsViaDataApi,
  fetchLengthsViaYtDlp,
  isTauriRuntime,
  pickTakeoutFileViaDialog,
  resolveLengthProvider,
  type LengthFetchProgress,
  type LengthProviderPreference,
} from "../ingestion/videoLengths";
import type { WatchEvent } from "../ingestion/model";
import {
  deleteSavedAnalysisStorage,
  fingerprintEvents,
  loadSavedAnalysis,
  saveSavedAnalysis,
  toSavedAnalysisInfo,
  type SavedAnalysisInfo,
} from "./savedAnalysis";
import { computeOverview } from "../analysis/aggregates";

const PREF_KEYS = {
  username: "ywhv.username",
  rememberUsername: "ywhv.rememberUsername",
  apiKey: "ywhv.apiKey",
  rememberApiKey: "ywhv.rememberApiKey",
  proxy: "ywhv.proxy",
  lengthProvider: "ywhv.lengthProvider",
  lastDirectory: "ywhv.lastDirectory",
  lengthCache: "ywhv.lengthCache",
  unknownLengths: "ywhv.unknownLengths",
} as const;

function readPref(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writePref(key: string, value: string | null): void {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    // storage unavailable or full; preference simply stays in memory
  }
}

function loadLengthCache(): Record<string, number> {
  const raw = readPref(PREF_KEYS.lengthCache);
  if (!raw) return {};
  try {
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) return {};
    const cache: Record<string, number> = {};
    for (const [key, value] of Object.entries(parsed as Record<string, unknown>)) {
      if (typeof value === "number" && Number.isFinite(value) && value > 0) cache[key] = value;
    }
    return cache;
  } catch {
    return {};
  }
}

function saveLengthCache(cache: Record<string, number>): void {
  writePref(PREF_KEYS.lengthCache, JSON.stringify(cache));
}

function loadUnknownLengthCache(): Record<string, number> {
  const raw = readPref(PREF_KEYS.unknownLengths);
  if (!raw) return {};
  try {
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) return {};
    const cache: Record<string, number> = {};
    for (const [key, value] of Object.entries(parsed as Record<string, unknown>)) {
      if (typeof value === "number" && Number.isFinite(value)) cache[key] = value;
    }
    return cache;
  } catch {
    return {};
  }
}

function saveUnknownLengthCache(cache: Record<string, number>): void {
  writePref(PREF_KEYS.unknownLengths, JSON.stringify(cache));
}

function loadLengthProviderPreference(): LengthProviderPreference {
  const raw = readPref(PREF_KEYS.lengthProvider);
  return raw === "ytdlp" || raw === "dataApi" ? raw : "auto";
}

export const useHistoryStore = defineStore("history", () => {
  const events = ref<WatchEvent[]>([]);
  const lengths = ref<Record<string, number>>({});
  const unknownLengths = ref<Record<string, number>>(loadUnknownLengthCache());
  const status = ref<"idle" | "loading" | "ready" | "error">("idle");
  const importProgress = ref<{ percent: number | null; label: string } | null>(null);
  const errorMessage = ref<string | null>(null);
  const parseSkipped = ref(0);
  const parseWarnings = ref<string[]>([]);
  const sourceLabel = ref<string>("");
  const isDemo = ref(false);
  const savedAnalysisInfo = ref<SavedAnalysisInfo | null>(toSavedAnalysisInfo(loadSavedAnalysis()));
  const importMatchesSaved = ref(false);

  const username = ref(readPref(PREF_KEYS.username) ?? "");
  const rememberUsername = ref(readPref(PREF_KEYS.rememberUsername) === "1");
  const apiKey = ref(readPref(PREF_KEYS.apiKey) ?? "");
  const rememberApiKey = ref(readPref(PREF_KEYS.rememberApiKey) === "1");
  const proxy = ref(readPref(PREF_KEYS.proxy) ?? "");
  const lengthProvider = ref<LengthProviderPreference>(loadLengthProviderPreference());
  const lastDirectory = ref<string | null>(readPref(PREF_KEYS.lastDirectory));

  const lengthStatus = ref<"idle" | "fetching" | "done" | "error">("idle");
  const lengthProgress = ref<LengthFetchProgress | null>(null);
  const lengthErrors = ref<string[]>([]);
  let lengthAbort: AbortController | null = null;

  const hasData = computed(() => events.value.length > 0);
  const overview = computed(() => computeOverview(events.value, lengths.value));
  const distinctVideoIds = computed(() => [...new Set(events.value.map((e) => e.videoId))]);
  const unknownLengthIds = computed(() =>
    distinctVideoIds.value.filter(
      (id) => id in unknownLengths.value && !(id in lengths.value) && !id.startsWith("demo-"),
    ),
  );
  const missingLengthIds = computed(() =>
    distinctVideoIds.value.filter(
      (id) => !(id in lengths.value) && !(id in unknownLengths.value) && !id.startsWith("demo-"),
    ),
  );
  const tauriRuntime = computed(() => isTauriRuntime());
  const lengthCacheCount = computed(() => {
    void lengths.value;
    return Object.keys(loadLengthCache()).length;
  });

  function setUsername(value: string): void {
    username.value = value;
    writePref(PREF_KEYS.username, rememberUsername.value ? value : null);
  }

  function setRememberUsername(value: boolean): void {
    rememberUsername.value = value;
    writePref(PREF_KEYS.rememberUsername, value ? "1" : null);
    writePref(PREF_KEYS.username, value ? username.value : null);
  }

  function setApiKey(value: string): void {
    apiKey.value = value;
    writePref(PREF_KEYS.apiKey, rememberApiKey.value ? value : null);
  }

  function setRememberApiKey(value: boolean): void {
    rememberApiKey.value = value;
    writePref(PREF_KEYS.rememberApiKey, value ? "1" : null);
    writePref(PREF_KEYS.apiKey, value ? apiKey.value : null);
  }

  function setProxy(value: string): void {
    proxy.value = value;
    writePref(PREF_KEYS.proxy, value);
  }

  function setLengthProvider(value: LengthProviderPreference): void {
    lengthProvider.value = value;
    writePref(PREF_KEYS.lengthProvider, value);
  }

  function mergeKnownLengths(
    videoIds: string[],
    fileLengths: Record<string, number>,
  ): Record<string, number> {
    const cache = loadLengthCache();
    const saved = loadSavedAnalysis();
    const merged: Record<string, number> = {};
    for (const id of videoIds) {
      const fromFile = fileLengths[id];
      if (fromFile !== undefined && Number.isFinite(fromFile) && fromFile > 0) {
        merged[id] = fromFile;
      }
      if (cache[id] !== undefined) merged[id] = cache[id];
      if (saved?.lengths[id] !== undefined) merged[id] = saved.lengths[id];
    }
    saveLengthCache({ ...cache, ...merged });
    const resolvedUnknown = Object.keys(merged).filter((id) => id in unknownLengths.value);
    if (resolvedUnknown.length > 0) {
      const nextUnknown = { ...unknownLengths.value };
      for (const id of resolvedUnknown) delete nextUnknown[id];
      unknownLengths.value = nextUnknown;
      saveUnknownLengthCache(nextUnknown);
    }
    return merged;
  }

  function saveCurrentAnalysis(): boolean {
    if (events.value.length === 0 || isDemo.value) return false;
    const snapshot = {
      version: 1 as const,
      savedAtMs: Date.now(),
      fingerprint: fingerprintEvents(events.value),
      sourceLabel: sourceLabel.value,
      events: events.value,
      lengths: { ...lengths.value },
    };
    if (!saveSavedAnalysis(snapshot)) return false;
    savedAnalysisInfo.value = toSavedAnalysisInfo(snapshot);
    return true;
  }

  function restoreSavedAnalysis(): boolean {
    const snapshot = loadSavedAnalysis();
    if (!snapshot) {
      savedAnalysisInfo.value = null;
      return false;
    }
    const ids = [...new Set(snapshot.events.map((e) => e.videoId))];
    events.value = snapshot.events;
    lengths.value = mergeKnownLengths(ids, snapshot.lengths);
    sourceLabel.value = snapshot.sourceLabel || "Saved analysis";
    isDemo.value = false;
    parseSkipped.value = 0;
    parseWarnings.value = ["Restored saved analysis from this device."];
    errorMessage.value = null;
    importMatchesSaved.value = true;
    savedAnalysisInfo.value = toSavedAnalysisInfo(snapshot);
    lengthStatus.value = "idle";
    lengthErrors.value = [];
    lengthProgress.value = null;
    status.value = "ready";
    return true;
  }

  function clearSavedAnalysis(): void {
    deleteSavedAnalysisStorage();
    savedAnalysisInfo.value = null;
    importMatchesSaved.value = false;
  }

  function parsePhaseLabel(phase: ParsePhase): string {
    switch (phase) {
      case "reading":
        return "Reading";
      case "extracting":
        return "Extracting";
      case "parsing":
        return "Parsing";
      case "done":
        return "Done";
    }
  }

  function applyImportProgress(progress: ParseProgress): void {
    const raw =
      progress.fileCount > 0
        ? Math.round(((progress.fileIndex + progress.fraction) / progress.fileCount) * 100)
        : 0;
    const percent = Math.min(100, Math.max(importProgress.value?.percent ?? 0, raw));
    const prefix = progress.fileCount > 1 ? `${progress.fileIndex + 1}/${progress.fileCount} ` : "";
    importProgress.value = {
      percent,
      label: `${prefix}${parsePhaseLabel(progress.phase)} ${progress.fileName}…`,
    };
  }

  async function importFiles(inputs: InputFile[]): Promise<void> {
    if (inputs.length === 0) return;
    status.value = "loading";
    importProgress.value = { percent: 0, label: `Reading ${inputs[0].name}…` };
    errorMessage.value = null;
    try {
      const result = await parseInputFiles(inputs, applyImportProgress);
      if (result.events.length === 0) {
        status.value = "error";
        errorMessage.value =
          "No watch events found. Use a Takeout zip with watch-history.json/.html, or a backup CSV from this app.";
        parseWarnings.value = result.warnings;
        parseSkipped.value = result.skipped;
        return;
      }
      events.value = result.events;
      parseSkipped.value = result.skipped;
      parseWarnings.value = result.warnings;
      sourceLabel.value = inputs.map((i) => i.name).join(", ");
      isDemo.value = false;
      const videoIds = [...new Set(result.events.map((e) => e.videoId))];
      importMatchesSaved.value =
        loadSavedAnalysis()?.fingerprint === fingerprintEvents(result.events);
      lengths.value = mergeKnownLengths(videoIds, result.lengths ?? {});
      lengthStatus.value = "idle";
      lengthErrors.value = [];
      lengthProgress.value = null;
      status.value = "ready";
      saveCurrentAnalysis();
    } catch (error) {
      status.value = "error";
      errorMessage.value = error instanceof Error ? error.message : String(error);
    } finally {
      importProgress.value = null;
    }
  }

  async function importViaNativeDialog(): Promise<void> {
    status.value = "loading";
    importProgress.value = { percent: null, label: "Choosing a file…" };
    errorMessage.value = null;
    try {
      const picked = await pickTakeoutFileViaDialog(lastDirectory.value);
      if (!picked) {
        status.value = hasData.value ? "ready" : "idle";
        importProgress.value = null;
        return;
      }
      lastDirectory.value = picked.directory;
      writePref(PREF_KEYS.lastDirectory, picked.directory);
      await importFiles([{ blob: picked.blob, name: picked.name }]);
    } catch (error) {
      status.value = "error";
      importProgress.value = null;
      errorMessage.value = error instanceof Error ? error.message : String(error);
    }
  }

  function loadDemo(): void {
    const demoEvents = generateDemoEvents();
    events.value = demoEvents;
    lengths.value = generateDemoLengths(demoEvents);
    parseSkipped.value = 0;
    parseWarnings.value = ["Synthetic demo data — no real watch history loaded."];
    sourceLabel.value = "Synthetic demo data";
    isDemo.value = true;
    importMatchesSaved.value = false;
    lengthStatus.value = "done";
    lengthErrors.value = [];
    lengthProgress.value = null;
    status.value = "ready";
    importProgress.value = null;
    errorMessage.value = null;
  }

  function clearAll(): void {
    events.value = [];
    lengths.value = {};
    status.value = "idle";
    importProgress.value = null;
    errorMessage.value = null;
    clearSavedAnalysis();
    parseSkipped.value = 0;
    parseWarnings.value = [];
    sourceLabel.value = "";
    isDemo.value = false;
    lengthStatus.value = "idle";
    lengthProgress.value = null;
    lengthErrors.value = [];
  }

  async function fetchLengths(options: { retryUnknown?: boolean } = {}): Promise<void> {
    if (lengthStatus.value === "fetching") return;
    const missing = options.retryUnknown
      ? distinctVideoIds.value.filter((id) => !(id in lengths.value) && !id.startsWith("demo-"))
      : missingLengthIds.value;
    if (missing.length === 0) {
      lengthStatus.value = "done";
      return;
    }
    lengthStatus.value = "fetching";
    lengthErrors.value = [];
    lengthProgress.value = { done: 0, total: missing.length, found: 0 };
    lengthAbort = new AbortController();
    const onProgress = (progress: LengthFetchProgress): void => {
      lengthProgress.value = progress;
    };
    try {
      const provider = resolveLengthProvider(lengthProvider.value, {
        isTauri: isTauriRuntime(),
        hasApiKey: apiKey.value.trim().length > 0,
      });
      const result =
        provider === "ytdlp"
          ? await fetchLengthsViaYtDlp(missing, proxy.value || null, onProgress)
          : provider === "dataApi"
            ? await fetchLengthsViaDataApi(missing, apiKey.value.trim(), {
                signal: lengthAbort.signal,
                onProgress,
              })
            : (() => {
                throw new Error(
                  lengthProvider.value === "dataApi"
                    ? "Add a free YouTube Data API key in Video lengths settings."
                    : "Add a free YouTube Data API key for fast, reliable lengths — or use the desktop exe's slower built-in yt-dlp fallback.",
                );
              })();
      lengths.value = { ...lengths.value, ...result.lengths };
      const cache = loadLengthCache();
      saveLengthCache({ ...cache, ...result.lengths });
      const nextUnknown = { ...unknownLengths.value };
      for (const id of Object.keys(result.lengths)) delete nextUnknown[id];
      if (provider === "dataApi") {
        const checkedAtMs = Date.now();
        for (const id of result.unknownIds) nextUnknown[id] = checkedAtMs;
      }
      unknownLengths.value = nextUnknown;
      saveUnknownLengthCache(nextUnknown);
      saveCurrentAnalysis();
      lengthErrors.value = [
        ...result.errors,
        ...(result.unknownIds.length > 0
          ? [
              `${result.unknownIds.length} video(s) have no available length (deleted, private, or live).`,
            ]
          : []),
      ];
      lengthStatus.value = result.quotaExceeded ? "error" : "done";
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      if (message === "aborted" || lengthAbort?.signal.aborted) {
        lengthStatus.value = "idle";
        lengthErrors.value = ["Fetching cancelled — fetched lengths were kept."];
      } else {
        lengthStatus.value = "error";
        lengthErrors.value = [message];
      }
    } finally {
      lengthAbort = null;
    }
  }

  async function cancelFetchLengths(): Promise<void> {
    lengthAbort?.abort();
    await cancelYtDlpLengths().catch(() => undefined);
  }

  return {
    events,
    lengths,
    status,
    importProgress,
    errorMessage,
    parseSkipped,
    parseWarnings,
    sourceLabel,
    isDemo,
    savedAnalysisInfo,
    importMatchesSaved,
    username,
    rememberUsername,
    apiKey,
    rememberApiKey,
    proxy,
    lengthProvider,
    lastDirectory,
    lengthStatus,
    lengthProgress,
    lengthErrors,
    hasData,
    overview,
    distinctVideoIds,
    unknownLengthIds,
    missingLengthIds,
    tauriRuntime,
    lengthCacheCount,
    setUsername,
    setRememberUsername,
    setApiKey,
    setRememberApiKey,
    setProxy,
    setLengthProvider,
    importFiles,
    importViaNativeDialog,
    loadDemo,
    restoreSavedAnalysis,
    clearSavedAnalysis,
    clearAll,
    fetchLengths,
    cancelFetchLengths,
  };
});
