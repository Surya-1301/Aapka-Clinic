import { ArrowRight, HeartPulse, MonitorPlay, Stethoscope } from 'lucide-react';

export default function PortalLandingScreen({ onNavigate }) {
  return (
    <section className="mx-auto flex min-h-screen w-full max-w-6xl flex-col px-4 py-6 sm:min-h-0 sm:px-0 sm:py-0">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-800 text-white shadow-sm">
            <Stethoscope className="h-5 w-5" />
          </div>
          <div>
            <p className="text-base font-bold tracking-tight text-slate-900">Aapka Clinic</p>
            <p className="text-xs text-slate-500">Care and clinic services</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => onNavigate(9)}
          className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-900 shadow-sm transition-colors hover:bg-slate-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 sm:px-4"
        >
          <MonitorPlay className="h-4 w-4 text-slate-500" />
          <span>TV display</span>
        </button>
      </header>

      <div className="mt-12 max-w-3xl">
        <h1 className="max-w-3xl text-4xl font-semibold leading-tight tracking-tight text-slate-900 sm:text-5xl lg:text-6xl">
          Your clinic visit, made simpler.
        </h1>
        <p className="mt-4 max-w-2xl text-base leading-7 text-slate-600 sm:text-lg">
          Book a token and follow the live queue, or sign in to manage your clinic workspace.
        </p>
      </div>

      <div className="mt-8 grid flex-1 items-stretch gap-5 pb-8 md:grid-cols-2">
        <article className="flex min-h-64 flex-col rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-800">
              <HeartPulse className="h-5 w-5" />
            </div>
            <p className="text-sm font-semibold text-emerald-800">Patient portal</p>
          </div>
          <h2 className="mt-7 text-2xl font-semibold tracking-tight text-slate-900">
            I’m a patient
          </h2>
          <p className="mt-2 max-w-md text-sm leading-6 text-slate-600">
            Book a token, check your confirmation, and follow your place in the live queue.
          </p>
          <div className="mt-5 flex flex-wrap gap-2 text-xs font-medium text-slate-600">
            <span className="rounded-full bg-emerald-50 px-3 py-1.5">Online token booking</span>
            <span className="rounded-full bg-emerald-50 px-3 py-1.5">Live queue updates</span>
          </div>
          <button
            type="button"
            onClick={() => onNavigate(1)}
            className="mt-auto inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-emerald-800 px-5 py-3 text-sm font-bold text-white transition-colors hover:bg-emerald-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
          >
            Continue as patient
            <ArrowRight className="h-4 w-4" />
          </button>
        </article>

        <article className="flex min-h-64 flex-col rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-blue-700">
              <Stethoscope className="h-5 w-5" />
            </div>
            <p className="text-sm font-semibold text-blue-700">Clinic workspace</p>
          </div>
          <h2 className="mt-7 text-2xl font-semibold tracking-tight text-slate-900">
            Clinic team
          </h2>
          <p className="mt-2 max-w-md text-sm leading-6 text-slate-600">
            Reception, doctors, and clinic admins can sign in to manage daily work.
          </p>
          <div className="mt-5 flex flex-wrap gap-2 text-xs font-medium text-slate-600">
            <span className="rounded-full bg-blue-50 px-3 py-1.5">Queue management</span>
            <span className="rounded-full bg-blue-50 px-3 py-1.5">Patient records</span>
          </div>
          <button
            type="button"
            onClick={() => onNavigate(12)}
            className="mt-auto inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-blue-700 px-5 py-3 text-sm font-bold text-white transition-colors hover:bg-blue-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
          >
            Staff sign in
            <ArrowRight className="h-4 w-4" />
          </button>
        </article>
      </div>
    </section>
  );
}
