import React, { useState, useEffect, useCallback } from 'react';
import {
  Shield, LogOut, Users, Activity, Plus, Trash2,
  Loader2, AlertCircle, CheckCircle2, RefreshCw, Eye, EyeOff,
  UserCircle2, CreditCard, Phone, Calendar,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useWebSocket } from '../hooks/useWebSocket.js';
import StatsOverview   from '../components/StatsOverview.jsx';
import TransactionFeed from '../components/TransactionFeed.jsx';
import { api } from '../services/api.js';

const MAX_FEED = 100;

/* ─── Users Tab ───────────────────────────────────────── */
function UsersTab() {
  const [users,   setUsers]   = useState([]);
  const [loading, setLoading] = useState(true);
  const [error,   setError]   = useState('');

  const loadUsers = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      setUsers(await api.getUsers());
    } catch {
      setError('Failed to load users.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadUsers(); }, [loadUsers]);

  const totalTxns = users.reduce((s, u) => s + (u.txn_count || 0), 0);

  return (
    <div className="space-y-5">
      {error && (
        <div className="flex items-center gap-2 bg-red-500/10 border border-red-500/30 text-red-400 rounded-lg px-3 py-2.5 text-sm">
          <AlertCircle size={14} className="flex-shrink-0" /> {error}
        </div>
      )}

      {/* Summary bar */}
      {!loading && users.length > 0 && (
        <div className="grid grid-cols-2 gap-3">
          <div className="bg-slate-800 border border-slate-700 rounded-xl px-4 py-3">
            <p className="text-slate-400 text-xs mb-0.5">Registered Users</p>
            <p className="text-white text-xl font-bold">{users.length}</p>
          </div>
          <div className="bg-slate-800 border border-slate-700 rounded-xl px-4 py-3">
            <p className="text-slate-400 text-xs mb-0.5">Total Transactions</p>
            <p className="text-white text-xl font-bold">{totalTxns}</p>
          </div>
        </div>
      )}

      {/* Header row */}
      <div className="flex items-center justify-between">
        <h3 className="text-white font-medium">
          Customers{' '}
          <span className="text-slate-500 font-normal text-sm">({users.length})</span>
        </h3>
        <button
          onClick={loadUsers}
          className="p-1.5 text-slate-400 hover:text-white transition-colors"
          title="Refresh"
        >
          <RefreshCw size={14} />
        </button>
      </div>

      {/* User list */}
      {loading ? (
        <div className="text-center text-slate-500 text-sm py-10">
          <Loader2 size={20} className="animate-spin mx-auto mb-2" />
          Loading users...
        </div>
      ) : users.length === 0 ? (
        <div className="flex flex-col items-center justify-center h-32 border border-dashed border-slate-700 rounded-xl text-slate-500">
          <UserCircle2 size={24} className="mb-2 opacity-40" />
          <p className="text-sm">No registered users yet</p>
        </div>
      ) : (
        <div className="space-y-2">
          {users.map((u) => (
            <div key={u.id} className="bg-slate-800 border border-slate-700 rounded-xl px-4 py-3 flex items-center gap-4">
              {/* Avatar */}
              <div className="w-9 h-9 rounded-full bg-emerald-600/20 flex items-center justify-center flex-shrink-0">
                <span className="text-emerald-400 text-sm font-bold">
                  {(u.name || u.email)[0].toUpperCase()}
                </span>
              </div>

              {/* Name + email */}
              <div className="flex-1 min-w-0">
                <p className="text-white text-sm font-medium truncate">{u.name || '—'}</p>
                <p className="text-slate-500 text-xs truncate">{u.email}</p>
                <div className="flex items-center gap-3 mt-1">
                  {u.phone && (
                    <span className="flex items-center gap-1 text-slate-600 text-xs">
                      <Phone size={10} /> {u.phone}
                    </span>
                  )}
                  <span className="flex items-center gap-1 text-slate-600 text-xs">
                    <Calendar size={10} />
                    {new Date(u.created_at).toLocaleDateString('en-IN', {
                      day: '2-digit', month: 'short', year: 'numeric',
                    })}
                  </span>
                </div>
              </div>

              {/* Balance */}
              <div className="text-right hidden sm:block flex-shrink-0">
                <p className="text-slate-400 text-xs">Balance</p>
                <p className="text-white text-sm font-medium">
                  ₹{Number(u.account_balance).toLocaleString('en-IN', { maximumFractionDigits: 0 })}
                </p>
              </div>

              {/* Transaction count badge */}
              <div className="flex-shrink-0 text-center min-w-[56px]">
                <div className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-sm font-bold ${
                  u.txn_count > 0
                    ? 'bg-violet-600/20 text-violet-300 border border-violet-500/30'
                    : 'bg-slate-700 text-slate-500 border border-slate-600'
                }`}>
                  <CreditCard size={11} />
                  {u.txn_count}
                </div>
                <p className="text-slate-600 text-[10px] mt-0.5">txns</p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ─── Analyst Management Tab ─────────────────────────── */
function AnalystTab() {
  const [analysts,  setAnalysts]  = useState([]);
  const [loading,   setLoading]   = useState(true);
  const [showForm,  setShowForm]  = useState(false);
  const [form,      setForm]      = useState({ name: '', email: '', password: '' });
  const [showPass,  setShowPass]  = useState(false);
  const [creating,  setCreating]  = useState(false);
  const [deleting,  setDeleting]  = useState(null);
  const [error,     setError]     = useState('');
  const [success,   setSuccess]   = useState('');

  const loadAnalysts = useCallback(async () => {
    try {
      setLoading(true);
      setAnalysts(await api.getAnalysts());
    } catch {
      setError('Failed to load analysts.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadAnalysts(); }, [loadAnalysts]);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const handleCreate = async (e) => {
    e.preventDefault();
    setError(''); setSuccess('');
    if (form.password.length < 6) { setError('Password must be at least 6 characters.'); return; }
    setCreating(true);
    try {
      await api.createAnalyst({ name: form.name.trim(), email: form.email.trim(), password: form.password });
      setSuccess(`Analyst "${form.name}" created.`);
      setForm({ name: '', email: '', password: '' });
      setShowForm(false);
      loadAnalysts();
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to create analyst.');
    } finally {
      setCreating(false);
    }
  };

  const handleDelete = async (id, name) => {
    if (!window.confirm(`Remove analyst "${name}"? This cannot be undone.`)) return;
    setDeleting(id); setError(''); setSuccess('');
    try {
      await api.deleteAnalyst(id);
      setSuccess(`Analyst "${name}" removed.`);
      loadAnalysts();
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to remove analyst.');
    } finally {
      setDeleting(null);
    }
  };

  return (
    <div className="space-y-5">
      {error && (
        <div className="flex items-center gap-2 bg-red-500/10 border border-red-500/30 text-red-400 rounded-lg px-3 py-2.5 text-sm">
          <AlertCircle size={14} className="flex-shrink-0" /> {error}
        </div>
      )}
      {success && (
        <div className="flex items-center gap-2 bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 rounded-lg px-3 py-2.5 text-sm">
          <CheckCircle2 size={14} className="flex-shrink-0" /> {success}
        </div>
      )}

      {showForm ? (
        <div className="bg-slate-800 border border-slate-700 rounded-xl p-5">
          <h3 className="text-white font-medium mb-4">Create Analyst Account</h3>
          <form onSubmit={handleCreate} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-slate-400 text-xs mb-1 block">Full name</label>
                <input
                  type="text" value={form.name} onChange={set('name')} required placeholder="Priya Singh"
                  className="w-full bg-slate-900 border border-slate-600 text-white rounded-lg px-3 py-2 text-sm placeholder-slate-600 focus:outline-none focus:border-violet-500"
                />
              </div>
              <div>
                <label className="text-slate-400 text-xs mb-1 block">Email</label>
                <input
                  type="email" value={form.email} onChange={set('email')} required placeholder="analyst@bank.com"
                  className="w-full bg-slate-900 border border-slate-600 text-white rounded-lg px-3 py-2 text-sm placeholder-slate-600 focus:outline-none focus:border-violet-500"
                />
              </div>
            </div>
            <div>
              <label className="text-slate-400 text-xs mb-1 block">Password</label>
              <div className="relative">
                <input
                  type={showPass ? 'text' : 'password'}
                  value={form.password} onChange={set('password')} required placeholder="Min. 6 characters"
                  className="w-full bg-slate-900 border border-slate-600 text-white rounded-lg px-3 py-2 pr-9 text-sm placeholder-slate-600 focus:outline-none focus:border-violet-500"
                />
                <button type="button" onClick={() => setShowPass(p => !p)} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-white">
                  {showPass ? <EyeOff size={14} /> : <Eye size={14} />}
                </button>
              </div>
            </div>
            <div className="flex gap-2 pt-1">
              <button type="submit" disabled={creating}
                className="flex items-center gap-1.5 bg-violet-600 hover:bg-violet-500 disabled:opacity-60 text-white rounded-lg px-4 py-2 text-sm font-medium transition-colors">
                {creating ? <><Loader2 size={13} className="animate-spin" /> Creating...</> : 'Create'}
              </button>
              <button type="button" onClick={() => { setShowForm(false); setError(''); }}
                className="bg-slate-700 hover:bg-slate-600 text-white rounded-lg px-4 py-2 text-sm transition-colors">
                Cancel
              </button>
            </div>
          </form>
        </div>
      ) : (
        <div className="flex items-center justify-between">
          <h3 className="text-white font-medium">
            Analysts <span className="text-slate-500 font-normal text-sm">({analysts.length})</span>
          </h3>
          <div className="flex items-center gap-2">
            <button onClick={loadAnalysts} className="p-1.5 text-slate-400 hover:text-white transition-colors">
              <RefreshCw size={14} />
            </button>
            <button
              onClick={() => { setShowForm(true); setError(''); setSuccess(''); }}
              className="flex items-center gap-1.5 bg-violet-600 hover:bg-violet-500 text-white text-sm font-medium px-3 py-1.5 rounded-lg transition-colors"
            >
              <Plus size={15} /> Add Analyst
            </button>
          </div>
        </div>
      )}

      {loading ? (
        <div className="text-center text-slate-500 text-sm py-10">Loading...</div>
      ) : analysts.length === 0 ? (
        <div className="flex flex-col items-center justify-center h-32 border border-dashed border-slate-700 rounded-xl text-slate-500">
          <Users size={24} className="mb-2 opacity-40" />
          <p className="text-sm">No analysts yet</p>
        </div>
      ) : (
        <div className="space-y-2">
          {analysts.map((a) => (
            <div key={a.id} className="bg-slate-800 border border-slate-700 rounded-xl px-4 py-3 flex items-center gap-3">
              <div className="w-8 h-8 rounded-full bg-violet-600/20 flex items-center justify-center flex-shrink-0">
                <span className="text-violet-400 text-sm font-bold">
                  {(a.name || a.email)[0].toUpperCase()}
                </span>
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-white text-sm font-medium truncate">{a.name || '—'}</p>
                <p className="text-slate-500 text-xs truncate">{a.email}</p>
              </div>
              <span className="text-xs bg-violet-600/20 text-violet-300 border border-violet-500/30 px-2 py-0.5 rounded-full">
                analyst
              </span>
              <button
                onClick={() => handleDelete(a.id, a.name || a.email)}
                disabled={deleting === a.id}
                className="p-1.5 text-slate-500 hover:text-red-400 disabled:opacity-40 transition-colors flex-shrink-0"
                title="Remove analyst"
              >
                {deleting === a.id ? <Loader2 size={14} className="animate-spin" /> : <Trash2 size={14} />}
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ─── Monitor Tab ─────────────────────────────────────── */
function MonitorTab() {
  const [transactions, setTransactions] = useState([]);
  const [stats,        setStats]        = useState(null);

  const onMessage = useCallback((txn) => {
    setTransactions((prev) => [txn, ...prev].slice(0, MAX_FEED));
  }, []);

  const { connected } = useWebSocket(onMessage);

  const loadStats  = useCallback(async () => {
    try { setStats(await api.getStats()); } catch {}
  }, []);

  const loadRecent = useCallback(async () => {
    try {
      const rows = await api.getRecentTransactions();
      setTransactions(rows.map((r) => ({
        txn_id: r.id, user_id: r.user_id, amount: r.amount, currency: r.currency,
        merchant: r.merchant, category: r.merchant_category, timestamp: r.timestamp,
        risk_score: r.risk_score ?? 0, decision: r.decision ?? 'allow',
        shap_values: r.shap_values ?? [], llm_explanation: r.llm_explanation,
        processing_time_ms: r.processing_time_ms ?? 0, features: r.features ?? {},
      })));
    } catch {}
  }, []);

  useEffect(() => {
    loadStats(); loadRecent();
    const iv = setInterval(loadStats, 30_000);
    return () => clearInterval(iv);
  }, [loadStats, loadRecent]);

  return (
    <div className="flex flex-col gap-5">
      <StatsOverview stats={stats} liveCount={transactions.length} />
      <div className="flex items-center justify-between">
        <h3 className="text-white font-semibold text-sm">
          Live Feed
          <span className="text-slate-500 font-normal ml-2">{transactions.length} transactions</span>
        </h3>
        <div className="flex items-center gap-2 text-xs">
          <span className={`w-2 h-2 rounded-full ${connected ? 'bg-emerald-400 pulse-dot' : 'bg-slate-500'}`} />
          <span className={connected ? 'text-emerald-400' : 'text-slate-500'}>
            {connected ? 'Live' : 'Connecting...'}
          </span>
        </div>
      </div>
      <div className="flex-1 min-h-0">
        <TransactionFeed transactions={transactions} onFeedbackSubmitted={loadStats} />
      </div>
    </div>
  );
}

/* ─── Admin Dashboard shell ───────────────────────────── */
const TABS = [
  { id: 'users',    label: 'Users',               icon: UserCircle2 },
  { id: 'analysts', label: 'Analyst Management',  icon: Users },
  { id: 'monitor',  label: 'Transaction Monitor', icon: Activity },
];

export default function AdminDashboard() {
  const { user, logout } = useAuth();
  const [tab, setTab]    = useState('users');

  return (
    <div className="min-h-screen bg-slate-900 flex flex-col">
      {/* Header */}
      <header className="border-b border-slate-800 px-6 py-4 flex items-center justify-between bg-slate-900/80 backdrop-blur sticky top-0 z-10">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-violet-600/20 rounded-lg">
            <Shield size={20} className="text-violet-400" />
          </div>
          <div>
            <h1 className="text-white font-bold text-lg leading-none">TrustLens</h1>
            <p className="text-slate-500 text-xs">Admin Console</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <div className="hidden sm:flex items-center gap-2">
            <div className="w-7 h-7 rounded-full bg-amber-600/30 flex items-center justify-center">
              <Shield size={13} className="text-amber-400" />
            </div>
            <div>
              <p className="text-white text-xs font-medium leading-none">{user?.name || user?.email}</p>
              <p className="text-slate-500 text-[10px]">Administrator</p>
            </div>
          </div>
          <button onClick={logout} title="Sign out" className="p-1.5 text-slate-400 hover:text-red-400 transition-colors">
            <LogOut size={16} />
          </button>
        </div>
      </header>

      {/* Tab bar */}
      <div className="border-b border-slate-800 px-6">
        <div className="flex gap-1">
          {TABS.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              className={`flex items-center gap-1.5 px-4 py-3 text-sm font-medium border-b-2 transition-colors ${
                tab === id
                  ? 'border-violet-500 text-violet-400'
                  : 'border-transparent text-slate-500 hover:text-slate-300'
              }`}
            >
              <Icon size={14} />
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Content */}
      <main className={`flex-1 p-6 ${tab === 'monitor' ? 'flex flex-col min-h-0' : ''}`}>
        {tab === 'users' && (
          <div className="max-w-2xl mx-auto w-full">
            <UsersTab />
          </div>
        )}
        {tab === 'analysts' && (
          <div className="max-w-2xl mx-auto w-full">
            <AnalystTab />
          </div>
        )}
        {tab === 'monitor' && <MonitorTab />}
      </main>
    </div>
  );
}
