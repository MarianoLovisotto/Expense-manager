// Amounts arrive from the API as exact decimal strings ("1500.50") and never become a float.

const currencyFormat = new Intl.NumberFormat("es-AR", { style: "currency", currency: "ARS" });

/**
 * "1500.50" → "$ 1.500,50". Intl.NumberFormat accepts numeric strings (ES2023) and formats them
 * exactly, without converting to a number first.
 */
export function formatAmount(amount: string) {
  return currencyFormat.format(amount as `${number}`);
}

/**
 * Exact sum of amounts using integer cents in BigInt. Only for small sets already loaded on
 * screen (one day's expenses); statistics are computed in SQL.
 */
export function sumAmounts(amounts: string[]) {
  return fromCents(amounts.reduce((total, amount) => total + toCents(amount), 0n));
}

/** Exact b - a, e.g. the difference between two months' totals. */
export function subtractAmounts(b: string, a: string) {
  return fromCents(toCents(b) - toCents(a));
}

/** "+$ 250,00", "-$ 250,00" or "$ 0,00": an explicit sign for differences. */
export function formatSignedAmount(amount: string) {
  const cents = toCents(amount);
  return cents > 0n ? `+${formatAmount(amount)}` : formatAmount(amount);
}

function toCents(amount: string) {
  const negative = amount.startsWith("-");
  const [integer = "0", fraction = ""] = amount.replace("-", "").split(".");
  // Postgres may return more than 2 decimals (e.g. "0.000"); amounts never have more than cents.
  const cents = BigInt(integer) * 100n + BigInt(fraction.slice(0, 2).padEnd(2, "0"));
  return negative ? -cents : cents;
}

function fromCents(cents: bigint) {
  const sign = cents < 0n ? "-" : "";
  const abs = cents < 0n ? -cents : cents;
  return `${sign}${abs / 100n}.${String(abs % 100n).padStart(2, "0")}`;
}

/**
 * Converts what the user types into the format the API expects ("1500.50"). In Argentina the
 * comma is the decimal separator and the dot groups thousands:
 * - With a comma: "1.500,50" → "1500.50" (dots are thousands, the comma is the decimal point).
 * - Without a comma, dots grouping exactly 3 digits are thousands: "1.500" → "1500".
 * - Otherwise the dot is the decimal point: "1500.5" → "1500.5".
 * Anything else is returned as is and the schema rejects it with a clear message.
 */
export function normalizeAmountInput(input: string) {
  const value = input.trim().replace(/\s|\$/g, "");
  if (value.includes(",")) return value.replace(/\./g, "").replace(",", ".");
  if (/^\d{1,3}(\.\d{3})+$/.test(value)) return value.replace(/\./g, "");
  return value;
}
