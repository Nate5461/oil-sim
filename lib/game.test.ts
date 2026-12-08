import { describe, expect, it } from "vitest";
import { initState, step } from "./engine/engine";
import type { Episode, GameConfig } from "./engine/types";
import {
  chartPoints,
  dayNumber,
  episodeFileUrl,
  feeFraction,
  keyCommand,
  liquidationDistance,
  pickEpisode,
  tradeMarkers,
} from "./game";

// The rules are spelled out here, so these tests don't move when the game's
// defaults do. Two history days and three play days: t = 1 is the last history day.
const SMALL: GameConfig = {
  historyDays: 2,
  playDays: 3,
  rebaseTo: 100,
  leverage: 5,
  feeBps: 5,
  liquidationFraction: 0.5,
  startingEquity: 10_000,
};
const FULL: GameConfig = { ...SMALL, historyDays: 60, playDays: 60 };

function key(name: string, modifiers: { altKey?: boolean; ctrlKey?: boolean; metaKey?: boolean } = {}) {
  return { key: name, altKey: false, ctrlKey: false, metaKey: false, ...modifiers };
}

describe("episodeFileUrl", () => {
  it("points under the base path", () => {
    expect(episodeFileUrl("index.json")).toBe("/oil/episodes/index.json");
    expect(episodeFileUrl("reveal/042.json")).toBe("/oil/episodes/reveal/042.json");
  });
});

describe("pickEpisode", () => {
  const ids = ["001", "002", "003", "004"];

  it("maps a draw in [0, 1) to an id, every id equally likely", () => {
    expect(pickEpisode(ids, 0)).toBe("001");
    expect(pickEpisode(ids, 0.25)).toBe("002");
    expect(pickEpisode(ids, 0.74)).toBe("003");
    expect(pickEpisode(ids, 0.999999)).toBe("004");
  });

  it("never picks the episode just played", () => {
    for (let draw = 0; draw < 1; draw += 0.05) {
      expect(pickEpisode(ids, draw, "002")).not.toBe("002");
    }
    // The other three stay equally likely.
    expect(pickEpisode(ids, 0.34, "002")).toBe("003");
  });

  it("repeats the episode when it's the only one", () => {
    expect(pickEpisode(["001"], 0.5, "001")).toBe("001");
  });
});

describe("dayNumber", () => {
  it("is 0 on the last history day and playDays at the end", () => {
    expect(dayNumber(59, FULL)).toBe(0);
    expect(dayNumber(0, FULL)).toBe(-59);
    expect(dayNumber(119, FULL)).toBe(60);
  });
});

describe("chartPoints", () => {
  it("numbers each close from the start of play", () => {
    expect(chartPoints([98, 100, 103], SMALL)).toEqual([
      { day: -1, price: 98 },
      { day: 0, price: 100 },
      { day: 1, price: 103 },
    ]);
  });
});

describe("tradeMarkers", () => {
  const episode: Episode = { id: "t", prices: [98, 100, 102, 101, 104] };

  it("marks each position change at the close it was made on", () => {
    let state = initState(episode, SMALL);
    state = step(state, "long", SMALL); // decided at t = 1
    state = step(state, "long", SMALL); // no change, no marker
    state = step(state, "short", SMALL); // decided at t = 3
    expect(tradeMarkers(state.trades, state.prices, SMALL)).toEqual([
      { day: 0, price: 100, kind: "long" },
      { day: 2, price: 101, kind: "short" },
    ]);
  });

  it("marks a liquidation on the day it happened", () => {
    const crash: Episode = { id: "c", prices: [98, 100, 85, 84, 83] };
    const state = step(initState(crash, SMALL), "long", SMALL);
    expect(state.status).toBe("liquidated");
    expect(tradeMarkers(state.trades, state.prices, SMALL)).toEqual([
      { day: 0, price: 100, kind: "long" },
      { day: 1, price: 85, kind: "liquidated" },
    ]);
  });
});

describe("feeFraction", () => {
  it("is the share of equity the engine charges for a position change", () => {
    expect(feeFraction(SMALL)).toBeCloseTo(0.0025, 12);
    // Going long on a day the price doesn't move costs exactly the fee.
    const still: Episode = { id: "s", prices: [100, 100, 100, 100, 100] };
    const state = step(initState(still, SMALL), "long", SMALL);
    expect(state.equity).toBeCloseTo(SMALL.startingEquity * (1 - feeFraction(SMALL)), 9);
  });
});

describe("liquidationDistance", () => {
  it("gives the equity limit and how far away it is", () => {
    const distance = liquidationDistance(10_000, SMALL);
    expect(distance.level).toBe(5_000);
    expect(distance.equityDrop).toBeCloseTo(0.5, 12);
    expect(distance.priceMove).toBeCloseTo(0.1, 12);
  });

  it("matches the engine: a move just past priceMove liquidates, one just short doesn't", () => {
    const equity = 8_000;
    const { priceMove } = liquidationDistance(equity, SMALL);
    const after = (move: number) => {
      const prices = [98, 100, 100 * (1 - move), 100, 100];
      const start = { ...initState({ id: "m", prices }, SMALL), equity, position: "long" as const };
      return step(start, "long", SMALL);
    };
    expect(after(priceMove + 1e-6).status).toBe("liquidated");
    expect(after(priceMove - 1e-6).status).toBe("playing");
  });

  it("is zero at or below the limit", () => {
    expect(liquidationDistance(5_000, SMALL).equityDrop).toBe(0);
    expect(liquidationDistance(0, SMALL).priceMove).toBe(0);
  });
});

describe("keyCommand", () => {
  it("maps L, S and F to positions, in either case", () => {
    expect(keyCommand(key("l"))).toBe("long");
    expect(keyCommand(key("L"))).toBe("long");
    expect(keyCommand(key("s"))).toBe("short");
    expect(keyCommand(key("S"))).toBe("short");
    expect(keyCommand(key("f"))).toBe("flat");
    expect(keyCommand(key("F"))).toBe("flat");
  });

  it("maps Space and the right arrow to the next day", () => {
    expect(keyCommand(key(" "))).toBe("next");
    expect(keyCommand(key("ArrowRight"))).toBe("next");
  });

  it("ignores other keys", () => {
    for (const name of ["a", "Enter", "ArrowLeft", "Tab", "Escape", "1"]) {
      expect(keyCommand(key(name))).toBeNull();
    }
  });

  it("leaves browser shortcuts such as Cmd+L, Ctrl+S and Ctrl+F alone", () => {
    expect(keyCommand(key("l", { metaKey: true }))).toBeNull();
    expect(keyCommand(key("s", { ctrlKey: true }))).toBeNull();
    expect(keyCommand(key("f", { ctrlKey: true }))).toBeNull();
    expect(keyCommand(key("ArrowRight", { altKey: true }))).toBeNull();
  });
});
