import React, { useState, useEffect } from 'react';
import { X, MapPin, Smartphone, Loader2, AlertCircle } from 'lucide-react';
import { api } from '../services/api.js';

function getOrCreateDeviceId() {
  const key = 'tl_device_id';
  let id = localStorage.getItem(key);
  if (!id) {
    const raw = [
      navigator.userAgent,
      navigator.language,
      screen.width + 'x' + screen.height,
      screen.colorDepth,
      navigator.platform,
      Intl.DateTimeFormat().resolvedOptions().timeZone,
    ].join('|');
    let h = 0;
    for (let i = 0; i < raw.length; i++) {
      h = Math.imul(31, h) + raw.charCodeAt(i) | 0;
    }
    id = 'DEV-' + Math.abs(h).toString(16).toUpperCase().padStart(8, '0');
    localStorage.setItem(key, id);
  }
  return id;
}

const CATEGORIES = [
  'Groceries', 'Electronics', 'Travel', 'Dining', 'Healthcare',
  'Utilities', 'Entertainment', 'Shopping', 'Fuel', 'Education',
];

const CURRENCIES = ['INR', 'USD', 'EUR', 'GBP'];

export default function TransactionForm({ onClose, onSuccess }) {
  const [form, setForm] = useState({
    merchant: '',
    amount:   '',
    category: CATEGORIES[0],
    currency: 'INR',
  });
  const [location,  setLocation]  = useState(null);
  const [geoStatus, setGeoStatus] = useState('pending');
  const [deviceId]                = useState(getOrCreateDeviceId);
  const [loading,   setLoading]   = useState(false);
  const [error,     setError]     = useState('');

  useEffect(() => {
    if (!navigator.geolocation) { setGeoStatus('denied'); return; }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocation({ lat: pos.coords.latitude, lon: pos.coords.longitude });
        setGeoStatus('ok');
      },
      () => setGeoStatus('denied'),
      { timeout: 8000 }
    );
  }, []);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    const amount = parseFloat(form.amount);
    if (!amount || amount <= 0) { setError('Enter a valid amount.'); return; }

    setLoading(true);
    try {
      const body = {
        merchant:  form.merchant.trim(),
        amount,
        currency:  form.currency,
        category:  form.category,
        device_id: deviceId,
        timestamp: new Date().toISOString(),
      };
      if (location) body.location = location;

      await api.submitTransaction(body);
      onClose();                              // close silently — no dialog
      setTimeout(() => onSuccess?.(), 2000); // refresh list after processor scores
    } catch (err) {
      let msg = 'Transaction failed. Please try again.';
      if (err.response?.data?.error)   msg = err.response.data.error;
      if (err.response?.data?.details) msg = JSON.stringify(err.response.data.details);
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 px-4">
      <div className="bg-slate-800 border border-slate-700 rounded-2xl w-full max-w-md shadow-2xl">

        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-700">
          <h2 className="text-white font-semibold">New Transaction</h2>
          <button onClick={onClose} className="text-slate-400 hover:text-white transition-colors">
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="flex items-start gap-2 bg-red-500/10 border border-red-500/30 text-red-400 rounded-lg px-3 py-2.5 text-sm">
              <AlertCircle size={14} className="flex-shrink-0 mt-0.5" />
              {error}
            </div>
          )}

          {/* Merchant */}
          <div>
            <label className="block text-slate-400 text-xs mb-1.5 font-medium">Merchant / Payee</label>
            <input
              type="text"
              value={form.merchant}
              onChange={set('merchant')}
              required
              placeholder="e.g. Amazon, Swiggy, Zepto"
              maxLength={200}
              className="w-full bg-slate-900 border border-slate-600 text-white rounded-lg px-3 py-2.5 text-sm placeholder-slate-600 focus:outline-none focus:border-violet-500 transition-colors"
            />
          </div>

          {/* Amount + Currency */}
          <div className="flex gap-3">
            <div className="flex-1">
              <label className="block text-slate-400 text-xs mb-1.5 font-medium">Amount</label>
              <input
                type="number"
                value={form.amount}
                onChange={set('amount')}
                required
                min="1"
                step="0.01"
                placeholder="0.00"
                className="w-full bg-slate-900 border border-slate-600 text-white rounded-lg px-3 py-2.5 text-sm placeholder-slate-600 focus:outline-none focus:border-violet-500 transition-colors"
              />
            </div>
            <div className="w-24">
              <label className="block text-slate-400 text-xs mb-1.5 font-medium">Currency</label>
              <select
                value={form.currency}
                onChange={set('currency')}
                className="w-full bg-slate-900 border border-slate-600 text-white rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:border-violet-500 transition-colors"
              >
                {CURRENCIES.map((c) => <option key={c}>{c}</option>)}
              </select>
            </div>
          </div>

          {/* Category */}
          <div>
            <label className="block text-slate-400 text-xs mb-1.5 font-medium">Category</label>
            <select
              value={form.category}
              onChange={set('category')}
              className="w-full bg-slate-900 border border-slate-600 text-white rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:border-violet-500 transition-colors"
            >
              {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
            </select>
          </div>

          {/* Auto-captured metadata */}
          <div className="bg-slate-900/60 border border-slate-700 rounded-xl p-3 space-y-2">
            <p className="text-slate-500 text-xs font-medium uppercase tracking-wide">Auto-captured</p>
            <div className="flex items-center gap-2 text-xs text-slate-400">
              <Smartphone size={13} className="text-violet-400 flex-shrink-0" />
              <span className="truncate font-mono">{deviceId}</span>
            </div>
            <div className="flex items-center gap-2 text-xs text-slate-400">
              <MapPin size={13} className={geoStatus === 'ok' ? 'text-emerald-400' : 'text-slate-600'} />
              {geoStatus === 'ok' && location
                ? `${location.lat.toFixed(4)}, ${location.lon.toFixed(4)}`
                : geoStatus === 'pending'
                ? <span className="text-slate-600">Requesting location...</span>
                : <span className="text-slate-600">Location unavailable</span>}
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-violet-600 hover:bg-violet-500 disabled:opacity-60 text-white font-medium rounded-lg py-2.5 text-sm transition-colors flex items-center justify-center gap-2"
          >
            {loading
              ? <><Loader2 size={15} className="animate-spin" /> Submitting...</>
              : 'Submit Transaction'}
          </button>
        </form>
      </div>
    </div>
  );
}
