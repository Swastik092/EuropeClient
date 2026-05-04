const STORAGE_KEY = 'hb_access_token'

export function getAccessToken() {
  return typeof localStorage !== 'undefined' ? localStorage.getItem(STORAGE_KEY) : null
}

export function setAccessToken(token) {
  if (typeof localStorage !== 'undefined') {
    localStorage.setItem(STORAGE_KEY, token)
  }
}

export function clearAccessToken() {
  if (typeof localStorage !== 'undefined') {
    localStorage.removeItem(STORAGE_KEY)
  }
}

const DEFAULT_API = 'http://localhost:3000/api'

export function getApiBaseUrl() {
  const raw = typeof import.meta !== 'undefined' ? import.meta.env?.VITE_API_URL : ''
  const base = typeof raw === 'string' && raw.trim() ? raw.trim() : DEFAULT_API
  return base.replace(/\/$/, '')
}

export class ApiClientError extends Error {
  constructor(message, status, code, payload) {
    super(message)
    this.status = status
    this.code = code
    this.payload = payload
    const inner =
      payload && typeof payload.error === 'object' && payload.error !== null ? payload.error : null
    this.details = inner && 'details' in inner ? inner.details : undefined
  }
}

/**
 * @param {string} path  e.g. "/auth/login" (prepends API base).
 * @param {RequestInit & { token?: string | null }} [options]
 */
export async function apiFetch(path, options = {}) {
  const { token = getAccessToken(), ...init } = options
  const url = `${getApiBaseUrl()}${path.startsWith('/') ? path : `/${path}`}`

  const headers = new Headers(init.headers)
  headers.set('Content-Type', headers.get('Content-Type') ?? 'application/json')
  if (token) headers.set('Authorization', `Bearer ${token}`)

  const res = await fetch(url, { ...init, headers })

  let body = null
  const text = await res.text()
  if (text) {
    try {
      body = JSON.parse(text)
    } catch {
      body = null
    }
  }

  if (!res.ok) {
    const errPayload = body && typeof body === 'object' ? body : {}
    const errObj =
      typeof errPayload.error === 'object' && errPayload.error !== null ? errPayload.error : {}
    const code = typeof errObj.code === 'string' ? errObj.code : undefined
    let msg = typeof errObj.message === 'string' ? errObj.message : text || `HTTP ${res.status}`
    if (typeof msg === 'string' && msg.trim().startsWith('<')) {
      msg = `HTTP ${res.status} Error: Unexpected response format`
    }
    throw new ApiClientError(msg, res.status, code, errPayload)
  }

  return body
}

/** @param {{ email: string; password: string }} input */
export function loginMember(input) {
  return apiFetch('/auth/login', {
    token: null,
    method: 'POST',
    body: JSON.stringify({ email: input.email, password: input.password }),
  })
}

/** @param {{ email: string; password: string; fullName?: string }} input */
export function registerMember(input) {
  const bodyPayload = {
    email: input.email,
    password: input.password,
    ...(input.fullName ? { fullName: input.fullName } : {}),
  }
  return apiFetch('/auth/register', {
    token: null,
    method: 'POST',
    body: JSON.stringify(bodyPayload),
  })
}

export function fetchUpcomingClasses() {
  return apiFetch('/classes', { method: 'GET' })
}

export function fetchMyBookings() {
  return apiFetch('/bookings', { method: 'GET' })
}

export function fetchMyWaitlist() {
  return apiFetch('/waitlist/me', { method: 'GET' })
}

/** @param {{ classId: string; purchasePackageId?: string }} input */
export function createBooking(input) {
  const body = { classId: input.classId }
  if (input.purchasePackageId) {
    body.purchasePackageId = input.purchasePackageId
  }
  return apiFetch('/bookings', { method: 'POST', body: JSON.stringify(body) })
}

export function fetchCreditPackages() {
  return apiFetch('/packages', { method: 'GET', token: null })
}

export function fetchMyCreditSummary() {
  return apiFetch('/credits/me', { method: 'GET' })
}

