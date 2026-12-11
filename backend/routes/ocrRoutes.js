import express from 'express';
import multer from 'multer';
import { scanBill } from '../controller/ocrController.js';
import { protect } from '../middleware/auth.js';

const router = express.Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 8 * 1024 * 1024 },
});

router.post('/scan-bill', protect, upload.single('bill'), scanBill);

export default router;
