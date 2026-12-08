import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/Button";
import { DEFAULT_CONFIG } from "@/lib/engine/config";
import { buyAndHold, maxDrawdown, totalReturn } from "@/lib/engine/metrics";
import type { Episode, GameState, Reveal } from "@/lib/engine/types";
import {
  formatDate,
  formatMoney,
  formatPercent,
  formatPrice,
  formatSignedPercent,
} from "@/lib/format";
import { dayNumber } from "@/lib/game";
import type { EpisodeFile } from "@/lib/useEpisodeFile";

const CONFIG = DEFAULT_CONFIG;

function outcome(state: GameState): string {
  return state.status === "liquidated"
    ? `Liquidated on day ${dayNumber(state.t, CONFIG)}`
    : `Played all ${CONFIG.playDays} days`;
}

interface Props {
  episode: Episode;
  /** The game, once it's over. */
  state: GameState;
  /** The real dates and prices behind the episode. */
  reveal: EpisodeFile<Reveal>;
  onPlayAgain: () => void;
}

/** The end screen: the reveal, the result against buy-and-hold, and what to do next. */
export function Results({ episode, state, reveal, onPlayAgain }: Props) {
  const title = useRef<HTMLHeadingElement>(null);
  const [copyNote, setCopyNote] = useState("");

  // The controls have just left the page, so move keyboard focus here.
  useEffect(() => {
    title.current?.focus();
  }, []);

  async function copyLink() {
    const url = new URL(window.location.href);
    url.hash = "";
    url.search = "";
    url.searchParams.set("e", episode.id);
    try {
      await navigator.clipboard.writeText(url.href);
      setCopyNote("Link copied.");
    } catch {
      setCopyNote(`Couldn't copy. The link is ${url.href}`);
    }
  }

  const columns = [
    { name: "You", result: state },
    { name: `Buy and hold (${CONFIG.leverage}x long)`, result: buyAndHold(episode, CONFIG) },
  ];
  const rows: readonly { name: string; value: (result: GameState) => string }[] = [
    { name: "Return", value: (result) => formatSignedPercent(totalReturn(result.equityCurve)) },
    { name: "Max drawdown", value: (result) => formatPercent(maxDrawdown(result.equityCurve)) },
    { name: "Final equity", value: (result) => formatMoney(result.equity) },
    { name: "Outcome", value: outcome },
  ];

  return (
    <section aria-labelledby="results-title" className="mt-6">
      {/* A focus target, not a control, so it opts out of the global focus ring. */}
      <h2 id="results-title" ref={title} tabIndex={-1} className="font-serif text-2xl outline-none!">
        {state.status === "liquidated"
          ? `Liquidated on day ${dayNumber(state.t, CONFIG)}`
          : `You finished at ${formatSignedPercent(totalReturn(state.equityCurve))}`}
      </h2>

      <p className="mt-2 text-muted">
        {reveal.data ? (
          <>
            These were the prices from <strong>{formatDate(reveal.data.start)}</strong> to{" "}
            <strong>{formatDate(reveal.data.end)}</strong>. Oil went from{" "}
            {formatPrice(reveal.data.prices[CONFIG.historyDays - 1])} to{" "}
            {formatPrice(reveal.data.prices[reveal.data.prices.length - 1])} a barrel over the{" "}
            {CONFIG.playDays} days of play.
          </>
        ) : reveal.failed ? (
          <>
            Couldn&apos;t load the dates. <Button onClick={reveal.retry}>Try again</Button>
          </>
        ) : (
          "Loading the dates…"
        )}
      </p>

      <table className="mt-4 w-full text-left text-sm">
        <thead>
          <tr className="border-b border-border text-subtle">
            <td />
            {columns.map((column) => (
              <th key={column.name} scope="col" className="py-2 font-medium">
                {column.name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.name} className="border-b border-border">
              <th scope="row" className="py-2 font-normal text-muted">
                {row.name}
              </th>
              {columns.map((column) => (
                <td key={column.name} className="py-2 font-mono tabular-nums">
                  {row.value(column.result)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>

      <div className="mt-6 flex flex-wrap items-center gap-2">
        <Button onClick={onPlayAgain}>Play again</Button>
        <Button onClick={copyLink}>Copy link to this episode</Button>
        <span role="status" className="text-sm text-muted">
          {copyNote}
        </span>
      </div>
    </section>
  );
}
