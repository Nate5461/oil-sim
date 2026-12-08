import { useEffect, useReducer, useState } from "react";
import { Button } from "@/components/Button";
import { PriceChart } from "@/components/PriceChart";
import { Results } from "@/components/Results";
import { DEFAULT_CONFIG } from "@/lib/engine/config";
import { initState, step, visiblePrices } from "@/lib/engine/engine";
import { totalReturn } from "@/lib/engine/metrics";
import type { Episode, GameState, Position, Reveal } from "@/lib/engine/types";
import { formatMoney, formatPercent, formatSignedPercent } from "@/lib/format";
import { dayNumber, feeFraction, keyCommand, liquidationDistance } from "@/lib/game";
import { useEpisodeFile } from "@/lib/useEpisodeFile";

const CONFIG = DEFAULT_CONFIG;
const FAST_DAYS = 5;

const LABEL: Record<Position, string> = { long: "Long", short: "Short", flat: "Flat" };
/** The position buttons, in order, with the key that picks each one. */
const POSITION_KEYS: readonly { position: Position; key: string }[] = [
  { position: "long", key: "L" },
  { position: "short", key: "S" },
  { position: "flat", key: "F" },
];

/** The engine's step is the reducer: each action is the position to hold for one day. */
function reducer(state: GameState, action: Position): GameState {
  return step(state, action, CONFIG);
}

function Stat({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div>
      <dt className="text-xs uppercase tracking-wide text-subtle">{label}</dt>
      <dd className="font-mono text-lg tabular-nums">{value}</dd>
      {note && <dd className="text-xs text-subtle">{note}</dd>}
    </div>
  );
}

interface Props {
  episode: Episode;
  onPlayAgain: () => void;
}

/** One game on one episode, from the first decision to the end screen. */
export function Play({ episode, onPlayAgain }: Props) {
  const [state, dispatch] = useReducer(reducer, episode, (e) => initState(e, CONFIG));
  // The position to hold over the next day. It only becomes a trade, and
  // costs a fee, when that day is played.
  const [choice, setChoice] = useState<Position>("flat");
  const playing = state.status === "playing";
  // The real dates and prices are only requested once the game is over.
  const reveal = useEpisodeFile<Reveal>(playing ? null : `reveal/${episode.id}.json`);

  useEffect(() => {
    if (!playing) return;
    function onKeyDown(event: KeyboardEvent) {
      const command = keyCommand(event);
      if (command === null) return;
      // Keeps Space from scrolling the page, or from also clicking a button
      // that has focus.
      event.preventDefault();
      // One press plays one day, however long the key is held.
      if (event.repeat) return;
      if (command === "next") dispatch(choice);
      else setChoice(command);
    }
    // Firefox clicks a focused button when Space is released.
    function onKeyUp(event: KeyboardEvent) {
      if (keyCommand(event) !== null) event.preventDefault();
    }
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    };
  }, [playing, choice]);

  /** Holds the chosen position for this many days. The engine ignores days after the end. */
  function play(days: number) {
    for (let i = 0; i < days; i++) dispatch(choice);
  }

  const distance = liquidationDistance(state.equity, CONFIG);
  const fee = formatPercent(feeFraction(CONFIG), 2);

  return (
    <div className="mt-8">
      <p className="text-sm text-subtle">Episode {episode.id}</p>
      <PriceChart
        prices={reveal.data?.prices ?? visiblePrices(state)}
        trades={state.trades}
        dollars={reveal.data !== undefined}
      />

      {playing ? (
        <>
          <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-5">
            <Stat label="Day" value={`${dayNumber(state.t, CONFIG)} of ${CONFIG.playDays}`} />
            <Stat
              label="Position"
              value={LABEL[choice]}
              note={choice === state.position ? undefined : `was ${state.position}; ${fee} fee`}
            />
            <Stat label="Equity" value={formatMoney(state.equity)} />
            <Stat label="Return" value={formatSignedPercent(totalReturn(state.equityCurve))} />
            <Stat
              label="To liquidation"
              value={formatPercent(distance.priceMove)}
              note="price move against you"
            />
          </dl>

          <div className="mt-6 flex flex-wrap items-center gap-2">
            <div role="group" aria-label="Position" className="flex gap-2">
              {POSITION_KEYS.map(({ position, key }) => (
                <Button
                  key={position}
                  aria-pressed={choice === position}
                  aria-keyshortcuts={key}
                  onClick={() => setChoice(position)}
                >
                  {LABEL[position]} <kbd className="ml-1 font-mono text-xs opacity-60">{key}</kbd>
                </Button>
              ))}
            </div>
            <Button aria-keyshortcuts="Space ArrowRight" onClick={() => play(1)}>
              Next day <kbd className="ml-1 font-mono text-xs opacity-60">Space</kbd>
            </Button>
            <Button onClick={() => play(FAST_DAYS)}>Next {FAST_DAYS} days</Button>
          </div>

          <p className="mt-4 text-sm text-muted">
            You trade at {CONFIG.leverage}x leverage, and each change of position costs {fee} of
            your equity. If equity falls below {formatMoney(distance.level)}, you&apos;re
            liquidated and the game ends. The right arrow key also plays the next day.
          </p>
        </>
      ) : (
        <Results episode={episode} state={state} reveal={reveal} onPlayAgain={onPlayAgain} />
      )}
    </div>
  );
}
