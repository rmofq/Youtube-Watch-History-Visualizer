<script setup lang="ts">
import { computed, ref } from "vue";
import { storeToRefs } from "pinia";
import { useHistoryStore } from "../state/store";
import {
  availableYears,
  bucketize,
  channelOf,
  computeOverview,
  eventsOnDay,
  filterEvents,
  hourWeekdayMatrix,
  hourlyDistribution,
  lengthOf,
  productGroupOf,
  weekdayDistribution,
  weekKeyForDateKey,
  type ChannelStat,
  type ProductGroup,
} from "../analysis/aggregates";
import { buildWatchHistoryCsv } from "../ingestion/csv";
import { phParts } from "../ingestion/model";
import {
  calendarHeatmapOption,
  donutOption,
  dualSeriesOption,
  histogramOption,
  horizontalBarOption,
  hourWeekdayOption,
  singleBarOption,
  treemapOption,
} from "../visualization/chartOptions";
import { VChart } from "../visualization/echarts";
import {
  channelHue,
  channelInitials,
  dateLabel,
  formatCount,
  formatLengthSeconds,
  formatPercent,
  formatTimePH,
  monthLabel,
  videoThumbnailUrl,
} from "../visualization/format";

type Scope = "all" | "year" | "month" | "day";
type ZoomLevel = "month" | "week" | "day" | "hour";

const store = useHistoryStore();
const { events, lengths } = storeToRefs(store);

const scope = ref<Scope>("all");
const productFilter = ref<"all" | ProductGroup>("all");
const fromDate = ref("");
const toDate = ref("");
const channelQuery = ref("");
const selectedYear = ref<number | null>(null);
const selectedMonthKey = ref<string | null>(null);
const selectedDateKey = ref<string | null>(null);
const zoomLevel = ref<ZoomLevel>("month");
const zoomMonthKey = ref<string | null>(null);
const zoomWeekKey = ref<string | null>(null);
const zoomDateKey = ref<string | null>(null);

const baseFilteredEvents = computed(() =>
  filterEvents(events.value, {
    fromDateKey: fromDate.value || null,
    toDateKey: toDate.value || null,
    channelQuery: channelQuery.value || null,
  }),
);

const filteredEvents = computed(() =>
  filterEvents(baseFilteredEvents.value, {
    productGroup: productFilter.value === "all" ? null : productFilter.value,
  }),
);

const musicWatchCount = computed(
  () => baseFilteredEvents.value.filter((e) => productGroupOf(e) === "music").length,
);
const youtubeWatchCount = computed(() => baseFilteredEvents.value.length - musicWatchCount.value);

const years = computed(() => availableYears(filteredEvents.value));
const activeYear = computed(
  () => selectedYear.value ?? years.value[years.value.length - 1] ?? null,
);

const monthsInYear = computed(() => {
  if (activeYear.value === null) return [];
  return bucketize(
    eventsForYear(filteredEvents.value, activeYear.value),
    lengths.value,
    "month",
  ).map((b) => b.key);
});
const activeMonthKey = computed(
  () => selectedMonthKey.value ?? monthsInYear.value[monthsInYear.value.length - 1] ?? null,
);

const daysInMonth = computed(() => {
  if (!activeMonthKey.value) return [];
  return bucketize(
    eventsInMonth(filteredEvents.value, activeMonthKey.value),
    lengths.value,
    "day",
  ).map((b) => b.key);
});
const activeDateKey = computed(
  () => selectedDateKey.value ?? daysInMonth.value[daysInMonth.value.length - 1] ?? null,
);

function eventsForYear(list: typeof events.value, year: number): typeof events.value {
  return filterEvents(list, { year });
}
function eventsInMonth(list: typeof events.value, monthKey: string): typeof events.value {
  return filterEvents(list, { monthKey });
}

const scopedEvents = computed(() => {
  if (scope.value === "year" && activeYear.value !== null)
    return eventsForYear(filteredEvents.value, activeYear.value);
  if (scope.value === "month" && activeMonthKey.value)
    return eventsInMonth(filteredEvents.value, activeMonthKey.value);
  if (scope.value === "day" && activeDateKey.value)
    return eventsOnDay(filteredEvents.value, activeDateKey.value);
  return filteredEvents.value;
});

