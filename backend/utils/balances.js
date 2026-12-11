/**
 * Computes pairwise net balances and simplified debts from expenses & settlements.
 * Positive net(A -> B) means A owes B.
 */
export function computeBalances(expenses, settlements) {
  // netMap: key `${debtorId}:${creditorId}` -> amount in paise (can be negative before normalization)
  const pairNet = new Map();

  const addDebt = (fromId, toId, amount) => {
    const a = String(fromId);
    const b = String(toId);
    if (a === b || amount === 0) return;

    // Always store canonical key with lexicographically smaller ID first
    if (a < b) {
      const key = `${a}:${b}`;
      pairNet.set(key, (pairNet.get(key) || 0) + amount);
    } else {
      const key = `${b}:${a}`;
      pairNet.set(key, (pairNet.get(key) || 0) - amount);
    }
  };

  for (const exp of expenses) {
    const payerId = String(exp.paidBy?._id || exp.paidBy);
    for (const split of exp.splits) {
      const owerId = String(split.userId?._id || split.userId);
      if (owerId !== payerId) {
        addDebt(owerId, payerId, split.amountOwed);
      }
    }
  }

  // Settlement from A to B reduces what A owes B (same as adding debt B -> A)
  for (const s of settlements) {
    const fromId = String(s.from?._id || s.from);
    const toId = String(s.to?._id || s.to);
    addDebt(toId, fromId, s.amount);
  }

  // Convert canonical pairs to directed edges { from, to, amount }
  const pairwise = [];
  const userNet = new Map(); // userId -> net (+ means owed money, - means owes money)

  for (const [key, val] of pairNet.entries()) {
    if (val === 0) continue;
    const [u1, u2] = key.split(':');
    const from = val > 0 ? u1 : u2;
    const to = val > 0 ? u2 : u1;
    const amount = Math.abs(val);
    pairwise.push({ from, to, amount });

    userNet.set(from, (userNet.get(from) || 0) - amount);
    userNet.set(to, (userNet.get(to) || 0) + amount);
  }

  // Greedy Simplify Debts algorithm
  const debtors = [];
  const creditors = [];
  for (const [uid, net] of userNet.entries()) {
    if (net < 0) debtors.push({ userId: uid, amount: -net });
    else if (net > 0) creditors.push({ userId: uid, amount: net });
  }

  debtors.sort((a, b) => b.amount - a.amount);
  creditors.sort((a, b) => b.amount - a.amount);

  const simplified = [];
  let i = 0;
  let j = 0;
  while (i < debtors.length && j < creditors.length) {
    const pay = Math.min(debtors[i].amount, creditors[j].amount);
    if (pay > 0) {
      simplified.push({
        from: debtors[i].userId,
        to: creditors[j].userId,
        amount: pay,
      });
    }
    debtors[i].amount -= pay;
    creditors[j].amount -= pay;
    if (debtors[i].amount === 0) i++;
    if (creditors[j].amount === 0) j++;
  }

  return { pairwise, simplified };
}
