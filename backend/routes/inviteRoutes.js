import express from 'express';
import {
  listInvites,
  getInviteByCode,
  inviteByEmail,
  generateInviteLink,
  acceptInvite,
} from '../controller/inviteController.js';
import { protect } from '../middleware/auth.js';

const router = express.Router();

router.get('/', protect, listInvites);
router.get('/code/:code', getInviteByCode);
router.post('/email', protect, inviteByEmail);
router.post('/link', protect, generateInviteLink);
router.post('/accept', protect, acceptInvite);

export default router;
