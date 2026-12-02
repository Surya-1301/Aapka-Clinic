import { ArrowRight, HeartPulse, MonitorPlay, Stethoscope } from 'lucide-react';

export default function PortalLandingScreen({ onNavigate }) {
  return (
    <section className="mx-auto w-full max-w-5xl">
      <header className="flex items-center gap-3">
        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-700 text-white">
          <Stethoscope className="h-5 w-5" />
        </div>
        <div>
          <p className="text-sm font-extrabold text-slate-900">Aapka Clinic</p>
          <p className="text-xs text-slate-500">Care and clinic services</p>
        </div>
      </header>

      <div className="mt-12 max-w-2xl">
        <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
          How would you like to continue?
        </h1>
        <p className="mt-3 text-sm leading-6 text-slate-600 sm:text-base">
          Choose the right place for your visit.
        </p>
      </div>

      <div className="mt-8 grid gap-4 md:grid-cols-2">
        <article className="flex min-h-64 flex-col rounded-2xl bg-emerald-800 p-6 text-white sm:p-8">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/15">
            <HeartPulse className="h-5 w-5" />
          </div>
          <h2 className="mt-6 text-xl font-bold">I’m a patient</h2>
          <p className="mt-2 max-w-sm text-sm leading-6 text-emerald-50">
            Book a token, check your confirmation, and follow the live queue.
          </p>
          <button
            type="button"
            onClick={() => onNavigate(1)}
            className="mt-6 inline-flex min-h-11 items-center justify-center gap-2 self-start rounded-xl bg-white px-4 py-2.5 text-sm font-bold text-emerald-900 transition hover:bg-emerald-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            Open Patient Portal
            <ArrowRight className="h-4 w-4" />
          </button>
        </article>

        <article className="flex min-h-64 flex-col rounded-2xl border border-slate-200 bg-white p-6 sm:p-8">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
            <Stethoscope className="h-5 w-5" />
          </div>
          <h2 className="mt-6 text-xl font-bold text-slate-900">Clinic team</h2>
          <p className="mt-2 max-w-sm text-sm leading-6 text-slate-600">
            Doctors, reception, and clinic admins can sign in to their workspace.
          </p>
          <button
            type="button"
            onClick={() => onNavigate(12)}
            className="mt-6 inline-flex min-h-11 items-center justify-center gap-2 self-start rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-blue-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
          >
            Clinic Staff Login
            <ArrowRight className="h-4 w-4" />
          </button>
        </article>
      </div>

      <p className="mt-8 flex items-center gap-2 text-sm text-slate-600">
        <MonitorPlay className="h-4 w-4 text-slate-500" />
        Waiting room display
        <button
          type="button"
          onClick={() => onNavigate(9)}
          className="font-semibold text-emerald-800 underline decoration-emerald-300 underline-offset-4 hover:text-emerald-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
        >
          Open TV screen
        </button>
      </p>
    </section>
  );
}
