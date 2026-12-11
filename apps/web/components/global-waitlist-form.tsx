'use client';
import { useState } from 'react';
import { growthApi } from '@/lib/api';
import { COUNTRIES, DEFAULT_COUNTRY } from '@/lib/countries';

export function GlobalWaitlistForm() {
  const [form, setForm] = useState({ email:'', countryCode: DEFAULT_COUNTRY, city:'', role:'customer' as 'customer'|'provider' });
  const [msg, setMsg] = useState<string|null>(null);
  const [loading, setLoading] = useState(false);
  return (
    <form className="mt-6 grid gap-3 sm:grid-cols-2" onSubmit={async (e)=>{ e.preventDefault(); setLoading(true); setMsg(null);
      try { await growthApi.joinWaitlist(form); setMsg('Thanks — we will notify you when providers go live near you.'); setForm({ ...form, city:'' }); }
      catch { setMsg('Could not save right now. Please try again.'); } finally { setLoading(false); }
    }}>
      <input required type="email" placeholder="Email address" className="auth-input" value={form.email} onChange={e=>setForm({...form,email:e.target.value})} />
      <select className="auth-input" value={form.countryCode} onChange={e=>setForm({...form,countryCode:e.target.value})}>
        {COUNTRIES.map(c=><option key={c.code} value={c.code}>{c.flag} {c.name}</option>)}
      </select>
      <input required placeholder="City" className="auth-input" value={form.city} onChange={e=>setForm({...form,city:e.target.value})} />
      <select className="auth-input" value={form.role} onChange={e=>setForm({...form,role:e.target.value as any})}>
        <option value="customer">I need services</option>
        <option value="provider">I am a provider</option>
      </select>
      <button disabled={loading} className="rounded-xl bg-[#0F3D2E] px-6 py-3 font-semibold text-white sm:col-span-2 disabled:opacity-60">{loading?'Saving...':'Notify me when my area opens'}</button>
      {msg && <p className="sm:col-span-2 text-sm text-[#0F3D2E]/80">{msg}</p>}
    </form>
  );
}
