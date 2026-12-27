/**
 * How the site describes what is free and what costs money.
 *
 * Search results and AI answers quote these lines, so every page takes them
 * from here: when the offer changes, no page is left promising the old one.
 * public/llms.txt is a static file and has to be updated by hand.
 */
import { FREE_CLEAN_EXPORTS_PER_MONTH, PRICE, PROJECT_PASS_DAYS } from '@/lib/billing/offer'

const N = FREE_CLEAN_EXPORTS_PER_MONTH

/** For FAQ answers to "is it free?". */
export const FREE_TIER =
  `Animating is free and needs no account. A free account adds ${N} clean exports a month in any format: GIF, WebM, Lottie, CSS or animated SVG. Without an account you can export GIF and WebM with a small Reframe watermark.`

/** For the follow-up: what paying gets you. */
export const PAID_OPTIONS =
  `For more, a ${PRICE.projectPass} Project Pass gives unlimited clean exports of one artwork for ${PROJECT_PASS_DAYS} days, and Pro at ${PRICE.pro} a month covers everything you make.`

export const IS_IT_FREE = `${FREE_TIER} ${PAID_OPTIONS}`

/** For comparison-table cells. */
export const FREE_CELL = `${N} clean exports a month with a free account; unlimited with a Project Pass or Pro`
