<script setup lang="ts">
import { computed, ref } from "vue";
import { storeToRefs } from "pinia";
import { toPng } from "html-to-image";
import { useHistoryStore } from "../state/store";
import { bucketize, channelOf } from "../analysis/aggregates";
import { utcRangeToPhDateKey } from "../ingestion/model";
import {
  channelHue,
  channelInitials,
  dateLabel,
  formatCount,
  formatLengthSeconds,
  formatPercent,
  summaryTitle,
  videoThumbnailUrl,
} from "../visualization/format";

const store = useHistoryStore();
const { events, lengths, username, overview } = storeToRefs(store);
const cardEl = ref<HTMLElement | null>(null);
const includeTitles = ref(false);
const exportError = ref<string | null>(null);
const exporting = ref(false);

const title = computed(() => summaryTitle(username.value));
const yearBuckets = computed(() => bucketize(events.value, lengths.value, "year"));
const maxWatches = computed(() => Math.max(1, ...yearBuckets.value.map((b) => b.watches)));
function representativeThumb(channelName: string | null | undefined): string | null {
  if (!channelName) return null;
  const representative = events.value.find((e) => channelOf(e) === channelName);
  return representative ? videoThumbnailUrl(representative.videoId) : null;
}

const rangeLabel = computed(() => {
  if (overview.value.dateFromMs === null || overview.value.dateToMs === null) return "";
  return `${dateLabel(utcRangeToPhDateKey(overview.value.dateFromMs))} – ${dateLabel(
    utcRangeToPhDateKey(overview.value.dateToMs),
  )} (Philippine Time)`;
});

async function downloadPng(): Promise<void> {
  if (!cardEl.value) return;
  exporting.value = true;
  exportError.value = null;
  try {
    const dataUrl = await toPng(cardEl.value, {
      pixelRatio: 2,
      backgroundColor: "#0b1220",
      cacheBust: true,
    });
    const link = document.createElement("a");
    const base =
      username.value
        .trim()
        .replace(/[^\w-]+/g, "-")
        .replace(/^-+|-+$/g, "") || "watch-history";
    link.download = `${base}-summary.png`;
    link.href = dataUrl;
    link.click();
  } catch (error) {
    exportError.value = error instanceof Error ? error.message : String(error);
  } finally {
    exporting.value = false;
  }
}
</script>

