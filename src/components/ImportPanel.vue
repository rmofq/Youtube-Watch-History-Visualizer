<script setup lang="ts">
import { ref } from "vue";
import { storeToRefs } from "pinia";
import { useHistoryStore } from "../state/store";
import type { InputFile } from "../ingestion/takeout";
import { formatCount, formatDateTimePH } from "../visualization/format";

const store = useHistoryStore();
const { status, errorMessage, parseSkipped, parseWarnings, tauriRuntime, savedAnalysisInfo } =
  storeToRefs(store);
const fileInput = ref<HTMLInputElement | null>(null);
const dragging = ref(false);

function openPicker(): void {
  fileInput.value?.click();
}

async function onFilesSelected(event: Event): Promise<void> {
  const input = event.target as HTMLInputElement;
  if (input.files && input.files.length > 0) {
    const inputs: InputFile[] = [...input.files].map((file) => ({ blob: file, name: file.name }));
    await store.importFiles(inputs);
  }
  input.value = "";
}

async function onDrop(event: DragEvent): Promise<void> {
  event.preventDefault();
  event.stopPropagation();
  dragging.value = false;
  if (event.dataTransfer?.files && event.dataTransfer.files.length > 0) {
    const inputs: InputFile[] = [...event.dataTransfer.files].map((file) => ({
      blob: file,
      name: file.name,
    }));
    await store.importFiles(inputs);
  }
}
</script>

<template>
  <section class="card import-panel">
    <h2>Load your Google Takeout</h2>
    <p class="muted">
      Drop a Takeout <strong>.zip</strong> (including <code>watch-history.json</code>), a raw
      <code>watch-history.json</code>, a <code>watch-history.html</code> file, or a backup
      <code>.csv</code> exported from this app. Multiple split Takeout zips can be dropped together.
      Search history is ignored. Everything is parsed locally in this app — nothing is uploaded.
      After a successful import, the analyzed data (including fetched video lengths) is saved only
      on this device so it can be restored later without re-importing or using API quota again; use
      “Delete saved analysis” to remove it.
    </p>

    <div
      v-if="savedAnalysisInfo"
      class="saved-box"
    >
      <strong>Saved analysis found on this device</strong>
      <p class="muted">
        {{ formatCount(savedAnalysisInfo.eventCount) }} watches saved
        {{ formatDateTimePH(savedAnalysisInfo.savedAtMs) }} (Philippine Time). Restoring it shows
        your previous visualization instantly — no file import needed, and already-fetched video
        lengths are reused without using API quota again.
      </p>
      <div class="actions saved-actions">
        <button
          type="button"
          @click="store.restoreSavedAnalysis"
        >
          Restore saved visualization
        </button>
        <button
          type="button"
          class="ghost"
          @click="store.clearSavedAnalysis"
        >
          Delete saved analysis
        </button>
      </div>
    </div>

    <div
      class="dropzone"
      :class="{ dragging }"
      role="button"
      tabindex="0"
      @click="openPicker"
      @keydown.enter="openPicker"
      @dragover.prevent="dragging = true"
      @dragleave="dragging = false"
      @drop="onDrop"
    >
      <div class="dropzone-title">
        Drag &amp; drop your Takeout zip here
      </div>
      <div class="muted">
        or click to browse files
      </div>
      <ol class="muted steps">
        <li>
          In Google Takeout, select YouTube / history and export as JSON (per month files are fine —
          drop the zip).
        </li>
        <li>Rewatches are kept: the same video watched again counts again.</li>
        <li>Days, months, and years are bucketed in Philippine Time (Asia/Manila).</li>
      </ol>
    </div>

    <input
      ref="fileInput"
      type="file"
      multiple
      accept=".zip,.json,.html,.htm,.csv,application/zip,application/json,text/html,text/csv"
      hidden
      @change="onFilesSelected"
    >

    <div class="actions">
      <button
        type="button"
        @click="openPicker"
      >
        Choose file…
      </button>
      <button
        v-if="tauriRuntime"
        type="button"
        class="secondary"
        @click="store.importViaNativeDialog"
      >
        Choose in desktop dialog…
      </button>
      <button
        type="button"
        class="ghost"
        @click="store.loadDemo"
      >
        Try synthetic demo data
      </button>
    </div>

    <p
      v-if="status === 'loading'"
      class="muted"
    >
      Reading your file locally…
    </p>
    <div
      v-if="errorMessage"
      class="error-box"
      role="alert"
    >
      {{ errorMessage }}
    </div>
    <div
      v-if="parseWarnings.length > 0"
      class="warnings"
    >
      <p
        v-for="warning in parseWarnings"
        :key="warning"
        class="muted"
      >
        ⚠ {{ warning }}
      </p>
      <p
        v-if="parseSkipped > 0"
        class="muted"
      >
        Skipped {{ parseSkipped }} unparsable record(s).
      </p>
    </div>
  </section>
</template>

<style scoped>
.import-panel h2 {
  margin-top: 0;
}

.saved-box {
  border: 1px solid var(--accent);
  border-radius: 16px;
  padding: 16px 18px;
  margin-bottom: 16px;
  background: var(--panel-2);
}

.saved-actions {
  margin-top: 10px;
}

.dropzone {
  border: 2px dashed #334155;
  border-radius: 16px;
  padding: 34px 24px;
  text-align: center;
  cursor: pointer;
  background: #020617;
  transition:
    border-color 0.15s,
    background 0.15s;
}

.dropzone:hover,
.dropzone.dragging {
  border-color: var(--accent);
  background: #1e1120;
}

.dropzone-title {
  font-size: 1.25rem;
  font-weight: 800;
  margin-bottom: 6px;
}

.steps {
  text-align: left;
  max-width: 620px;
  margin: 18px auto 0;
  line-height: 1.55;
}

.actions {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 16px;
}

.warnings {
  margin-top: 12px;
}
</style>