/** @param {{ packageId: string }} input */
export function purchaseCreditPackage(input) {
  return apiFetch(`/packages/${input.packageId}/purchase`, { method: 'POST', body: JSON.stringify({}) })
}

/** @param {{ bookingId: string }} input */
export function cancelBooking(input) {
  return apiFetch(`/bookings/${input.bookingId}/cancel`, { method: 'POST', body: JSON.stringify({}) })
}

/** @param {{ classId: string }} input */
export function joinWaitlist(input) {
  return apiFetch(`/classes/${input.classId}/waitlist`, {
    method: 'POST',
    body: JSON.stringify({}),
  })
}

/** @param {{ entryId: string }} input */
export function confirmWaitlistEntry(input) {
  return apiFetch(`/waitlist/entries/${input.entryId}/confirm`, {
    method: 'POST',
    body: JSON.stringify({}),
  })
}

/** @param {{ entryId: string }} input */
export function declineWaitlistEntry(input) {
  return apiFetch(`/waitlist/entries/${input.entryId}/decline`, {
    method: 'POST',
    body: JSON.stringify({}),
  })
}

export function fetchDropInClasses() {
  return apiFetch('/drop-in/classes', { method: 'GET', token: null })
}

/** @param {{ classId: string; guestFullName: string; guestEmail: string; guestPhone: string; termsAccepted: boolean }} input */
export function createDropInCheckout(input) {
  return apiFetch('/drop-in/checkout', {
    method: 'POST',
    token: null,
    body: JSON.stringify({
      classId: input.classId,
      guestFullName: input.guestFullName,
      guestEmail: input.guestEmail,
      guestPhone: input.guestPhone,
      termsAccepted: input.termsAccepted,
    }),
  })
}

/** @param {string} adminSecret sent as `x-admin-config-secret`. */
export function fetchAdminClasses(adminSecret) {
  const headers = new Headers()
  headers.set('x-admin-config-secret', adminSecret)
  return apiFetch('/admin/classes', { method: 'GET', token: null, headers })
}

/** @param {string} adminSecret @param {{ classId: string; dropInCapacity: number; dropInPriceCents: number }} input */
export function patchClassDropIn(adminSecret, input) {
  const headers = new Headers()
  headers.set('x-admin-config-secret', adminSecret)
  return apiFetch(`/admin/classes/${input.classId}/drop-in`, {
    method: 'PATCH',
    token: null,
    headers,
    body: JSON.stringify({
      dropInCapacity: input.dropInCapacity,
      dropInPriceCents: input.dropInPriceCents,
    }),
  })
}

function adminHeaders(adminSecret) {
  const headers = new Headers()
  headers.set('x-admin-config-secret', adminSecret)
  return headers
}

/** @param {string} adminSecret */
export function fetchAdminRecurringSchedules(adminSecret) {
  return apiFetch('/admin/schedule/recurring', { method: 'GET', token: null, headers: adminHeaders(adminSecret) })
}

/** @param {string} adminSecret @param {Record<string, unknown>} body */
export function createAdminRecurringSchedule(adminSecret, body) {
  return apiFetch('/admin/schedule/recurring', {
    method: 'POST',
    token: null,
    headers: adminHeaders(adminSecret),
    body: JSON.stringify(body),
  })
}

/** @param {string} adminSecret */
export function fetchAdminScheduleClosures(adminSecret) {
  return apiFetch('/admin/schedule/closures', { method: 'GET', token: null, headers: adminHeaders(adminSecret) })
}

/** @param {string} adminSecret @param {{ closureDate: string; label?: string }} input */
export function postAdminScheduleClosure(adminSecret, input) {
  return apiFetch('/admin/schedule/closures', {
    method: 'POST',
    token: null,
    headers: adminHeaders(adminSecret),
    body: JSON.stringify({ closureDate: input.closureDate, label: input.label }),
  })
}

/** @param {string} adminSecret @param {string} closureDate YYYY-MM-DD */
export function deleteAdminScheduleClosure(adminSecret, closureDate) {
  return apiFetch(`/admin/schedule/closures/${closureDate}`, {
    method: 'DELETE',
    token: null,
    headers: adminHeaders(adminSecret),
    body: JSON.stringify({}),
  })
}

