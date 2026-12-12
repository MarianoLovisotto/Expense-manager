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
  const cents = amounts.reduce((total, amount) => {
    const [integer = "0", fraction = ""] = amount.split(".");
    return total + BigInt(integer) * 100n + BigInt(fraction.padEnd(2, "0"));
  }, 0n);
  return `${cents / 100n}.${String(cents % 100n).padStart(2, "0")}`;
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
