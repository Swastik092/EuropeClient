import cors from 'cors'
import express from 'express'
import { errorHandler } from './middleware/errorHandler.js'
import { rateLimiter, sanitizeInput } from './middleware/security.js'
import routes from './routes/index.js'
import stripeWebhookRoutes from './routes/stripeWebhookRoutes.js'

export function createApp() {
  const app = express()

  app.use(cors())
  app.use(rateLimiter)
  app.use('/api/webhooks/stripe', express.raw({ type: 'application/json' }), stripeWebhookRoutes)
  app.use(express.json())
  app.use(sanitizeInput)
  app.use('/api', routes)
  app.use(errorHandler)

  return app
}
