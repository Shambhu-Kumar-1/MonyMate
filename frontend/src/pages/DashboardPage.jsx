import { useState, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Plus,
  BellRing,
  ArrowRight,
  Trash2,
  Sparkles,
  Download,
  ExternalLink,
  Wallet,
  TrendingDown,
  TrendingUp,
  Scale,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { api, formatPaise } from '../api/client';
import { useAuth } from '../context/AuthContext';
import AddExpenseModal from '../components/AddExpenseModal';
import SettleModal from '../components/SettleModal';
import emptyExpensesImg from '../assets/images/empty-expenses.png';

export default function DashboardPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [expenseOpen, setExpenseOpen] = useState(false);
  const [settleDebt, setSettleDebt] = useState(null);
  const [simplify, setSimplify] = useState(false);
  const [toast, setToast] = useState('');

  const { data: balanceData } = useQuery({
    queryKey: ['balances'],
    queryFn: async () => (await api.get('/expenses/balances')).data,
  });

  const { data: expenseData } = useQuery({
    queryKey: ['expenses'],
    queryFn: async () => (await api.get('/expenses')).data,
  });

  const { data: friendsData } = useQuery({
    queryKey: ['friends'],
    queryFn: async () => (await api.get('/friends')).data,
  });

  const { data: groupsData } = useQuery({
    queryKey: ['groups'],
    queryFn: async () => (await api.get('/groups')).data,
  });

  const { data: walletData } = useQuery({
    queryKey: ['wallet'],
    queryFn: async () => (await api.get('/wallet')).data,
  });

  const remindMutation = useMutation({
    mutationFn: ({ toUserId, amount }) => api.post('/notifications/remind', { toUserId, amount }),
    onSuccess: (res) => {
      setToast(res.data.message);
      setTimeout(() => setToast(''), 3000);
    },
  });

  const deleteExpense = useMutation({
    mutationFn: (id) => api.delete(`/expenses/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['expenses'] });
      queryClient.invalidateQueries({ queryKey: ['balances'] });
    },
  });

  const edges = simplify ? balanceData?.simplified || [] : balanceData?.pairwise || [];
  const expenses = expenseData?.expenses || [];

  const categoryChartData = useMemo(() => {
    const totals = {};
    for (const exp of expenses) {
      const cat = exp.category || 'other';
      totals[cat] = (totals[cat] || 0) + exp.totalAmount / 100;
    }
    return Object.entries(totals).map(([category, amount]) => ({
      category: category.charAt(0).toUpperCase() + category.slice(1),
      amount: Number(amount.toFixed(2)),
    }));
  }, [expenses]);

  const exportCsv = () => {
    const headers = ['Date', 'Description', 'Category', 'Paid By', 'Split Type', 'Amount (INR)'];
    const rows = expenses.map((e) => [
      new Date(e.createdAt).toLocaleDateString(),
      `"${(e.description || '').replace(/"/g, '""')}"`,
      e.category || 'other',
      `"${e.paidBy?.name || ''}"`,
      e.splitType,
      (e.totalAmount / 100).toFixed(2),
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `monymate-expenses-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const net = balanceData?.netBalance || 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
            Overview
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Track shared expenses, friend balances & instant settlements
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          {expenses.length > 0 && (
            <button
              onClick={exportCsv}
              className="px-4 py-2.5 rounded-full bg-white border border-slate-200/90 hover:bg-slate-50 text-slate-700 text-sm font-semibold flex items-center gap-2 shadow-xs cursor-pointer"
            >
              <Download className="w-4 h-4 text-slate-500" />
              Export CSV
            </button>
          )}
          <button
            onClick={() => setExpenseOpen(true)}
            className="px-5 py-2.5 rounded-full bg-gradient-to-r from-teal-600 to-emerald-500 hover:from-teal-700 hover:to-emerald-600 text-white text-sm font-bold flex items-center gap-2 shadow-md shadow-teal-500/20 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Add Expense
          </button>
        </div>
      </div>

      {toast && (
        <div className="p-3.5 rounded-2xl bg-teal-50 border border-teal-200 text-teal-800 text-sm font-medium">
          {toast}
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-slate-200/70 shadow-[0_8px_30px_rgb(15,23,42,0.04)] flex items-start justify-between">
          <div>
            <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
              Wallet Balance
            </p>
            <p className="text-2xl font-extrabold text-slate-900 mt-2 tabular-nums">
              {formatPaise(walletData?.walletBalance ?? user?.walletBalance ?? 0)}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-teal-50 text-teal-600 flex items-center justify-center">
            <Wallet className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200/70 shadow-[0_8px_30px_rgb(15,23,42,0.04)] flex items-start justify-between">
          <div>
            <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">To Pay</p>
            <p className="text-2xl font-extrabold text-rose-600 mt-2 tabular-nums">
              {formatPaise(balanceData?.youOwe || 0)}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center">
            <TrendingDown className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200/70 shadow-[0_8px_30px_rgb(15,23,42,0.04)] flex items-start justify-between">
          <div>
            <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
              To Receive
            </p>
            <p className="text-2xl font-extrabold text-emerald-600 mt-2 tabular-nums">
              {formatPaise(balanceData?.youAreOwed || 0)}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
            <TrendingUp className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200/70 shadow-[0_8px_30px_rgb(15,23,42,0.04)] flex items-start justify-between">
          <div>
            <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
              Net Balance
            </p>
            <p
              className={`text-2xl font-extrabold mt-2 tabular-nums ${
                net >= 0 ? 'text-emerald-600' : 'text-rose-600'
              }`}
            >
              {net >= 0 ? '+' : ''}
              {formatPaise(net)}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center">
            <Scale className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Spending by Category Chart */}
      {categoryChartData.length > 0 && (
        <div className="bg-white rounded-3xl border border-slate-200/70 shadow-[0_8px_30px_rgb(15,23,42,0.04)] p-6">
          <h2 className="font-bold text-slate-900 mb-4">Spending by Category (₹)</h2>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={categoryChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis dataKey="category" tick={{ fontSize: 12, fill: '#64748b' }} />
                <YAxis tick={{ fontSize: 12, fill: '#64748b' }} />
                <Tooltip
                  formatter={(v) => [`₹${v}`, 'Spent']}
                  contentStyle={{
                    borderRadius: '12px',
                    border: '1px solid #e2e8f0',
                    boxShadow: '0 8px 24px rgba(15,23,42,0.08)',
                  }}
                />
                <Bar dataKey="amount" fill="#0d9488" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* Balances + Recent Expenses Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        {/* Balances Card */}
        <div className="lg:col-span-2 bg-white rounded-3xl border border-slate-200/70 shadow-[0_8px_30px_rgb(15,23,42,0.04)] p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-bold text-slate-900">Balances</h2>
            <button
              onClick={() => setSimplify((s) => !s)}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1.5 border cursor-pointer transition ${
                simplify
                  ? 'bg-teal-50 border-teal-300 text-teal-700'
                  : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              {simplify ? 'Simplified' : 'Simplify'}
            </button>
          </div>

          {edges.length === 0 ? (
            <p className="text-sm text-slate-400 py-8 text-center">
              All settled up! No pending balances.
            </p>
          ) : (
            <div className="space-y-3">
              {edges.map((edge, idx) => {
                const iOwe = edge.from._id === user?._id;
                const owedToMe = edge.to._id === user?._id;
                return (
                  <div
                    key={`${edge.from._id}-${edge.to._id}-${idx}`}
                    className="p-3.5 rounded-2xl bg-[#f8fafc] border border-slate-200/60 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 text-sm">
                        <span className="font-bold text-slate-900 truncate">
                          {iOwe ? 'You' : edge.from.name}
                        </span>
                        <ArrowRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span className="font-bold text-slate-900 truncate">
                          {owedToMe ? 'You' : edge.to.name}
                        </span>
                      </div>
                      <span
                        className={`text-sm font-extrabold tabular-nums ${
                          iOwe ? 'text-rose-600' : owedToMe ? 'text-emerald-600' : 'text-slate-700'
                        }`}
                      >
                        {formatPaise(edge.amount)}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {iOwe && (
                        <button
                          onClick={() => setSettleDebt(edge)}
                          className="px-3.5 py-1.5 rounded-full bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold cursor-pointer shadow-xs"
                        >
                          Settle
                        </button>
                      )}
                      {owedToMe && (
                        <button
                          onClick={() =>
                            remindMutation.mutate({ toUserId: edge.from._id, amount: edge.amount })
                          }
                          disabled={remindMutation.isPending}
                          className="px-3 py-1.5 rounded-full bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-700 text-xs font-bold flex items-center gap-1 cursor-pointer"
                        >
                          <BellRing className="w-3.5 h-3.5" />
                          Nudge
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Recent Expenses Card */}
        <div className="lg:col-span-3 bg-white rounded-3xl border border-slate-200/70 shadow-[0_8px_30px_rgb(15,23,42,0.04)] p-6">
          <h2 className="font-bold text-slate-900 mb-4">Recent Expenses</h2>
          {expenses.length === 0 ? (
            <div className="py-6 text-center flex flex-col items-center">
              <img
                src={emptyExpensesImg}
                alt="No expenses yet"
                className="w-44 h-36 object-contain mb-3 rounded-2xl"
              />
              <p className="text-sm font-semibold text-slate-600">No expenses yet</p>
              <p className="text-xs text-slate-400 mt-1">
                Click "Add Expense" or scan a restaurant bill to get started!
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {expenses.map((exp) => (
                <div key={exp._id} className="py-3.5 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <p className="font-bold text-sm text-slate-900 truncate">{exp.description}</p>
                      {exp.category && (
                        <span className="px-2 py-0.5 rounded-full bg-teal-50 text-teal-700 text-[11px] font-semibold capitalize">
                          {exp.category}
                        </span>
                      )}
                      {exp.groupId && (
                        <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[11px] font-semibold">
                          {exp.groupId.name}
                        </span>
                      )}
                      {exp.receiptUrl && (
                        <a
                          href={exp.receiptUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-teal-600 hover:underline"
                        >
                          <ExternalLink className="w-3 h-3" />
                          Receipt
                        </a>
                      )}
                    </div>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Paid by <span className="font-semibold text-slate-600">{exp.paidBy?.name}</span>{' '}
                      {exp.createdBy?.name && (
                        <>
                          • Added by{' '}
                          <span className="font-semibold text-slate-600">{exp.createdBy.name}</span>{' '}
                        </>
                      )}
                      • <span className="capitalize">{exp.splitType}</span> •{' '}
                      {new Date(exp.createdAt).toLocaleDateString()}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span className="font-extrabold text-sm text-slate-900 tabular-nums">
                      {formatPaise(exp.totalAmount)}
                    </span>
                    {(exp.paidBy?._id === user?._id || exp.createdBy?._id === user?._id) && (
                      <button
                        onClick={() => deleteExpense.mutate(exp._id)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                        title="Delete expense"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <AddExpenseModal
        open={expenseOpen}
        onClose={() => setExpenseOpen(false)}
        friends={friendsData?.friends || []}
        groups={groupsData?.groups || []}
      />
      <SettleModal debt={settleDebt} onClose={() => setSettleDebt(null)} />
    </div>
  );
}