const scopedOverview = computed(() => computeOverview(scopedEvents.value, lengths.value));

const kpis = computed(() => [
  {
    label: "Total video length",
    value: formatLengthSeconds(scopedOverview.value.totalLengthSeconds),
  },
  { label: "Watches", value: formatCount(scopedOverview.value.totalWatches) },
  { label: "Distinct videos", value: formatCount(scopedOverview.value.distinctVideos) },
  { label: "Rewatch events", value: formatCount(scopedOverview.value.rewatchEvents) },
  { label: "Channels", value: formatCount(scopedOverview.value.distinctChannels) },
  { label: "Avg. length", value: formatLengthSeconds(scopedOverview.value.avgLengthSeconds) },
  { label: "Length coverage", value: formatPercent(scopedOverview.value.lengthCoverage) },
]);

const monthBucketsAll = computed(() => bucketize(filteredEvents.value, lengths.value, "month"));
const yearBucketsAll = computed(() => bucketize(filteredEvents.value, lengths.value, "year"));
const yearDayBuckets = computed(() =>
  activeYear.value === null
    ? []
    : bucketize(eventsForYear(filteredEvents.value, activeYear.value), lengths.value, "day"),
);
const monthOfYearBuckets = computed(() =>
  activeYear.value === null
    ? []
    : bucketize(eventsForYear(filteredEvents.value, activeYear.value), lengths.value, "month"),
);
const dayOfMonthBuckets = computed(() =>
  activeMonthKey.value
    ? bucketize(eventsInMonth(filteredEvents.value, activeMonthKey.value), lengths.value, "day")
    : [],
);

const zoomEvents = computed(() => {
  if (zoomLevel.value === "week" && zoomMonthKey.value) {
    return eventsInMonth(filteredEvents.value, zoomMonthKey.value);
  }
  if (zoomLevel.value === "day" && zoomWeekKey.value) {
    return filteredEvents.value.filter(
      (e) => weekKeyForDateKey(phParts(e.watchedAtMs).dateKey) === zoomWeekKey.value,
    );
  }
  if (zoomLevel.value === "hour" && zoomDateKey.value) {
    return eventsOnDay(filteredEvents.value, zoomDateKey.value);
  }
  return filteredEvents.value;
});
const zoomBuckets = computed(() => bucketize(zoomEvents.value, lengths.value, zoomLevel.value));
const zoomLabels = computed(() =>
  zoomBuckets.value.map((b) =>
    zoomLevel.value === "month"
      ? monthLabel(b.key)
      : zoomLevel.value === "hour"
        ? `${b.key.slice(11)}:00`
        : b.key.slice(5),
  ),
);
const zoomTimelineOption = computed(() =>
  dualSeriesOption(zoomBuckets.value, zoomLabels.value, {
    clickHint:
      zoomLevel.value === "month"
        ? "Click to zoom into this month by week"
        : zoomLevel.value === "week"
          ? "Click to zoom into this week by day"
          : zoomLevel.value === "day"
            ? "Click to zoom into this day by hour"
            : undefined,
  }),
);
const zoomTitle = computed(() => {
  if (zoomLevel.value === "week" && zoomMonthKey.value) {
    return `Timeline by week — ${monthLabel(zoomMonthKey.value)}`;
  }
  if (zoomLevel.value === "day" && zoomWeekKey.value) {
    return `Timeline by day — week of ${dateLabel(zoomWeekKey.value)}`;
  }
  if (zoomLevel.value === "hour" && zoomDateKey.value) {
    return `Timeline by hour — ${dateLabel(zoomDateKey.value)}`;
  }
  return "Timeline by month";
});

function goToZoomLevel(level: ZoomLevel): void {
  zoomLevel.value = level;
  if (level === "month") {
    zoomMonthKey.value = null;
    zoomWeekKey.value = null;
    zoomDateKey.value = null;
  } else if (level === "week") {
    zoomWeekKey.value = null;
    zoomDateKey.value = null;
  } else if (level === "day") {
    zoomDateKey.value = null;
  }
}

function zoomOut(): void {
  if (zoomLevel.value === "hour") goToZoomLevel("day");
  else if (zoomLevel.value === "day") goToZoomLevel("week");
  else if (zoomLevel.value === "week") goToZoomLevel("month");
}

