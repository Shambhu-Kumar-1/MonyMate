/**
 * Computes integer-paise splits for an expense so that sum(amountOwed) === totalAmount.
 * @param {Object} params
 * @param {number} params.totalAmount - Total in paise (integer > 0)
 * @param {'equal'|'exact'|'percentage'|'shares'|'itemized'} params.splitType
 * @param {Array<{userId: string, value?: number}>} params.participants
 * @param {Array<{name: string, qty?: number, price: number, assignedTo: string[]}>} [params.items]
 */
export function computeSplits({ totalAmount, splitType, participants = [], items = [] }) {
  const total = Math.round(Number(totalAmount));
  if (!Number.isInteger(total) || total <= 0) {
    throw new Error('Total amount must be a positive integer in paise');
  }

  if (splitType === 'itemized') {
    if (!items.length) {
      throw new Error('Itemized split requires at least one item');
    }
    const userTotals = new Map();
    let itemsSum = 0;

    for (const item of items) {
      const price = Math.round(Number(item.price));
      const assignees = item.assignedTo || [];
      if (price < 0 || !assignees.length) {
        throw new Error(`Item "${item.name}" must have a valid price and at least one assignee`);
      }
      itemsSum += price;
      const base = Math.floor(price / assignees.length);
      let rem = price % assignees.length;
      for (const uid of assignees) {
        const id = String(uid);
        const share = base + (rem > 0 ? 1 : 0);
        if (rem > 0) rem -= 1;
        userTotals.set(id, (userTotals.get(id) || 0) + share);
      }
    }

    // Distribute any extra tax/tip (total - itemsSum) proportionally
    const extra = total - itemsSum;
    if (extra !== 0) {
      const entries = Array.from(userTotals.entries());
      let distributed = 0;
      entries.forEach(([uid, amt], idx) => {
        if (idx === entries.length - 1) {
          userTotals.set(uid, Math.max(0, amt + (extra - distributed)));
        } else {
          const portion = itemsSum > 0 ? Math.round((extra * amt) / itemsSum) : Math.floor(extra / entries.length);
          distributed += portion;
          userTotals.set(uid, Math.max(0, amt + portion));
        }
      });
    }

    return Array.from(userTotals.entries()).map(([userId, amountOwed]) => ({
      userId,
      amountOwed,
    }));
  }

  if (!participants.length) {
    throw new Error('At least one participant is required');
  }

  if (splitType === 'equal') {
    const n = participants.length;
    const base = Math.floor(total / n);
    let rem = total % n;
    return participants.map((p) => {
      const extra = rem > 0 ? 1 : 0;
      if (rem > 0) rem -= 1;
      return { userId: String(p.userId), amountOwed: base + extra };
    });
  }

  if (splitType === 'exact') {
    const splits = participants.map((p) => ({
      userId: String(p.userId),
      amountOwed: Math.round(Number(p.value || 0)),
    }));
    const sum = splits.reduce((acc, s) => acc + s.amountOwed, 0);
    if (sum !== total) {
      throw new Error(`Exact amounts (${sum}) must equal total amount (${total})`);
    }
    return splits;
  }

  if (splitType === 'percentage') {
    const pctSum = participants.reduce((acc, p) => acc + Number(p.value || 0), 0);
    if (Math.abs(pctSum - 100) > 0.05) {
      throw new Error(`Percentages (${pctSum}%) must sum to 100%`);
    }
    let allocated = 0;
    return participants.map((p, idx) => {
      if (idx === participants.length - 1) {
        return { userId: String(p.userId), amountOwed: Math.max(0, total - allocated) };
      }
      const amt = Math.round((total * Number(p.value || 0)) / 100);
      allocated += amt;
      return { userId: String(p.userId), amountOwed: amt };
    });
  }

  if (splitType === 'shares') {
    const totalShares = participants.reduce((acc, p) => acc + Number(p.value || 0), 0);
    if (totalShares <= 0) {
      throw new Error('Total shares must be greater than 0');
    }
    let allocated = 0;
    const splits = participants.map((p) => {
      const amt = Math.floor((total * Number(p.value || 0)) / totalShares);
      allocated += amt;
      return { userId: String(p.userId), amountOwed: amt };
    });
    let rem = total - allocated;
    for (let i = 0; i < splits.length && rem > 0; i++) {
      splits[i].amountOwed += 1;
      rem -= 1;
    }
    return splits;
  }

  throw new Error(`Unsupported splitType: ${splitType}`);
}
