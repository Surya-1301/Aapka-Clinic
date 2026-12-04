import { useEffect, useState } from 'react';
import { BarChart3, Building2, CheckCircle2, Plus, ShieldCheck } from 'lucide-react';
import { fetchStaff } from '../api.js';
import { DailyReportScreen } from '../Admin/ClinicAdminScreens.jsx';

export default function OwnerDashboard({ state, onNavigate, onSelectClinic }) {
  const clinics = state.clinics || [];
  const tokens = state.tokens.filter((token) => token.day === 'today' && token.status !== 'CANCELLED');
  const completed = tokens.filter((token) => token.status === 'COMPLETED').length;
  const waiting = tokens.filter((token) => token.status === 'WAITING').length;

  return <div className="space-y-6">
    <section className="rounded-3xl bg-gradient-to-br from-slate-950 via-slate-900 to-emerald-950 p-7 text-white shadow-lg sm:p-10">
      <div className="flex items-start justify-between gap-4"><div><p className="text-xs font-bold uppercase tracking-[0.2em] text-emerald-300">Owner workspace</p><h1 className="mt-3 text-3xl font-black tracking-tight sm:text-4xl">Your clinic network</h1><p className="mt-3 max-w-xl text-sm leading-6 text-slate-300">Monitor your clinics and open any location’s operations dashboard from one place.</p></div><ShieldCheck className="h-8 w-8 text-emerald-300" /></div>
    </section>
    <div className="grid gap-4 sm:grid-cols-3">{[['Clinics', clinics.length, Building2], ['Today’s tokens', tokens.length, BarChart3], ['Completed', completed, CheckCircle2]].map(([label, value, Icon]) => <div key={label} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><Icon className="h-5 w-5 text-emerald-600" /><p className="mt-4 text-xs font-bold uppercase tracking-wide text-slate-500">{label}</p><p className="mt-1 text-3xl font-black text-slate-900">{value}</p>{label === 'Today’s tokens' && <p className="mt-1 text-xs text-slate-500">{waiting} waiting now</p>}</div>)}</div>
    <div className="flex items-center justify-between"><div><h2 className="text-xl font-bold text-slate-900">Managed Clinics</h2><p className="mt-1 text-sm text-slate-500">Select a clinic to open its dashboard.</p></div><button type="button" onClick={() => onNavigate(11)} className="hidden rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:border-emerald-400 sm:block">Owner settings</button></div>
    <div className="grid gap-4 lg:grid-cols-2">{clinics.map((clinic) => { const count = tokens.filter((token) => token.clinicId === clinic.id).length; return <button type="button" key={clinic.id} onClick={() => onSelectClinic(clinic.id)} className="rounded-2xl border border-slate-200 bg-white p-5 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-emerald-300 hover:shadow-md"><div className="flex items-start justify-between"><div><h3 className="text-lg font-bold text-slate-900">{clinic.name}</h3><p className="mt-1 text-sm text-slate-500">{clinic.specialty} · {clinic.address || 'Address not set'}</p></div><span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-700">{clinic.onlineTokenEnabled ? 'Online' : 'Offline'}</span></div><div className="mt-5 flex justify-between border-t border-slate-100 pt-4 text-xs text-slate-500"><span>{count} tokens today</span><span>Open dashboard →</span></div></button>})}<button type="button" onClick={() => onNavigate(11)} className="flex min-h-36 items-center justify-center rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50 text-sm font-bold text-slate-500 hover:border-emerald-400 hover:text-emerald-700"><Plus className="mr-2 h-4 w-4" />Register new clinic</button></div>
  </div>;
}

export { OwnerDashboard as OwnerDashboardScreen };

export function OwnerClinicDashboard({ state, clinicId }) {
  const clinic = state.clinics?.find((item) => item.id === clinicId);
  const tokens = state.tokens.filter((token) => token.day === 'today' && token.clinicId === clinicId && token.status !== 'CANCELLED');
  const [staff, setStaff] = useState([]);
  const [showReport, setShowReport] = useState(false);
  useEffect(() => { fetchStaff().then(setStaff).catch(() => setStaff([])); }, []);
  return <div className="space-y-6"><div className="rounded-3xl bg-slate-950 p-7 text-white"><div className="flex items-start justify-between"><div><p className="text-xs font-bold uppercase tracking-[0.2em] text-emerald-300">Clinic dashboard</p><h1 className="mt-2 text-3xl font-black">{clinic?.name || 'Clinic'}</h1><p className="mt-2 text-sm text-slate-300">Daily operations and assigned staff</p></div><button type="button" onClick={() => setShowReport((value) => !value)} className="rounded-xl bg-white/10 px-3 py-2 text-xs font-bold text-white hover:bg-white/20">{showReport ? 'Hide daily report' : 'View daily report'}</button></div></div>{showReport && <DailyReportScreen state={state} onNotify={() => {}} />}<div className="grid gap-4 sm:grid-cols-3">{[['Today’s tokens', tokens.length], ['Waiting', tokens.filter((t) => t.status === 'WAITING').length], ['Completed', tokens.filter((t) => t.status === 'COMPLETED').length]].map(([label, value]) => <div key={label} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><p className="text-xs font-bold uppercase text-slate-500">{label}</p><p className="mt-2 text-3xl font-black text-slate-900">{value}</p></div>)}</div><section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"><div className="flex items-center justify-between"><div><h2 className="text-lg font-bold text-slate-900">Staff details</h2><p className="mt-1 text-sm text-slate-500">Accounts with access to clinic operations.</p></div><span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-700">{staff.length} members</span></div><div className="mt-5 space-y-2">{staff.map((member) => <div key={member.id} className="flex items-center justify-between rounded-xl bg-slate-50 px-4 py-3"><div><p className="text-sm font-bold text-slate-800">{member.name}</p><p className="text-xs text-slate-500">{member.email || member.phone}</p></div><span className="text-xs font-semibold capitalize text-emerald-700">{member.role.replace('_', ' ')}</span></div>)}</div></section></div>;
}
