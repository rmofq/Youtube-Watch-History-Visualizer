import type { EChartsOption } from "echarts";
import type { BucketStat, ChannelStat, DurationBucket } from "../analysis/aggregates";
import { channelHue, channelInitials, formatLengthSeconds } from "./format";

export const CHART_COLORS = [
  "#f43f5e",
  "#f59e0b",
  "#10b981",
  "#3b82f6",
  "#8b5cf6",
  "#ec4899",
  "#14b8a6",
];

const baseTooltip = {
  trigger: "axis" as const,
  axisPointer: { type: "shadow" as const },
};

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function monogramHtml(name: string): string {
  const initials = escapeHtml(channelInitials(name));
  return `<span style="display:inline-flex;align-items:center;justify-content:center;width:22px;height:22px;border-radius:999px;background:hsl(${channelHue(name)} 65% 42%);color:#fff;font-size:11px;font-weight:800;margin-right:6px;vertical-align:middle">${initials}</span>`;
}

function thumbHtml(thumb: string): string {
  return `<img src="${escapeHtml(thumb)}" alt="" style="display:block;width:140px;height:79px;object-fit:cover;border-radius:6px;margin-bottom:6px">`;
}

export function dualSeriesOption(
  buckets: BucketStat[],
  xLabels: string[],
  options: { clickHint?: string } = {},
): EChartsOption {
  return {
    color: CHART_COLORS,
    tooltip: {
      ...baseTooltip,
      formatter: (params: unknown) => {
        const list = params as { axisValue: string; seriesName: string; value: number }[];
        const index = list[0] ? xLabels.indexOf(list[0].axisValue) : -1;
        const bucket = index >= 0 ? buckets[index] : undefined;
        if (!bucket) return "";
        return [
          `<strong>${list[0].axisValue}</strong>`,
          `Watches: ${bucket.watches}`,
          `Distinct videos: ${bucket.distinctVideos}`,
          `Rewatches: ${bucket.rewatches}`,
          `Total video length: ${(bucket.totalLengthSeconds / 3600).toFixed(1)}h`,
          `Length known: ${bucket.knownLengthWatches}/${bucket.watches}`,
          ...(options.clickHint ? [`<em>${options.clickHint}</em>`] : []),
        ].join("<br/>");
      },
    },
    legend: { top: 0, textStyle: { color: "#cbd5e1" } },
    grid: { left: 48, right: 48, top: 44, bottom: 54, containLabel: true },
    dataZoom:
      buckets.length > 18 ? [{ type: "inside" }, { type: "slider", height: 18, bottom: 4 }] : [],
    xAxis: {
      type: "category",
      data: xLabels,
      axisLabel: { color: "#94a3b8", rotate: xLabels.length > 12 ? 35 : 0 },
    },
    yAxis: [
      {
        type: "value",
        name: "Watches",
        axisLabel: { color: "#94a3b8" },
        splitLine: { lineStyle: { color: "#1e293b" } },
      },
      {
        type: "value",
        name: "Video length (h)",
        axisLabel: { color: "#94a3b8" },
        splitLine: { show: false },
      },
    ],
    series: [
      {
        name: "Watches",
        type: "bar",
        yAxisIndex: 0,
        itemStyle: { borderRadius: [6, 6, 0, 0] },
        data: buckets.map((b) => b.watches),
      },
      {
        name: "Total video length",
        type: "line",
        yAxisIndex: 1,
        smooth: true,
        symbolSize: 6,
        data: buckets.map((b) => Number((b.totalLengthSeconds / 3600).toFixed(2))),
      },
    ],
  };
}

export function calendarHeatmapOption(dayBuckets: BucketStat[], year: number): EChartsOption {
  const data = dayBuckets.map((b) => [b.key, b.watches]);
  const max = Math.max(1, ...dayBuckets.map((b) => b.watches));
  return {
    tooltip: {
      formatter: (params: unknown) => {
        const p = params as { value: [string, number] };
        return `${p.value[0]}<br/>${p.value[1]} watches`;
      },
    },
    visualMap: {
      min: 0,
      max,
      orient: "horizontal",
      left: "center",
      bottom: 0,
      textStyle: { color: "#94a3b8" },
      inRange: { color: ["#1e293b", "#7f1d2d", "#be123c", "#fb7185", "#fecdd3"] },
    },
    calendar: [
      {
        range: String(year),
        left: 24,
        right: 24,
        top: 36,
        bottom: 64,
        cellSize: [18, 18],
        itemStyle: { borderColor: "#020617", borderWidth: 2 },
        yearLabel: { show: false },
        monthLabel: { color: "#94a3b8", nameMap: "en" },
        dayLabel: { color: "#94a3b8", nameMap: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] },
      },
    ],
    series: [{ type: "heatmap", coordinateSystem: "calendar", calendarIndex: 0, data }],
  };
}

