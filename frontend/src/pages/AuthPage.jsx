import { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Sparkles, ArrowRight } from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import logoImg from '../assets/images/logo.png';
import heroAuthImg from '../assets/images/hero-auth.png';

export default function AuthPage() {
  const [searchParams] = useSearchParams();
  const inviteCode = searchParams.get('invite') || '';

  const [isSignup, setIsSignup] = useState(Boolean(inviteCode));
  const [inviteInfo, setInviteInfo] = useState(null);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { user, login } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (user && inviteCode) {
      api
        .post('/invites/accept', { code: inviteCode })
        .catch(() => {})
        .finally(() => navigate('/friends', { replace: true }));
    }
  }, [user, inviteCode, navigate]);

  useEffect(() => {
    if (!inviteCode) return;
    api
      .get(`/invites/code/${inviteCode}`)
      .then((res) => {
        setInviteInfo(res.data.invite);
        if (res.data.invite?.email) {
          setEmail(res.data.invite.email);
        }
      })
      .catch(() => setInviteInfo(null));
  }, [inviteCode]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const endpoint = isSignup ? '/auth/signup' : '/auth/login';
      const payload = isSignup
        ? { name, email, password, inviteCode: inviteCode || undefined }
        : { email, password };
      const { data } = await api.post(endpoint, payload);
      login(data.token, data.user);
      if (!isSignup && inviteCode) {
        await api.post('/invites/accept', { code: inviteCode }).catch(() => {});
      }
      navigate('/');
    } catch (err) {
      setError(err.response?.data?.message || 'Authentication failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-teal-50/70 via-[#f6f9fc] to-emerald-50/70 p-4">
      <div className="bg-white rounded-3xl shadow-[0_20px_60px_-15px_rgba(15,23,42,0.1)] border border-slate-200/70 max-w-4xl w-full overflow-hidden grid grid-cols-1 md:grid-cols-2">
        {/* Form Side */}
        <div className="p-8 sm:p-10 flex flex-col justify-center">
          <div className="flex items-center gap-3 mb-7">
            <img src={logoImg} alt="MonyMate" className="w-11 h-11 rounded-2xl object-contain" />
            <div>
              <h1 className="custom-brand-font text-3xl tracking-tight text-slate-900 leading-none mt-1">
                Mony<span className="text-teal-600">Mate</span>
              </h1>
              <p className="text-xs font-medium text-slate-500 mt-1">
                {isSignup ? 'Create your free account' : 'Sign in to manage shared expenses'}
              </p>
            </div>
          </div>

          {inviteInfo && (
            <div className="mb-5 p-3.5 rounded-2xl bg-teal-50 border border-teal-200/80 text-teal-800 text-xs flex items-center gap-2">
              <Sparkles className="w-4 h-4 shrink-0 text-teal-600" />
              <span>
                <strong>{inviteInfo.inviterName}</strong> invited you to join MonyMate
                {inviteInfo.groupName ? ` (${inviteInfo.groupName})` : ''}!
              </span>
            </div>
          )}

          {error && (
            <div className="mb-4 p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-sm">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {isSignup && (
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Aarav Sharma"
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50/50 text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/40 focus:border-teal-500"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                Email Address
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full px-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50/50 text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/40 focus:border-teal-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1.5">Password</label>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 6 characters"
                className="w-full px-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50/50 text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/40 focus:border-teal-500"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-xl bg-gradient-to-r from-teal-600 to-emerald-500 hover:from-teal-700 hover:to-emerald-600 text-white font-bold text-sm shadow-md shadow-teal-500/20 flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-50"
            >
              {loading ? 'Please wait...' : isSignup ? 'Create Account' : 'Sign In'}
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          <p className="text-center text-xs text-slate-500 mt-6">
            {isSignup ? 'Already have an account?' : "Don't have an account?"}{' '}
            <button
              onClick={() => {
                setIsSignup((s) => !s);
                setError('');
              }}
              className="text-teal-600 font-bold hover:underline cursor-pointer"
            >
              {isSignup ? 'Sign In' : 'Sign Up'}
            </button>
          </p>
        </div>

        {/* Illustration Side */}
        <div className="hidden md:flex flex-col items-center justify-center bg-gradient-to-br from-teal-50 via-emerald-50/60 to-sky-50 p-8 border-l border-slate-100 text-center">
          <img
            src={heroAuthImg}
            alt="Split bills and track expenses with friends"
            className="w-full max-w-[300px] rounded-2xl object-contain mb-6 drop-shadow-sm"
          />
          <h2 className="font-extrabold text-lg text-slate-900">
            Split bills without the awkward math
          </h2>
          <p className="text-xs text-slate-500 mt-2 max-w-xs leading-relaxed">
            Scan restaurant receipts, track friend balances in real time, and settle up via Stripe
            wallet or UPI.
          </p>
        </div>
      </div>
    </div>
  );
}
