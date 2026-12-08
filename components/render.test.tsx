import type { ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Footer } from "@/components/Footer";
import { Play } from "@/components/Play";
import { Results } from "@/components/Results";
import data from "@/data/wti_daily.json";
import { DEFAULT_CONFIG } from "@/lib/engine/config";
import { initState, step } from "@/lib/engine/engine";
import type { Episode, GameState, Position, Reveal } from "@/lib/engine/types";
import type { EpisodeFile } from "@/lib/useEpisodeFile";

// These render to HTML without a browser, so they cover what each screen
// says, not clicks or keys. The numbers come from DEFAULT_CONFIG, so a change
// to the rules doesn't break them.
const { historyDays, playDays, leverage, startingEquity } = DEFAULT_CONFIG;

/** The page's text, with tags dropped and entities decoded. */
function text(element: ReactElement): string {
  return renderToStaticMarkup(element)
    .replace(/<\/?strong>/g, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&#x27;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();
}

// Flat through the history, then a 60% fall on the first play day: enough to
// wipe out a long position at any leverage of 2x or more.
const CRASH: Episode = {
  id: "crash",
  prices: [...Array(historyDays).fill(100), ...Array(playDays).fill(40)],
};
const CRASH_REVEAL: Reveal = {
  id: "crash",
  start: "2008-03-12",
  end: "2008-08-29",
  prices: CRASH.prices.map((price) => price * 0.8),
};

function play(episode: Episode, action: Position): GameState {
  let state = initState(episode, DEFAULT_CONFIG);
  while (state.status === "playing") state = step(state, action, DEFAULT_CONFIG);
  return state;
}

function reveal(file: Partial<EpisodeFile<Reveal>>): EpisodeFile<Reveal> {
  return { failed: false, retry: () => {}, ...file };
}

function results(state: GameState, file: Partial<EpisodeFile<Reveal>> = {}): string {
  return text(
    <Results episode={CRASH} state={state} reveal={reveal(file)} onPlayAgain={() => {}} />,
  );
}

describe("Results", () => {
  it("compares a finished game with buy-and-hold", () => {
    const page = results(play(CRASH, "flat"));
    expect(page).toContain("You finished at 0.0%");
    expect(page).toContain(`You Buy and hold (${leverage}x long)`);
    // Staying flat lost nothing; holding long through the crash lost everything.
    expect(page).toContain("Return 0.0% -100.0%");
    expect(page).toContain("Max drawdown 0.0% 100.0%");
    expect(page).toContain("Final equity $10,000 $0");
    expect(page).toContain(`Outcome Played all ${playDays} days Liquidated on day 1`);
    expect(page).toContain("Play again");
    expect(page).toContain("Copy link to this episode");
  });

  it("says when the player was liquidated", () => {
    const page = results(play(CRASH, "long"));
    expect(page).toContain("Liquidated on day 1");
    expect(page).not.toContain("You finished");
    expect(page).toContain("Return -100.0% -100.0%");
    expect(page).toContain("Outcome Liquidated on day 1 Liquidated on day 1");
  });

  it("reveals the dates and the dollar prices over the days played", () => {
    const page = results(play(CRASH, "flat"), { data: CRASH_REVEAL });
    expect(page).toContain(
      `These were the prices from Mar 12, 2008 to Aug 29, 2008. Oil went from $80.00 to $32.00 a barrel over the ${playDays} days of play.`,
    );
  });

  it("shows the result while the dates load, and offers a retry if they fail", () => {
    const loading = results(play(CRASH, "flat"));
    expect(loading).toContain("Loading the dates");
    expect(loading).toContain("You finished at 0.0%");

    const failed = results(play(CRASH, "flat"), { failed: true });
    expect(failed).toContain("Couldn't load the dates. Try again");
    expect(failed).toContain("You finished at 0.0%");
  });
});

describe("Play", () => {
  const html = renderToStaticMarkup(<Play episode={CRASH} onPlayAgain={() => {}} />);
  const page = text(<Play episode={CRASH} onPlayAgain={() => {}} />);

  it("opens on day 0, flat, with the starting equity", () => {
    expect(page).toContain("Episode crash");
    expect(page).toContain(`Day 0 of ${playDays}`);
    expect(page).toContain("Position Flat");
    expect(page).toContain(`Equity $${startingEquity.toLocaleString("en-US")}`);
    expect(page).toContain("Return 0.0%");
    // Only Flat is marked as the current position.
    expect(html.match(/aria-pressed="true"/g)).toHaveLength(1);
    expect(html).toMatch(/aria-pressed="true"[^>]*>Flat/);
  });

  it("offers every control", () => {
    for (const label of ["Long L", "Short S", "Flat F", "Next day Space", "Next 5 days"]) {
      expect(page).toContain(label);
    }
  });

  it("states the rules from the config", () => {
    expect(page).toContain(`You trade at ${leverage}x leverage`);
    expect(page).toContain("If equity falls below $5,000");
  });

  it("doesn't show the end screen or any dates while playing", () => {
    expect(page).not.toContain("Play again");
    expect(page).not.toMatch(/\d{4}-\d{2}-\d{2}/);
  });
});

describe("Footer", () => {
  it("credits the data source with the date it was retrieved", () => {
    expect(data.retrieved).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(text(<Footer />)).toBe(
      `Price data: U.S. Energy Information Administration (Thomson Reuters), retrieved ${data.retrieved}.`,
    );
  });
});
