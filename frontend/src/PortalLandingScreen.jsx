import { ArrowRight, CheckCircle2, ShieldCheck, Stethoscope } from 'lucide-react';

export default function PortalLandingScreen({ onNavigate }) {
  return (
    <section className="mx-auto min-h-screen w-full max-w-7xl px-5 py-6 sm:px-8 lg:px-12 lg:py-8">
      <header className="flex items-center justify-between">
        <a href="/" aria-label="Aapka Clinic home" className="inline-flex items-center">
          <img src="/logo.png" alt="Aapka Clinic" className="h-12 w-auto object-contain" />
        </a>
      </header>

      <div className="mt-12 grid items-stretch gap-6 lg:mt-16 lg:grid-cols-[1.05fr_0.95fr] lg:gap-10">
        <div style={{ backgroundColor: '#0f172a', color: '#ffffff' }} className="flex flex-col justify-center rounded-[2rem] p-7 shadow-xl shadow-slate-900/10 sm:p-10 lg:p-14">
          <div className="mb-8 flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-400/15 text-emerald-300"><Stethoscope className="h-7 w-7" /></div>
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-emerald-300">Clinic operations</p>
          <h1 className="mt-4 max-w-xl text-4xl font-semibold leading-[1.08] tracking-tight sm:text-5xl">Run every clinic day with clarity.</h1>
          <p style={{ color: '#cbd5e1' }} className="mt-5 max-w-lg text-base leading-7">Keep queues moving, coordinate your team, and give every patient a smoother visit from one secure workspace.</p>
          <div style={{ color: '#e2e8f0' }} className="mt-9 grid gap-3 text-sm sm:grid-cols-2">
            {['Live queue control', 'Patient records', 'Doctor workspace', 'Daily reporting'].map((item) => <div key={item} className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-emerald-300" />{item}</div>)}
          </div>
        </div>

        <div className="flex flex-col justify-center rounded-[2rem] border border-slate-200 bg-white p-7 shadow-xl shadow-slate-200/60 sm:p-10">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-blue-700"><ShieldCheck className="h-6 w-6" /></div>
          <p className="mt-7 text-xs font-bold uppercase tracking-[0.18em] text-blue-700">Welcome back</p>
          <h2 className="mt-3 text-3xl font-semibold tracking-tight text-slate-950">Clinic workspace</h2>
          <p className="mt-3 max-w-md text-sm leading-6 text-slate-600">Sign in to access your clinic dashboard. Your role determines the tools and clinic data you can manage.</p>
          <div className="mt-7 space-y-3 rounded-2xl bg-slate-50 p-4 text-sm text-slate-600"><p className="font-semibold text-slate-800">Built for your whole team</p><p>Reception, doctors, and clinic admins each get the right workspace.</p></div>
          <button type="button" onClick={() => onNavigate(12)} className="mt-8 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-blue-700 px-5 py-3 text-sm font-bold text-white shadow-lg shadow-blue-700/20 transition hover:bg-blue-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700">Sign in to workspace<ArrowRight className="h-4 w-4" /></button>
          <div className="mt-4 flex items-center justify-center gap-2 text-sm font-semibold text-slate-500">
            <ShieldCheck className="h-4 w-4 text-emerald-600" />
            Secure clinic workspace
          </div>
        </div>
      </div>
    </section>
  );
}
