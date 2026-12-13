<script setup lang="ts">
defineProps<{
  percent: number | null;
  label?: string;
}>();
</script>

<template>
  <div class="progress-wrap">
    <div
      class="progress-bar"
      :class="{ indeterminate: percent === null }"
      role="progressbar"
      :aria-valuemin="0"
      :aria-valuemax="100"
      :aria-valuenow="percent ?? undefined"
      :aria-label="label ?? 'Progress'"
      :style="percent === null ? undefined : { width: `${percent}%` }"
    />
  </div>
  <p
    v-if="label"
    class="muted progress-label"
  >
    {{ label }}
    <span v-if="percent !== null">{{ percent }}%</span>
  </p>
</template>

<style scoped>
.progress-wrap {
  height: 10px;
  background: #1e293b;
  border-radius: 999px;
  overflow: hidden;
  margin-top: 12px;
}

.progress-bar {
  height: 100%;
  background: var(--accent);
  transition: width 0.2s;
}

.progress-bar.indeterminate {
  width: 40%;
  animation: slide 1.2s ease-in-out infinite alternate;
}

@keyframes slide {
  from {
    margin-left: 0;
  }
  to {
    margin-left: 60%;
  }
}

.progress-label {
  margin: 6px 0 0;
}
</style>
