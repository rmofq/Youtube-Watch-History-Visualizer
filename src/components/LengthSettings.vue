<script setup lang="ts">
import { computed } from "vue";
import { storeToRefs } from "pinia";
import { useHistoryStore } from "../state/store";
import type { LengthProviderPreference } from "../ingestion/videoLengths";
import { formatCount, formatDateTimePH, formatPercent } from "../visualization/format";

const store = useHistoryStore();
const {
  apiKey,
  rememberApiKey,
  proxy,
  lengthProvider,
  lengthStatus,
  lengthProgress,
  lengthErrors,
  tauriRuntime,
  lengthCacheCount,
  overview,
  savedAnalysisInfo,
  importMatchesSaved,
  missingLengthIds,
  unknownLengthIds,
} = storeToRefs(store);

const missingCount = computed(() => missingLengthIds.value.length);
const unknownCount = computed(() => unknownLengthIds.value.length);
const progressPercent = computed(() => {
  const progress = lengthProgress.value;
  if (!progress || progress.total === 0) return 0;
  return Math.round((progress.done / progress.total) * 100);
});

const showApiKeyField = computed(() => lengthProvider.value !== "ytdlp");
const showProxyField = computed(() => tauriRuntime.value && lengthProvider.value !== "dataApi");
const providerHint = computed(() => {
  if (lengthProvider.value === "dataApi") {
    return "Lengths will be fetched with the YouTube Data API using your key below — this works in both the web version and the desktop exe.";
  }
  if (lengthProvider.value === "ytdlp") {
    return "Desktop exe: lengths are fetched automatically with the bundled yt-dlp — no setup needed.";
  }
  return tauriRuntime.value
    ? "Desktop exe (automatic): lengths are fetched with the bundled yt-dlp — no setup needed. Choose the Data API option below if you prefer your own key."
    : "Web version: add a YouTube Data API key below to fetch lengths (batched, free quota is plenty for personal use).";
});

function onApiKeyInput(event: Event): void {
  store.setApiKey((event.target as HTMLInputElement).value);
}

function onRememberKeyChange(event: Event): void {
  store.setRememberApiKey((event.target as HTMLInputElement).checked);
}

function onProxyInput(event: Event): void {
  store.setProxy((event.target as HTMLInputElement).value);
}

function onLengthProviderChange(event: Event): void {
  store.setLengthProvider((event.target as HTMLSelectElement).value as LengthProviderPreference);
}
</script>

