import mongoose from 'mongoose';
import Settlement from '../models/Settlement.js';
import User from '../models/User.js';
import Transaction from '../models/Transaction.js';
import { createAndEmitNotification, emitToUser } from '../utils/socket.js';

export async function listSettlements(req, res) {
  try {
    const settlements = await Settlement.find({
      $or: [{ from: req.user._id }, { to: req.user._id }],
    })
      .populate('from', 'name email')
      .populate('to', 'name email')
      .populate('groupId', 'name')
      .sort({ date: -1 });
    res.json({ settlements });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
}

export async function createSettlement(req, res) {
  try {
    const { to, amount, groupId, method = 'cash' } = req.body;
    const amt = Math.round(Number(amount));
    if (!to || !Number.isInteger(amt) || amt <= 0) {
      return res
        .status(400)
        .json({ message: 'Recipient and positive integer amount (paise) required' });
    }
    if (String(to) === String(req.user._id)) {
      return res.status(400).json({ message: 'Cannot settle with yourself' });
    }

    const recipient = await User.findById(to).select('name email');
    if (!recipient) {
      return res.status(404).json({ message: 'Recipient user not found' });
    }

    let settlement;

    if (method === 'wallet') {
      const session = await mongoose.startSession();
      try {
        await session.withTransaction(async () => {
          const debited = await User.findOneAndUpdate(
            { _id: req.user._id, walletBalance: { $gte: amt } },
            { $inc: { walletBalance: -amt } },
            { new: true, session }
          );
          if (!debited) {
            throw new Error('Insufficient in-app wallet balance');
          }

          await User.findByIdAndUpdate(to, { $inc: { walletBalance: amt } }, { session });

          const ref = `settle_${Date.now()}`;
          await Transaction.insertMany(
            [
              {
                userId: req.user._id,
                type: 'debit',
                amount: amt,
                status: 'completed',
                paymentRef: ref,
                description: `Settled balance with ${recipient.name}`,
              },
              {
                userId: to,
                type: 'credit',
                amount: amt,
                status: 'completed',
                paymentRef: ref,
                description: `Received settlement from ${req.user.name}`,
              },
            ],
            { session }
          );

          const [created] = await Settlement.create(
            [
              {
                from: req.user._id,
                to,
                amount: amt,
                groupId: groupId || null,
                method,
              },
            ],
            { session }
          );
          settlement = created;
        });
      } finally {
        await session.endSession();
      }
    } else {
      settlement = await Settlement.create({
        from: req.user._id,
        to,
        amount: amt,
        groupId: groupId || null,
        method,
      });
    }

    await createAndEmitNotification({
      userId: to,
      fromUser: req.user._id,
      type: 'settlement',
      message: `${req.user.name} settled ₹${(amt / 100).toFixed(2)} via ${method}`,
    });
    emitToUser(to, 'balance:updated', { settlementId: settlement._id });

    const populated = await Settlement.findById(settlement._id)
      .populate('from', 'name email')
      .populate('to', 'name email');

    res.status(201).json({ settlement: populated });
  } catch (err) {
    const status = err.message === 'Insufficient in-app wallet balance' ? 400 : 500;
    res.status(status).json({ message: err.message });
  }
}
