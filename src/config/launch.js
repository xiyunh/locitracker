/**
 * Launch-phase switches.
 *
 * LAUNCH_MODE hides everything except the home hero and the waitlist/reserve
 * flow (legal + contact pages stay reachable for checkout compliance).
 * Flip to false to bring the full site back.
 */
export const LAUNCH_MODE = true

/** First-drop reserve economics. */
export const RESERVE = {
  priceUsd: 25, // per tag, tax not included
  totalUnits: 200,
  maxPerPerson: 4,
}
