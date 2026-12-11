import Expense from '../models/Expense.js';
import Settlement from '../models/Settlement.js';
import User from '../models/User.js';
import { computeSplits } from '../utils/splits.js';
import { computeBalances } from '../utils/balances.js';
import { createAndEmitNotification, emitToUser } from '../utils/socket.js';

export async function listExpenses(req, res) {
  try {
    const { groupId } = req.query;
    const filter = {
      $or: [
        { paidBy: req.user._id },
        { createdBy: req.user._id },
        { 'splits.userId': req.user._id },
      ],
    };
    if (groupId) filter.groupId = groupId;

    const expenses = await Expense.find(filter)
      .populate('paidBy', 'name email')
      .populate('createdBy', 'name email')
      .populate('splits.userId', 'name email')
      .populate('groupId', 'name')
      .sort({ createdAt: -1 });

    res.json({ expenses });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
}

export async function createExpense(req, res) {
  try {
    const {
      description,
      totalAmount,
      paidBy,
      groupId,
      category,
      receiptUrl,
      splitType,
      participants,
      items,
    } = req.body;
    if (!description || !totalAmount || !splitType) {
      return res.status(400).json({ message: 'description, totalAmount, and splitType are required' });
    }

    const payerId = paidBy || req.user._id;
    const splits = computeSplits({ totalAmount, splitType, participants, items });

    const expense = await Expense.create({
      description: description.trim(),
      totalAmount: Math.round(Number(totalAmount)),
      paidBy: payerId,
      createdBy: req.user._id,
      groupId: groupId || null,
      category: category || 'other',
      receiptUrl: receiptUrl || '',
      splitType,
      splits,
      items: items || [],
    });

    const payer = await User.findById(payerId).select('name');
    for (const s of splits) {
      if (String(s.userId) !== String(payerId) && s.amountOwed > 0) {
        await createAndEmitNotification({
          userId: s.userId,
          fromUser: payerId,
          type: 'expense',
          message: `${payer?.name || 'Someone'} added "${expense.description}" — you owe ₹${(
            s.amountOwed / 100
          ).toFixed(2)}`,
        });
        emitToUser(s.userId, 'balance:updated', { expenseId: expense._id });
      }
    }

    const populated = await Expense.findById(expense._id)
      .populate('paidBy', 'name email')
      .populate('createdBy', 'name email')
      .populate('splits.userId', 'name email')
      .populate('groupId', 'name');

    res.status(201).json({ expense: populated });
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
}

export async function getBalances(req, res) {
  try {
    const { groupId } = req.query;
    const expFilter = groupId
      ? { groupId }
      : { $or: [{ paidBy: req.user._id }, { 'splits.userId': req.user._id }] };
    const setFilter = groupId
      ? { groupId }
      : { $or: [{ from: req.user._id }, { to: req.user._id }] };

    const [expenses, settlements] = await Promise.all([
      Expense.find(expFilter),
      Settlement.find(setFilter),
    ]);

    const { pairwise, simplified } = computeBalances(expenses, settlements);

    const userIds = new Set();
    for (const edge of [...pairwise, ...simplified]) {
      userIds.add(edge.from);
      userIds.add(edge.to);
    }
    const users = await User.find({ _id: { $in: Array.from(userIds) } }).select('name email');
    const userMap = new Map(users.map((u) => [String(u._id), u]));

    const myId = String(req.user._id);
    const hydrate = (edges) =>
      edges.map((e) => ({
        from: userMap.get(e.from) || { _id: e.from, name: 'Unknown' },
        to: userMap.get(e.to) || { _id: e.to, name: 'Unknown' },
        amount: e.amount,
      }));

    let youOwe = 0;
    let youAreOwed = 0;
    for (const e of pairwise) {
      if (e.from === myId) youOwe += e.amount;
      if (e.to === myId) youAreOwed += e.amount;
    }

    res.json({
      youOwe,
      youAreOwed,
      netBalance: youAreOwed - youOwe,
      pairwise: hydrate(pairwise),
      simplified: hydrate(simplified),
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
}

export async function deleteExpense(req, res) {
  try {
    const expense = await Expense.findById(req.params.id);
    if (!expense) {
      return res.status(404).json({ message: 'Expense not found' });
    }
    const isOwner =
      expense.paidBy.equals(req.user._id) ||
      (expense.createdBy && expense.createdBy.equals(req.user._id));
    if (!isOwner) {
      return res.status(403).json({ message: 'Only the payer or creator can delete this expense' });
    }
    await expense.deleteOne();
    res.json({ message: 'Expense deleted' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
}
