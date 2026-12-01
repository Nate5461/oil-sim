import type { EpisodeSetConfig, GameConfig } from "./types";

/** The step 1 game rules, all in one place. */
export const DEFAULT_CONFIG: Readonly<GameConfig> = Object.freeze({
  historyDays: 60,
  playDays: 60,
  rebaseTo: 100,
  leverage: 5,
  feeBps: 5,
  liquidationFraction: 0.5,
  startingEquity: 10_000,
});

/**
 * The fixed episode set that every player, and every model in step 2, plays.
 * Changing the seed, count or minStartGap draws a different set, and so does
 * refreshing data/wti_daily.json; rebuild with `npm run build:episodes`.
 * Setting holdoutStart only changes the split tags, not the windows.
 */
export const EPISODE_SET: Readonly<EpisodeSetConfig> = Object.freeze({
  seed: 2026,
  count: 300,
  minStartGap: 20,
  holdoutStart: null, // set in step 2
});
