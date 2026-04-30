import React from 'react';

function getRiskLevel(score) {
  if (score >= 76) return { label: 'HIGH RISK', color: 'text-red-400', bg: 'bg-red-500', border: 'border-red-500/30' };
  if (score >= 40) return { label: 'MEDIUM RISK', color: 'text-amber-400', bg: 'bg-amber-500', border: 'border-amber-500/30' };
  return { label: 'LOW RISK', color: 'text-emerald-400', bg: 'bg-emerald-500', border: 'border-emerald-500/30' };
}

function getDecisionBadge(decision) {
  if (decision === 'block') return 'bg-red-500/20 text-red-300 border border-red-500/40';
  if (decision === 'step_up') return 'bg-amber-500/20 text-amber-300 border border-amber-500/40';
  return 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40';
}

export default function RiskScoreCard({ txn }) {
  if (!txn) return null;
  const { label, color, bg, border } = getRiskLevel(txn.risk_score);

  return (
    <div className={`bg-slate-800 border ${border} rounded-xl p-5`}>
      <div className="flex items-start justify-between mb-4">
        <div>
          <p className="text-slate-400 text-xs mb-1">{txn.txn_id}</p>
          <p className="text-white font-semibold">{txn.merchant}</p>
          <p className="text-slate-400 text-sm">
            ₹{Number(txn.amount).toLocaleString('en-IN')} · {txn.user_id}
          </p>
        </div>
        <span className={`text-xs px-2 py-1 rounded-full font-medium ${getDecisionBadge(txn.decision)}`}>
          {txn.decision?.toUpperCase().replace('_', '-')}
        </span>
      </div>

      {/* Score bar */}
      <div className="mb-4">
        <div className="flex justify-between items-center mb-1">
          <span className={`text-xs font-semibold ${color}`}>{label}</span>
          <span className={`text-2xl font-bold ${color}`}>{txn.risk_score}<span className="text-sm text-slate-500">/100</span></span>
        </div>
        <div className="h-2 bg-slate-700 rounded-full overflow-hidden">
          <div
            className={`h-2 rounded-full transition-all duration-700 ${bg}`}
            style={{ width: `${txn.risk_score}%` }}
          />
        </div>
        <div className="flex justify-between text-xs text-slate-600 mt-1">
          <span>Allow</span><span>Step-up</span><span>Block</span>
        </div>
      </div>

      {/* Feature chips */}
      <div className="flex flex-wrap gap-2 text-xs">
        {txn.features?.velocity_1h > 3 && (
          <span className="bg-red-500/20 text-red-300 px-2 py-0.5 rounded-full">
            {txn.features.velocity_1h} txns/hr
          </span>
        )}
        {txn.features?.geo_distance_km > 500 && (
          <span className="bg-red-500/20 text-red-300 px-2 py-0.5 rounded-full">
            {txn.features.geo_distance_km.toLocaleString()} km jump
          </span>
        )}
        {txn.features?.amount_deviation_pct > 200 && (
          <span className="bg-amber-500/20 text-amber-300 px-2 py-0.5 rounded-full">
            +{Math.round(txn.features.amount_deviation_pct)}% amount spike
          </span>
        )}
        {txn.features?.is_new_device === 1 && (
          <span className="bg-amber-500/20 text-amber-300 px-2 py-0.5 rounded-full">
            New device
          </span>
        )}
        {txn.features?.is_new_merchant_category === 1 && (
          <span className="bg-slate-600/60 text-slate-300 px-2 py-0.5 rounded-full">
            New category
          </span>
        )}
        <span className="bg-slate-600/40 text-slate-400 px-2 py-0.5 rounded-full">
          {txn.processing_time_ms}ms total
        </span>
      </div>
    </div>
  );
}
