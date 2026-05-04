// Simple in-memory rate limiter
const rateLimitCache = new Map()
const WINDOW_MS = 60 * 1000 // 1 minute
const MAX_REQUESTS = 100 // 100 requests per minute

export function rateLimiter(req, res, next) {
  const ip = req.ip || req.connection?.remoteAddress
  if (!ip) return next()

  const now = Date.now()
  if (!rateLimitCache.has(ip)) {
    rateLimitCache.set(ip, { count: 1, resetTime: now + WINDOW_MS })
    return next()
  }

  const data = rateLimitCache.get(ip)
  if (now > data.resetTime) {
    data.count = 1
    data.resetTime = now + WINDOW_MS
    return next()
  }

  data.count++
  if (data.count > MAX_REQUESTS) {
    return res.status(429).json({ error: { code: 'TOO_MANY_REQUESTS', message: 'Rate limit exceeded. Try again later.' } })
  }

  next()
}

function sanitizeValue(val) {
  if (typeof val === 'string') {
    return val.trim().replace(/</g, '&lt;').replace(/>/g, '&gt;')
  }
  if (typeof val === 'object' && val !== null) {
    if (Array.isArray(val)) {
      return val.map(sanitizeValue)
    }
    const sanitizedObj = {}
    for (const key in val) {
      if (Object.prototype.hasOwnProperty.call(val, key)) {
        sanitizedObj[key] = sanitizeValue(val[key])
      }
    }
    return sanitizedObj
  }
  return val
}

export function sanitizeInput(req, res, next) {
  if (req.body) req.body = sanitizeValue(req.body)
  if (req.query) req.query = sanitizeValue(req.query)
  if (req.params) req.params = sanitizeValue(req.params)
  next()
}
