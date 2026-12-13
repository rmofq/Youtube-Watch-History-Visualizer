<script setup lang="ts">
import { computed } from "vue";
import { storeToRefs } from "pinia";
import { useHistoryStore } from "../state/store";
import type { LengthProviderPreference } from "../ingestion/videoLengths";
import { formatCount, formatDateTimePH, formatPercent } from "../visualization/format";
import ProgressBar from "./ProgressBar.vue";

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
  savedAnalysesInfo,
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
const hasApiKey = computed(() => apiKey.value.trim().length > 0);
const providerHint = computed(() => {
  if (lengthProvider.value === "dataApi") {
    return hasApiKey.value
      ? "Fastest & most reliable: 50 videos per request — thousands in seconds."
      : "Add your free key below: 50 videos per request — thousands in seconds.";
  }
  if (lengthProvider.value === "ytdlp") {
    return "Slow fallback: yt-dlp loads each watch page separately (minutes–hours, rate-limit prone). The Data API is far faster.";
  }
  if (hasApiKey.value) {
    return "Using your API key — fastest & most reliable (50 videos per request).";
  }
  return tauriRuntime.value
    ? "No API key yet — using built-in yt-dlp (slow: one page load per video). Add a free key below for 50-per-request fetching."
    : "Add a free API key below: 50 videos per request — thousands in seconds.";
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
  <details class="card length-settings" open>
    <summary>Video lengths</summary>
    <p class="muted">
      Full video lengths (never watch time), fetched once per distinct video; rewatches count each
      time. Coverage:
      <strong>{{ formatPercent(overview.lengthCoverage) }}</strong> of
      {{ formatCount(overview.totalWatches) }} watches. {{ lengthCacheCount }} lengths cached on
      this device — re-imports reuse them, no quota spent. Videos longer than 100 hours (e.g.
      livestreams) are excluded from length totals. Unavailable videos are remembered as “unknown”
      and skipped; <strong>Retry</strong> re-checks them. Web/exe caches are separate — use a backup
      CSV to move lengths between them.
    </p>
    <p v-if="importMatchesSaved" class="muted">
      ✓ Same data as saved — lengths reused, no quota used.
    </p>
    <p v-if="savedAnalysisInfo" class="muted">
      {{ formatCount(savedAnalysesInfo.length) }} saved
      {{ savedAnalysesInfo.length === 1 ? "analysis" : "analyses" }} on this device (latest:
      {{ formatCount(savedAnalysisInfo.eventCount) }} watches,
      {{ formatDateTimePH(savedAnalysisInfo.savedAtMs) }}) — restore any from the Saved analysis
      dropdown above.
      <button type="button" class="ghost" @click="store.clearSavedAnalysis">
        Delete saved analyses
      </button>
    </p>

    <div class="row">
      <button
        type="button"
        :disabled="lengthStatus === 'fetching' || missingCount <= 0"
        @click="store.fetchLengths()"
      >
        Fetch missing lengths ({{ formatCount(Math.max(0, missingCount)) }})
      </button>
      <button
        v-if="unknownCount > 0"
        type="button"
        class="secondary"
        title="Re-check unavailable videos (deleted/private/live). Uses the provider for these IDs only."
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

    <ProgressBar
      v-if="lengthProgress && lengthStatus === 'fetching'"
      :percent="progressPercent"
      label="Fetching lengths…"
    />
    <p v-if="lengthProgress" class="muted">
      {{ formatCount(lengthProgress.done) }} / {{ formatCount(lengthProgress.total) }} distinct
      videos checked · {{ formatCount(lengthProgress.found) }} lengths found
    </p>

    <div v-if="lengthErrors.length > 0" class="error-box">
      <p v-for="error in lengthErrors" :key="error">
        {{ error }}
      </p>
    </div>

    <div class="grid">
      <label class="field">
        Length source
        <select :value="lengthProvider" @change="onLengthProviderChange">
          <option value="auto">Automatic (recommended) — API key if set, else yt-dlp (exe)</option>
          <option value="dataApi">YouTube Data API — fastest &amp; most reliable (your key)</option>
          <option value="ytdlp" :disabled="!tauriRuntime">
            Built-in yt-dlp — slow fallback, no key (exe only)
          </option>
        </select>
      </label>
      <label v-if="showApiKeyField" class="field">
        YouTube Data API key
        <input
          type="password"
          autocomplete="off"
          placeholder="AIza… (your own key)"
          :value="apiKey"
          @input="onApiKeyInput"
        />
      </label>
      <label v-if="showApiKeyField" class="remember">
        <input type="checkbox" :checked="rememberApiKey" @change="onRememberKeyChange" />
        Remember on this device
      </label>
      <label v-if="showProxyField" class="field">
        yt-dlp proxy (optional)
        <input
          type="text"
          autocomplete="off"
          placeholder="http://host:port — leave empty normally"
          :value="proxy"
          @input="onProxyInput"
        />
      </label>
    </div>
    <p class="muted small">
      Only distinct video IDs are sent for length lookups — never titles or your file. Proxy is used
      only if you set one.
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
