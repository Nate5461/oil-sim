/**
 * Builds the fixed episode set from data/wti_daily.json into public/episodes/:
 *
 *     npm run build:episodes
 *
 * public/episodes/ is generated, so this replaces everything in it. The
 * settings, seed included, are EPISODE_SET in lib/engine/config.ts.
 */
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { DEFAULT_CONFIG, EPISODE_SET } from "../lib/engine/config";
import { buildEpisodes, episodeFiles } from "../lib/engine/episodes";
import type { PriceSeries } from "../lib/engine/types";

const root = join(import.meta.dirname, "..");
const outDir = join(root, "public", "episodes");

const data: PriceSeries = JSON.parse(readFileSync(join(root, "data", "wti_daily.json"), "utf8"));
const built = buildEpisodes(data, DEFAULT_CONFIG, EPISODE_SET);

rmSync(outDir, { recursive: true, force: true });
for (const [path, text] of episodeFiles(built)) {
  const file = join(outDir, path);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, text);
}

const starts = built.reveals.map((reveal) => reveal.start).sort();
const holdout = built.index.episodes.filter((e) => e.split === "holdout").length;
const lowest = Math.min(...built.reveals.flatMap((reveal) => reveal.prices));
console.log(`Data: ${data.series}, ${data.dates[0]} to ${data.dates.at(-1)}, retrieved ${data.retrieved}`);
console.log(`Seed: ${EPISODE_SET.seed}`);
console.log(`Episodes: ${built.episodes.length}, starting ${starts[0]} to ${starts.at(-1)}`);
console.log(`Lowest price in any episode: ${lowest.toFixed(2)}`);
console.log(
  `Split: ${built.episodes.length - holdout} standard, ${holdout} holdout ` +
    `(holdout start: ${EPISODE_SET.holdoutStart ?? "not set"})`,
);
console.log(`Wrote public/episodes/: index.json, ${built.episodes.length} episodes, ${built.reveals.length} reveals`);
