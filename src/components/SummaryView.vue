<script setup lang="ts">
import { computed, ref } from "vue";
import { storeToRefs } from "pinia";
import { toPng } from "html-to-image";
import { useHistoryStore } from "../state/store";
import { bucketize, channelOf, hourlyDistribution, type ChannelStat } from "../analysis/aggregates";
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
const pageEls = ref<HTMLElement[]>([]);
const includeTitles = ref(false);
const exportError = ref<string | null>(null);
const exporting = ref(false);

const pageFiles = [
  "page1-overview",
  "page2-top-channels",
  "page3-most-rewatched",
  "page4-longest-videos",
] as const;

const title = computed(() => summaryTitle(username.value));
const yearBuckets = computed(() => bucketize(events.value, lengths.value, "year"));
const maxWatches = computed(() => Math.max(1, ...yearBuckets.value.map((b) => b.watches)));
const favoriteChannel = computed(() => overview.value.topChannelsByWatches[0] ?? null);
const topChannelsByWatches = computed(() => overview.value.topChannelsByWatches.slice(0, 6));
const topChannelsByLength = computed(() => overview.value.topChannelsByLength.slice(0, 6));
const mostRewatched = computed(() => overview.value.mostRewatched.slice(0, 8));
const longestVideos = computed(() => overview.value.longestVideos.slice(0, 8));

function hourLabel(hour: number): string {
  if (hour === 0) return "12 AM";
  if (hour === 12) return "12 PM";
  return hour < 12 ? `${hour} AM` : `${hour - 12} PM`;
}

const peakHour = computed(() => {
  const distribution = hourlyDistribution(events.value);
  let bestHour = -1;
  let bestCount = 0;
  distribution.forEach((count, hour) => {
    if (count > bestCount) {
      bestCount = count;
      bestHour = hour;
    }
  });
  if (bestHour < 0 || bestCount === 0) return null;
  return { hour: bestHour, label: hourLabel(bestHour), count: bestCount };
});

const busiestYear = computed(() => {
  let best: (typeof yearBuckets.value)[number] | null = null;
  for (const bucket of yearBuckets.value) {
    if (!best || bucket.watches > best.watches) best = bucket;
  }
  return best;
});

function representativeThumb(channelName: string | null | undefined): string | null {
  if (!channelName) return null;
  const representative = events.value.find((e) => channelOf(e) === channelName);
  return representative ? videoThumbnailUrl(representative.videoId) : null;
}

function representativeThumbForChannel(channel: ChannelStat): string | null {
  return representativeThumb(channel.name);
}

const rangeLabel = computed(() => {
  if (overview.value.dateFromMs === null || overview.value.dateToMs === null) return "";
  return `${dateLabel(utcRangeToPhDateKey(overview.value.dateFromMs))} – ${dateLabel(
    utcRangeToPhDateKey(overview.value.dateToMs),
  )} (Philippine Time)`;
});

function setPageEl(index: number, el: unknown): void {
  if (el instanceof HTMLElement) pageEls.value[index] = el;
}

async function waitForImages(el: HTMLElement): Promise<void> {
  const images = Array.from(el.querySelectorAll("img"));
  await Promise.all(
    images.map(async (img) => {
      if (!img.complete) {
        try {
          await img.decode();
        } catch {
          return undefined;
        }
      }
      return undefined;
    }),
  );
}

function exportBase(): string {
  return (
    username.value
      .trim()
      .replace(/[^\w-]+/g, "-")
      .replace(/^-+|-+$/g, "") || "watch-history"
  );
}

async function capturePage(index: number, suffix: string): Promise<void> {
  const el = pageEls.value[index];
  if (!el) return;
  await document.fonts.ready;
  await waitForImages(el);
  const dataUrl = await toPng(el, {
    pixelRatio: 2,
    backgroundColor: "#0b1220",
    cacheBust: true,
    width: el.scrollWidth,
    height: el.scrollHeight,
    style: { margin: "0" },
  });
  const link = document.createElement("a");
  link.download = `${exportBase()}-${suffix}.png`;
  link.href = dataUrl;
  link.click();
}

