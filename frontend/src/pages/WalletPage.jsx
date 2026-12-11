import { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { CreditCard, ArrowUpRight, ArrowDownLeft } from 'lucide-react';
import { api, formatPaise, toPaise } from '../api/client';

export default function WalletPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const queryClient = useQueryClient();
  const [amountRupees, setAmountRupees] = useState('500');
  const [statusMsg, setStatusMsg] = useState('');
  const [error, setError] = useState('');

  const { data: walletData } = useQuery({
    queryKey: ['wallet'],
    queryFn: async () => (await api.get('/wallet')).data,
  });

  useEffect(() => {
    const sessionId = searchParams.get('session_id');
    const canceled = searchParams.get('canceled');

    if (sessionId) {
      api
        .post('/wallet/verify-session', { sessionId })
        .then(() => {
          setStatusMsg('Wallet topped up successfully via Stripe!');
          queryClient.invalidateQueries({ queryKey: ['wallet'] });
          setSearchParams({});
        })
        .catch((err) => {
          setError(err.response?.data?.message || 'Could not verify Stripe payment');
        });
    } else if (canceled) {
      setError('Stripe checkout was canceled.');
      setSearchParams({});
    }
  }, [searchParams, setSearchParams, queryClient]);

  const topUpMutation = useMutation({
    mutationFn: (amountPaise) =>
      api.post('/wallet/create-checkout-session', { amount: amountPaise }),
    onSuccess: (res) => {
      if (res.data?.url) {
        window.location.href = res.data.url;
      }
    },
    onError: (err) => {
      setError(err.response?.data?.message || 'Stripe checkout failed');
    },
  });

  const handleTopUp = (e) => {
    e.preventDefault();
    setError('');
    setStatusMsg('');
    topUpMutation.mutate(toPaise(amountRupees));
  };

  const transactions = walletData?.transactions || [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
          In-App Wallet
        </h1>
        <p className="text-sm text-slate-500 mt-0.5">
          Add money via Stripe and settle friend balances with one click
        </p>
      </div>

      {statusMsg && (
        <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm font-medium">
          {statusMsg}
        </div>
      )}
      {error && (
        <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-sm font-medium">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="bg-gradient-to-br from-teal-600 via-teal-700 to-emerald-700 text-white rounded-3xl p-6 shadow-lg shadow-teal-600/20 flex flex-col justify-between">
          <div>
            <p className="text-xs uppercase tracking-wider text-teal-100 font-bold">
              Available Balance
            </p>
            <p className="text-4xl font-extrabold mt-2 tabular-nums">
              {formatPaise(walletData?.walletBalance || 0)}
            </p>
          </div>
          <p className="text-xs text-teal-100/90 mt-8">
            Settle shared expenses atomically from your MonyMate balance.
          </p>
        </div>

        <div className="lg:col-span-2 bg-white rounded-3xl border border-slate-200/70 shadow-[0_8px_30px_rgb(15,23,42,0.04)] p-6">
          <h2 className="font-bold text-slate-900 mb-4 flex items-center gap-2">
            <CreditCard className="w-5 h-5 text-teal-600" />
            Add Money via Stripe
          </h2>

          <div className="flex flex-wrap gap-2 mb-4">
            {['100', '500', '1000', '2000'].map((preset) => (
              <button
                type="button"
                key={preset}
                onClick={() => setAmountRupees(preset)}
                className={`px-4 py-1.5 rounded-full text-xs font-bold border cursor-pointer transition ${
                  amountRupees === preset
                    ? 'bg-teal-50 border-teal-400 text-teal-700'
                    : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                }`}
              >
                + ₹{preset}
              </button>
            ))}
          </div>

          <form onSubmit={handleTopUp} className="flex flex-wrap gap-3">
            <input
              type="number"
              min="50"
              step="1"
              required
              value={amountRupees}
              onChange={(e) => setAmountRupees(e.target.value)}
              placeholder="Amount in ₹ (min 50)"
              className="flex-1 min-w-[180px] px-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50/50 text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/40 focus:border-teal-500"
            />
            <button
              type="submit"
              disabled={topUpMutation.isPending}
              className="px-6 py-2.5 rounded-full bg-gradient-to-r from-teal-600 to-emerald-500 hover:from-teal-700 hover:to-emerald-600 text-white font-bold text-sm shadow-md shadow-teal-500/20 cursor-pointer disabled:opacity-50"
            >
              {topUpMutation.isPending ? 'Redirecting to Stripe...' : 'Pay with Stripe'}
            </button>
          </form>
        </div>
      </div>

      {/* Transaction History */}
      <div className="bg-white rounded-3xl border border-slate-200/70 shadow-[0_8px_30px_rgb(15,23,42,0.04)] p-6">
        <h2 className="font-bold text-slate-900 mb-4">Wallet Transactions</h2>
        {transactions.length === 0 ? (
          <p className="text-sm text-slate-400 py-6 text-center">No transactions yet</p>
        ) : (
          <div className="divide-y divide-slate-100">
            {transactions.map((tx) => (
              <div key={tx._id} className="py-3.5 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div
                    className={`w-9 h-9 rounded-xl flex items-center justify-center ${
                      tx.type === 'credit'
                        ? 'bg-emerald-50 text-emerald-600'
                        : 'bg-rose-50 text-rose-600'
                    }`}
                  >
                    {tx.type === 'credit' ? (
                      <ArrowDownLeft className="w-4 h-4" />
                    ) : (
                      <ArrowUpRight className="w-4 h-4" />
                    )}
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-slate-900">
                      {tx.description || 'Wallet Transaction'}
                    </p>
                    <p className="text-xs text-slate-400">
                      {new Date(tx.createdAt).toLocaleString()} •{' '}
                      <span className="capitalize">{tx.status}</span>
                    </p>
                  </div>
                </div>
                <span
                  className={`font-extrabold text-sm tabular-nums ${
                    tx.type === 'credit' ? 'text-emerald-600' : 'text-rose-600'
                  }`}
                >
                  {tx.type === 'credit' ? '+' : '-'}
                  {formatPaise(tx.amount)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
