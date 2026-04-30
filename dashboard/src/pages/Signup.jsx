import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Shield, Mail, Lock, User, Phone, AlertCircle, Loader2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';

function Field({ label, icon: Icon, type = 'text', value, onChange, placeholder, required = true }) {
  return (
    <div>
      <label className="block text-slate-400 text-xs mb-1.5 font-medium">{label}</label>
      <div className="relative">
        <Icon size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
        <input
          type={type}
          value={value}
          onChange={onChange}
          required={required}
          placeholder={placeholder}
          className="w-full bg-slate-900 border border-slate-600 text-white rounded-lg pl-9 pr-3 py-2.5 text-sm placeholder-slate-600 focus:outline-none focus:border-violet-500 transition-colors"
        />
      </div>
    </div>
  );
}

export default function Signup() {
  const { signup } = useAuth();
  const navigate   = useNavigate();

  const [form,    setForm]    = useState({ name: '', email: '', password: '', phone: '' });
  const [error,   setError]   = useState('');
  const [loading, setLoading] = useState(false);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (form.password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    setLoading(true);
    try {
      await signup(form.name.trim(), form.email.trim(), form.password, form.phone.trim());
      navigate('/', { replace: true });
    } catch (err) {
      const msg = err.response?.data?.error || 'Registration failed. Please try again.';
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-900 flex items-center justify-center px-4">
      <div className="w-full max-w-sm">
        {/* Logo */}
        <div className="flex flex-col items-center mb-8">
          <div className="p-3 bg-violet-600/20 rounded-2xl mb-3">
            <Shield size={28} className="text-violet-400" />
          </div>
          <h1 className="text-white text-2xl font-bold">TrustLens</h1>
          <p className="text-slate-500 text-sm mt-1">Open a new account</p>
        </div>

        <div className="bg-slate-800 border border-slate-700 rounded-2xl p-6 shadow-xl">
          {error && (
            <div className="flex items-center gap-2 bg-red-500/10 border border-red-500/30 text-red-400 rounded-lg px-3 py-2.5 mb-4 text-sm">
              <AlertCircle size={15} className="flex-shrink-0" />
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <Field
              label="Full name"
              icon={User}
              value={form.name}
              onChange={set('name')}
              placeholder="Rahul Sharma"
            />
            <Field
              label="Email address"
              icon={Mail}
              type="email"
              value={form.email}
              onChange={set('email')}
              placeholder="you@example.com"
            />
            <Field
              label="Mobile number"
              icon={Phone}
              value={form.phone}
              onChange={set('phone')}
              placeholder="+91 98765 43210"
              required={false}
            />
            <Field
              label="Password"
              icon={Lock}
              type="password"
              value={form.password}
              onChange={set('password')}
              placeholder="Min. 6 characters"
            />

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-violet-600 hover:bg-violet-500 disabled:opacity-60 disabled:cursor-not-allowed text-white font-medium rounded-lg py-2.5 text-sm transition-colors flex items-center justify-center gap-2 mt-2"
            >
              {loading
                ? <><Loader2 size={15} className="animate-spin" /> Creating account...</>
                : 'Create account'}
            </button>
          </form>
        </div>

        <p className="text-center text-slate-500 text-sm mt-5">
          Already have an account?{' '}
          <Link to="/login" className="text-violet-400 hover:text-violet-300 transition-colors font-medium">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
