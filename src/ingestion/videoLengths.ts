export interface LengthFetchProgress {
  done: number;
  total: number;
  found: number;
}

export interface LengthFetchResult {
  lengths: Record<string, number>;
  unknownIds: string[];
  errors: string[];
  pendingIds?: string[];
  quotaExceeded?: boolean;
}

export type ProgressCallback = (progress: LengthFetchProgress) => void;

export type LengthProviderPreference = "auto" | "ytdlp" | "dataApi";

export type ResolvedLengthProvider = "ytdlp" | "dataApi";

export function resolveLengthProvider(
  preference: LengthProviderPreference,
  context: { isTauri: boolean; hasApiKey: boolean },
): ResolvedLengthProvider | null {
  if (preference === "dataApi") return context.hasApiKey ? "dataApi" : null;
  if (preference === "ytdlp") return context.isTauri ? "ytdlp" : null;
  if (context.isTauri) return "ytdlp";
  return context.hasApiKey ? "dataApi" : null;
}

export function parseIso8601DurationSeconds(value: string): number | null {
  const match = value.match(/^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+(?:\.\d+)?)S)?)?$/);
  if (!match) return null;
  const days = Number(match[1] ?? 0);
  const hours = Number(match[2] ?? 0);
  const minutes = Number(match[3] ?? 0);
  const seconds = Number(match[4] ?? 0);
  const total = days * 86400 + hours * 3600 + minutes * 60 + seconds;
  if (!Number.isFinite(total) || total <= 0) return null;
  return Math.round(total);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function isTauriRuntime(): boolean {
  if (typeof window === "undefined") return false;
  const win = window as unknown as Record<string, unknown>;
  return "__TAURI_INTERNALS__" in win || "__TAURI__" in win;
}

type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

export interface DataApiOptions {
  signal?: AbortSignal;
  onProgress?: ProgressCallback;
  fetchFn?: FetchLike;
  batchSize?: number;
  concurrency?: number;
  timeoutMs?: number;
}

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(resolve, ms);
    signal?.addEventListener(
      "abort",
      () => {
        clearTimeout(timer);
        reject(new Error("aborted"));
      },
      { once: true },
    );
  });
}

function linkedSignal(parent: AbortSignal | undefined, timeoutMs: number): AbortController {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(new Error("timeout")), timeoutMs);
  controller.signal.addEventListener("abort", () => clearTimeout(timer), { once: true });
  if (parent) {
    if (parent.aborted) controller.abort(parent.reason);
    else parent.addEventListener("abort", () => controller.abort(parent.reason), { once: true });
  }
  return controller;
}

