import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { DEFAULT_CONFIG, EPISODE_SET } from "./config";
import { initState } from "./engine";
import { buildEpisodes, episodeFiles } from "./episodes";
import type { PriceSeries } from "./types";

const DATA: PriceSeries = JSON.parse(
  readFileSync(new URL("../../data/wti_daily.json", import.meta.url), "utf8"),
);
const OUT_DIR = new URL("../../public/episodes/", import.meta.url);
const DAYS = DEFAULT_CONFIG.historyDays + DEFAULT_CONFIG.playDays;

const built = buildEpisodes(DATA, DEFAULT_CONFIG, EPISODE_SET);
/** Each episode's first day, as an index into DATA. */
const startIndex = built.reveals.map((reveal) => DATA.dates.indexOf(reveal.start));

/** A made-up series with one trading day per price. */
function series(prices: number[]): PriceSeries {
  const dates = prices.map((_, i) => `2000-01-${String(i + 1).padStart(2, "0")}`);
  return { series: "TEST", source: "test", retrieved: "2000-02-01", unit: "USD/bbl", dates, prices };
}

// Ten days with a negative price on the sixth; windows are three days long.
const WITH_NEGATIVE = series([100, 101, 102, 103, 104, -5, 106, 107, 108, 109]);
const THREE_DAYS = { ...DEFAULT_CONFIG, historyDays: 1, playDays: 2 };

/** Paths of the .json files under public/episodes, relative to it. */
function committedFiles(): string[] {
  try {
    return readdirSync(OUT_DIR, { recursive: true, encoding: "utf8" }).filter((p) =>
      p.endsWith(".json"),
    );
  } catch {
    return [];
  }
}

function readCommitted(path: string): string | null {
  try {
    return readFileSync(new URL(path, OUT_DIR), "utf8");
  } catch {
    return null;
  }
}

describe("buildEpisodes", () => {
  it("builds identical files from the same seed", () => {
    const again = buildEpisodes(DATA, DEFAULT_CONFIG, EPISODE_SET);
    expect(episodeFiles(again)).toEqual(episodeFiles(built));
  });

  it("matches the committed files in public/episodes", () => {
    const expected = episodeFiles(built);
    const stale = [
      ...[...expected].filter(([path, text]) => readCommitted(path) !== text).map(([path]) => path),
      ...committedFiles().filter((path) => !expected.has(path)),
    ];
    expect(stale, "public/episodes is out of date: run npm run build:episodes").toEqual([]);
  });

  it("draws different windows from a different seed", () => {
    const other = buildEpisodes(DATA, DEFAULT_CONFIG, { ...EPISODE_SET, seed: EPISODE_SET.seed + 1 });
    expect(other.reveals.map((r) => r.start)).not.toEqual(built.reveals.map((r) => r.start));
  });

  it("builds 300 episodes that start at least 20 trading days apart", () => {
    expect(built.episodes).toHaveLength(300);
    expect(startIndex.every((i) => i >= 0)).toBe(true);
    const sorted = [...startIndex].sort((a, b) => a - b);
    const gaps = sorted.slice(1).map((start, k) => start - sorted[k]);
    expect(Math.min(...gaps)).toBeGreaterThanOrEqual(20);
  });

  it("skips every window that contains a price at or below 0", () => {
    // The real data has one: -36.98 on 2020-04-20.
    for (const reveal of built.reveals) expect(Math.min(...reveal.prices)).toBeGreaterThan(0);
    // Only the three windows over the bad day are left out.
    const set = buildEpisodes(WITH_NEGATIVE, THREE_DAYS, { ...EPISODE_SET, count: 5, minStartGap: 1 });
    expect(set.reveals.map((r) => r.start).sort()).toEqual([
      "2000-01-01",
      "2000-01-02",
      "2000-01-03",
      "2000-01-07",
      "2000-01-08",
    ]);
  });

  it("throws when the episodes can't all fit", () => {
    expect(() =>
      buildEpisodes(WITH_NEGATIVE, THREE_DAYS, { ...EPISODE_SET, count: 6, minStartGap: 1 }),
    ).toThrow(/only 5/i);
  });

  it("rebases each episode so the last history day is exactly 100", () => {
    let worst = 0;
    built.episodes.forEach((episode, k) => {
      const raw = built.reveals[k].prices;
      expect(episode.prices[DEFAULT_CONFIG.historyDays - 1]).toBe(100);
      // Rebasing keeps every day-to-day move.
      for (let t = 1; t < DAYS; t++) {
        const move = episode.prices[t] / episode.prices[t - 1] - raw[t] / raw[t - 1];
        worst = Math.max(worst, Math.abs(move));
      }
    });
    expect(worst).toBeLessThan(1e-12);
  });

  it("keeps dates out of the episode files", () => {
    for (const [path, text] of episodeFiles(built)) {
      if (path === "index.json" || path.startsWith("reveal/")) continue;
      expect(Object.keys(JSON.parse(text))).toEqual(["id", "prices"]);
      expect(text).not.toMatch(/\d{4}-\d{2}-\d{2}/);
    }
  });

  it("reveals each window's real dates and dollar prices", () => {
    built.reveals.forEach((reveal, k) => {
      const start = startIndex[k];
      expect(reveal).toEqual({
        id: built.episodes[k].id,
        start: DATA.dates[start],
        end: DATA.dates[start + DAYS - 1],
        prices: DATA.prices.slice(start, start + DAYS),
      });
    });
  });

  it("gives the engine a playable episode every time", () => {
    for (const episode of built.episodes) {
      expect(() => initState(episode, DEFAULT_CONFIG)).not.toThrow();
    }
  });

  it("numbers episodes in random order, so an id says nothing about when it's from", () => {
    expect(built.index.episodes.map((e) => e.id)).toEqual(built.episodes.map((e) => e.id));
    const ascending = [...startIndex].sort((a, b) => a - b);
    expect(startIndex).not.toEqual(ascending);
    expect(startIndex).not.toEqual([...ascending].reverse());
  });

  it("tags episodes that start on or after holdoutStart as holdout", () => {
    const pivot = built.reveals.map((r) => r.start).sort()[150];
    const set = buildEpisodes(DATA, DEFAULT_CONFIG, { ...EPISODE_SET, holdoutStart: pivot });
    const splits = set.index.episodes.map((e) => e.split);
    expect(splits).toEqual(set.reveals.map((r) => (r.start >= pivot ? "holdout" : "standard")));
    expect(splits.filter((split) => split === "holdout")).toHaveLength(150);
    // The split is only a tag: the windows don't change.
    expect(set.reveals).toEqual(built.reveals);
  });

  it("tags every episode standard when holdoutStart is null", () => {
    const set = buildEpisodes(DATA, DEFAULT_CONFIG, { ...EPISODE_SET, holdoutStart: null });
    expect(set.index.episodes.every((e) => e.split === "standard")).toBe(true);
  });

  it("rejects a holdoutStart that isn't YYYY-MM-DD", () => {
    const set = { ...EPISODE_SET, holdoutStart: "2025-6-1" };
    expect(() => buildEpisodes(DATA, DEFAULT_CONFIG, set)).toThrow(/YYYY-MM-DD/);
  });
});
