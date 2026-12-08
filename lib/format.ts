// One fixed locale, so every player sees the same numbers and dates.
const LOCALE = "en-US";

/** Equity, to the dollar: $10,432. */
export function formatMoney(dollars: number): string {
  return dollars.toLocaleString(LOCALE, {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  });
}

/** An oil price, to the cent: $104.48. */
export function formatPrice(dollars: number): string {
  return dollars.toLocaleString(LOCALE, { style: "currency", currency: "USD" });
}

/** A rebased price: 104.48. */
export function formatIndex(value: number): string {
  return value.toLocaleString(LOCALE, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

/** A fraction as a percentage: 0.082 is 8.2%. */
export function formatPercent(fraction: number, digits = 1): string {
  return fraction.toLocaleString(LOCALE, {
    style: "percent",
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

/** A gain or loss, with its sign: 0.123 is +12.3%. */
export function formatSignedPercent(fraction: number): string {
  return fraction.toLocaleString(LOCALE, {
    style: "percent",
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
    signDisplay: "exceptZero",
  });
}

/** A YYYY-MM-DD date in words: Mar 12, 2008. */
export function formatDate(iso: string): string {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString(LOCALE, {
    dateStyle: "medium",
    timeZone: "UTC",
  });
}
