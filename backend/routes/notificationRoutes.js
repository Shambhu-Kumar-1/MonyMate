import express from 'express';
import {
  listNotifications,
  sendManualReminder,
  markAllRead,
  markOneRead,
} from '../controller/notificationController.js';
import { protect } from '../middleware/auth.js';

const router = express.Router();

router.get('/', protect, listNotifications);
router.post('/remind', protect, sendManualReminder);
router.patch('/read-all', protect, markAllRead);
router.patch('/:id/read', protect, markOneRead);

export default router;
