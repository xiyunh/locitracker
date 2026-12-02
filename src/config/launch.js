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
  launchPriceUsd: 30, // struck-through anchor price
  totalUnits: 200,
  maxPerPerson: 4,
}

/**
 * Stripe publishable key (public by design — safe in the bundle).
 * The env var wins when set; swap the fallback to pk_live_... at launch.
 */
export const STRIPE_PUBLISHABLE_KEY = 
  import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY ||
  'pk_live_51Ui0hKQiYBzdJ1ekkxA3aI7QtszfA3U8QQRAa3gUOz5lZeE9XCiPf9br2hXh843ipfy2MSsywHnSPsNDaZ53els500C9vchFHi'
