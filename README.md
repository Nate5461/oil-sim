# Oil Sim

A blind oil-trading game at [nathanbissett.com/oil](https://nathanbissett.com/oil). You trade 60 days of real WTI crude prices without knowing when they're from; the dates are revealed at the end. The full spec and milestones are in [PLAN.md](PLAN.md).

## Stack

Next.js 16.4 (App Router), React 19, TypeScript, Tailwind CSS v4, Recharts and Vitest. Python 3 in `pipeline/` for the data scripts. Every page is static: no backend, no database, no API keys in the browser.

## Local development

```sh
npm install
npm run dev          # http://localhost:3001/oil
npm test             # Vitest, single run (npm run test:watch to watch)
npm run lint
npm run build
```

The app lives under the `/oil` base path, so `http://localhost:3001/` on its own returns 404.

## How it joins the portfolio

This is a separate Vercel project, joined to the portfolio (`Nate5461/Portfolio`, folder `my-portfolio/`) with Next.js [multi-zones](node_modules/next/dist/docs/01-app/02-guides/multi-zones.md):

- this app sets `basePath: "/oil"` and `assetPrefix: "/oil-static"` in `next.config.ts`
- the portfolio rewrites `/oil`, `/oil/:path+` and `/oil-static/:path+` to `OIL_SIM_URL`
- links between the two apps are plain `<a>` tags, since crossing zones is a full page load

To run both locally, start this app (port 3001), then start the portfolio on port 3000 with `OIL_SIM_URL=http://localhost:3001` and open http://localhost:3000/oil.

## Playing

The page at `/oil` loads a random episode, or the one named in `?e=<id>`, so a link to an episode always opens the same window.

- Long, Short and Flat pick the position to hold; Next day and Next 5 days play it. Keys: L, S and F, and Space or the right arrow for the next day.
- A picked position only becomes a trade, and costs the fee, when the day is played. Changing your mind before then is free.
- The end screen reveals the dates and dollar prices, compares the result with buy-and-hold, and has Play again and a button that copies a link to the episode.

The components are in `components/`: `Game` loads the episode, `Play` runs one game (`useReducer`, with the engine's `step` as the reducer), `PriceChart` draws it with Recharts, and `Results` is the end screen. `lib/game.ts` and `lib/format.ts` hold the display helpers. The styling is plain Tailwind on the portfolio's tokens, ahead of a proper styling pass.

## Game engine

The rules live in `lib/engine/`: pure TypeScript with no React, I/O, clock or `Math.random` (lint enforces this), so the UI, the episode builder and the step 2 scoring all run the same code. The step 1 values (60 history days, 60 played, 5x leverage, a 5 bp fee, liquidation below 50% of starting equity) are in `lib/engine/config.ts`.

## Episodes

Every player, and every model in step 2, plays the same fixed set of 300 windows, drawn with a seeded generator from `data/wti_daily.json`. The settings, seed included, are `EPISODE_SET` in `lib/engine/config.ts`. The files are generated rather than committed: `npm run dev` and `npm run build` write them to `public/episodes/` first, and `npm run build:episodes` writes them on its own. They are `index.json` (ids and split), `<id>.json` (rebased prices, no dates) and `reveal/<id>.json` (real dates and dollar prices).

A test pins a checksum of the whole set, so any change to it (new data, a new seed or settings, a change to the builder) fails until the checksum is updated on purpose. Refreshing the price data draws a different set.

## Data

Daily WTI spot price at Cushing, Oklahoma (EIA series RWTC), 1986 to the latest published day, from the U.S. Energy Information Administration's [API v2](https://www.eia.gov/opendata/). A copy is committed at `data/wti_daily.json`. EIA publishes spot prices weekly, so the newest day is usually several days old.

To refresh it, get a free key at <https://www.eia.gov/opendata/register.php>, add `EIA_API_KEY=...` to `.env` (gitignored), and run:

```sh
python3 pipeline/fetch_prices.py   # standard library only; prints a validation report
```
