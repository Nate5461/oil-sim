import type { GameConfig, Position, Trade } from "./engine/types";

/** Must match basePath in next.config.ts; next.config.test.ts checks that it does. */
export const BASE_PATH = "/oil";

/**
 * The URL of a file under public/episodes/. Files in public/ are served under
 * the base path, and fetch() doesn't add it the way next/link does.
 */
export function episodeFileUrl(path: string): string {
  return `${BASE_PATH}/episodes/${path}`;
}

/**
 * Picks an episode id from a uniform draw in [0, 1). `not` is left out when
 * there is another id to pick, so Play again never repeats the episode.
 */
export function pickEpisode(ids: readonly string[], draw: number, not?: string): string {
  const pool = ids.length > 1 ? ids.filter((id) => id !== not) : ids;
  return pool[Math.floor(draw * pool.length)];
}

/** Days played by close t: 0 on the last history day, playDays at the end. */
export function dayNumber(t: number, config: GameConfig): number {
  return t - (config.historyDays - 1);
}

export interface ChartPoint {
  day: number;
  price: number;
}

/** One chart point per close, numbered so that play starts at day 0. */
export function chartPoints(prices: readonly number[], config: GameConfig): ChartPoint[] {
  return prices.map((price, t) => ({ day: dayNumber(t, config), price }));
}

export type MarkerKind = Position | "liquidated";

export interface Marker extends ChartPoint {
  kind: MarkerKind;
}

/** Where the position changed, placed on the price line at each trade's close. */
export function tradeMarkers(
  trades: readonly Trade[],
  prices: readonly number[],
  config: GameConfig,
): Marker[] {
  return trades.map((trade) => ({
    day: dayNumber(trade.t, config),
    price: prices[trade.t],
    kind: trade.liquidation ? "liquidated" : trade.to,
  }));
}

/** The share of equity that one position change costs (0.0025 is 0.25%). */
export function feeFraction(config: GameConfig): number {
  return (config.leverage * config.feeBps) / 10_000;
}

export interface LiquidationDistance {
  /** The equity below which the game ends. */
  level: number;
  /** How far equity can fall before it gets there, as a fraction of equity now. */
  equityDrop: number;
  /** The one-day price move against a position that takes equity there. */
  priceMove: number;
}

export function liquidationDistance(equity: number, config: GameConfig): LiquidationDistance {
  const level = config.liquidationFraction * config.startingEquity;
  const equityDrop = equity > level ? 1 - level / equity : 0;
  return { level, equityDrop, priceMove: equityDrop / config.leverage };
}

/** What a key press asks for: a position to hold, or playing the next day. */
export type Command = Position | "next";

/**
 * L, S and F pick a position; Space and the right arrow play the next day.
 * Shortcuts with Ctrl, Alt or Cmd are left to the browser.
 */
export function keyCommand(event: {
  key: string;
  altKey: boolean;
  ctrlKey: boolean;
  metaKey: boolean;
}): Command | null {
  if (event.altKey || event.ctrlKey || event.metaKey) return null;
  switch (event.key) {
    case "l":
    case "L":
      return "long";
    case "s":
    case "S":
      return "short";
    case "f":
    case "F":
      return "flat";
    case " ":
    case "ArrowRight":
      return "next";
    default:
      return null;
  }
}
