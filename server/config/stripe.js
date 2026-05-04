import Stripe from 'stripe'
import { env } from './env.js'

/** @type {import('stripe').default | null} */
let stripeSingleton = null

export function getStripeClient() {
  if (!env.stripeSecretKey) return null
  if (!stripeSingleton) {
    stripeSingleton = new Stripe(env.stripeSecretKey)
  }
  return stripeSingleton
}
