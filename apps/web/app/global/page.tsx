import Link from 'next/link';
import { COUNTRIES } from '@/lib/countries';
import { GlobalWaitlistForm } from '@/components/global-waitlist-form';

export const revalidate = 3600;

const enabled = process.env.NEXT_PUBLIC_FEATURE_GLOBAL_LANDING === 'true';

export default function GlobalPage() {
  if (!enabled) {
    return (
      <main className="mx-auto max-w-3xl px-6 py-16">
        <h1 className="text-3xl font-bold">Global access is coming soon</h1>
        <p className="mt-4 text-ink-600">BII LocalFinder is expanding carefully. Rwanda remains fully live today.</p>
        <Link className="mt-6 inline-block rounded-xl bg-[#0F3D2E] px-5 py-3 text-white" href="/register">Create an account</Link>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#FAF6EC] text-[#0F3D2E]">
      <section className="mx-auto max-w-6xl px-6 py-16 lg:py-24">
        <p className="text-sm font-semibold tracking-[0.18em] text-[#B8893B]">BII LOCALFINDER</p>
        <h1 className="mt-4 max-w-3xl text-4xl font-extrabold tracking-tight sm:text-6xl">Find Services. Connect Locally. Anywhere.</h1>
        <p className="mt-6 max-w-2xl text-lg text-[#0F3D2E]/80">Register from anywhere. Discover trusted providers nearest to you when your area goes live.</p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link href="/search" className="rounded-xl bg-[#0F3D2E] px-6 py-3 font-semibold text-white">Find a Service</Link>
          <Link href="/register?role=provider" className="rounded-xl border border-[#0F3D2E]/20 bg-white px-6 py-3 font-semibold">Join as a Provider</Link>
          <Link href="/search" className="rounded-xl px-6 py-3 font-semibold text-[#0F3D2E] underline">Explore BII LocalFinder</Link>
        </div>
      </section>

      <section className="mx-auto grid max-w-6xl gap-6 px-6 py-8 md:grid-cols-3">
        {[['1. Choose your location','Pick your country and city so we can show relevant local services.'],['2. Find nearby providers','We rank real providers by distance when they are available in live regions.'],['3. Connect with confidence','Book, message, and review using the same trusted BII LocalFinder flow.']].map(([t,d])=> (
          <div key={t} className="rounded-2xl border border-[#0F3D2E]/10 bg-white p-6 shadow-sm"><h2 className="text-xl font-bold">{t}</h2><p className="mt-3 text-[#0F3D2E]/75">{d}</p></div>
        ))}
      </section>

      <section className="mx-auto max-w-6xl px-6 py-12 grid gap-6 md:grid-cols-2">
        <div className="rounded-2xl bg-[#E3EDE6] p-8"><h2 className="text-2xl font-bold">For customers</h2><p className="mt-3">Find nearby services, compare real providers, and contact the right person faster.</p></div>
        <div className="rounded-2xl bg-white border border-[#0F3D2E]/10 p-8"><h2 className="text-2xl font-bold">For providers</h2><p className="mt-3">Create a profile, be discovered by nearby customers, and grow your local presence. No guaranteed income.</p></div>
      </section>

      <section className="mx-auto max-w-6xl px-6 py-12">
        <h2 className="text-2xl font-bold">Availability</h2>
        <p className="mt-3 text-[#0F3D2E]/75">Live now: Rwanda. Expanding carefully: other countries join as local providers go live.</p>
        <div className="mt-6 flex flex-wrap gap-2">{COUNTRIES.map(c => <span key={c.code} className={`rounded-full px-3 py-1 text-sm ${c.code==='RW'?'bg-[#0F3D2E] text-white':'bg-[#E3EDE6] text-[#0F3D2E]'}`}>{c.flag} {c.name}{c.code==='RW'?' (Live)':''}</span>)}</div>
        <div id="waitlist" className="mt-10 rounded-2xl border border-[#0F3D2E]/10 bg-white p-6"><h3 className="text-xl font-bold">Be the first in your city</h3><p className="mt-2 text-[#0F3D2E]/75">Join the waitlist and we’ll notify you when real providers are available nearby.</p><GlobalWaitlistForm /></div>
      </section>

      <section className="mx-auto max-w-6xl px-6 pb-20">
        <div className="rounded-3xl bg-[#0F3D2E] p-10 text-[#FAF6EC]">
          <h2 className="text-3xl font-bold">Your Next Connection Starts Here.</h2>
          <p className="mt-3 text-[#FAF6EC]/80">Start in Rwanda today or register from another country and be ready when your area opens.</p>
          <div className="mt-6 flex gap-3 flex-wrap">
            <Link href="/register" className="rounded-xl bg-[#B8893B] px-6 py-3 font-semibold text-[#0F3D2E]">Create account</Link>
            <Link href="/register?role=provider" className="rounded-xl border border-[#FAF6EC]/30 px-6 py-3 font-semibold">Join as provider</Link>
          </div>
        </div>
      </section>
    </main>
  );
}
