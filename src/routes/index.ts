import { Router } from 'express';
import surchargeRoutes from './surcharge';
import jurisdictionRoutes from './jurisdiction';
import networkRoutes from './network';
import disclosureRoutes from './disclosure';
import merchantRoutes from './merchant';

const router = Router();

router.use('/surcharge', surchargeRoutes);
router.use('/jurisdictions', jurisdictionRoutes);
router.use('/networks', networkRoutes);
router.use('/disclosures', disclosureRoutes);
router.use('/merchant', merchantRoutes);

export default router;
