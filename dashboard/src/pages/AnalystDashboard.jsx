import React, { useState, useCallback, useEffect } from 'react';
import { Shield, LogOut, RefreshCw, Activity } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useWebSocket } from '../hooks/useWebSocket.js';
import StatsOverview  from '../components/StatsOverview.jsx';
import TransactionFeed from '../components/TransactionFeed.jsx';
import { api } from '../services/api.js';

const MAX_FEED = 100;

export default function AnalystDashboard() {
  const { user, logout } = useAuth();
  const [transactions, setTransactions] = useState([]);
  const [stats,        setStats]        = useState(null);

  const onMessage = useCallback((txn) => {
    setTransactions((prev) => [txn, ...prev].slice(0, MAX_FEED));
  }, []);

  const { connected } = useWebSocket(onMessage);

  const loadStats = useCallback(async () => {
    try { setStats(await api.getStats()); }
    catch (e) { console.error('Stats failed:', e.message); }
  }, []);

  const loadRecent = useCallback(async () => {
    try {
      const rows = await api.getRecentTransactions();
      setTransactions(rows.map((r) => ({
        txn_id:             r.id,
        user_id:            r.user_id,
        amount:             r.amount,
        currency:           r.currency,
        merchant:           r.merchant,
        category:           r.merchant_category,
        timestamp:          r.timestamp,
        risk_score:         r.risk_score  ?? 0,
        decision:           r.decision    ?? 'allow',
        shap_values:        r.shap_values ?? [],
        llm_explanation:    r.llm_explanation,
        processing_time_ms: r.processing_time_ms ?? 0,
        features:           r.features    ?? {},
      })));
    } catch (e) {
      console.error('Recent txns failed:', e.message);
    }
  }, []);

  useEffect(() => {
    loadStats();
    loadRecent();
    const iv = setInterval(loadStats, 30_000);
    return () => clearInterval(iv);
  }, [loadStats, loadRecent]);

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
            <p className="text-slate-500 text-xs">Analyst Console</p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {/* Live indicator */}
          <div className="flex items-center gap-1.5 text-xs">
            <span className={`w-2 h-2 rounded-full ${connected ? 'bg-emerald-400 pulse-dot' : 'bg-slate-500'}`} />
            <span className={connected ? 'text-emerald-400' : 'text-slate-500'}>
              {connected ? 'Live' : 'Connecting...'}
            </span>
          </div>

          <button
            onClick={() => { loadStats(); loadRecent(); }}
            className="p-1.5 text-slate-400 hover:text-white transition-colors"
            title="Refresh"
          >
            <RefreshCw size={15} />
          </button>

          <div className="hidden sm:flex items-center gap-2 pl-3 border-l border-slate-700">
            <div className="w-7 h-7 rounded-full bg-violet-600/30 flex items-center justify-center">
              <Activity size={13} className="text-violet-400" />
            </div>
            <div>
              <p className="text-white text-xs font-medium leading-none">{user?.name}</p>
              <p className="text-slate-500 text-[10px]">Analyst</p>
            </div>
          </div>

          <button
            onClick={logout}
            title="Sign out"
            className="p-1.5 text-slate-400 hover:text-red-400 transition-colors"
          >
            <LogOut size={16} />
          </button>
        </div>
      </header>

      {/* Main */}
      <main className="flex-1 flex flex-col p-6 gap-6 min-h-0">
        <StatsOverview stats={stats} liveCount={transactions.length} />

        <div className="flex items-center justify-between">
          <h2 className="text-white font-semibold text-sm">
            Transaction Feed
            <span className="text-slate-500 font-normal ml-2">{transactions.length} transactions</span>
          </h2>
          <p className="text-slate-600 text-xs">
            XGBoost (&lt;10ms) → SHAP → Claude LLM (score ≥ 75)
          </p>
        </div>

        <TransactionFeed
          transactions={transactions}
          onFeedbackSubmitted={loadStats}
        />
      </main>
    </div>
  );
}
