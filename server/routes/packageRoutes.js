import { Router } from 'express'
import * as packagesController from '../controllers/packagesController.js'
import { authenticateJwt } from '../middleware/authenticateJwt.js'

const router = Router()

router.get('/', packagesController.getCreditPackages)
router.post('/:packageId/purchase', authenticateJwt, packagesController.postPurchaseCreditPackage)

export default router