function onZoomChartClick(params: unknown): void {
  const dataIndex = (params as { dataIndex?: number }).dataIndex;
  const bucket = dataIndex === undefined ? undefined : zoomBuckets.value[dataIndex];
  if (!bucket) return;
  if (zoomLevel.value === "month") {
    zoomMonthKey.value = bucket.key;
    selectedMonthKey.value = bucket.key;
    zoomWeekKey.value = null;
    zoomDateKey.value = null;
    zoomLevel.value = "week";
  } else if (zoomLevel.value === "week") {
    zoomWeekKey.value = bucket.key;
    zoomDateKey.value = null;
    zoomLevel.value = "day";
  } else if (zoomLevel.value === "day") {
    zoomDateKey.value = bucket.key;
    selectedDateKey.value = bucket.key;
    zoomLevel.value = "hour";
  }
}
const yearCompareOption = computed(() =>
  dualSeriesOption(
    yearBucketsAll.value,
    yearBucketsAll.value.map((b) => b.key),
  ),
);
const calendarOption = computed(() =>
  calendarHeatmapOption(yearDayBuckets.value, activeYear.value ?? new Date().getFullYear()),
);
const monthTimelineOption = computed(() =>
  dualSeriesOption(
    monthOfYearBuckets.value,
    monthOfYearBuckets.value.map((b) => monthLabel(b.key)),
  ),
);
const dayTimelineOption = computed(() =>
  dualSeriesOption(
    dayOfMonthBuckets.value,
    dayOfMonthBuckets.value.map((b) => b.key.slice(8)),
  ),
);
const hourWeekdayChartOption = computed(() =>
  hourWeekdayOption(hourWeekdayMatrix(scopedEvents.value)),
);
const hourlyOption = computed(() =>
  singleBarOption(
    hourlyDistribution(scopedEvents.value).map((_, h) => String(h).padStart(2, "0")),
    hourlyDistribution(scopedEvents.value),
  ),
);
const weekdayOption = computed(() =>
  singleBarOption(
    ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
    weekdayDistribution(scopedEvents.value),
    "#3b82f6",
  ),
);
const topChannelsWatchesOption = computed(() =>
  horizontalBarOption(
    scopedOverview.value.topChannelsByWatches.map((c) => ({
      name: c.name,
      value: c.watches,
      thumb: channelThumb(c.name),
    })),
    "Watches",
  ),
);
const topChannelsLengthOption = computed(() =>
  horizontalBarOption(
    scopedOverview.value.topChannelsByLength.map((c) => ({
      name: c.name,
      value: Number((c.totalLengthSeconds / 3600).toFixed(1)),
      thumb: channelThumb(c.name),
    })),
    "Length (h)",
  ),
);

function openChannelFromChart(params: unknown, channels: ChannelStat[]): void {
  const name = (params as { name?: string }).name;
  const channel = channels.find((c) => c.name === name);
  if (channel?.url) window.open(channel.url, "_blank", "noopener,noreferrer");
}
const treemapChartOption = computed(() =>
  treemapOption(scopedOverview.value.topChannelsByWatches, (c) => channelThumb(c.name)),
);
const donutChartOption = computed(() =>
  donutOption(scopedOverview.value.topChannelsByWatches, (c) => channelThumb(c.name)),
);
const histogramChartOption = computed(() =>
  histogramOption(scopedOverview.value.durationHistogram),
);
const topChannelRows = computed(() =>
  scopedOverview.value.topChannelsByWatches.slice(0, 5).map((channel) => ({
    ...channel,
    representative: scopedEvents.value.find((e) => channelOf(e) === channel.name),
  })),
);

function channelThumb(channelName: string): string | null {
  const representative = scopedEvents.value.find((e) => channelOf(e) === channelName);
  return representative ? videoThumbnailUrl(representative.videoId) : null;
}

const watchCountsByVideo = computed(() => {
  const counts = new Map<string, number>();
  for (const event of filteredEvents.value)
    counts.set(event.videoId, (counts.get(event.videoId) ?? 0) + 1);
  return counts;
});

const dayEvents = computed(() => scopedEvents.value);

