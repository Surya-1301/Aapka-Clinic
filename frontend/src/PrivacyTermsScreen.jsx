import { ArrowLeft, FileText, Lock, Mail, Scale, ShieldCheck, UserCheck } from 'lucide-react';

const HIGHLIGHTS = [
  { label: 'Data Minimization', value: 'Only OPD & auth essentials' },
  { label: 'Lawful Basis', value: 'Explicit user consent' },
  { label: 'Third-Party Ads', value: 'Never sold or shared' },
  { label: 'Security', value: 'HTTPS, salted hashes & RBAC' },
];

export default function PrivacyTermsScreen({ onBack }) {
  return (
    <section className="mx-auto w-full max-w-4xl px-3 py-4 sm:px-6 sm:py-10">
      <button
        type="button"
        onClick={onBack}
        className="mb-5 inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 shadow-sm transition hover:border-emerald-400 hover:text-emerald-700"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back
      </button>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="bg-gradient-to-br from-slate-950 via-slate-900 to-emerald-950 p-6 text-white sm:p-8">
          <div className="inline-flex items-center gap-2 rounded-full border border-emerald-400/25 bg-emerald-400/10 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.16em] text-emerald-300">
            <ShieldCheck className="h-3.5 w-3.5" />
            DPDP Act, 2023 Compliant
          </div>
          <h1 className="mt-3 text-2xl font-bold tracking-tight sm:text-3xl">
            Privacy Policy &amp; Legal Terms
          </h1>
          <p className="mt-1.5 text-xs text-slate-300 sm:text-sm">
            Effective Date: December 2026 · Applicable to all Aapka Clinic portals &amp; workspaces
          </p>

          <div className="mt-5 grid grid-cols-1 gap-2.5 min-[380px]:grid-cols-2 sm:grid-cols-4">
            {HIGHLIGHTS.map((item) => (
              <div
                key={item.label}
                className="rounded-xl border border-white/10 bg-white/5 px-3 py-2.5"
              >
                <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-300">
                  {item.label}
                </p>
                <p className="mt-0.5 text-xs font-semibold text-white">{item.value}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="divide-y divide-slate-100 p-5 text-sm leading-6 text-slate-700 sm:p-8">
          <section className="pb-6">
            <div className="flex items-center gap-2 text-base font-bold text-slate-900">
              <FileText className="h-4 w-4 text-emerald-700" />
              <h2>1. Notice &amp; Personal Data Collected</h2>
            </div>
            <p className="mt-2">
              In accordance with India&apos;s <strong>Digital Personal Data Protection Act, 2023 (DPDP Act)</strong>, Aapka Clinic acts as a Data Fiduciary / Processor for clinic operations and collects only personal data strictly necessary for OPD queue management and clinical care:
            </p>
            <ul className="mt-2.5 list-disc space-y-1.5 pl-5">
              <li>
                <strong>Patients (Data Principals):</strong> Full name, 10-digit mobile number, selected clinic/doctor/OPD, queue token number, and consultation visit notes recorded by authorized doctors.
              </li>
              <li>
                <strong>Clinic Staff &amp; Owners:</strong> Name, email address, mobile number, assigned role, clinic identifier, and securely hashed authentication credentials.
              </li>
            </ul>
          </section>

          <section className="py-6">
            <div className="flex items-center gap-2 text-base font-bold text-slate-900">
              <UserCheck className="h-4 w-4 text-emerald-700" />
              <h2>2. Purpose &amp; Lawful Basis (Consent)</h2>
            </div>
            <p className="mt-2">
              Personal data is processed solely on the basis of your explicit consent and legitimate clinic operations for:
            </p>
            <ul className="mt-2.5 list-disc space-y-1.5 pl-5">
              <li>Issuing OPD tokens and displaying real-time queue status.</li>
              <li>Managing walk-in and online appointments at your chosen clinic.</li>
              <li>Maintaining clinical visit history for continuity of care.</li>
              <li>Authenticating authorized clinic staff, doctors, admins, and owners.</li>
            </ul>
            <p className="mt-2.5 font-medium text-slate-800">
              Aapka Clinic never sells, rents, or shares personal data with third-party advertisers.
            </p>
          </section>

          <section className="py-6">
            <div className="flex items-center gap-2 text-base font-bold text-slate-900">
              <ShieldCheck className="h-4 w-4 text-emerald-700" />
              <h2>3. Your Rights as a Data Principal</h2>
            </div>
            <p className="mt-2">Under the DPDP Act, 2023, you have the right to:</p>
            <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
                <p className="text-xs font-bold text-slate-900">Right to Access</p>
                <p className="mt-1 text-xs text-slate-600">
                  Request a summary of your personal data and visit records held by the clinic.
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
                <p className="text-xs font-bold text-slate-900">Right to Correction</p>
                <p className="mt-1 text-xs text-slate-600">
                  Request correction or updating of inaccurate or incomplete personal details.
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
                <p className="text-xs font-bold text-slate-900">Withdrawal &amp; Erasure</p>
                <p className="mt-1 text-xs text-slate-600">
                  Withdraw consent or request erasure, subject to applicable medical record laws.
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
                <p className="text-xs font-bold text-slate-900">Grievance Redressal</p>
                <p className="mt-1 text-xs text-slate-600">
                  Escalate privacy concerns to our designated Grievance Officer.
                </p>
              </div>
            </div>
          </section>

          <section className="py-6">
            <div className="flex items-center gap-2 text-base font-bold text-slate-900">
              <Lock className="h-4 w-4 text-emerald-700" />
              <h2>4. Data Security &amp; Retention</h2>
            </div>
            <p className="mt-2">
              All data is protected using HTTPS/TLS encryption in transit, per-user salted password hashing, HMAC-signed session tokens, and strict role-based access control. Personal data is retained only as long as necessary for clinic operations or statutory compliance.
            </p>
          </section>

          <section className="py-6">
            <div className="flex items-center gap-2 text-base font-bold text-slate-900">
              <Scale className="h-4 w-4 text-emerald-700" />
              <h2>5. Legal Terms of Use</h2>
            </div>
            <ul className="mt-2.5 list-disc space-y-1.5 pl-5">
              <li>Estimated wait times and token callouts are indicative and may vary based on consultation duration and clinical emergencies.</li>
              <li>Staff, doctor, admin, and owner portals are restricted to authorized personnel only.</li>
              <li>Unauthorized access attempts, scraping, or misuse of clinic data are strictly prohibited under applicable Indian law.</li>
              <li>These terms are governed by the laws of India.</li>
            </ul>
          </section>

          <section className="pt-6">
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-4 sm:p-5">
              <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                <Mail className="h-4 w-4 text-emerald-700" />
                <h2>6. Grievance Officer &amp; Contact</h2>
              </div>
              <p className="mt-1.5 text-xs leading-5 text-slate-600">
                For DPDP data access, correction, consent withdrawal, or privacy grievances, please contact your clinic administrator or email{' '}
                <a href="mailto:support@aapkaclinic.dpdns.org" className="break-all font-semibold text-emerald-800 underline underline-offset-2">
                  support@aapkaclinic.dpdns.org
                </a>.
              </p>
            </div>
          </section>
        </div>
      </div>
    </section>
  );
}
