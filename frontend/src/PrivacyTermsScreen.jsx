import { ArrowLeft, ShieldCheck } from 'lucide-react';

export default function PrivacyTermsScreen({ onBack }) {
  return (
    <section className="mx-auto w-full max-w-4xl px-4 py-6 sm:px-6 sm:py-10">
      <button
        type="button"
        onClick={onBack}
        className="mb-5 inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 shadow-sm hover:border-emerald-400 hover:text-emerald-700"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back
      </button>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="bg-gradient-to-br from-slate-950 via-slate-900 to-emerald-950 p-5 text-white sm:p-7">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.18em] text-emerald-300">
            <ShieldCheck className="h-4 w-4" />
            DPDP Act 2023 Compliant
          </div>
          <h1 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">Privacy Policy &amp; Terms of Use</h1>
          <p className="mt-1 text-xs text-slate-300 sm:text-sm">
            Effective Date: December 2026 · Aapka Clinic
          </p>
        </div>

        <div className="space-y-6 p-5 text-sm leading-6 text-slate-700 sm:p-8">
          <section>
            <h2 className="text-base font-bold text-slate-900">1. Notice &amp; Personal Data Collected (DPDP Act, 2023)</h2>
            <p className="mt-2">
              In accordance with India&apos;s Digital Personal Data Protection Act, 2023 (DPDP Act), Aapka Clinic collects only the personal data strictly necessary to provide OPD queue management and clinic services:
            </p>
            <ul className="mt-2 list-disc space-y-1 pl-5">
              <li><strong>Patients:</strong> Name, 10-digit mobile number, selected clinic/doctor/OPD, token number, and visit notes recorded by the consulting doctor.</li>
              <li><strong>Clinic Staff &amp; Owners:</strong> Name, email address, mobile number, role, and securely hashed login credentials.</li>
            </ul>
          </section>

          <section>
            <h2 className="text-base font-bold text-slate-900">2. Purpose &amp; Lawful Basis (Consent)</h2>
            <p className="mt-2">
              Your personal data is processed solely on the basis of your explicit consent for:
            </p>
            <ul className="mt-2 list-disc space-y-1 pl-5">
              <li>Generating OPD tokens and displaying live queue status.</li>
              <li>Managing walk-in and online appointments at your chosen clinic.</li>
              <li>Maintaining clinical visit history for continuity of care.</li>
              <li>Authenticating authorized clinic staff and owners.</li>
            </ul>
            <p className="mt-2">
              Aapka Clinic does not sell, rent, or use patient data for third-party advertising.
            </p>
          </section>

          <section>
            <h2 className="text-base font-bold text-slate-900">3. Your Rights as a Data Principal</h2>
            <p className="mt-2">Under the DPDP Act, 2023, you have the right to:</p>
            <ul className="mt-2 list-disc space-y-1 pl-5">
              <li><strong>Access:</strong> Request a summary of your personal data and visit records held by the clinic.</li>
              <li><strong>Correction &amp; Updating:</strong> Request correction of inaccurate or incomplete personal details.</li>
              <li><strong>Withdrawal of Consent &amp; Erasure:</strong> Withdraw consent or request deletion of your personal data, subject to applicable medical record-keeping laws.</li>
              <li><strong>Grievance Redressal:</strong> Raise privacy concerns with our Grievance Officer.</li>
            </ul>
          </section>

          <section>
            <h2 className="text-base font-bold text-slate-900">4. Data Security &amp; Retention</h2>
            <p className="mt-2">
              We protect personal data using HTTPS encryption in transit, per-user salted password hashing, HMAC-signed authentication tokens, and role-based access controls. Data is retained only as long as required for clinic operations or legal compliance.
            </p>
          </section>

          <section>
            <h2 className="text-base font-bold text-slate-900">5. Terms of Use</h2>
            <ul className="mt-2 list-disc space-y-1 pl-5">
              <li>Estimated wait times and token callouts are indicative and may vary based on consultation duration and emergency cases.</li>
              <li>Staff and owner accounts must be used only by authorized clinic personnel.</li>
              <li>Misuse, automated scraping, or unauthorized access attempts are prohibited.</li>
            </ul>
          </section>

          <section className="rounded-xl border border-slate-200 bg-slate-50 p-4">
            <h2 className="text-sm font-bold text-slate-900">6. Grievance Officer &amp; Contact</h2>
            <p className="mt-1 text-xs text-slate-600">
              For DPDP data requests, consent withdrawal, or privacy grievances, contact your clinic administrator or email{' '}
              <span className="font-semibold text-slate-800">support@aapkaclinic.dpdns.org</span>.
            </p>
          </section>
        </div>
      </div>
    </section>
  );
}