<template>
  <section>
    <div class="summary-controls no-export">
      <label class="remember">
        <input
          v-model="includeTitles"
          type="checkbox"
        >
        Include video titles and thumbnails in the summary image
      </label>
      <button
        type="button"
        :disabled="exporting"
        @click="downloadPng"
      >
        {{ exporting ? "Rendering…" : "Download PNG" }}
      </button>
      <span class="muted">Screenshot this card or download it to share. Check titles before sharing publicly.</span>
      <span
        v-if="exportError"
        class="error-text"
      >{{ exportError }}</span>
    </div>

    <article
      ref="cardEl"
      class="summary-card"
    >
      <header>
        <h1>{{ title }}</h1>
        <p class="range">
          {{ rangeLabel }}
        </p>
        <p class="tagline">
          Total video length by day · month · year — Philippine Time
        </p>
      </header>

      <div class="summary-kpis">
        <div class="s-kpi">
          <div class="s-value">
            {{ formatLengthSeconds(overview.totalLengthSeconds) }}
          </div>
          <div class="s-label">
            Total video length
          </div>
          <div class="s-note">
            {{ formatPercent(overview.lengthCoverage) }} of watches have a known length
          </div>
        </div>
        <div class="s-kpi">
          <div class="s-value">
            {{ formatCount(overview.totalWatches) }}
          </div>
          <div class="s-label">
            Videos watched
          </div>
          <div class="s-note">
            {{ formatCount(overview.distinctVideos) }} distinct · rewatches included
          </div>
        </div>
        <div class="s-kpi">
          <div class="s-value">
            {{ formatCount(overview.rewatchEvents) }}
          </div>
          <div class="s-label">
            Rewatch events
          </div>
          <div class="s-note">
            {{ formatPercent(overview.rewatchRate) }} of all watches
          </div>
        </div>
        <div class="s-kpi">
          <div class="s-value">
            {{ formatCount(overview.distinctChannels) }}
          </div>
          <div class="s-label">
            Channels
          </div>
          <div class="s-note">
            {{ formatCount(overview.activeDays) }} active days
          </div>
        </div>
        <div class="s-kpi">
          <div class="s-value">
            {{ overview.longestStreakDays }}d
          </div>
          <div class="s-label">
            Longest streak
          </div>
          <div class="s-note">
            consecutive days watched
          </div>
        </div>
        <div class="s-kpi">
          <div class="s-value">
            {{ formatLengthSeconds(overview.avgLengthSeconds) }}
          </div>
          <div class="s-label">
            Average video length
          </div>
          <div class="s-note">
            median {{ formatLengthSeconds(overview.medianLengthSeconds) }}
          </div>
        </div>
      </div>

      <div class="years">
        <div
          v-for="bucket in yearBuckets"
          :key="bucket.key"
          class="year-row"
        >
          <span class="year">{{ bucket.key }}</span>
          <span class="bar-track">
            <span
              class="bar-fill"
              :style="{ width: `${(bucket.watches / maxWatches) * 100}%` }"
            />
          </span>
          <span class="year-stats">
            {{ formatCount(bucket.watches) }} watches ·
            {{ formatLengthSeconds(bucket.totalLengthSeconds) }} length
          </span>
        </div>
      </div>

      <div
        v-if="includeTitles && (overview.mostRewatched[0] || overview.longestVideos[0])"
        class="summary-videos"
      >
        <figure
          v-if="overview.mostRewatched[0]"
          class="summary-video-card"
        >
          <img
            v-if="videoThumbnailUrl(overview.mostRewatched[0].videoId)"
            class="summary-video-thumb"
            :src="videoThumbnailUrl(overview.mostRewatched[0].videoId) ?? undefined"
            alt=""
            crossorigin="anonymous"
          >
          <figcaption>
            <span class="summary-video-label">Most rewatched</span>
            <strong>{{ overview.mostRewatched[0].title }}</strong>
            <span class="summary-video-meta">
              {{ overview.mostRewatched[0].channelName ?? "Unknown channel" }} · ×{{
                overview.mostRewatched[0].watches
              }}
              watches
            </span>
          </figcaption>
        </figure>
        <figure
          v-if="overview.longestVideos[0]"
          class="summary-video-card"
        >
          <img
            v-if="videoThumbnailUrl(overview.longestVideos[0].videoId)"
            class="summary-video-thumb"
            :src="videoThumbnailUrl(overview.longestVideos[0].videoId) ?? undefined"
            alt=""
            crossorigin="anonymous"
          >
          <figcaption>
            <span class="summary-video-label">Longest video</span>
            <strong>{{ overview.longestVideos[0].title }}</strong>
            <span class="summary-video-meta">
              {{ overview.longestVideos[0].channelName ?? "Unknown channel" }} ·
              {{ formatLengthSeconds(overview.longestVideos[0].lengthSeconds) }}
            </span>
          </figcaption>
        </figure>
      </div>

      <div class="summary-foot">
        <span v-if="overview.topChannelsByLength[0]">
          Top channel by length:
          <span
            class="channel-icon"
            :style="{
              backgroundColor: `hsl(${channelHue(overview.topChannelsByLength[0].name)} 65% 42%)`,
            }"
          >{{ channelInitials(overview.topChannelsByLength[0].name) }}</span>
          <img
            v-if="includeTitles && representativeThumb(overview.topChannelsByLength[0].name)"
            class="summary-foot-thumb"
            :src="representativeThumb(overview.topChannelsByLength[0].name) ?? undefined"
            alt=""
            crossorigin="anonymous"
          >
          <strong>{{ overview.topChannelsByLength[0].name }}</strong>
          ({{ formatLengthSeconds(overview.topChannelsByLength[0].totalLengthSeconds) }})
        </span>
        <span v-if="overview.topChannelsByWatches[0]">
          Top channel by watches:
          <span
            class="channel-icon"
            :style="{
              backgroundColor: `hsl(${channelHue(overview.topChannelsByWatches[0].name)} 65% 42%)`,
            }"
          >{{ channelInitials(overview.topChannelsByWatches[0].name) }}</span>
          <img
            v-if="includeTitles && representativeThumb(overview.topChannelsByWatches[0].name)"
            class="summary-foot-thumb"
            :src="representativeThumb(overview.topChannelsByWatches[0].name) ?? undefined"
            alt=""
            crossorigin="anonymous"
          >
          <strong>{{ overview.topChannelsByWatches[0].name }}</strong>
          ({{ formatCount(overview.topChannelsByWatches[0].watches) }})
        </span>
        <span v-if="overview.mostRewatched[0]">
          Most rewatched:
          <strong v-if="includeTitles">{{ overview.mostRewatched[0].title }}</strong>
          <template v-else>
            <strong>×{{ overview.mostRewatched[0].watches }} watches</strong>
            <span v-if="overview.mostRewatched[0].channelName">
              · {{ overview.mostRewatched[0].channelName }}
            </span>
          </template>
        </span>
        <span v-if="overview.longestVideos[0]">
          Longest video:
          <template v-if="includeTitles">
            <strong>{{ overview.longestVideos[0].title }}</strong>
            ({{ formatLengthSeconds(overview.longestVideos[0].lengthSeconds) }})
          </template>
          <template v-else>
            {{ formatLengthSeconds(overview.longestVideos[0].lengthSeconds) }}
            <span v-if="overview.longestVideos[0].channelName">
              · {{ overview.longestVideos[0].channelName }}
            </span>
          </template>
        </span>
        <span class="muted-line">
          “Video length” is the full length of each video started — playback speed (1.55×–4× etc.)
          is not accounted for. Generated locally with Youtube Watch History Visualizer.
        </span>
      </div>
    </article>
  </section>
