import React from 'react';
import { ShieldAlert, ShieldCheck, Activity, AlertTriangle } from 'lucide-react';

function StatCard({ icon: Icon, label, value, sub, color }) {
  return (
    <div className="bg-slate-800 border border-slate-700 rounded-xl p-4 flex items-start gap-4">
      <div className={`p-2 rounded-lg ${color}`}>
        <Icon size={20} />
      </div>
      <div>
        <p className="text-slate-400 text-xs mb-1">{label}</p>
        <p className="text-2xl font-bold text-white">{value ?? '—'}</p>
        {sub && <p className="text-slate-500 text-xs mt-1">{sub}</p>}
      </div>
    </div>
  );
}

export default function StatsOverview({ stats, liveCount }) {
  const blocked = stats?.blocked_24h ?? 0;
  const stepup = stats?.stepup_24h ?? 0;
  const total = stats?.txns_24h ?? 0;
  const avgRisk = stats?.avg_risk_24h ? Math.round(stats.avg_risk_24h) : null;
  const fp = stats?.false_positives_total ?? 0;
  const fraud = stats?.confirmed_fraud_total ?? 0;
  const fpRate = fraud + fp > 0 ? ((fp / (fp + fraud)) * 100).toFixed(1) : '0.0';

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
      <StatCard
        icon={Activity}
        label="Transactions (24h)"
        value={total.toLocaleString()}
        sub={`${liveCount} live this session`}
        color="bg-blue-500/20 text-blue-400"
      />
      <StatCard
        icon={ShieldAlert}
        label="Blocked (24h)"
        value={blocked.toLocaleString()}
        sub={`${stepup} step-up challenges`}
        color="bg-red-500/20 text-red-400"
      />
      <StatCard
        icon={AlertTriangle}
        label="Avg Risk Score (24h)"
        value={avgRisk !== null ? `${avgRisk}/100` : '—'}
        sub="XGBoost scored"
        color="bg-amber-500/20 text-amber-400"
      />
      <StatCard
        icon={ShieldCheck}
        label="False Positive Rate"
        value={`${fpRate}%`}
        sub={`${fraud} confirmed fraud`}
        color="bg-emerald-500/20 text-emerald-400"
      />
    </div>
  );
}
