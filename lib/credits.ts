/** Credits are stored as integers: 1.00 Credit = 100 units. */

export const CREDIT_SCALE = 100;

/** Display Credits → DB integer units. */
export function toStoredCredits(credits: number): number {
  if (!Number.isFinite(credits)) {
    throw new Error("Invalid credits amount");
  }
  return Math.round(credits * CREDIT_SCALE);
}

/** DB integer units → display Credits. */
export function fromStoredCredits(units: number): number {
  if (!Number.isFinite(units)) return 0;
  return units / CREDIT_SCALE;
}

/**
 * Format stored credit units for UI.
 * 256 → "2.56", 10000 → "100", 10050 → "100.5"
 */
export function formatCredits(units: number, options?: { digits?: number }): string {
  const credits = fromStoredCredits(units);
  const digits = options?.digits ?? 2;
  return credits.toLocaleString(undefined, {
    minimumFractionDigits: 0,
    maximumFractionDigits: digits,
  });
}

/** Fiat × display-credits-per-unit → stored units (never over-credit). */
export function fiatToStoredCredits(fiatAmount: number, creditsPerUnit: number): number {
  if (!Number.isFinite(fiatAmount) || !Number.isFinite(creditsPerUnit)) return 0;
  return Math.floor(fiatAmount * creditsPerUnit * CREDIT_SCALE);
}