function shiftDateKey(dateKey: string, days: number): string {
  const [y, m, d] = dateKey.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d + days));
  const mm = String(date.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(date.getUTCDate()).padStart(2, "0");
  return `${date.getUTCFullYear()}-${mm}-${dd}`;
}

function clearFilters(): void {
  fromDate.value = "";
  toDate.value = "";
  channelQuery.value = "";
  productFilter.value = "all";
}

function downloadCsv(): void {
  const csv = buildWatchHistoryCsv(scopedEvents.value, lengths.value);
  const blob = new Blob([csv], { type: "text/csv" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `youtube-watch-history-${scope.value}-backup.csv`;
  link.click();
  URL.revokeObjectURL(url);
}
</script>

<template>
  <section class="detailed">
    <div class="card toolbar">
      <div class="scope-tabs" role="tablist" aria-label="Time scope">
        <button type="button" :class="{ active: scope === 'all' }" @click="scope = 'all'">
          All time
        </button>
        <button type="button" :class="{ active: scope === 'year' }" @click="scope = 'year'">
          By year
        </button>
        <button type="button" :class="{ active: scope === 'month' }" @click="scope = 'month'">
          By month
        </button>
        <button type="button" :class="{ active: scope === 'day' }" @click="scope = 'day'">
          By day
        </button>
      </div>
      <div class="filters">
        <label>From <input v-model="fromDate" type="date" /></label>
        <label>To <input v-model="toDate" type="date" /></label>
        <label
          >Channel contains
          <input v-model="channelQuery" type="search" placeholder="Filter channels…"
        /></label>
        <div class="scope-tabs" role="group" aria-label="Source: YouTube or YouTube Music">
          <button
            type="button"
            :class="{ active: productFilter === 'all' }"
            @click="productFilter = 'all'"
          >
            All sources ({{ formatCount(baseFilteredEvents.length) }})
          </button>
          <button
            type="button"
            :disabled="youtubeWatchCount === 0"
            :class="{ active: productFilter === 'youtube' }"
            @click="productFilter = 'youtube'"
          >
            YouTube ({{ formatCount(youtubeWatchCount) }})
          </button>
          <button
            type="button"
            :disabled="musicWatchCount === 0"
            title="YouTube Music watches are detected from the product field in JSON/CSV imports; HTML imports have no product info"
            :class="{ active: productFilter === 'music' }"
            @click="productFilter = 'music'"
          >
            YouTube Music ({{ formatCount(musicWatchCount) }})
          </button>
        </div>
        <button type="button" class="ghost" @click="clearFilters">Clear filters</button>
        <button
          type="button"
          class="secondary"
          title="Exports every watch in the current scope/filters plus known video lengths. This CSV can be imported back into the app like a Takeout file — no API quota needed for lengths already included."
          @click="downloadCsv"
        >
          Export backup CSV
        </button>
      </div>
    </div>

    <div v-if="scopedEvents.length === 0" class="card">
      <p class="muted">No watches match the current scope and filters.</p>
    </div>

    <template v-else>
      <div class="kpi-grid">
        <div v-for="kpi in kpis" :key="kpi.label" class="kpi">
          <div class="value">
            {{ kpi.value }}
          </div>
          <div class="label">
            {{ kpi.label }}
          </div>
        </div>
      </div>
      <p class="muted scope-note">
        Showing {{ formatCount(scopedEvents.length) }} of
        {{ formatCount(filteredEvents.length) }} filtered watches. Length totals count each
        rewatch’s full video length; {{ formatPercent(scopedOverview.lengthCoverage) }} have a known
        length.
        <template v-if="scopedOverview.excludedLongLengthWatches > 0">
          {{ formatCount(scopedOverview.excludedLongLengthWatches) }} watches of &gt;100h videos
          (livestreams) are excluded from length totals.
        </template>
      </p>

      <template v-if="scope === 'all'">
        <div class="card">
          <h3>{{ zoomTitle }}</h3>
          <p
            class="muted small zoom-tip"
            title="Click a bar or point to zoom in: month → week → day → hours. Hover a bar to see its stats plus this hint; hover the breadcrumb and Zoom out buttons above the chart for explanations. Use Zoom out or a breadcrumb to go back."
          >
            Tip: click a bar to zoom in — month → week → day → hours. Hover a bar for its tooltip.
          </p>
          <div class="zoom-controls">
            <button
              type="button"
              class="chip"
              :class="{ active: zoomLevel === 'month' }"
              title="Show the timeline by month for all filtered watches"
              @click="goToZoomLevel('month')"
            >
              All months
            </button>
            <button
              v-if="zoomMonthKey"
              type="button"
              class="chip"
              :class="{ active: zoomLevel === 'week' }"
              title="Show weeks inside the selected month"
              @click="goToZoomLevel('week')"
            >
              {{ monthLabel(zoomMonthKey) }}
            </button>
            <button
              v-if="zoomWeekKey"
              type="button"
              class="chip"
              :class="{ active: zoomLevel === 'day' }"
              title="Show days inside the selected week (weeks start on Monday)"
              @click="goToZoomLevel('day')"
            >
              Week of {{ dateLabel(zoomWeekKey) }}
            </button>
            <button
              v-if="zoomDateKey"
              type="button"
              class="chip"
              :class="{ active: zoomLevel === 'hour' }"
              title="Show hours inside the selected day (Philippine Time)"
              @click="goToZoomLevel('hour')"
            >
              {{ dateLabel(zoomDateKey) }}
            </button>
            <button
              type="button"
              class="secondary"
              title="Zoom out one level: hours → days → weeks → months"
              :disabled="zoomLevel === 'month'"
              @click="zoomOut"
            >
              Zoom out
            </button>
            <button
              type="button"
              class="ghost"
              title="Reset the timeline zoom back to all months"
              :disabled="zoomLevel === 'month'"
              @click="goToZoomLevel('month')"
            >
              Reset zoom
            </button>
          </div>
          <div
            title="Click a bar or point to zoom in: month → week → day → hours. With many buckets, drag or scroll/pinch inside the chart to zoom or pan horizontally. Use Zoom out or the breadcrumb buttons above to go back."
          >
            <VChart
              class="chart"
              :option="zoomTimelineOption"
              autoresize
              @click="onZoomChartClick"
            />
          </div>
          <p class="muted small">
            How zoom works: click a month to see its weeks, click a week to see its days, and click
            a day to see its hours. Breadcrumb buttons and “Zoom out” go back one level at a time.
          </p>
        </div>
        <div class="grid-2">
          <div class="card">
            <h3>Year comparison</h3>
            <VChart class="chart" :option="yearCompareOption" autoresize />
          </div>
          <div class="card">
            <h3>Video-length distribution</h3>
            <VChart class="chart" :option="histogramChartOption" autoresize />
          </div>
        </div>
        <div class="card">
          <h3>Calendar heatmap</h3>
          <div class="chip-row">
            <button
              v-for="year in years"
              :key="year"
              type="button"
              class="chip"
              :class="{ active: year === activeYear }"
              @click="selectedYear = year"
            >
              {{ year }}
            </button>
          </div>
          <VChart class="chart calendar" :option="calendarOption" autoresize />
        </div>
      </template>

      <template v-if="scope === 'year'">
        <div class="chip-row">
          <button
            v-for="year in years"
            :key="year"
            type="button"
            class="chip"
            :class="{ active: year === activeYear }"
            @click="selectedYear = year"
          >
            {{ year }}
          </button>
        </div>
        <div class="card">
          <h3>{{ activeYear }} — calendar heatmap (watches per day)</h3>
          <VChart class="chart calendar" :option="calendarOption" autoresize />
        </div>
        <div class="card">
          <h3>{{ activeYear }} — by month</h3>
          <VChart class="chart" :option="monthTimelineOption" autoresize />
        </div>
        <div class="card">
          <h3>When do I watch? — weekday × hour</h3>
          <VChart class="chart" :option="hourWeekdayChartOption" autoresize />
        </div>
      </template>

      <template v-if="scope === 'month'">
        <div class="selector-row">
          <label>
            Month
            <select v-model="selectedMonthKey">
              <option
                v-for="monthKey in monthBucketsAll.map((b) => b.key)"
                :key="monthKey"
                :value="monthKey"
              >
                {{ monthLabel(monthKey) }}
              </option>
            </select>
          </label>
          <span class="muted">{{ activeMonthKey ? monthLabel(activeMonthKey) : "" }}</span>
        </div>
        <div class="card">
          <h3>By day</h3>
          <VChart class="chart" :option="dayTimelineOption" autoresize />
        </div>
        <div class="grid-2">
          <div class="card">
            <h3>Hour of day</h3>
            <VChart class="chart" :option="hourlyOption" autoresize />
          </div>
          <div class="card">
            <h3>Weekday</h3>
            <VChart class="chart" :option="weekdayOption" autoresize />
          </div>
        </div>
      </template>

      <template v-if="scope === 'day'">
        <div class="selector-row">
          <label>
            Day (Philippine Time)
            <input
              type="date"
              :value="activeDateKey ?? ''"
              @change="selectedDateKey = ($event.target as HTMLInputElement).value || null"
            />
          </label>
          <button
            type="button"
            class="secondary"
            :disabled="!activeDateKey"
            @click="activeDateKey && (selectedDateKey = shiftDateKey(activeDateKey, -1))"
          >
            ← Previous day
          </button>
          <button
            type="button"
            class="secondary"
            :disabled="!activeDateKey"
            @click="activeDateKey && (selectedDateKey = shiftDateKey(activeDateKey, 1))"
          >
            Next day →
          </button>
          <strong v-if="activeDateKey">{{ dateLabel(activeDateKey) }}</strong>
        </div>
        <div class="card">
          <h3>Hourly activity</h3>
          <VChart class="chart" :option="hourlyOption" autoresize />
        </div>
        <div class="card">
          <h3>{{ formatCount(dayEvents.length) }} watches on this day</h3>
          <p v-if="dayEvents.length === 0" class="muted">Nothing watched on this day.</p>
          <ul v-else class="day-list">
            <li
              v-for="(event, index) in dayEvents"
              :key="`${event.watchedAtMs}-${index}`"
              class="day-row"
            >
              <a
                v-if="videoThumbnailUrl(event.videoId)"
                class="thumb-link"
                :href="event.url || undefined"
                target="_blank"
                rel="noopener noreferrer"
                :aria-label="event.title"
              >
                <img
                  class="video-thumb"
                  :src="videoThumbnailUrl(event.videoId) ?? undefined"
                  alt=""
                  loading="lazy"
                  referrerpolicy="no-referrer"
                />
              </a>
              <span class="day-time">{{ formatTimePH(event.watchedAtMs) }}</span>
              <span class="day-main">
                <a :href="event.url || undefined" target="_blank" rel="noopener noreferrer">{{
                  event.title
                }}</a>
                <span class="muted day-channel">
                  <span
                    class="channel-icon"
                    :style="{
                      backgroundColor: `hsl(${channelHue(channelOf(event))} 65% 42%)`,
                    }"
                    >{{ channelInitials(channelOf(event)) }}</span
                  >
                  Channel:
                  <a
                    v-if="event.channelUrl"
                    :href="event.channelUrl"
                    target="_blank"
                    rel="noopener noreferrer"
                    >{{ channelOf(event) }}</a
                  >
                  <template v-else>{{ channelOf(event) }}</template>
                  <span v-if="productGroupOf(event) === 'music'" class="badge">YouTube Music</span>
                </span>
              </span>
              <span class="badge">{{ formatLengthSeconds(lengthOf(event, lengths)) }}</span>
              <span v-if="(watchCountsByVideo.get(event.videoId) ?? 0) > 1" class="badge rewatch">
                Rewatch ×{{ watchCountsByVideo.get(event.videoId) }}
              </span>
            </li>
          </ul>
        </div>
      </template>

      <template v-if="scope !== 'day'">
        <p class="muted small channel-hint">
          Hover a bar, slice, or block for channel details — click it to open the channel.
        </p>
        <div class="grid-2">
          <div class="card">
            <h3>Top channels by watches</h3>
            <VChart
              class="chart"
              :option="topChannelsWatchesOption"
              autoresize
              @click="
                (params: unknown) =>
                  openChannelFromChart(params, scopedOverview.topChannelsByWatches)
              "
            />
          </div>
          <div class="card">
            <h3>Top channels by video length</h3>
            <VChart
              class="chart"
              :option="topChannelsLengthOption"
              autoresize
              @click="
                (params: unknown) =>
                  openChannelFromChart(params, scopedOverview.topChannelsByLength)
              "
            />
          </div>
        </div>
        <div class="grid-2">
          <div class="card">
            <h3>Channel share (watches)</h3>
            <VChart
              class="chart"
              :option="donutChartOption"
              autoresize
              @click="
                (params: unknown) =>
                  openChannelFromChart(params, scopedOverview.topChannelsByWatches)
              "
            />
          </div>
          <div class="card">
            <h3>Channel treemap</h3>
            <VChart
              class="chart"
              :option="treemapChartOption"
              autoresize
              @click="
                (params: unknown) =>
                  openChannelFromChart(params, scopedOverview.topChannelsByWatches)
              "
            />
          </div>
        </div>
        <div class="card">
          <h3>Top channels</h3>
          <ul class="top-channel-list">
            <li v-for="row in topChannelRows" :key="row.name" class="top-channel-row">
              <a
                v-if="
                  row.representative && videoThumbnailUrl(row.representative.videoId) && row.url
                "
                class="thumb-link"
                :href="row.url"
                target="_blank"
                rel="noopener noreferrer"
                :aria-label="row.name"
              >
                <img
                  class="video-thumb channel-thumb"
                  :src="videoThumbnailUrl(row.representative.videoId) ?? undefined"
                  alt=""
                  loading="lazy"
                  referrerpolicy="no-referrer"
                />
              </a>
              <img
                v-else-if="row.representative && videoThumbnailUrl(row.representative.videoId)"
                class="video-thumb channel-thumb"
                :src="videoThumbnailUrl(row.representative.videoId) ?? undefined"
                alt=""
                loading="lazy"
                referrerpolicy="no-referrer"
              />
              <span
                v-else
                class="channel-icon channel-icon-lg"
                :style="{ backgroundColor: `hsl(${channelHue(row.name)} 65% 42%)` }"
                >{{ channelInitials(row.name) }}</span
              >
              <span class="top-channel-main">
                <a
                  v-if="row.url"
                  class="channel-link"
                  :href="row.url"
                  target="_blank"
                  rel="noopener noreferrer"
                  ><strong>{{ row.name }}</strong></a
                >
                <strong v-else>{{ row.name }}</strong>
                <span class="muted">
                  {{ formatCount(row.watches) }} watches ·
                  {{ formatCount(row.distinctVideos) }} distinct ·
                  {{ formatLengthSeconds(row.totalLengthSeconds) }} total length
                </span>
              </span>
            </li>
          </ul>
        </div>
        <div class="card">
          <h3>Most rewatched videos</h3>
          <p v-if="scopedOverview.mostRewatched.length === 0" class="muted">
            No rewatches in this scope.
          </p>
          <table v-else>
            <thead>
              <tr>
                <th>Video</th>
                <th>Channel</th>
                <th>Watches</th>
                <th>Length</th>
                <th>First watched (PH)</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="video in scopedOverview.mostRewatched" :key="video.videoId">
                <td>
                  <img
                    v-if="videoThumbnailUrl(video.videoId)"
                    class="video-thumb table-thumb"
                    :src="videoThumbnailUrl(video.videoId) ?? undefined"
                    alt=""
                    loading="lazy"
                    referrerpolicy="no-referrer"
                  />
                  <a :href="video.url || undefined" target="_blank" rel="noopener noreferrer">{{
                    video.title
                  }}</a>
                  <span v-if="video.productGroup === 'music'" class="badge music-badge"
                    >YouTube Music</span
                  >
                </td>
                <td>
                  <span
                    class="channel-icon"
                    :style="{
                      backgroundColor: `hsl(${channelHue(video.channelName ?? 'Unknown channel')} 65% 42%)`,
                    }"
                    >{{ channelInitials(video.channelName ?? "Unknown channel") }}</span
                  >
                  <a
                    v-if="video.channelUrl"
                    :href="video.channelUrl"
                    target="_blank"
                    rel="noopener noreferrer"
                    >{{ video.channelName ?? "Unknown channel" }}</a
                  >
                  <template v-else>{{ video.channelName ?? "Unknown channel" }}</template>
                </td>
                <td>{{ video.watches }}</td>
                <td>{{ formatLengthSeconds(video.lengthSeconds) }}</td>
                <td>{{ dateLabel(phParts(video.firstWatchedAtMs).dateKey) }}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <div class="card">
          <h3>Longest videos watched</h3>
          <p v-if="scopedOverview.longestVideos.length === 0" class="muted">
            No lengths fetched yet — see Video lengths settings above.
          </p>
          <table v-else>
            <thead>
              <tr>
                <th>Video</th>
                <th>Channel</th>
                <th>Length</th>
                <th>Watches</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="video in scopedOverview.longestVideos" :key="video.videoId">
                <td>
                  <img
                    v-if="videoThumbnailUrl(video.videoId)"
                    class="video-thumb table-thumb"
                    :src="videoThumbnailUrl(video.videoId) ?? undefined"
                    alt=""
                    loading="lazy"
                    referrerpolicy="no-referrer"
                  />
                  <a :href="video.url || undefined" target="_blank" rel="noopener noreferrer">{{
                    video.title
                  }}</a>
                </td>
                <td>
                  <span
                    class="channel-icon"
                    :style="{
                      backgroundColor: `hsl(${channelHue(video.channelName ?? 'Unknown channel')} 65% 42%)`,
                    }"
                    >{{ channelInitials(video.channelName ?? "Unknown channel") }}</span
                  >
                  <a
                    v-if="video.channelUrl"
                    :href="video.channelUrl"
                    target="_blank"
                    rel="noopener noreferrer"
                    >{{ video.channelName ?? "Unknown channel" }}</a
                  >
                  <template v-else>{{ video.channelName ?? "Unknown channel" }}</template>
                </td>
                <td>{{ formatLengthSeconds(video.lengthSeconds) }}</td>
                <td>{{ video.watches }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </template>
    </template>
  </section>
</template>

<style scoped>
.detailed {
  display: grid;
  gap: 16px;
}

.toolbar {
  display: grid;
  gap: 14px;
}

.scope-tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.scope-tabs button {
  background: #1e293b;
  color: var(--text);
}

.scope-tabs button.active {
  background: var(--accent);
  color: white;
}

.filters,
.selector-row {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  align-items: end;
}

.filters label,
.selector-row label {
  display: grid;
  gap: 6px;
}

.zoom-controls {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
  margin-bottom: 10px;
}

.chart {
  width: 100%;
  height: 340px;
}

.chart.calendar {
  height: 220px;
}

.grid-2 {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(340px, 1fr));
  gap: 16px;
}

