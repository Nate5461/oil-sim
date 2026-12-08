import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceDot,
  ReferenceLine,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { DEFAULT_CONFIG } from "@/lib/engine/config";
import type { Trade } from "@/lib/engine/types";
import { formatIndex, formatPrice } from "@/lib/format";
import { chartPoints, dayNumber, tradeMarkers, type MarkerKind } from "@/lib/game";

const TICK_EVERY = 20;

const LEGEND: readonly { kind: MarkerKind; label: string }[] = [
  { kind: "long", label: "went long" },
  { kind: "short", label: "went short" },
  { kind: "flat", label: "went flat" },
  { kind: "liquidated", label: "liquidated" },
];

/** A position-change marker, drawn around the origin. Shape and color both tell them apart. */
function MarkerGlyph({ kind }: { kind: MarkerKind }) {
  switch (kind) {
    case "long":
      return <path d="M0 -7 L6 4 L-6 4 Z" fill="var(--ok)" stroke="var(--background)" />;
    case "short":
      return <path d="M0 7 L6 -4 L-6 -4 Z" fill="var(--accent)" stroke="var(--background)" />;
    case "flat":
      return <circle r={4} fill="var(--background)" stroke="var(--foreground)" strokeWidth={1.5} />;
    case "liquidated":
      return <path d="M-5 -5 L5 5 M-5 5 L5 -5" stroke="var(--accent)" strokeWidth={2.5} />;
  }
}

interface Props {
  /** The closes to draw, from the window's first day. Only these reach the page. */
  prices: readonly number[];
  trades: readonly Trade[];
  /** True once the prices are real dollars, not the rebased index. */
  dollars: boolean;
}

/**
 * The price line, a dashed line where play starts, and a marker at each
 * position change. The x-axis always spans the whole window, so the empty
 * space on the right shows how much of the game is left.
 */
export function PriceChart({ prices, trades, dollars }: Props) {
  const config = DEFAULT_CONFIG;
  const firstDay = dayNumber(0, config);
  const lastDay = dayNumber(config.historyDays + config.playDays - 1, config);
  const ticks: number[] = [];
  for (let day = Math.ceil(firstDay / TICK_EVERY) * TICK_EVERY; day <= lastDay; day += TICK_EVERY) {
    ticks.push(day);
  }
  const format = dollars ? formatPrice : formatIndex;
  const tick = { fill: "var(--subtle)", fontSize: 12 };

  return (
    <figure>
      <LineChart
        responsive
        data={chartPoints(prices, config)}
        style={{ width: "100%", height: 320 }}
        margin={{ top: 20, right: 16, bottom: 0, left: 0 }}
        // The arrow keys play the game, so the chart doesn't take them for its tooltip.
        accessibilityLayer={false}
        role="img"
        aria-label={`${dollars ? "Oil price in dollars" : "Rebased oil price"} by day; ${prices.length} days shown.`}
      >
        <CartesianGrid vertical={false} stroke="var(--border)" />
        <XAxis
          dataKey="day"
          type="number"
          domain={[firstDay, lastDay]}
          ticks={ticks}
          tick={tick}
          stroke="var(--border)"
        />
        <YAxis
          type="number"
          domain={["auto", "auto"]}
          width={52}
          tick={tick}
          tickFormatter={(value: number) => (dollars ? `$${value}` : String(value))}
          stroke="var(--border)"
        />
        <Tooltip
          isAnimationActive={false}
          formatter={(value) => format(Number(value))}
          labelFormatter={(day) => `Day ${day}`}
          contentStyle={{
            background: "var(--surface)",
            border: "1px solid var(--border)",
            borderRadius: 6,
            fontSize: 12,
          }}
        />
        <ReferenceLine
          x={0}
          stroke="var(--subtle)"
          strokeDasharray="4 4"
          label={{ value: "Play starts", position: "top", fill: "var(--subtle)", fontSize: 12 }}
        />
        <Line
          dataKey="price"
          name={dollars ? "Price" : "Index"}
          type="linear"
          dot={false}
          stroke="var(--foreground)"
          strokeWidth={1.5}
          isAnimationActive={false}
        />
        {tradeMarkers(trades, prices, config).map((marker) => (
          <ReferenceDot
            key={marker.day}
            x={marker.day}
            y={marker.price}
            shape={({ cx, cy }) => (
              <g transform={`translate(${cx} ${cy})`}>
                <MarkerGlyph kind={marker.kind} />
              </g>
            )}
          />
        ))}
      </LineChart>
      <figcaption className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-subtle">
        {LEGEND.map(({ kind, label }) => (
          <span key={kind} className="inline-flex items-center gap-1">
            <svg width={14} height={14} viewBox="-8 -8 16 16" aria-hidden="true">
              <MarkerGlyph kind={kind} />
            </svg>
            {label}
          </span>
        ))}
      </figcaption>
    </figure>
  );
}
