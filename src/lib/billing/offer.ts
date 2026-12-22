/**
 * What Reframe gives away and what it sells, in one client-safe place.
 *
 * Prices are display copy: Polar decides what is actually charged. Changing a
 * number here without changing the Polar product shows one price and bills
 * another, so the two must move together (see docs/BILLING_SETUP.md).
 */

/** Clean exports a signed-in free account gets each calendar month (UTC). */
export const FREE_CLEAN_EXPORTS_PER_MONTH = 3

/**
 * How long a Project Pass lasts. The product key and pass type still say "7d":
 * both are stored values with a database check behind them, and renaming them
 * would need a migration for no change in behaviour.
 */
export const PROJECT_PASS_DAYS = 30
export const PROJECT_PASS_AI_CREDITS = 20

export const PRICE = {
  pro: '$12',
  projectPass: '$9',
  credits: '$2.99',
} as const
