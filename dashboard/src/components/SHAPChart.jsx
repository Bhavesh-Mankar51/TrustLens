import React from 'react';
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell,
} from 'recharts';

const FEATURE_LABELS = {
  geo_distance_km: 'Geo distance',
  amount_deviation_pct: 'Amount spike',
  velocity_1h: 'Velocity (1h)',
  is_new_device: 'New device',
  is_new_merchant_category: 'New category',
  hour_of_day: 'Time of day',
  amount_log: 'Amount (log)',
  day_of_week: 'Day of week',
};

const CustomTooltip = ({ active, payload }) => {
  if (!active || !payload?.length) return null;
  const d = payload[0].payload;
  return (
    <div className="bg-slate-900 border border-slate-600 rounded-lg p-3 text-xs">
      <p className="text-white font-medium mb-1">{FEATURE_LABELS[d.feature] || d.feature}</p>
      <p className="text-slate-300">SHAP: <span className="text-red-400 font-mono">{d.shap_value.toFixed(3)}</span></p>
      <p className="text-slate-300">Contribution: <span className="text-amber-400">{d.contribution_pct}%</span></p>
    </div>
  );
};

export default function SHAPChart({ shapValues }) {
  if (!shapValues?.length) return null;

  const data = shapValues
    .filter((s) => Math.abs(s.shap_value) > 0)
    .slice(0, 6)
    .map((s) => ({
      ...s,
      label: FEATURE_LABELS[s.feature] || s.feature,
      displayValue: Math.abs(s.shap_value),
    }))
    .sort((a, b) => b.displayValue - a.displayValue);

  return (
    <div className="bg-slate-800 border border-slate-700 rounded-xl p-5">
      <h3 className="text-slate-300 text-sm font-semibold mb-4 flex items-center gap-2">
        <span className="w-2 h-2 bg-violet-400 rounded-full"></span>
        SHAP Feature Contributions
      </h3>
      <ResponsiveContainer width="100%" height={200}>
        <BarChart data={data} layout="vertical" margin={{ left: 8, right: 16, top: 0, bottom: 0 }}>
          <XAxis type="number" hide />
          <YAxis
            type="category"
            dataKey="label"
            width={110}
            tick={{ fill: '#94a3b8', fontSize: 11 }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip content={<CustomTooltip />} cursor={{ fill: 'rgba(255,255,255,0.04)' }} />
          <Bar dataKey="displayValue" radius={[0, 4, 4, 0]} maxBarSize={18}>
            {data.map((entry, i) => (
              <Cell
                key={i}
                fill={entry.shap_value > 0.3 ? '#ef4444' : entry.shap_value > 0.1 ? '#f59e0b' : '#6366f1'}
              />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
