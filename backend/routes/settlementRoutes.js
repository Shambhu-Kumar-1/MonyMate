import express from 'express';
import { listSettlements, createSettlement } from '../controller/settlementController.js';
import { protect } from '../middleware/auth.js';

const router = express.Router();

router.get('/', protect, listSettlements);
router.post('/', protect, createSettlement);

export default router;
