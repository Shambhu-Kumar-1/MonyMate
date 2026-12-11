import express from 'express';
import {
  getWallet,
  createCheckoutSession,
  verifySession,
} from '../controller/walletController.js';
import { protect } from '../middleware/auth.js';

const router = express.Router();

router.get('/', protect, getWallet);
router.post('/create-checkout-session', protect, createCheckoutSession);
router.post('/verify-session', protect, verifySession);

export default router;