.scope-note {
  margin: 0;
}

.day-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  gap: 8px;
}

.day-row {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  align-items: center;
  background: var(--panel-2);
  border: 1px solid var(--border);
  border-radius: 12px;
  padding: 10px 14px;
}

.day-time {
  font-weight: 750;
  min-width: 86px;
}

.day-main {
  flex: 1;
  min-width: 220px;
}

.day-channel {
  display: block;
  margin-top: 2px;
}

.thumb-link {
  flex: none;
  line-height: 0;
}

.video-thumb {
  width: 112px;
  aspect-ratio: 16 / 9;
  object-fit: cover;
  border-radius: 8px;
  border: 1px solid var(--border);
  background: #020617;
}

.table-thumb {
  width: 80px;
  margin-right: 10px;
  vertical-align: middle;
}

.channel-link {
  color: var(--accent);
  text-decoration: none;
}

.channel-link:hover {
  text-decoration: underline;
}

.channel-hint {
  margin: 0;
}

.music-badge {
  margin-left: 8px;
  vertical-align: middle;
}

.channel-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  margin-right: 7px;
  border-radius: 999px;
  color: white;
  font-size: 0.68rem;
  font-weight: 800;
  vertical-align: middle;
  flex: none;
}

.channel-icon-lg {
  width: 40px;
  height: 40px;
  font-size: 0.95rem;
}

.top-channel-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  gap: 10px;
}

.top-channel-row {
  display: flex;
  align-items: center;
  gap: 10px;
}

.channel-thumb {
  width: 88px;
}

.top-channel-main {
  display: grid;
  gap: 2px;
  min-width: 0;
}

.small {
  font-size: 0.82rem;
}

.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0 0 0 0);
}
</style>
