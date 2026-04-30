import React, { useState, useEffect, useCallback } from 'react';
import { Shield, LogOut, Plus, Clock, TrendingUp, Wallet, RefreshCw } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { api } from '../services/api.js';
import TransactionForm from '../components/TransactionForm.jsx';

function DecisionBadge({ decision }) {
  const styles = {
    block:   'bg-red-500/20 text-red-300 border-red-500/40',
    step_up: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
    allow:   'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
  };
  const labels = { block: 'BLOCKED', step_up: 'STEP-UP', allow: 'ALLOWED' };
  return (
    <span className={`text-xs px-2 py-0.5 rounded-full border font-medium ${styles[decision] || styles.allow}`}>
      {labels[decision] || decision?.toUpperCase()}
    </span>
  );
}


export default function UserDashboard() {
  const { user, logout } = useAuth();
  const [transactions, setTransactions] = useState([]);
  const [loading,      setLoading]      = useState(true);
  const [showForm,     setShowForm]     = useState(false);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      const rows = await api.getMyTransactions();
      setTransactions(rows);
    } catch (e) {
      console.error('Failed to load transactions:', e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const totalSpent   = transactions.filter(t => t.decision === 'allow').reduce((s, t) => s + Number(t.amount), 0);
  const blocked      = transactions.filter(t => t.decision === 'block').length;

  return (
    <div className="min-h-screen bg-slate-900 flex flex-col">
      <header className="border-b border-slate-800 px-6 py-4 flex items-center justify-between bg-slate-900/80 backdrop-blur sticky top-0 z-10">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-violet-600/20 rounded-lg">
            <Shield size={20} className="text-violet-400" />
          </div>
          <div>
            <h1 className="text-white font-bold text-lg leading-none">TrustLens</h1>
            <p className="text-slate-500 text-xs">Secure Banking</p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="text-right hidden sm:block">
            <p className="text-white text-sm font-medium">{user?.name}</p>
            <p className="text-slate-500 text-xs">{user?.email}</p>
          </div>
          <button
            onClick={logout}
            title="Sign out"
            className="p-2 text-slate-400 hover:text-red-400 transition-colors"
          >
            <LogOut size={18} />
          </button>
        </div>
      </header>

      <main className="flex-1 p-6 max-w-3xl mx-auto w-full space-y-6">
        <div className="grid grid-cols-3 gap-4">
          <div className="bg-slate-800 border border-slate-700 rounded-xl p-4">
            <div className="flex items-center gap-2 mb-2">
              <Wallet size={15} className="text-violet-400" />
              <span className="text-slate-400 text-xs font-medium">Total Spent</span>
            </div>
            <p className="text-white text-xl font-bold">
              ₹{totalSpent.toLocaleString('en-IN', { maximumFractionDigits: 0 })}
            </p>
            <p className="text-slate-500 text-xs mt-0.5">approved txns</p>
          </div>

          <div className="bg-slate-800 border border-slate-700 rounded-xl p-4">
            <div className="flex items-center gap-2 mb-2">
              <TrendingUp size={15} className="text-emerald-400" />
              <span className="text-slate-400 text-xs font-medium">Transactions</span>
            </div>
            <p className="text-white text-xl font-bold">{transactions.length}</p>
            <p className="text-slate-500 text-xs mt-0.5">total submitted</p>
          </div>

          <div className="bg-slate-800 border border-slate-700 rounded-xl p-4">
            <div className="flex items-center gap-2 mb-2">
              <Shield size={15} className="text-red-400" />
              <span className="text-slate-400 text-xs font-medium">Blocked</span>
            </div>
            <p className="text-white text-xl font-bold">{blocked}</p>
            <p className="text-slate-500 text-xs mt-0.5">flagged transactions</p>
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-white font-semibold">Your Transactions</h2>
            <div className="flex items-center gap-2">
              <button
                onClick={load}
                className="p-1.5 text-slate-400 hover:text-white transition-colors"
                title="Refresh"
              >
                <RefreshCw size={14} />
              </button>
              <button
                onClick={() => setShowForm(true)}
                className="flex items-center gap-1.5 bg-violet-600 hover:bg-violet-500 text-white text-sm font-medium px-3 py-1.5 rounded-lg transition-colors"
              >
                <Plus size={15} />
                New Transaction
              </button>
            </div>
          </div>

          {loading ? (
            <div className="flex items-center justify-center h-40 text-slate-500 text-sm">
              Loading transactions...
            </div>
          ) : transactions.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-48 text-slate-500 border border-dashed border-slate-700 rounded-2xl">
              <div className="text-3xl mb-3">💳</div>
              <p className="text-sm">No transactions yet</p>
              <p className="text-xs mt-1 text-slate-600">Submit your first transaction above</p>
            </div>
          ) : (
            <div className="space-y-3">
              {transactions.map((txn) => (
                <div key={txn.id} className="bg-slate-800 border border-slate-700 rounded-xl p-4">
                  <div className="flex items-start justify-between gap-3 mb-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-white text-sm font-medium truncate">{txn.merchant}</span>
                        <DecisionBadge decision={txn.decision} />
                      </div>
                      <p className="text-slate-500 text-xs mt-0.5">{txn.merchant_category}</p>
                    </div>
                    <div className="text-right flex-shrink-0">
                      <p className="text-white font-semibold">
                        {txn.currency} {Number(txn.amount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 mt-2 text-slate-500 text-xs">
                    <Clock size={11} />
                    {new Date(txn.timestamp).toLocaleString('en-IN', {
                      day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit',
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </main>

      {showForm && (
        <TransactionForm
          onClose={() => setShowForm(false)}
          onSuccess={load}
        />
      )}
    </div>
  );
}