</template>

<style scoped>
.summary-controls {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  align-items: center;
  margin-bottom: 14px;
}

.remember {
  display: flex;
  gap: 8px;
  align-items: center;
  color: var(--text);
}

.error-text {
  color: #fca5a5;
}

.summary-card {
  background: #0b1220;
  border: 1px solid #1e293b;
  border-radius: 24px;
  padding: 36px 40px;
  color: #e2e8f0;
  max-width: 980px;
  margin: 0 auto;
}

.summary-card header h1 {
  font-size: clamp(1.9rem, 4.5vw, 3rem);
  margin: 0 0 6px;
  line-height: 1.1;
  word-break: break-word;
}

.range {
  color: #fda4af;
  font-weight: 700;
  margin: 0;
}

.tagline {
  color: #94a3b8;
  margin: 4px 0 0;
}

.summary-kpis {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));
  gap: 12px;
  margin: 26px 0;
}

.s-kpi {
  background: #111c33;
  border: 1px solid #1e293b;
  border-radius: 16px;
  padding: 16px;
}

.s-value {
  font-size: 1.65rem;
  font-weight: 850;
  color: #f8fafc;
}

.s-label {
  font-size: 0.8rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: #cbd5e1;
  margin-top: 4px;
}

.s-note {
  color: #94a3b8;
  font-size: 0.82rem;
}

.years {
  display: grid;
  gap: 10px;
  margin-bottom: 24px;
}

.year-row {
  display: grid;
  grid-template-columns: 52px 1fr auto;
  gap: 12px;
  align-items: center;
}

.year {
  font-weight: 800;
}

.bar-track {
  display: block;
  height: 14px;
  background: #1e293b;
  border-radius: 999px;
  overflow: hidden;
}

.bar-fill {
  display: block;
  height: 100%;
  background: linear-gradient(90deg, #be123c, #fb7185);
  border-radius: 999px;
}

.year-stats {
  color: #cbd5e1;
  font-size: 0.9rem;
}

.summary-videos {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
  gap: 16px;
  margin-bottom: 22px;
}

.summary-video-card {
  margin: 0;
  background: #111c33;
  border: 1px solid #1e293b;
  border-radius: 16px;
  overflow: hidden;
}

.summary-video-thumb {
  display: block;
  width: 100%;
  aspect-ratio: 16 / 9;
  object-fit: cover;
  background: #020617;
}

.summary-video-card figcaption {
  display: grid;
  gap: 3px;
  padding: 12px 14px;
}

.summary-video-label {
  font-size: 0.72rem;
  font-weight: 800;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: #fda4af;
}

.summary-video-meta {
  color: #94a3b8;
  font-size: 0.88rem;
}

.channel-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  margin: 0 4px;
  border-radius: 999px;
  color: white;
  font-size: 0.68rem;
  font-weight: 800;
  vertical-align: middle;
}

.summary-foot-thumb {
  width: 72px;
  aspect-ratio: 16 / 9;
  object-fit: cover;
  border-radius: 8px;
  border: 1px solid #1e293b;
  margin: 0 6px;
  vertical-align: middle;
  background: #020617;
}

.summary-foot {
  display: flex;
  flex-wrap: wrap;
  gap: 10px 22px;
  border-top: 1px solid #1e293b;
  padding-top: 16px;
  font-size: 0.94rem;
}

.muted-line {
  width: 100%;
  color: #64748b;
  font-size: 0.8rem;
}
</style>
