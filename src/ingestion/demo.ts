import { phWallTimeToUtcMs, type WatchEvent } from "./model";

const DEMO_CHANNELS = [
  "Synthetic Cooking",
  "Synthetic Tech Talk",
  "Synthetic Travel",
  "Synthetic Music Live",
  "Synthetic Study Session",
  "Synthetic Gaming",
  "Synthetic Science",
  "Synthetic Vlog",
];

function mulberry32(seed: number): () => number {
  let state = seed;
  return () => {
    state |= 0;
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function generateDemoEvents(count = 900): WatchEvent[] {
  const rand = mulberry32(20261212);
  const events: WatchEvent[] = [];
  const today = new Date();
  const endYear = today.getFullYear();
  const videoPool: { id: string; title: string; channel: string; minutes: number }[] = [];
  for (let i = 0; i < 260; i += 1) {
    videoPool.push({
      id: `demo-${1000 + i}`,
      title: `Synthetic Video ${i + 1}`,
      channel: DEMO_CHANNELS[Math.floor(rand() * DEMO_CHANNELS.length)],
      minutes: 2 + Math.floor(rand() * rand() * 95),
    });
  }
  for (let i = 0; i < count; i += 1) {
    const video = videoPool[Math.floor(rand() * videoPool.length)];
    const daysAgo = Math.floor(rand() * rand() * 560);
    const base = new Date(endYear, today.getMonth(), today.getDate() - daysAgo);
    const watchedAtMs = phWallTimeToUtcMs(
      base.getFullYear(),
      base.getMonth() + 1,
      base.getDate(),
      Math.floor(rand() * 23),
      Math.floor(rand() * 60),
      Math.floor(rand() * 60),
    );
    events.push({
      title: video.title,
      rawTitle: `Watched ${video.title}`,
      videoId: video.id,
      url: `https://www.youtube.com/watch?v=${video.id}`,
      channelName: video.channel,
      channelUrl: null,
      watchedAtMs,
      product: "YouTube",
    });
  }
  events.sort((a, b) => a.watchedAtMs - b.watchedAtMs);
  return events;
}

export function generateDemoLengths(events: WatchEvent[]): Record<string, number> {
  const rand = mulberry32(4242);
  const lengths: Record<string, number> = {};
  for (const event of events) {
    if (!(event.videoId in lengths)) {
      lengths[event.videoId] = Math.round((2 + rand() * rand() * 95) * 60);
    }
  }
  return lengths;
}
