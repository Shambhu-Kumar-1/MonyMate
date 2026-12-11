import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { X, Wallet, Banknote, Smartphone, ExternalLink } from 'lucide-react';
import { api, formatPaise, toPaise } from '../api/client';

export default function SettleModal({ debt, onClose }) {
  const queryClient = useQueryClient();
  const [method, setMethod] = useState('wallet');
  const [amountRupees, setAmountRupees] = useState(debt ? (debt.amount / 100).toFixed(2) : '');
  const [upiId, setUpiId] = useState('');
  const [error, setError] = useState('');

  const settleMutation = useMutation({
    mutationFn: (payload) => api.post('/settlements', payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['balances'] });
      queryClient.invalidateQueries({ queryKey: ['wallet'] });
      queryClient.invalidateQueries({ queryKey: ['settlements'] });
      onClose();
    },
    onError: (err) => {
      setError(err.response?.data?.message || 'Settlement failed');
    },
  });

  if (!debt) return null;

  const upiDeepLink = upiId.trim()
    ? `upi://pay?pa=${encodeURIComponent(upiId.trim())}&pn=${encodeURIComponent(
        debt.to.name
      )}&am=${encodeURIComponent(Number(amountRupees || 0).toFixed(2))}&cu=INR&tn=${encodeURIComponent(
        'MonyMate Settlement'
      )}`
    : '';

  const handleSubmit = (e) => {
    e.preventDefault();
    setError('');
    settleMutation.mutate({
      to: debt.to._id,
      amount: toPaise(amountRupees),
      method,
    });
  };

  return (
    <div className="fixed inset-0 bg-slate-900/35 backdrop-blur-xs flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-200/70">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-bold">Settle Up</h2>
          <button onClick={onClose} className="p-1 rounded-lg hover:bg-slate-100 cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        <p className="text-sm text-slate-600 mb-4">
          Paying <span className="font-semibold text-slate-900">{debt.to.name}</span> (You owe{' '}
          {formatPaise(debt.amount)})
        </p>

        {error && (
          <div className="mb-3 p-3 rounded-xl bg-rose-50 text-rose-700 text-sm">{error}</div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Amount (₹)</label>
            <input
              type="number"
              step="0.01"
              min="0.01"
              required
              value={amountRupees}
              onChange={(e) => setAmountRupees(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>

          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => setMethod('wallet')}
              className={`p-2.5 rounded-xl border flex flex-col items-center justify-center gap-1 text-xs font-medium cursor-pointer ${
                method === 'wallet'
                  ? 'border-emerald-500 bg-emerald-50 text-emerald-700'
                  : 'border-slate-200 text-slate-600'
              }`}
            >
              <Wallet className="w-4 h-4" />
              Wallet
            </button>
            <button
              type="button"
              onClick={() => setMethod('upi')}
              className={`p-2.5 rounded-xl border flex flex-col items-center justify-center gap-1 text-xs font-medium cursor-pointer ${
                method === 'upi'
                  ? 'border-emerald-500 bg-emerald-50 text-emerald-700'
                  : 'border-slate-200 text-slate-600'
              }`}
            >
              <Smartphone className="w-4 h-4" />
              UPI App
            </button>
            <button
              type="button"
              onClick={() => setMethod('cash')}
              className={`p-2.5 rounded-xl border flex flex-col items-center justify-center gap-1 text-xs font-medium cursor-pointer ${
                method === 'cash'
                  ? 'border-emerald-500 bg-emerald-50 text-emerald-700'
                  : 'border-slate-200 text-slate-600'
              }`}
            >
              <Banknote className="w-4 h-4" />
              Cash
            </button>
          </div>

          {method === 'upi' && (
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
              <label className="block text-xs font-medium text-slate-600">
                Recipient UPI ID (optional)
              </label>
              <input
                type="text"
                placeholder="friend@upi"
                value={upiId}
                onChange={(e) => setUpiId(e.target.value)}
                className="w-full px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs"
              />
              {upiDeepLink && (
                <a
                  href={upiDeepLink}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-600 hover:underline"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  Open UPI App to Pay ₹{Number(amountRupees || 0).toFixed(2)}
                </a>
              )}
              <p className="text-[11px] text-slate-400">
                After paying in your UPI app, click Confirm Settlement below to mark it paid.
              </p>
            </div>
          )}

          <button
            type="submit"
            disabled={settleMutation.isPending}
            className="w-full py-3 rounded-full bg-gradient-to-r from-teal-600 to-emerald-500 hover:from-teal-700 hover:to-emerald-600 text-white font-bold text-sm shadow-md shadow-teal-500/20 cursor-pointer disabled:opacity-50"
          >
            {settleMutation.isPending
              ? 'Processing...'
              : method === 'upi'
              ? 'Mark UPI Payment as Paid'
              : 'Confirm Settlement'}
          </button>
        </form>
      </div>
    </div>
  );
}
