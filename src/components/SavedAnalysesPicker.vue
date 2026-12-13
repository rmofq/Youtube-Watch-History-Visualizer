<script setup lang="ts">
import { ref, watch } from "vue";
import { storeToRefs } from "pinia";
import { useHistoryStore } from "../state/store";
import type { SavedAnalysisInfo } from "../state/savedAnalysis";
import { formatCount, formatDateTimePH } from "../visualization/format";

const props = defineProps<{ showDelete?: boolean }>();
const emit = defineEmits<{ restored: [] }>();

const store = useHistoryStore();
const { savedAnalysesInfo } = storeToRefs(store);
const selectedFingerprint = ref<string | null>(null);

watch(
  savedAnalysesInfo,
  (list) => {
    if (!list.some((info) => info.fingerprint === selectedFingerprint.value)) {
      selectedFingerprint.value = list[0]?.fingerprint ?? null;
    }
  },
  { immediate: true },
);

function optionLabel(info: SavedAnalysisInfo): string {
  const label = info.sourceLabel || "Saved analysis";
  return `${label} · ${formatCount(info.eventCount)} watches · ${formatDateTimePH(info.savedAtMs)}`;
}

function restoreSelected(): void {
  if (selectedFingerprint.value && store.restoreSavedAnalysis(selectedFingerprint.value)) {
    emit("restored");
  }
}

function deleteSelected(): void {
  if (selectedFingerprint.value) store.deleteSavedAnalysis(selectedFingerprint.value);
}
</script>

<template>
  <div v-if="savedAnalysesInfo.length > 0" class="saved-picker">
    <label>
      Saved analysis
      <select v-model="selectedFingerprint" :aria-label="'Saved analysis'">
        <option v-for="info in savedAnalysesInfo" :key="info.fingerprint" :value="info.fingerprint">
          {{ optionLabel(info) }}
        </option>
      </select>
    </label>
    <button type="button" class="secondary" @click="restoreSelected">Restore</button>
    <template v-if="props.showDelete">
      <button type="button" class="ghost" @click="deleteSelected">Delete selected</button>
      <button type="button" class="ghost" @click="store.clearSavedAnalysis">
        Delete all saved analyses
      </button>
    </template>
  </div>
</template>

<style scoped>
.saved-picker {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: end;
}

.saved-picker label {
  display: grid;
  gap: 4px;
  font-size: 0.85rem;
}

.saved-picker select {
  max-width: 380px;
}
</style>
