import { pool } from '../config/database.js'
import { assertUuid } from '../validators/requestValidators.js'
import { selectActiveCreditPackagesPool } from '../services/packages/creditPackageRepository.js'
import { purchaseExtraPackageForMember } from '../services/packages/packagePurchaseService.js'

function mapCatalogRow(row) {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    sessionsIncluded: row.sessions_included,
    validityDays: row.validity_days,
    priceCents: row.price_cents,
    sortOrder: row.sort_order,
  }
}

export async function getCreditPackages(req, res, next) {
  try {
    const rows = await selectActiveCreditPackagesPool(pool)
    return res.status(200).json({ packages: rows.map(mapCatalogRow) })
  } catch (err) {
    return next(err)
  }
}

export async function postPurchaseCreditPackage(req, res, next) {
  try {
    const userId = req.user?.userId
    if (!userId) {
      return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required.' } })
    }
    assertUuid(userId, 'userId')

    const { packageId } = req.params
    if (!packageId || typeof packageId !== 'string') {
      return res.status(400).json({
        error: { code: 'MISSING_FIELDS', message: 'packageId route param is required.' },
      })
    }
    assertUuid(packageId, 'packageId')

    const result = await purchaseExtraPackageForMember(pool, { userId, packageId })
    const w = result.wallet

    return res.status(201).json({
      creditWallet: {
        id: w.id,
        packageId: w.package_id,
        sessionsRemaining: w.sessions_remaining,
        expiresAt: w.expires_at,
        createdAt: w.created_at,
      },
      sessionsGranted: result.sessionsGranted,
      packageName: result.packageName,
    })
  } catch (err) {
    return next(err)
  }
}