export function hourWeekdayOption(matrix: number[][]): EChartsOption {
  const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const data: [number, number, number][] = [];
  let max = 0;
  matrix.forEach((row, weekday) =>
    row.forEach((count, hour) => {
      data.push([hour, weekday, count]);
      max = Math.max(max, count);
    }),
  );
  return {
    tooltip: {
      formatter: (params: unknown) => {
        const p = params as { value: [number, number, number] };
        return `${days[p.value[1]]} ${String(p.value[0]).padStart(2, "0")}:00<br/>${p.value[2]} watches`;
      },
    },
    grid: { left: 44, right: 24, top: 24, bottom: 72, containLabel: true },
    xAxis: {
      type: "category",
      data: Array.from({ length: 24 }, (_, i) => i),
      axisLabel: { color: "#94a3b8" },
    },
    yAxis: { type: "category", data: days, axisLabel: { color: "#94a3b8" } },
    visualMap: {
      min: 0,
      max: Math.max(1, max),
      orient: "horizontal",
      left: "center",
      bottom: 0,
      textStyle: { color: "#94a3b8" },
      inRange: { color: ["#1e293b", "#134e4a", "#0d9488", "#2dd4bf"] },
    },
    series: [{ type: "heatmap", data, label: { show: false } }],
  };
}

export interface HorizontalBarItem {
  name: string;
  value: number;
  thumb?: string | null;
}

export function horizontalBarOption(items: HorizontalBarItem[], valueLabel: string): EChartsOption {
  const sorted = [...items].reverse();
  return {
    color: ["#f43f5e"],
    tooltip: {
      trigger: "axis",
      axisPointer: { type: "shadow" },
      formatter: (params: unknown) => {
        const list = (Array.isArray(params) ? params : [params]) as {
          name?: string;
          value?: number;
        }[];
        const first = list[0];
        const item = sorted.find((entry) => entry.name === first?.name);
        const rawName = first?.name ?? item?.name ?? "";
        const lines: string[] = [];
        if (item?.thumb) {
          lines.push(
            `<img src="${escapeHtml(item.thumb)}" alt="" style="display:block;width:160px;height:90px;object-fit:cover;border-radius:6px;margin-bottom:6px">`,
          );
        }
        lines.push(`<strong>${escapeHtml(rawName)}</strong>`);
        lines.push(`${escapeHtml(valueLabel)}: ${first?.value ?? item?.value ?? ""}`);
        return lines.join("<br/>");
      },
    },
    grid: { left: 12, right: 32, top: 16, bottom: 8, containLabel: true },
    xAxis: {
      type: "value",
      axisLabel: { color: "#94a3b8" },
      splitLine: { lineStyle: { color: "#1e293b" } },
    },
    yAxis: {
      type: "category",
      data: sorted.map((i) => i.name),
      axisLabel: { color: "#cbd5e1", width: 160, overflow: "truncate" },
    },
    series: [
      {
        name: valueLabel,
        type: "bar",
        data: sorted.map((i) => i.value),
        itemStyle: { borderRadius: [0, 6, 6, 0] },
        label: { show: true, position: "right", color: "#e2e8f0" },
      },
    ],
  };
}

