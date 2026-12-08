import { describe, expect, it } from "vitest";
import {
  formatDate,
  formatIndex,
  formatMoney,
  formatPercent,
  formatPrice,
  formatSignedPercent,
} from "./format";

describe("format", () => {
  it("shows equity to the dollar", () => {
    expect(formatMoney(10_000)).toBe("$10,000");
    expect(formatMoney(9_975.4)).toBe("$9,975");
    expect(formatMoney(0)).toBe("$0");
  });

  it("shows oil prices to the cent", () => {
    expect(formatPrice(104.48)).toBe("$104.48");
    expect(formatPrice(10.25)).toBe("$10.25");
    expect(formatPrice(1_000)).toBe("$1,000.00");
  });

  it("shows rebased prices with two decimals", () => {
    expect(formatIndex(100)).toBe("100.00");
    expect(formatIndex(97.456)).toBe("97.46");
  });

  it("shows fractions as percentages", () => {
    expect(formatPercent(0.082)).toBe("8.2%");
    expect(formatPercent(0.5)).toBe("50.0%");
    expect(formatPercent(0.0025, 2)).toBe("0.25%");
  });

  it("signs gains and losses, but not zero", () => {
    expect(formatSignedPercent(0.123)).toBe("+12.3%");
    expect(formatSignedPercent(-0.5)).toBe("-50.0%");
    expect(formatSignedPercent(0)).toBe("0.0%");
    expect(formatSignedPercent(-0.0001)).toBe("0.0%");
  });

  it("writes dates in words, whatever the machine's time zone", () => {
    expect(formatDate("2008-03-12")).toBe("Mar 12, 2008");
    expect(formatDate("1986-01-02")).toBe("Jan 2, 1986");
    expect(formatDate("2026-12-31")).toBe("Dec 31, 2026");
  });
});
