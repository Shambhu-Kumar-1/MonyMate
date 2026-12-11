import cron from 'node-cron';
import Expense from '../models/Expense.js';
import Settlement from '../models/Settlement.js';
import Notification from '../models/Notification.js';
import User from '../models/User.js';
import { computeBalances } from '../utils/balances.js';
import { createAndEmitNotification } from '../utils/socket.js';
import { sendReminderEmail } from '../utils/email.js';

export async function runOverdueReminders(daysThreshold = Number(process.env.REMINDER_DAYS || 3)) {
  const cutoff = new Date(Date.now() - daysThreshold * 24 * 60 * 60 * 1000);
  const last24h = new Date(Date.now() - 24 * 60 * 60 * 1000);

  // Only consider expenses older than X days for overdue check, but compute net balance across all
  const [allExpenses, allSettlements] = await Promise.all([
    Expense.find({}),
    Settlement.find({}),
  ]);

  const { pairwise } = computeBalances(allExpenses, allSettlements);
  if (!pairwise.length) return 0;

  // Map pair `from:to` -> oldest expense date where `from` owed `to`
  const oldestDebtDate = new Map();
  for (const exp of allExpenses) {
    const payerId = String(exp.paidBy);
    for (const s of exp.splits) {
      const owerId = String(s.userId);
      if (owerId === payerId || s.amountOwed <= 0) continue;
      const key = `${owerId}:${payerId}`;
      const prev = oldestDebtDate.get(key);
      if (!prev || exp.createdAt < prev) {
        oldestDebtDate.set(key, exp.createdAt);
      }
    }
  }

  let sentCount = 0;
  for (const debt of pairwise) {
    if (debt.amount <= 0) continue;
    const oldest = oldestDebtDate.get(`${debt.from}:${debt.to}`);
    if (!oldest || oldest > cutoff) continue; // Not older than X days yet

    // Avoid duplicate reminders within 24 hours for the same debtor/creditor pair
    const recent = await Notification.findOne({
      userId: debt.from,
      fromUser: debt.to,
      type: 'reminder',
      createdAt: { $gte: last24h },
    });
    if (recent) continue;

    const [debtor, creditor] = await Promise.all([
      User.findById(debt.from).select('name email'),
      User.findById(debt.to).select('name email'),
    ]);
    if (!debtor || !creditor) continue;

    const message = `Overdue reminder (${daysThreshold}+ days): you owe ${creditor.name} ₹${(
      debt.amount / 100
    ).toFixed(2)}`;

    await createAndEmitNotification({
      userId: debt.from,
      fromUser: debt.to,
      type: 'reminder',
      message,
    });

    sendReminderEmail(debtor.email, debtor.name, creditor.name, debt.amount).catch((e) =>
      console.error('[Cron] Email error:', e.message)
    );
    sentCount++;
  }

  return sentCount;
}

export function startReminderCron() {
  // Runs every day at 09:00 AM server time
  cron.schedule('0 9 * * *', async () => {
    try {
      const count = await runOverdueReminders();
      if (count > 0) {
        console.log(`[Cron] Dispatched ${count} overdue balance reminders`);
      }
    } catch (err) {
      console.error('[Cron] Reminder job error:', err.message);
    }
  });
}