export async function fetchLengthsViaDataApi(
  ids: string[],
  apiKey: string,
  options: DataApiOptions = {},
): Promise<LengthFetchResult> {
  const unique = [...new Set(ids)];
  const batchSize = options.batchSize ?? 50;
  const concurrency = Math.max(1, options.concurrency ?? 3);
  const timeoutMs = options.timeoutMs ?? 15000;
  const fetchFn: FetchLike = options.fetchFn ?? ((input, init) => fetch(input, init));
  const lengths: Record<string, number> = {};
  const attempted = new Set<string>();
  const errors: string[] = [];
  let quotaExceeded = false;
  let halted = false;
  let doneCount = 0;
  const batches: string[][] = [];
  for (let i = 0; i < unique.length; i += batchSize) batches.push(unique.slice(i, i + batchSize));

  const fetchBatch = async (batch: string[]): Promise<void> => {
    const url =
      `https://www.googleapis.com/youtube/v3/videos?part=contentDetails` +
      `&fields=${encodeURIComponent("items(id,contentDetails/duration)")}` +
      `&id=${batch.map(encodeURIComponent).join(",")}&key=${encodeURIComponent(apiKey)}`;
    let lastError: unknown = null;
    for (let attempt = 0; attempt < 3; attempt += 1) {
      if (options.signal?.aborted) throw new Error("aborted");
      if (halted) return;
      const controller = linkedSignal(options.signal, timeoutMs);
      try {
        const response = await fetchFn(url, {
          signal: controller.signal,
          headers: { Accept: "application/json" },
        });
        if (!response.ok) {
          const body = await response.text().catch(() => "");
          const quotaBody =
            body.includes("quotaExceeded") ||
            body.includes("dailyLimitExceeded") ||
            body.includes("userRateLimitExceeded");
          if (quotaBody || response.status === 403) {
            halted = true;
            quotaExceeded = quotaBody;
            const message = quotaBody
              ? "YouTube API quota exceeded for today. Fetching stopped; lengths fetched so far were kept. Try again tomorrow or use yt-dlp in the desktop app."
              : `YouTube API HTTP ${response.status}: ${body.slice(0, 200)}`;
            if (!errors.includes(message)) errors.push(message);
            return;
          }
          if (response.status === 429 || response.status >= 500) {
            lastError = new Error(`YouTube API HTTP ${response.status}`);
            await sleep(600 * 2 ** attempt + Math.floor(Math.random() * 300), options.signal);
            continue;
          }
          throw new Error(`YouTube API HTTP ${response.status}: ${body.slice(0, 200)}`);
        }
        const json: unknown = await response.json();
        if (!isRecord(json) || !Array.isArray(json.items)) {
          throw new Error("Unexpected YouTube API response.");
        }
        for (const item of json.items) {
          if (!isRecord(item) || typeof item.id !== "string") continue;
          const details = isRecord(item.contentDetails) ? item.contentDetails : null;
          const duration = typeof details?.duration === "string" ? details.duration : null;
          const seconds = duration ? parseIso8601DurationSeconds(duration) : null;
          if (seconds !== null) lengths[item.id] = seconds;
        }
        for (const id of batch) attempted.add(id);
        return;
      } catch (error) {
        if (options.signal?.aborted) throw error;
        if (halted) return;
        lastError = error;
        if (attempt < 2)
          await sleep(600 * 2 ** attempt + Math.floor(Math.random() * 300), options.signal);
      }
    }
    errors.push(
      `Batch of ${batch.length} videos failed: ${lastError instanceof Error ? lastError.message : String(lastError)}`,
    );
  };

  let nextBatch = 0;
  const workers = Array.from({ length: Math.min(concurrency, batches.length) }, async () => {
    for (;;) {
      if (options.signal?.aborted || halted) return;
      const index = nextBatch;
      nextBatch += 1;
      if (index >= batches.length) return;
      await fetchBatch(batches[index]);
      if (halted) return;
      doneCount += batches[index].length;
      options.onProgress?.({
        done: doneCount,
        total: unique.length,
        found: Object.keys(lengths).length,
      });
    }
  });
  await Promise.all(workers);
  if (options.signal?.aborted) throw new Error("aborted");
  return {
    lengths,
    unknownIds: unique.filter((id) => attempted.has(id) && !(id in lengths)),
    pendingIds: unique.filter((id) => !attempted.has(id) && !(id in lengths)),
    errors,
    quotaExceeded,
  };
}

interface RustLengthResult {
  lengths: Record<string, number>;
  unknownIds: string[];
  errors: string[];
}

export async function fetchLengthsViaYtDlp(
  ids: string[],
  proxy: string | null,
  onProgress?: ProgressCallback,
): Promise<LengthFetchResult> {
  const { invoke, Channel } = await import("@tauri-apps/api/core");
  const channel = new Channel<LengthFetchProgress>();
  if (onProgress) channel.onmessage = onProgress;
  const result = await invoke<RustLengthResult>("fetch_lengths_ytdlp", {
    ids,
    proxy: proxy && proxy.trim().length > 0 ? proxy.trim() : null,
    onProgress: channel,
  });
  return result;
}

export async function cancelYtDlpLengths(): Promise<void> {
  if (!isTauriRuntime()) return;
  const { invoke } = await import("@tauri-apps/api/core");
  await invoke("cancel_ytdlp_lengths");
}

export async function pickTakeoutFileViaDialog(
  defaultDirectory: string | null,
): Promise<{ blob: Blob; name: string; directory: string } | null> {
  const { open } = await import("@tauri-apps/plugin-dialog");
  const { invoke } = await import("@tauri-apps/api/core");
  const selected = await open({
    multiple: false,
    directory: false,
    defaultPath: defaultDirectory ?? undefined,
    filters: [{ name: "Watch history files", extensions: ["zip", "json", "html", "htm", "csv"] }],
  });
  if (typeof selected !== "string") return null;
  const result = await invoke<{ base64: string; directory: string; fileName: string }>(
    "read_takeout_file",
    {
      path: selected,
    },
  );
  const binary = atob(result.base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return { blob: new Blob([bytes]), name: result.fileName, directory: result.directory };
}
