import Notification from '../models/Notification.js';
import User from '../models/User.js';
import { createAndEmitNotification } from '../utils/socket.js';
import { sendReminderEmail } from '../utils/email.js';

export async function listNotifications(req, res) {
  try {
    const notifications = await Notification.find({ userId: req.user._id })
      .populate('fromUser', 'name email')
      .sort({ createdAt: -1 })
      .limit(30);
    const unreadCount = await Notification.countDocuments({
      userId: req.user._id,
      read: false,
    });
    res.json({ notifications, unreadCount });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
}

export async function sendManualReminder(req, res) {
  try {
    const { toUserId, amount, customMessage } = req.body;
    const amt = Math.round(Number(amount));
    if (!toUserId || !Number.isInteger(amt) || amt <= 0) {
      return res.status(400).json({ message: 'toUserId and positive amount (paise) required' });
    }

    const recipient = await User.findById(toUserId).select('name email');
    if (!recipient) {
      return res.status(404).json({ message: 'Recipient not found' });
    }

    const message =
      customMessage?.trim() ||
      `${req.user.name} sent a reminder: you owe ₹${(amt / 100).toFixed(2)}`;

    const notification = await createAndEmitNotification({
      userId: toUserId,
      fromUser: req.user._id,
      type: 'reminder',
      message,
    });

    sendReminderEmail(recipient.email, recipient.name, req.user.name, amt).catch((e) =>
      console.error('Email reminder failed:', e.message)
    );

    res.status(201).json({ notification, message: `Reminder sent to ${recipient.name}` });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
}

export async function markAllRead(req, res) {
  await Notification.updateMany({ userId: req.user._id, read: false }, { $set: { read: true } });
  res.json({ ok: true });
}

export async function markOneRead(req, res) {
  await Notification.findOneAndUpdate(
    { _id: req.params.id, userId: req.user._id },
    { $set: { read: true } }
  );
  res.json({ ok: true });
}
