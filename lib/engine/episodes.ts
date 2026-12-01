import { mulberry32, shuffle } from "./rng";
import type {
  Episode,
  EpisodeIndex,
  EpisodeSetConfig,
  GameConfig,
  PriceSeries,
  Reveal,
  Split,
} from "./types";

/** Everything the build writes, in id order. */
export interface EpisodeSet {
  index: EpisodeIndex;
  episodes: Episode[];
  reveals: Reveal[];
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Draws the fixed episode set from a daily price series. Each window is
 * historyDays + playDays long, has no price at or below 0, and starts at least
 * minStartGap trading days from every other. Ids follow the seeded random
 * order the windows were drawn in, so an id says nothing about when it's from.
 */
export function buildEpisodes(
  data: PriceSeries,
  rules: GameConfig,
  set: EpisodeSetConfig,
): EpisodeSet {
  const { dates, prices } = data;
  if (dates.length !== prices.length) {
    throw new Error(`The data has ${dates.length} dates but ${prices.length} prices.`);
  }
  if (set.holdoutStart !== null && !ISO_DATE.test(set.holdoutStart)) {
    throw new Error(`holdoutStart must be YYYY-MM-DD, not "${set.holdoutStart}".`);
  }
  const days = rules.historyDays + rules.playDays;

  const candidates: number[] = [];
  for (let start = 0; start + days <= prices.length; start++) {
    if (prices.slice(start, start + days).every((p) => p > 0)) candidates.push(start);
  }

  // Take candidates in seeded random order, skipping any that start too close
  // to one already taken.
  const starts: number[] = [];
  const tooClose = new Uint8Array(prices.length);
  for (const start of shuffle(candidates, mulberry32(set.seed))) {
    if (starts.length === set.count) break;
    if (tooClose[start]) continue;
    starts.push(start);
    tooClose.fill(1, Math.max(0, start - set.minStartGap + 1), start + set.minStartGap);
  }
  if (starts.length < set.count) {
    throw new Error(
      `Only ${starts.length} episodes fit ${set.minStartGap} trading days apart, not ${set.count}.`,
    );
  }

  const width = String(set.count).length;
  const entries: { id: string; split: Split }[] = [];
  const episodes: Episode[] = [];
  const reveals: Reveal[] = [];
  starts.forEach((start, k) => {
    const id = String(k + 1).padStart(width, "0");
    const raw = prices.slice(start, start + days);
    const base = raw[rules.historyDays - 1];
    const first = dates[start];
    const holdout = set.holdoutStart !== null && first >= set.holdoutStart;
    entries.push({ id, split: holdout ? "holdout" : "standard" });
    episodes.push({ id, prices: raw.map((p) => (p / base) * rules.rebaseTo) });
    reveals.push({ id, start: first, end: dates[start + days - 1], prices: raw });
  });

  return { index: { retrieved: data.retrieved, episodes: entries }, episodes, reveals };
}

/** The files under public/episodes/, keyed by their path relative to it. */
export function episodeFiles({ index, episodes, reveals }: EpisodeSet): Map<string, string> {
  const files = new Map([["index.json", `${JSON.stringify(index, null, 2)}\n`]]);
  for (const episode of episodes) files.set(`${episode.id}.json`, `${JSON.stringify(episode)}\n`);
  for (const reveal of reveals) files.set(`reveal/${reveal.id}.json`, `${JSON.stringify(reveal)}\n`);
  return files;
}
