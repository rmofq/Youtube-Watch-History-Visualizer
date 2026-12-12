<script setup lang="ts">
import { ref } from "vue";
import { storeToRefs } from "pinia";
import { useHistoryStore } from "../state/store";
import type { InputFile } from "../ingestion/takeout";

const store = useHistoryStore();
const { status, errorMessage, parseSkipped, parseWarnings, tauriRuntime } = storeToRefs(store);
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
      <code>watch-history.json</code>, or a <code>watch-history.html</code> file. Multiple split
      Takeout zips can be dropped together. Search history is ignored. Everything is parsed locally
      in this app — nothing is uploaded, and the history itself is never saved.
    </p>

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
      accept=".zip,.json,.html,.htm,application/zip,application/json,text/html"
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
