import { ArrowRight, CheckCircle2, ShieldCheck, Stethoscope } from 'lucide-react';

export default function PortalLandingScreen({ onNavigate }) {
  return (
    <section className="mx-auto min-h-svh w-full max-w-7xl px-4 py-5 sm:px-8 sm:py-6 lg:px-12 lg:py-8">
      <header className="flex items-center justify-between">
        <a href="/" aria-label="Aapka Clinic home" className="inline-flex items-center">
          <img src="/logo.png" alt="Aapka Clinic" className="h-10 w-auto max-w-full object-contain sm:h-12" />
        </a>
      </header>

      <div className="mt-6 grid items-stretch gap-4 sm:mt-10 sm:gap-6 lg:mt-16 lg:grid-cols-[1.05fr_0.95fr] lg:gap-10">
        <div className="flex min-w-0 flex-col justify-center rounded-2xl sm:rounded-[2rem] border border-slate-200 bg-white p-5 shadow-xl shadow-slate-200/60 sm:p-10">
          <div className="flex h-10 w-10 sm:h-12 sm:w-12 items-center justify-center rounded-2xl bg-blue-50 text-blue-700"><ShieldCheck className="h-6 w-6" /></div>
          <p className="mt-4 text-xs sm:mt-7 font-bold uppercase tracking-[0.18em] text-blue-700">Welcome back</p>
          <h2 className="mt-2 text-2xl sm:mt-3 sm:text-3xl font-semibold tracking-tight text-slate-950">Clinic workspace</h2>
          <p className="mt-2 max-w-md sm:mt-3 text-sm leading-6 text-slate-600">Sign in to access your clinic dashboard. Your role determines the tools and clinic data you can manage.</p>
          <div className="hidden sm:mt-7 sm:block sm:space-y-3 rounded-2xl bg-slate-50 p-4 text-sm text-slate-600"><p className="font-semibold text-slate-800">Built for your whole team</p><p>Reception, doctors, and clinic admins each get the right workspace.</p></div>
          <button type="button" onClick={() => onNavigate(12)} className="mt-5 inline-flex sm:mt-8 min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-blue-700 px-5 py-3 text-sm font-bold text-white shadow-lg shadow-blue-700/20 transition hover:bg-blue-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700">Sign in to workspace<ArrowRight className="h-4 w-4" /></button>
          <div className="mt-3 flex items-center justify-center gap-2 text-xs sm:mt-4 sm:text-sm font-semibold text-slate-500">
            <ShieldCheck className="h-4 w-4 text-emerald-600" />
            Secure clinic workspace
          </div>
          <div className="mt-3 text-center">
            <button type="button" onClick={() => onNavigate(14)} className="text-xs font-medium text-slate-500 underline underline-offset-2 hover:text-slate-800">
              Privacy Policy &amp; Terms (DPDP Act 2023)
            </button>
          </div>
        </div>

        <div style={{ backgroundColor: '#0f172a', color: '#ffffff' }} className="flex min-w-0 flex-col justify-center rounded-2xl p-5 sm:rounded-[2rem] lg:order-first shadow-xl shadow-slate-900/10 sm:p-10 lg:p-14">
          <div className="mb-4 flex h-10 w-10 sm:mb-8 sm:h-14 sm:w-14 items-center justify-center rounded-2xl bg-emerald-400/15 text-emerald-300"><Stethoscope className="h-5 w-5 sm:h-7 sm:w-7" /></div>
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-emerald-300">Clinic operations</p>
          <h1 className="mt-3 max-w-xl text-2xl sm:mt-4 font-semibold leading-[1.08] tracking-tight sm:text-5xl">Run every clinic day with clarity.</h1>
          <p style={{ color: '#cbd5e1' }} className="mt-3 max-w-lg text-sm leading-6 sm:mt-5 sm:text-base sm:leading-7">Keep queues moving, coordinate your team, and give every patient a smoother visit from one secure workspace.</p>
          <div style={{ color: '#e2e8f0' }} className="mt-5 grid grid-cols-2 gap-x-3 gap-y-3 text-xs sm:mt-9 sm:text-sm">
            {['Live queue control', 'Patient records', 'Doctor workspace', 'Daily reporting'].map((item) => <div key={item} className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-300" />{item}</div>)}
          </div>
        </div>
      </div>
    </section>
  );
}
