import React, { useState } from 'react';
import { X, ThumbsUp, ThumbsDown } from 'lucide-react';
import { api } from '../services/api.js';

export default function FeedbackModal({ txn, onClose, onSubmitted }) {
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const submit = async (label) => {
    setLoading(true);
    setError(null);
    try {
      await api.submitFeedback({
        transaction_id: txn.txn_id,
        label,
        notes: notes.trim() || undefined,
      });
      onSubmitted(txn.txn_id, label);
      onClose();
    } catch (err) {
      setError('Failed to submit feedback. Please try again.');
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4">
      <div className="bg-slate-800 border border-slate-600 rounded-2xl w-full max-w-md p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-white font-semibold">Analyst Verdict</h2>
          <button onClick={onClose} className="text-slate-400 hover:text-white transition-colors">
            <X size={20} />
          </button>
        </div>

        <div className="bg-slate-900 rounded-lg p-3 mb-4 text-sm">
          <p className="text-slate-400">Transaction: <span className="text-white font-mono">{txn.txn_id}</span></p>
          <p className="text-slate-400">Amount: <span className="text-white">₹{Number(txn.amount).toLocaleString('en-IN')}</span></p>
          <p className="text-slate-400">Risk Score: <span className={txn.risk_score >= 76 ? 'text-red-400' : 'text-amber-400'}>{txn.risk_score}/100</span></p>
        </div>

        <textarea
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Optional notes for retraining context..."
          className="w-full bg-slate-900 border border-slate-600 rounded-lg p-3 text-sm text-slate-200 placeholder-slate-500 resize-none mb-4 focus:outline-none focus:border-violet-500"
          rows={3}
          maxLength={500}
        />

        {error && <p className="text-red-400 text-xs mb-3">{error}</p>}

        <div className="flex gap-3">
          <button
            onClick={() => submit(1)}
            disabled={loading}
            className="flex-1 flex items-center justify-center gap-2 bg-red-500/20 hover:bg-red-500/30 border border-red-500/40 text-red-300 rounded-lg py-2.5 text-sm font-medium transition-colors disabled:opacity-50"
          >
            <ThumbsDown size={15} />
            Confirmed Fraud
          </button>
          <button
            onClick={() => submit(0)}
            disabled={loading}
            className="flex-1 flex items-center justify-center gap-2 bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/40 text-emerald-300 rounded-lg py-2.5 text-sm font-medium transition-colors disabled:opacity-50"
          >
            <ThumbsUp size={15} />
            False Positive
          </button>
        </div>
        <p className="text-slate-500 text-xs text-center mt-3">
          Your verdict feeds the nightly retraining loop
        </p>
      </div>
    </div>
  );
}