export function treemapOption(
  channels: ChannelStat[],
  thumbFor?: (channel: ChannelStat) => string | null,
): EChartsOption {
  return {
    tooltip: {
      formatter: (params: unknown) => {
        const p = params as { name: string; value: number };
        const channel = channels.find((c) => c.name === p.name);
        const thumb = channel ? thumbFor?.(channel) : null;
        const lines = [
          thumb ? thumbHtml(thumb) : "",
          `${thumb ? "" : monogramHtml(p.name)}<strong>${escapeHtml(p.name)}</strong>`,
          `${p.value} watches`,
        ];
        if (channel) {
          lines.push(`${channel.distinctVideos} distinct videos`);
          lines.push(`${formatLengthSeconds(channel.totalLengthSeconds)} total length`);
        }
        return lines.join("<br/>");
      },
    },
    series: [
      {
        type: "treemap",
        roam: false,
        nodeClick: false,
        breadcrumb: { show: false },
        label: { color: "#f8fafc", fontWeight: "bold" },
        itemStyle: { borderColor: "#020617", borderWidth: 2, gapWidth: 2 },
        levels: [{ itemStyle: { borderColor: "#020617" } }],
        data: channels.map((c) => ({ name: c.name, value: c.watches })),
      },
    ],
  };
}

export function donutOption(
  channels: ChannelStat[],
  thumbFor?: (channel: ChannelStat) => string | null,
  limit = 8,
): EChartsOption {
  const top = channels.slice(0, limit);
  const rest = channels.slice(limit).reduce((sum, c) => sum + c.watches, 0);
  const data = top.map((c) => ({ name: c.name, value: c.watches }));
  if (rest > 0) data.push({ name: "Other", value: rest });
  return {
    color: CHART_COLORS,
    tooltip: {
      trigger: "item",
      formatter: (params: unknown) => {
        const p = params as { name: string; value: number; percent?: number };
        const channel = channels.find((c) => c.name === p.name);
        const thumb = channel ? thumbFor?.(channel) : null;
        const lines = [
          thumb ? thumbHtml(thumb) : "",
          `${thumb || p.name === "Other" ? "" : monogramHtml(p.name)}<strong>${escapeHtml(p.name)}</strong>`,
          `${p.value} watches${p.percent !== undefined ? ` (${Number(p.percent).toFixed(1)}%)` : ""}`,
        ];
        if (channel) {
          lines.push(`${channel.distinctVideos} distinct videos`);
          lines.push(`${formatLengthSeconds(channel.totalLengthSeconds)} total length`);
        }
        return lines.join("<br/>");
      },
    },
    legend: {
      orient: "vertical",
      right: 8,
      top: "middle",
      textStyle: { color: "#cbd5e1", width: 140, overflow: "truncate" },
    },
    series: [
      {
        type: "pie",
        radius: ["52%", "78%"],
        center: ["38%", "52%"],
        label: { show: false },
        emphasis: { label: { show: true, color: "#f8fafc", fontWeight: "bold" } },
        data,
      },
    ],
  };
}

export function histogramOption(buckets: DurationBucket[]): EChartsOption {
  return {
    color: ["#8b5cf6"],
    tooltip: { trigger: "axis", axisPointer: { type: "shadow" } },
    grid: { left: 44, right: 24, top: 24, bottom: 36, containLabel: true },
    xAxis: { type: "category", data: buckets.map((b) => b.label), axisLabel: { color: "#94a3b8" } },
    yAxis: {
      type: "value",
      axisLabel: { color: "#94a3b8" },
      splitLine: { lineStyle: { color: "#1e293b" } },
    },
    series: [
      {
        name: "Watches",
        type: "bar",
        data: buckets.map((b) => b.count),
        itemStyle: { borderRadius: [6, 6, 0, 0] },
      },
    ],
  };
}

export function singleBarOption(
  labels: string[],
  values: number[],
  color = "#10b981",
): EChartsOption {
  return {
    color: [color],
    tooltip: { trigger: "axis", axisPointer: { type: "shadow" } },
    grid: { left: 44, right: 24, top: 24, bottom: 36, containLabel: true },
    xAxis: { type: "category", data: labels, axisLabel: { color: "#94a3b8" } },
    yAxis: {
      type: "value",
      axisLabel: { color: "#94a3b8" },
      splitLine: { lineStyle: { color: "#1e293b" } },
    },
    series: [
      {
        name: "Watches",
        type: "bar",
        data: values,
        itemStyle: { borderRadius: [6, 6, 0, 0] },
        label: { show: labels.length <= 24, position: "top", color: "#e2e8f0" },
      },
    ],
  };
}
