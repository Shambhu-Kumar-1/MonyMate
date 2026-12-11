import express from 'express';
import {
  listExpenses,
  createExpense,
  getBalances,
  deleteExpense,
} from '../controller/expenseController.js';
import { protect } from '../middleware/auth.js';

const router = express.Router();

router.get('/', protect, listExpenses);
router.post('/', protect, createExpense);
router.get('/balances', protect, getBalances);
router.delete('/:id', protect, deleteExpense);

export default router;