/** @param {string} adminSecret */
export function postAdminScheduleMaterialize(adminSecret) {
  return apiFetch('/admin/schedule/materialize', {
    method: 'POST',
    token: null,
    headers: adminHeaders(adminSecret),
    body: JSON.stringify({}),
  })
}

/** @param {string} adminSecret @param {Record<string, unknown>} body */
export function createAdminOneTimeClass(adminSecret, body) {
  return apiFetch('/admin/schedule/one-time', {
    method: 'POST',
    token: null,
    headers: adminHeaders(adminSecret),
    body: JSON.stringify(body),
  })
}

/** @param {string} adminSecret @param {string} scheduleId @param {Record<string, unknown>} body */
export function postAdminScheduleException(adminSecret, scheduleId, body) {
  return apiFetch(`/admin/schedule/recurring/${scheduleId}/exceptions`, {
    method: 'POST',
    token: null,
    headers: adminHeaders(adminSecret),
    body: JSON.stringify(body),
  })
}

/** @param {string} adminSecret @param {string} classId */
export function cancelAdminClassOccurrence(adminSecret, classId) {
  return apiFetch(`/admin/schedule/classes/${classId}/cancel`, {
    method: 'PATCH',
    token: null,
    headers: adminHeaders(adminSecret),
    body: JSON.stringify({}),
  })
}

/** @param {string} adminSecret */
export function fetchAdminAnalytics(adminSecret) {
  return apiFetch('/admin/analytics', { method: 'GET', token: null, headers: adminHeaders(adminSecret) })
}

/** @param {string} adminSecret @param {string} resource @param {{startDate?: string, endDate?: string, userId?: string}} params */
export function fetchAdminExport(adminSecret, resource, params = {}) {
  const query = new URLSearchParams()
  if (params.startDate) query.append('startDate', params.startDate)
  if (params.endDate) query.append('endDate', params.endDate)
  if (params.userId) query.append('userId', params.userId)
  const qs = query.toString() ? `?${query.toString()}` : ''
  return apiFetch(`/admin/export/${resource}${qs}`, { method: 'GET', token: null, headers: adminHeaders(adminSecret) })
}

/** @param {string} adminSecret @param {string} resource @param {any[]} records */
export function fetchAdminImport(adminSecret, resource, records) {
  return apiFetch(`/admin/import/${resource}`, {
    method: 'POST',
    token: null,
    headers: adminHeaders(adminSecret),
    body: JSON.stringify({ records })
  })
}

/** @param {string} adminSecret @param {{limit?: number, offset?: number, actionType?: string, userId?: string}} params */
export function fetchAdminAuditLogs(adminSecret, params = {}) {
  const query = new URLSearchParams()
  if (params.limit) query.append('limit', params.limit.toString())
  if (params.offset) query.append('offset', params.offset.toString())
  if (params.actionType) query.append('actionType', params.actionType)
  if (params.userId) query.append('userId', params.userId)
  const qs = query.toString() ? `?${query.toString()}` : ''
  return apiFetch(`/admin/audit${qs}`, { method: 'GET', token: null, headers: adminHeaders(adminSecret) })
}

export function adminCreateBooking(adminSecret, { userId, classId, forceWaitlist, overrideRules }) {
  return apiFetch('/admin/booking-operations/create', {
    method: 'POST',
    token: null,
    headers: adminHeaders(adminSecret),
    body: JSON.stringify({ userId, classId, forceWaitlist, overrideRules })
  })
}

export function adminMoveBooking(adminSecret, { bookingId, newClassId }) {
  return apiFetch('/admin/booking-operations/move', {
    method: 'POST',
    token: null,
    headers: adminHeaders(adminSecret),
    body: JSON.stringify({ bookingId, newClassId })
  })
}

export function adminReturnCredit(adminSecret, { bookingId }) {
  return apiFetch('/admin/booking-operations/return-credit', {
    method: 'POST',
    token: null,
    headers: adminHeaders(adminSecret),
    body: JSON.stringify({ bookingId })
  })
}
