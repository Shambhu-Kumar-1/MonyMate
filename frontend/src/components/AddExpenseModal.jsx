import { useState, useMemo } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { X } from 'lucide-react';
import { api, toPaise } from '../api/client';
import { useAuth } from '../context/AuthContext';

export default function AddExpenseModal({ open, onClose, friends = [], groups = [] }) {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const [description, setDescription] = useState('');
  const [amountRupees, setAmountRupees] = useState('');
  const [groupId, setGroupId] = useState('');
  const [paidBy, setPaidBy] = useState('');
  const [category, setCategory] = useState('other');
  const [splitType, setSplitType] = useState('equal');
  const [selectedIds, setSelectedIds] = useState([]);
  const [customValues, setCustomValues] = useState({});
  const [error, setError] = useState('');

  // Available people = self + friends (or selected group's members)
  const people = useMemo(() => {
    if (groupId) {
      const grp = groups.find((g) => g._id === groupId);
      if (grp) return grp.members;
    }
    const map = new Map();
    if (user) map.set(user._id, user);
    friends.forEach((f) => map.set(f._id, f));
    return Array.from(map.values());
  }, [groupId, groups, friends, user]);

  const effectiveSelected = selectedIds.length ? selectedIds : people.map((p) => p._id);

  const createExpense = useMutation({
    mutationFn: (payload) => api.post('/expenses', payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['expenses'] });
      queryClient.invalidateQueries({ queryKey: ['balances'] });
      setDescription('');
      setAmountRupees('');
      setCustomValues({});
      setError('');
      onClose();
    },
    onError: (err) => {
      setError(err.response?.data?.message || 'Failed to add expense');
    },
  });

  if (!open) return null;

  const togglePerson = (id) => {
    setSelectedIds((prev) => {
      const base = prev.length ? prev : people.map((p) => p._id);
      return base.includes(id) ? base.filter((x) => x !== id) : [...base, id];
    });
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    setError('');
    const totalAmount = toPaise(amountRupees);
    if (totalAmount <= 0) {
      return setError('Enter a valid amount');
    }

    const participants = effectiveSelected.map((uid) => {
      const raw = Number(customValues[uid] || 0);
      return {
        userId: uid,
        value: splitType === 'exact' ? toPaise(raw) : raw,
      };
    });

    createExpense.mutate({
      description,
      totalAmount,
      paidBy: paidBy || user?._id,
      groupId: groupId || null,
      category,
      splitType,
      participants,
    });
  };

  return (
    <div className="fixed inset-0 bg-slate-900/35 backdrop-blur-xs flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-slate-200/70 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-bold">Add Expense</h2>
          <button onClick={onClose} className="p-1 rounded-lg hover:bg-slate-100 cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        {error && (
          <div className="mb-3 p-3 rounded-xl bg-rose-50 text-rose-700 text-sm">{error}</div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Description</label>
            <input
              type="text"
              required
              placeholder="Dinner, Uber, Groceries..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Amount (₹)</label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                required
                placeholder="500.00"
                value={amountRupees}
                onChange={(e) => setAmountRupees(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white capitalize"
              >
                {['food', 'travel', 'utilities', 'entertainment', 'shopping', 'other'].map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Group</label>
              <select
                value={groupId}
                onChange={(e) => {
                  setGroupId(e.target.value);
                  setSelectedIds([]);
                }}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
              >
                <option value="">Direct</option>
                {groups.map((g) => (
                  <option key={g._id} value={g._id}>
                    {g.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Paid By</label>
            <select
              value={paidBy || user?._id || ''}
              onChange={(e) => setPaidBy(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
            >
              {people.map((p) => (
                <option key={p._id} value={p._id}>
                  {p.name} {p._id === user?._id ? '(You)' : ''}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Split Method</label>
            <div className="grid grid-cols-4 gap-2">
              {['equal', 'exact', 'percentage', 'shares'].map((type) => (
                <button
                  type="button"
                  key={type}
                  onClick={() => setSplitType(type)}
                  className={`py-2 rounded-xl text-xs font-bold capitalize border cursor-pointer transition ${
                    splitType === type
                      ? 'bg-teal-600 text-white border-teal-600'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {type}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-2">
              Split Between ({effectiveSelected.length} selected)
            </label>
            <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
              {people.map((person) => {
                const checked = effectiveSelected.includes(person._id);
                return (
                  <div
                    key={person._id}
                    className="flex items-center justify-between p-2.5 rounded-xl border border-slate-200"
                  >
                    <label className="flex items-center gap-2 text-sm cursor-pointer">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => togglePerson(person._id)}
                        className="accent-emerald-500"
                      />
                      <span>
                        {person.name} {person._id === user?._id ? '(You)' : ''}
                      </span>
                    </label>

                    {checked && splitType !== 'equal' && (
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        placeholder={
                          splitType === 'exact'
                            ? '₹'
                            : splitType === 'percentage'
                            ? '%'
                            : 'Shares'
                        }
                        value={customValues[person._id] ?? ''}
                        onChange={(e) =>
                          setCustomValues((prev) => ({
                            ...prev,
                            [person._id]: e.target.value,
                          }))
                        }
                        className="w-24 px-2 py-1 rounded-lg border border-slate-200 text-xs text-right"
                      />
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <button
            type="submit"
            disabled={createExpense.isPending}
            className="w-full py-3 rounded-full bg-gradient-to-r from-teal-600 to-emerald-500 hover:from-teal-700 hover:to-emerald-600 text-white font-bold text-sm shadow-md shadow-teal-500/20 transition cursor-pointer disabled:opacity-50"
          >
            {createExpense.isPending ? 'Saving...' : 'Save Expense'}
          </button>
        </form>
      </div>
    </div>
  );
}