<template>
  <details
    class="card length-settings"
    open
  >
    <summary>Video lengths</summary>
    <p class="muted">
      Lengths are the full length of each video, fetched once per distinct video. Playback speed is
      not accounted for, and lists are labeled “video length”, never watch time. Rewatched videos
      count their length every time. Coverage:
      <strong>{{ formatPercent(overview.lengthCoverage) }}</strong> of
      {{ formatCount(overview.totalWatches) }} watches have a known length.
      {{ lengthCacheCount }} lengths cached on this device. Lengths are saved by video ID, so any
      other imported file containing the same video reuses the local copy instead of asking the
      provider again. The web version and desktop exe keep separate on-device caches; export a
      backup CSV to carry known lengths between them. Videos YouTube reports as unavailable
      (deleted, private, or live) are remembered as “unknown” on this device and skipped on future
      fetches/imports, so dead IDs don't spend API quota again — use Retry unknown below to re-check
      them manually.
    </p>
    <p
      v-if="importMatchesSaved"
      class="muted"
    >
      ✓ Same data as your saved analysis — known lengths were reused from this device, without using
      API quota for them.
    </p>
    <p
      v-if="savedAnalysisInfo"
      class="muted"
    >
      Saved analysis on this device: {{ formatCount(savedAnalysisInfo.eventCount) }} watches, saved
      {{ formatDateTimePH(savedAnalysisInfo.savedAtMs) }}.
      <button
        type="button"
        class="ghost"
        @click="store.clearSavedAnalysis"
      >
        Delete saved analysis
      </button>
    </p>

    <div class="row">
      <button
        type="button"
        :disabled="lengthStatus === 'fetching' || missingCount <= 0"
        @click="store.fetchLengths()"
      >
        Fetch missing video lengths ({{ formatCount(Math.max(0, missingCount)) }})
      </button>
      <button
        v-if="unknownCount > 0"
        type="button"
        class="secondary"
        title="Re-check the videos previously reported as unavailable (deleted, private, or live). This uses the provider again for those IDs only."
        :disabled="lengthStatus === 'fetching'"
        @click="store.fetchLengths({ retryUnknown: true })"
      >
        Retry unknown lengths ({{ formatCount(unknownCount) }})
      </button>
      <button
        v-if="lengthStatus === 'fetching'"
        type="button"
        class="secondary"
        @click="store.cancelFetchLengths"
      >
        Cancel
      </button>
      <span class="muted">
        {{ providerHint }}
      </span>
    </div>

    <div
      v-if="lengthProgress && lengthStatus === 'fetching'"
      class="progress-wrap"
    >
      <div
        class="progress-bar"
        :style="{ width: `${progressPercent}%` }"
      />
    </div>
    <p
      v-if="lengthProgress"
      class="muted"
    >
      {{ formatCount(lengthProgress.done) }} / {{ formatCount(lengthProgress.total) }} distinct
      videos checked · {{ formatCount(lengthProgress.found) }} lengths found
    </p>

    <div
      v-if="lengthErrors.length > 0"
      class="error-box"
    >
      <p
        v-for="error in lengthErrors"
        :key="error"
      >
        {{ error }}
      </p>
    </div>

    <div class="grid">
      <label class="field">
        How should video lengths be fetched?
        <select
          :value="lengthProvider"
          @change="onLengthProviderChange"
        >
          <option value="auto">Automatic — desktop exe: built-in yt-dlp; web: key below</option>
          <option
            value="ytdlp"
            :disabled="!tauriRuntime"
          >
            Built-in yt-dlp — desktop exe only, no key needed
          </option>
          <option value="dataApi">YouTube Data API — your own key (web and desktop exe)</option>
        </select>
      </label>
      <label
        v-if="showApiKeyField"
        class="field"
      >
        YouTube Data API key (optional)
        <input
          type="password"
          autocomplete="off"
          placeholder="AIza… (your own key, stored only on this device if remembered)"
          :value="apiKey"
          @input="onApiKeyInput"
        >
      </label>
      <label
        v-if="showApiKeyField"
        class="remember"
      >
        <input
          type="checkbox"
          :checked="rememberApiKey"
          @change="onRememberKeyChange"
        >
        Remember this key on this device
      </label>
      <label
        v-if="showProxyField"
        class="field"
      >
        Proxy for yt-dlp (optional, desktop only)
        <input
          type="text"
          autocomplete="off"
          placeholder="http://host:port or socks5://host:port — leave empty normally"
          :value="proxy"
          @input="onProxyInput"
        >
      </label>
    </div>
    <p class="muted small">
      Only distinct video IDs are sent to the length provider (YouTube/yt-dlp); titles and the
      Takeout file never leave this device except for those ID lookups. Timeouts, retries, and
      throttling are handled automatically; a proxy is only used if you provide one.
    </p>
  </details>
</template>

<style scoped>
.length-settings summary {
  font-weight: 800;
  font-size: 1.05rem;
  cursor: pointer;
  margin-bottom: 8px;
}

.row {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  align-items: center;
  margin: 12px 0;
}

.progress-wrap {
  height: 10px;
  background: #1e293b;
  border-radius: 999px;
  overflow: hidden;
}

.progress-bar {
  height: 100%;
  background: var(--accent);
  transition: width 0.2s;
}

.grid {
  display: grid;
  gap: 10px;
  margin-top: 12px;
}

.field {
  display: grid;
  gap: 6px;
}

.remember {
  display: flex;
  gap: 8px;
  align-items: center;
}

.small {
  font-size: 0.82rem;
}
</style>
