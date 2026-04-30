import React, { useState } from 'react';
import { Clock, MapPin, Smartphone } from 'lucide-react';
import FeedbackModal from './FeedbackModal.jsx';
import RiskScoreCard from './RiskScoreCard.jsx';
import SHAPChart from './SHAPChart.jsx';
import ExplanationCard from './ExplanationCard.jsx';

function DecisionBadge({ decision }) {
  const styles = {
    block: 'bg-red-500/20 text-red-300 border-red-500/40',
    step_up: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
    allow: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
  };
  const labels = { block: 'BLOCKED', step_up: 'STEP-UP', allow: 'ALLOWED' };
  return (
    <span className={`text-xs px-2 py-0.5 rounded-full border font-medium ${styles[decision] || styles.allow}`}>
      {labels[decision] || decision?.toUpperCase()}
    </span>
  );
}

function RiskDot({ score }) {
  if (score >= 76) return <span className="w-2.5 h-2.5 rounded-full bg-red-500 flex-shrink-0" />;
  if (score >= 40) return <span className="w-2.5 h-2.5 rounded-full bg-amber-400 flex-shrink-0" />;
  return <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 flex-shrink-0" />;
}

export default function TransactionFeed({ transactions, onFeedbackSubmitted }) {
  const [selectedTxn, setSelectedTxn] = useState(null);
  const [feedbackTxn, setFeedbackTxn] = useState(null);
  const [reviewedMap, setReviewedMap] = useState({});

  const handleFeedbackSubmitted = (txnId, label) => {
    setReviewedMap((prev) => ({ ...prev, [txnId]: label }));
    onFeedbackSubmitted?.();
  };

  if (!transactions.length) {
    return (
      <div className="flex-1 flex items-center justify-center text-slate-500">
        <div className="text-center">
          <div className="text-4xl mb-3">📡</div>
          <p className="text-sm">Waiting for transactions...</p>
          <p className="text-xs mt-1 text-slate-600">Transactions submitted by users will appear here in real-time</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col lg:flex-row gap-4 flex-1 min-h-0">
      {/* Transaction list */}
      <div className="lg:w-1/2 overflow-y-auto space-y-2 pr-1">
        {transactions.map((txn) => (
          <div
            key={txn.txn_id}
            onClick={() => setSelectedTxn(txn)}
            className={`bg-slate-800 border rounded-xl p-4 cursor-pointer transition-all hover:border-violet-500/50 ${
              selectedTxn?.txn_id === txn.txn_id ? 'border-violet-500' : 'border-slate-700'
            }`}
          >
            <div className="flex items-center gap-3 mb-2">
              <RiskDot score={txn.risk_score} />
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-white text-sm font-medium truncate">{txn.merchant}</span>
                  <DecisionBadge decision={txn.decision} />
                  {reviewedMap[txn.txn_id] !== undefined && (
                    <span className="text-xs text-violet-400">
                      {reviewedMap[txn.txn_id] === 1 ? '✓ fraud' : '✓ FP'}
                    </span>
                  )}
                </div>
                <p className="text-slate-400 text-xs">
                  {txn.user_id} · ₹{Number(txn.amount).toLocaleString('en-IN')} · {txn.category}
                </p>
              </div>
              <div className="text-right flex-shrink-0">
                <p className={`text-lg font-bold ${txn.risk_score >= 76 ? 'text-red-400' : txn.risk_score >= 40 ? 'text-amber-400' : 'text-emerald-400'}`}>
                  {txn.risk_score}
                </p>
                <p className="text-slate-500 text-xs">{txn.processing_time_ms}ms</p>
              </div>
            </div>

            <div className="flex items-center gap-3 text-xs text-slate-500">
              <span className="flex items-center gap-1">
                <Clock size={11} />
                {new Date(txn.timestamp).toLocaleTimeString()}
              </span>
              {txn.features?.geo_distance_km > 0 && (
                <span className="flex items-center gap-1">
                  <MapPin size={11} />
                  {txn.features.geo_distance_km.toLocaleString()} km
                </span>
              )}
              {txn.features?.is_new_device === 1 && (
                <span className="flex items-center gap-1 text-amber-500">
                  <Smartphone size={11} />
                  New device
                </span>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Detail panel */}
      <div className="lg:w-1/2 space-y-4 overflow-y-auto">
        {selectedTxn ? (
          <>
            <RiskScoreCard txn={selectedTxn} />
            <SHAPChart shapValues={selectedTxn.shap_values} />
            <ExplanationCard explanation={selectedTxn.llm_explanation} riskScore={selectedTxn.risk_score} />

            {(selectedTxn.decision === 'block' || selectedTxn.decision === 'step_up') &&
              reviewedMap[selectedTxn.txn_id] === undefined && (
                <button
                  onClick={() => setFeedbackTxn(selectedTxn)}
                  className="w-full bg-violet-600 hover:bg-violet-500 text-white rounded-xl py-3 text-sm font-medium transition-colors"
                >
                  Submit Analyst Verdict
                </button>
              )}
          </>
        ) : (
          <div className="flex items-center justify-center h-48 text-slate-600">
            <p className="text-sm">Select a transaction to inspect</p>
          </div>
        )}
      </div>

      {feedbackTxn && (
        <FeedbackModal
          txn={feedbackTxn}
          onClose={() => setFeedbackTxn(null)}
          onSubmitted={handleFeedbackSubmitted}
        />
      )}
    </div>
  );
}