async function downloadPage(index: number): Promise<void> {
  const suffix = pageFiles[index];
  if (!suffix) return;
  exporting.value = true;
  exportError.value = null;
  try {
    await capturePage(index, suffix);
  } catch (error) {
    exportError.value = error instanceof Error ? error.message : String(error);
  } finally {
    exporting.value = false;
  }
}

async function downloadAllPages(): Promise<void> {
  exporting.value = true;
  exportError.value = null;
  try {
    for (const [index, suffix] of pageFiles.entries()) {
      await capturePage(index, suffix);
      if (index < pageFiles.length - 1) {
        await new Promise<void>((resolve) => {
          setTimeout(resolve, 350);
        });
      }
    }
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
        <input v-model="includeTitles" type="checkbox" />
        Include video titles and thumbnails in the summary image
      </label>
      <button type="button" :disabled="exporting" @click="downloadAllPages">
        {{ exporting ? "Rendering…" : "Download all pages" }}
      </button>
      <span class="muted"
        >Download each page as a PNG to share. Check titles before sharing publicly.</span
      >
      <span v-if="exportError" class="error-text">{{ exportError }}</span>
    </div>

    <div class="summary-pages">
      <div class="page-toolbar">
        <button type="button" :disabled="exporting" @click="downloadPage(0)">
          {{ exporting ? "Rendering…" : "Download PNG — Overview" }}
        </button>
      </div>

      <article :ref="(el) => setPageEl(0, el)" class="summary-card">
        <div class="page-head">
          <span class="page-label">Page 1 of 4 · Overview</span>
        </div>
        <header>
          <h1>{{ title }}</h1>
          <p class="range">
            {{ rangeLabel }}
          </p>
          <p class="tagline">Total video length by day · month · year — Philippine Time</p>
        </header>

        <div class="summary-kpis">
          <div class="s-kpi">
            <div class="s-value">
              {{ formatLengthSeconds(overview.totalLengthSeconds) }}
            </div>
            <div class="s-label">Total video length</div>
            <div class="s-note">
              {{ formatPercent(overview.lengthCoverage) }} of watches have a known length
            </div>
          </div>
          <div class="s-kpi">
            <div class="s-value">
              {{ formatCount(overview.totalWatches) }}
            </div>
            <div class="s-label">Videos watched</div>
            <div class="s-note">
              {{ formatCount(overview.distinctVideos) }} distinct · rewatches included
            </div>
          </div>
          <div class="s-kpi">
            <div class="s-value">
              {{ formatCount(overview.rewatchEvents) }}
            </div>
            <div class="s-label">Rewatch events</div>
            <div class="s-note">{{ formatPercent(overview.rewatchRate) }} of all watches</div>
          </div>
          <div class="s-kpi">
            <div class="s-value">
              {{ formatCount(overview.distinctChannels) }}
            </div>
            <div class="s-label">Channels</div>
            <div class="s-note">{{ formatCount(overview.activeDays) }} active days</div>
          </div>
          <div class="s-kpi">
            <div class="s-value">{{ overview.longestStreakDays }}d</div>
            <div class="s-label">Longest streak</div>
            <div class="s-note">consecutive days watched</div>
          </div>
          <div class="s-kpi">
            <div class="s-value">
              {{ formatLengthSeconds(overview.avgLengthSeconds) }}
            </div>
            <div class="s-label">Average video length</div>
            <div class="s-note">median {{ formatLengthSeconds(overview.medianLengthSeconds) }}</div>
          </div>
        </div>

        <div v-if="favoriteChannel || peakHour || busiestYear" class="highlight-band">
          <div v-if="favoriteChannel" class="highlight-item">
            <span class="highlight-label">Favorite channel</span>
            <span class="highlight-value">
              <span
                class="channel-icon lg"
                :style="{
                  backgroundColor: `hsl(${channelHue(favoriteChannel.name)} 65% 42%)`,
                }"
                >{{ channelInitials(favoriteChannel.name) }}</span
              >
              <img
                v-if="includeTitles && representativeThumbForChannel(favoriteChannel)"
                class="highlight-thumb"
                :src="representativeThumbForChannel(favoriteChannel) ?? undefined"
                alt=""
                crossorigin="anonymous"
              />
              <a
                v-if="favoriteChannel.url"
                :href="favoriteChannel.url"
                target="_blank"
                rel="noopener noreferrer"
                ><strong>{{ favoriteChannel.name }}</strong></a
              >
              <strong v-else>{{ favoriteChannel.name }}</strong>
            </span>
            <span class="highlight-note">
              {{ formatCount(favoriteChannel.watches) }} watches ·
              {{ formatLengthSeconds(favoriteChannel.totalLengthSeconds) }} total length
            </span>
          </div>
          <div v-if="peakHour" class="highlight-item">
            <span class="highlight-label">Peak watching hour</span>
            <span class="highlight-value"
              ><strong>{{ peakHour.label }}</strong></span
            >
            <span class="highlight-note"> {{ formatCount(peakHour.count) }} watches </span>
          </div>
          <div v-if="busiestYear" class="highlight-item">
            <span class="highlight-label">Busiest year</span>
            <span class="highlight-value"
              ><strong>{{ busiestYear.key }}</strong></span
            >
            <span class="highlight-note">
              {{ formatCount(busiestYear.watches) }} watches ·
              {{ formatLengthSeconds(busiestYear.totalLengthSeconds) }} length
            </span>
          </div>
        </div>
        <p v-if="overview.excludedLongLengthWatches > 0" class="excluded-note">
          {{ formatCount(overview.excludedLongLengthWatches) }} watches of &gt;100h videos excluded
          from length totals
        </p>

        <div class="years">
          <div v-for="bucket in yearBuckets" :key="bucket.key" class="year-row">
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
          <figure v-if="overview.mostRewatched[0]" class="summary-video-card">
            <img
              v-if="videoThumbnailUrl(overview.mostRewatched[0].videoId)"
              class="summary-video-thumb"
              :src="videoThumbnailUrl(overview.mostRewatched[0].videoId) ?? undefined"
              alt=""
              crossorigin="anonymous"
            />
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
          <figure v-if="overview.longestVideos[0]" class="summary-video-card">
            <img
              v-if="videoThumbnailUrl(overview.longestVideos[0].videoId)"
              class="summary-video-thumb"
              :src="videoThumbnailUrl(overview.longestVideos[0].videoId) ?? undefined"
              alt=""
              crossorigin="anonymous"
            />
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
              >{{ channelInitials(overview.topChannelsByLength[0].name) }}</span
            >
            <img
              v-if="includeTitles && representativeThumb(overview.topChannelsByLength[0].name)"
              class="summary-foot-thumb"
              :src="representativeThumb(overview.topChannelsByLength[0].name) ?? undefined"
              alt=""
              crossorigin="anonymous"
            />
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
              >{{ channelInitials(overview.topChannelsByWatches[0].name) }}</span
            >
            <img
              v-if="includeTitles && representativeThumb(overview.topChannelsByWatches[0].name)"
              class="summary-foot-thumb"
              :src="representativeThumb(overview.topChannelsByWatches[0].name) ?? undefined"
              alt=""
              crossorigin="anonymous"
            />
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

      <div class="page-toolbar">
        <button type="button" :disabled="exporting" @click="downloadPage(1)">
          {{ exporting ? "Rendering…" : "Download PNG — Top channels" }}
        </button>
      </div>

      <article :ref="(el) => setPageEl(1, el)" class="summary-card">
        <div class="page-head">
          <span class="page-label">Page 2 of 4 · Top channels</span>
          <span class="page-title">{{ title }}</span>
          <span class="page-range">{{ rangeLabel }}</span>
        </div>
        <h2 class="page-heading">Top channels</h2>
        <div class="channel-columns">
          <div>
            <h3 class="list-heading">Top by watches</h3>
            <ol class="rank-list">
              <li
                v-for="(channel, index) in topChannelsByWatches"
                :key="channel.name"
                class="rank-row"
              >
                <span class="rank-badge">{{ index + 1 }}</span>
                <img
                  v-if="includeTitles && representativeThumbForChannel(channel)"
                  class="row-thumb"
                  :src="representativeThumbForChannel(channel) ?? undefined"
                  alt=""
                  crossorigin="anonymous"
                />
                <span
                  class="channel-icon lg"
                  :style="{ backgroundColor: `hsl(${channelHue(channel.name)} 65% 42%)` }"
                  >{{ channelInitials(channel.name) }}</span
                >
                <span class="row-main">
                  <a
                    v-if="channel.url"
                    :href="channel.url"
                    target="_blank"
                    rel="noopener noreferrer"
                    ><strong>{{ channel.name }}</strong></a
                  >
                  <strong v-else>{{ channel.name }}</strong>
                  <span class="row-meta">
                    {{ formatCount(channel.watches) }} watches ·
                    {{ formatCount(channel.distinctVideos) }} distinct ·
                    {{ formatLengthSeconds(channel.totalLengthSeconds) }} total length
                  </span>
                </span>
              </li>
            </ol>
            <p v-if="topChannelsByWatches.length === 0" class="empty-note">No channels yet.</p>
          </div>
          <div>
            <h3 class="list-heading">Top by total length</h3>
            <ol class="rank-list">
              <li
                v-for="(channel, index) in topChannelsByLength"
                :key="channel.name"
                class="rank-row"
              >
                <span class="rank-badge">{{ index + 1 }}</span>
                <img
                  v-if="includeTitles && representativeThumbForChannel(channel)"
                  class="row-thumb"
                  :src="representativeThumbForChannel(channel) ?? undefined"
                  alt=""
                  crossorigin="anonymous"
                />
                <span
                  class="channel-icon lg"
                  :style="{ backgroundColor: `hsl(${channelHue(channel.name)} 65% 42%)` }"
                  >{{ channelInitials(channel.name) }}</span
                >
                <span class="row-main">
                  <a
                    v-if="channel.url"
                    :href="channel.url"
                    target="_blank"
                    rel="noopener noreferrer"
                    ><strong>{{ channel.name }}</strong></a
                  >
                  <strong v-else>{{ channel.name }}</strong>
                  <span class="row-meta">
                    {{ formatLengthSeconds(channel.totalLengthSeconds) }} total length ·
                    {{ formatCount(channel.watches) }} watches ·
                    {{ formatCount(channel.distinctVideos) }} distinct
                  </span>
                </span>
              </li>
            </ol>
            <p v-if="topChannelsByLength.length === 0" class="empty-note">No channels yet.</p>
          </div>
        </div>
        <div class="summary-foot">
          <span class="muted-line">Generated locally with Youtube Watch History Visualizer.</span>
        </div>
      </article>

      <div class="page-toolbar">
        <button type="button" :disabled="exporting" @click="downloadPage(2)">
          {{ exporting ? "Rendering…" : "Download PNG — Most rewatched" }}
        </button>
      </div>

      <article :ref="(el) => setPageEl(2, el)" class="summary-card">
        <div class="page-head">
          <span class="page-label">Page 3 of 4 · Most rewatched</span>
          <span class="page-title">{{ title }}</span>
          <span class="page-range">{{ rangeLabel }}</span>
        </div>
        <h2 class="page-heading">Most rewatched</h2>
        <ol class="rank-list">
          <li v-for="(video, index) in mostRewatched" :key="video.videoId" class="rank-row">
            <span class="rank-badge">{{ index + 1 }}</span>
            <img
              v-if="includeTitles && videoThumbnailUrl(video.videoId)"
              class="row-thumb"
              :src="videoThumbnailUrl(video.videoId) ?? undefined"
              alt=""
              crossorigin="anonymous"
            />
            <span class="row-main">
              <template v-if="includeTitles">
                <a :href="video.url" target="_blank" rel="noopener noreferrer"
                  ><strong>{{ video.title }}</strong></a
                >
                <span class="row-meta">
                  <a
                    v-if="video.channelUrl"
                    :href="video.channelUrl"
                    target="_blank"
                    rel="noopener noreferrer"
                    >{{ video.channelName ?? "Unknown channel" }}</a
                  >
                  <span v-else>{{ video.channelName ?? "Unknown channel" }}</span>
                  <span v-if="video.productGroup === 'music'" class="badge">YouTube Music</span>
                </span>
              </template>
              <template v-else>
                <strong>×{{ formatCount(video.watches) }} watches</strong>
                <span class="row-meta">
                  <span v-if="video.channelName">{{ video.channelName }}</span>
                  <span v-if="video.productGroup === 'music'" class="badge">YouTube Music</span>
                </span>
              </template>
            </span>
            <span class="row-stat">
              <template v-if="includeTitles">×{{ formatCount(video.watches) }} watches</template>
              <template v-else>{{ formatLengthSeconds(video.lengthSeconds) }}</template>
            </span>
            <span v-if="includeTitles" class="row-substat">{{
              formatLengthSeconds(video.lengthSeconds)
            }}</span>
          </li>
        </ol>
        <p v-if="mostRewatched.length === 0" class="empty-note">No rewatches yet.</p>
        <div class="summary-foot">
          <span class="muted-line">Generated locally with Youtube Watch History Visualizer.</span>
        </div>
      </article>

      <div class="page-toolbar">
        <button type="button" :disabled="exporting" @click="downloadPage(3)">
          {{ exporting ? "Rendering…" : "Download PNG — Longest videos" }}
        </button>
      </div>

      <article :ref="(el) => setPageEl(3, el)" class="summary-card">
        <div class="page-head">
          <span class="page-label">Page 4 of 4 · Longest videos</span>
          <span class="page-title">{{ title }}</span>
          <span class="page-range">{{ rangeLabel }}</span>
        </div>
        <h2 class="page-heading">Longest videos</h2>
        <ol class="rank-list">
          <li v-for="(video, index) in longestVideos" :key="video.videoId" class="rank-row">
            <span class="rank-badge">{{ index + 1 }}</span>
            <img
              v-if="includeTitles && videoThumbnailUrl(video.videoId)"
              class="row-thumb"
              :src="videoThumbnailUrl(video.videoId) ?? undefined"
              alt=""
              crossorigin="anonymous"
            />
            <span class="row-main">
              <template v-if="includeTitles">
                <a :href="video.url" target="_blank" rel="noopener noreferrer"
                  ><strong>{{ video.title }}</strong></a
                >
                <span class="row-meta">
                  <a
                    v-if="video.channelUrl"
                    :href="video.channelUrl"
                    target="_blank"
                    rel="noopener noreferrer"
                    >{{ video.channelName ?? "Unknown channel" }}</a
                  >
                  <span v-else>{{ video.channelName ?? "Unknown channel" }}</span>
                  <span v-if="video.productGroup === 'music'" class="badge">YouTube Music</span>
                </span>
              </template>
              <template v-else>
                <strong>{{ formatLengthSeconds(video.lengthSeconds) }}</strong>
                <span class="row-meta">
                  <span v-if="video.channelName">{{ video.channelName }}</span>
                  <span v-if="video.productGroup === 'music'" class="badge">YouTube Music</span>
                </span>
              </template>
            </span>
            <span class="row-stat prominent">{{ formatLengthSeconds(video.lengthSeconds) }}</span>
          </li>
        </ol>
        <p v-if="longestVideos.length === 0" class="empty-note">
          No videos with a known length yet.
        </p>
        <div class="summary-foot">
          <span class="muted-line">Generated locally with Youtube Watch History Visualizer.</span>
        </div>
      </article>
    </div>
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

.summary-pages {
  display: grid;
  gap: 16px;
}

.page-toolbar {
  display: flex;
  justify-content: flex-end;
  max-width: 980px;
  width: 100%;
  margin: 0 auto;
  box-sizing: border-box;
}

.summary-card {
  background: #0b1220;
  border: 1px solid #1e293b;
  border-radius: 24px;
  padding: 36px 40px;
  color: #e2e8f0;
  max-width: 980px;
  width: 100%;
  margin: 0 auto;
  box-sizing: border-box;
}

.page-head {
  display: flex;
  flex-wrap: wrap;
  gap: 6px 14px;
  align-items: baseline;
  margin-bottom: 14px;
  color: #94a3b8;
  font-size: 0.85rem;
}

.page-label {
  font-weight: 800;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: #fda4af;
  font-size: 0.72rem;
}

.page-title {
  font-weight: 700;
  color: #e2e8f0;
}

.page-range {
  color: #fda4af;
  font-weight: 600;
}

.page-heading {
  font-size: clamp(1.5rem, 3.5vw, 2.2rem);
  margin: 0 0 18px;
  line-height: 1.15;
}

.list-heading {
  font-size: 1rem;
  margin: 0 0 12px;
  color: #cbd5e1;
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

.highlight-band {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 12px;
  margin-bottom: 14px;
}

.highlight-item {
  display: grid;
  gap: 4px;
  align-content: start;
  background: linear-gradient(160deg, #1e1033, #111c33);
  border: 1px solid #312e81;
  border-radius: 16px;
  padding: 14px 16px;
}

.highlight-label {
  font-size: 0.72rem;
  font-weight: 800;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: #fda4af;
}

.highlight-value {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
  font-size: 1.15rem;
  color: #f8fafc;
  overflow-wrap: anywhere;
}

.highlight-note {
  color: #94a3b8;
  font-size: 0.88rem;
}

.highlight-thumb {
  width: 96px;
  aspect-ratio: 16 / 9;
  object-fit: cover;
  border-radius: 8px;
  border: 1px solid #1e293b;
  background: #020617;
}

.excluded-note {
  margin: 0 0 18px;
  color: #fbbf24;
  font-size: 0.88rem;
  font-weight: 600;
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
}

.summary-video-thumb {
  display: block;
  width: 100%;
  aspect-ratio: 16 / 9;
  object-fit: cover;
  background: #020617;
  border-radius: 16px 16px 0 0;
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
  flex: none;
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

.channel-icon.lg {
  width: 34px;
  height: 34px;
  margin: 0;
  font-size: 0.82rem;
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

.channel-columns {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
  gap: 28px;
}

.rank-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  gap: 10px;
}

.rank-row {
  display: flex;
  gap: 12px;
  align-items: center;
  background: #111c33;
  border: 1px solid #1e293b;
  border-radius: 14px;
  padding: 10px 14px;
  min-width: 0;
}

.rank-badge {
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 30px;
  height: 30px;
  border-radius: 999px;
  background: #be123c;
  color: #fff;
  font-weight: 850;
  font-size: 0.9rem;
}

.row-thumb {
  width: 112px;
  flex: none;
  aspect-ratio: 16 / 9;
  object-fit: cover;
  border-radius: 10px;
  border: 1px solid #1e293b;
  background: #020617;
}

.row-main {
  display: grid;
  gap: 3px;
  min-width: 0;
  flex: 1;
  overflow-wrap: anywhere;
}

.row-main a {
  color: #fda4af;
  text-decoration: none;
}

.row-main a:hover {
  text-decoration: underline;
}

.row-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 6px 10px;
  align-items: center;
  color: #94a3b8;
  font-size: 0.88rem;
}

.row-meta a {
  color: #93c5fd;
}

.row-stat {
  flex: none;
  text-align: right;
  font-weight: 800;
  color: #f8fafc;
  white-space: nowrap;
}

.row-stat.prominent {
  font-size: 1.25rem;
  color: #fda4af;
}

.row-substat {
  flex: none;
  color: #94a3b8;
  font-size: 0.88rem;
  white-space: nowrap;
}

.badge {
  display: inline-flex;
  align-items: center;
  border-radius: 999px;
  border: 1px solid #065f46;
  background: #064e3b;
  color: #a7f3d0;
  padding: 1px 8px;
  font-size: 0.72rem;
  font-weight: 700;
  letter-spacing: 0.02em;
}

.empty-note {
  color: #94a3b8;
  margin: 0;
}

.summary-card a {
  color: #fda4af;
}
</style>
