<script setup lang="ts">
import { computed, ref } from "vue";
import { storeToRefs } from "pinia";
import { useHistoryStore } from "./state/store";
import ImportPanel from "./components/ImportPanel.vue";
import LengthSettings from "./components/LengthSettings.vue";
import SummaryView from "./components/SummaryView.vue";
import DetailedView from "./components/DetailedView.vue";
import type { InputFile } from "./ingestion/takeout";
import { formatCount } from "./visualization/format";

const store = useHistoryStore();
const { hasData, status, sourceLabel, isDemo, tauriRuntime, rememberUsername, parseSkipped } =
  storeToRefs(store);
const view = ref<"summary" | "detailed">("detailed");
const replaceInput = ref<HTMLInputElement | null>(null);
const dragging = ref(false);

const usernameModel = computed({
  get: () => store.username,
  set: (value: string) => store.setUsername(value),
});

function onUsernameInput(event: Event): void {
  usernameModel.value = (event.target as HTMLInputElement).value;
}

function onRememberUsername(event: Event): void {
  store.setRememberUsername((event.target as HTMLInputElement).checked);
}

async function importInputs(inputs: InputFile[]): Promise<void> {
  await store.importFiles(inputs);
  if (store.status === "ready") view.value = "detailed";
}

async function onReplaceSelected(event: Event): Promise<void> {
  const input = event.target as HTMLInputElement;
  if (input.files && input.files.length > 0) {
    await importInputs([...input.files].map((file) => ({ blob: file, name: file.name })));
  }
  input.value = "";
}

async function onGlobalDrop(event: DragEvent): Promise<void> {
  event.preventDefault();
  dragging.value = false;
  if (event.dataTransfer?.files && event.dataTransfer.files.length > 0) {
    await importInputs(
      [...event.dataTransfer.files].map((file) => ({ blob: file, name: file.name })),
    );
  }
}

async function onNativeDialog(): Promise<void> {
  await store.importViaNativeDialog();
  if (store.status === "ready") view.value = "detailed";
}
</script>

<template>
  <div
    class="shell"
    :class="{ 'drag-active': dragging }"
    @dragover.prevent="dragging = true"
    @dragleave="dragging = false"
    @drop="onGlobalDrop"
  >
    <header class="topbar">
      <div class="brand">
        <span class="brand-mark">▶</span>
        <div>
          <div class="brand-title">
            Youtube Watch History Visualizer
          </div>
          <div class="muted brand-sub">
            Your Takeout, visualized by day · month · year — 100% local
          </div>
        </div>
      </div>

      <div class="username-box">
        <label>
          Display name / email for the summary
          <input
            type="text"
            maxlength="80"
            placeholder="You — shown as “Name's Watch History” in the shared summary"
            :value="usernameModel"
            @input="onUsernameInput"
          >
        </label>
        <label class="remember-small">
          <input
            type="checkbox"
            :checked="rememberUsername"
            @change="onRememberUsername"
          >
          Remember on this device
        </label>
      </div>
    </header>

    <ImportPanel v-if="!hasData" />

    <template v-else>
      <div class="view-toolbar card">
        <div
          class="view-tabs"
          role="tablist"
          aria-label="View"
        >
          <button
            type="button"
            :class="{ active: view === 'summary' }"
            @click="view = 'summary'"
          >
            Summary
          </button>
          <button
            type="button"
            :class="{ active: view === 'detailed' }"
            @click="view = 'detailed'"
          >
            Detailed
          </button>
        </div>
        <div class="source-info">
          <span class="muted">
            {{ sourceLabel }} · {{ formatCount(store.events.length) }} watches
            <span v-if="parseSkipped > 0">· {{ parseSkipped }} skipped</span>
            <span v-if="isDemo">· synthetic demo data</span>
            <span v-if="tauriRuntime">· desktop exe</span>
          </span>
          <button
            type="button"
            class="secondary"
            @click="replaceInput?.click()"
          >
            Import another file…
          </button>
          <button
            v-if="tauriRuntime"
            type="button"
            class="secondary"
            @click="onNativeDialog"
          >
            Desktop dialog…
          </button>
          <button
            type="button"
            class="ghost"
            @click="store.clearAll"
          >
            Clear data
          </button>
        </div>
        <input
          ref="replaceInput"
          type="file"
          multiple
          accept=".zip,.json,.html,.htm,.csv,application/zip,application/json,text/html,text/csv"
          hidden
          @change="onReplaceSelected"
        >
      </div>

      <p
        v-if="status === 'loading'"
        class="muted"
      >
        Reading your file locally…
      </p>
      <LengthSettings />
      <SummaryView v-if="view === 'summary'" />
      <DetailedView v-else />
    </template>

    <footer class="muted footer">
      Privacy: your Takeout file is parsed only in this browser/app window. Nothing is uploaded to a
      server owned by this project. After import, your analyzed data and fetched video lengths are
      saved only on this device so the same visualization can be restored without re-importing or
      re-fetching; delete it anytime with “Delete saved analysis” or “Clear data”. Video-length
      lookups send only distinct video IDs to YouTube (desktop exe: bundled yt-dlp or your own
      YouTube Data API key — your choice; web: optional YouTube Data API with your own key). All
      calendar bucketing uses Philippine Time (Asia/Manila).
    </footer>
  </div>
</template>

<style scoped>
.shell {
  max-width: 1180px;
  margin: 0 auto;
  padding: 20px 18px 40px;
  display: grid;
  gap: 16px;
}

.shell.drag-active {
  outline: 3px dashed var(--accent);
  outline-offset: -8px;
}

.topbar {
  display: flex;
  flex-wrap: wrap;
  gap: 18px;
  align-items: start;
  justify-content: space-between;
}

.brand {
  display: flex;
  gap: 12px;
  align-items: center;
}

.brand-mark {
  display: grid;
  place-items: center;
  width: 46px;
  height: 46px;
  border-radius: 13px;
  background: var(--accent);
  color: white;
  font-size: 1.3rem;
}

.brand-title {
  font-weight: 850;
  font-size: 1.15rem;
}

.brand-sub {
  font-size: 0.85rem;
}

.username-box {
  display: grid;
  gap: 6px;
  min-width: min(360px, 100%);
}

.username-box label:first-child {
  display: grid;
  gap: 6px;
}

.remember-small {
  display: flex;
  gap: 8px;
  align-items: center;
  font-size: 0.8rem;
}

.view-toolbar {
  display: flex;
  flex-wrap: wrap;
  gap: 14px;
  align-items: center;
  justify-content: space-between;
}

.view-tabs {
  display: flex;
  gap: 8px;
}

.view-tabs button {
  background: #1e293b;
  color: var(--text);
}

.view-tabs button.active {
  background: var(--accent);
  color: white;
}

.source-info {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  align-items: center;
}

.footer {
  font-size: 0.82rem;
  line-height: 1.5;
  text-align: center;
}
</style>
