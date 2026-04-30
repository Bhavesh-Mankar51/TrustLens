import React from 'react';
import { BrainCircuit } from 'lucide-react';

export default function ExplanationCard({ explanation, riskScore }) {
  if (!explanation) {
    if (riskScore < 75) {
      return (
        <div className="bg-slate-800 border border-slate-700 rounded-xl p-5">
          <h3 className="text-slate-400 text-sm font-semibold mb-2 flex items-center gap-2">
            <BrainCircuit size={16} className="text-violet-400" />
            LLM Reasoning
          </h3>
          <p className="text-slate-500 text-sm italic">
            Score below threshold ({riskScore}/100) — LLM reasoning not triggered.
            XGBoost SHAP values alone suffice for low/medium risk decisions.
          </p>
        </div>
      );
    }
    return null;
  }

  return (
    <div className="bg-violet-950/40 border border-violet-500/30 rounded-xl p-5">
      <h3 className="text-violet-300 text-sm font-semibold mb-3 flex items-center gap-2">
        <BrainCircuit size={16} />
        GPT-4o-mini Explanation
        <span className="ml-auto text-violet-500 text-xs">~400ms</span>
      </h3>
      <p className="text-slate-200 text-sm leading-relaxed">
        "{explanation}"
      </p>
    </div>
  );
}
