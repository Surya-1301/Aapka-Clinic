import { getClinicStaff, getClinicReportState } from './clinicScope.js';
import { useEffect, useState } from 'react';
import { BarChart3, Building2, CheckCircle2, Plus, ShieldCheck, Pencil, Trash2 } from 'lucide-react';
import { fetchStaff, deleteClinic as deleteClinicApi, saveClinic as saveClinicApi, updateClinic as updateClinicApi } from '../api.js';
import { DailyReportScreen } from '../Admin/ClinicAdminScreens.jsx';

export default function OwnerDashboard({ state, onNavigate, onSelectClinic, onClinicChange }) {
  const [showRegister, setShowRegister] = useState(false);
  const [form, setForm] = useState({ name: '', specialty: '', address: '', phone: '', email: '', password: '' });
  const clinics = state.clinics || [];
  const [editingClinic, setEditingClinic] = useState(null);
  const [oneTimePassword, setOneTimePassword] = useState('');
  const tokens = state.tokens.filter((token) => token.day === 'today' && token.status !== 'CANCELLED');
  const completed = tokens.filter((token) => token.status === 'COMPLETED').length;
  const waiting = tokens.filter((token) => token.status === 'WAITING').length;
  const startEditClinic = (clinic) => {
    setEditingClinic(clinic);
    setShowRegister(true);
    setForm({ name: clinic.name || '', specialty: clinic.specialty || '', address: clinic.address || '', phone: clinic.phone || '', email: clinic.email || '', password: '' });
  };
  const openRegister = () => {
    const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%';
    const otp = Array.from({ length: 16 }, () => alphabet[Math.floor(Math.random() * alphabet.length)]).join('');
    setEditingClinic(null);
    setOneTimePassword(otp);
    setForm({ name: '', specialty: '', address: '', phone: '', email: '', password: otp });
    setShowRegister(true);
  };
  const createClinicId = () => {
    const chars = '0123456789';
    let id;
    do { id = Array.from({ length: 5 }, () => chars[Math.floor(Math.random() * chars.length)]).join(''); } while (clinics.some((clinic) => clinic.id === id));
    return id;
  };
  const deleteClinic = async (clinic) => {
    if (window.confirm(`Delete ${clinic.name}? This cannot be undone.`)) {
      try { await deleteClinicApi(clinic.id); onClinicChange(clinic, true); }
      catch (error) { window.alert(error.message); }
    }
  };
  const saveClinic = async (event) => {
    event.preventDefault();
    const duplicate = clinics.some((item) => item.id !== editingClinic?.id && item.name.trim().toLowerCase() === form.name.trim().toLowerCase());
    if (duplicate) { window.alert('A clinic with this name already exists. Please choose a unique name.'); return; }
    const clinic = { ...form, id: editingClinic?.id || createClinicId(), onlineTokenEnabled: true };
    let saved;
    try {
      saved = editingClinic
        ? await updateClinicApi(editingClinic.id, {
            name: form.name,
            specialty: form.specialty,
            address: form.address,
            phone: form.phone,
            email: form.email,
          })
        : await saveClinicApi(clinic);
    } catch (error) { window.alert(error.message || 'Unable to save clinic.'); return; }
    if (saved?.initialPassword) window.alert(`Clinic admin login created.\nEmail: ${clinic.email}\nOne-time password: ${saved.initialPassword}`);
    const { password: _password, initialPassword: _initialPassword, ...savedClinic } = saved || clinic;
    onClinicChange(savedClinic);
    setEditingClinic(null); setShowRegister(false); setForm({ name: '', specialty: '', address: '', phone: '', email: '', password: '' });
  };

  return <div className="space-y-6 px-3 sm:px-0">
    <section className="rounded-3xl bg-gradient-to-br from-slate-950 via-slate-900 to-emerald-950 p-5 text-white shadow-lg sm:p-10">
      <div className="flex items-start justify-between gap-3"><div><p className="text-[10px] font-bold uppercase tracking-[0.2em] text-emerald-300 sm:text-xs">Owner workspace</p><h1 className="mt-2 text-2xl font-black tracking-tight sm:mt-3 sm:text-4xl">Your clinic network</h1><p className="mt-2 max-w-xl text-xs leading-5 text-slate-300 sm:mt-3 sm:text-sm sm:leading-6">Monitor your clinics and open any location’s operations dashboard from one place.</p></div><ShieldCheck className="h-7 w-7 shrink-0 text-emerald-300 sm:h-8 sm:w-8" /></div>
    </section>
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4">{[['Clinics', clinics.length, Building2], ['Today’s tokens', tokens.length, BarChart3], ['Completed', completed, CheckCircle2]].map(([label, value, Icon]) => <div key={label} className="flex flex-col items-center rounded-2xl border border-slate-200 bg-white p-4 text-center shadow-sm sm:items-start sm:p-5 sm:text-left"><Icon className="h-4 w-4 text-emerald-600 sm:h-5 sm:w-5" /><p className="mt-2 text-[10px] font-bold uppercase leading-3 tracking-wide text-slate-500 sm:mt-4 sm:text-xs">{label}</p><p className="mt-1 text-2xl font-black text-slate-900 sm:text-3xl">{value}</p>{label === 'Today’s tokens' && <p className="mt-1 text-[10px] text-slate-500 sm:text-xs">{waiting} waiting</p>}</div>)}</div>
    <div className="flex items-center justify-between"><div><h2 className="text-xl font-bold text-slate-900">Managed Clinics</h2><p className="mt-1 text-sm text-slate-500">Select a clinic to open its dashboard.</p></div><button type="button" onClick={() => onNavigate(11)} className="hidden rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:border-emerald-400 sm:block">Owner settings</button></div>
    <div className="grid gap-4 lg:grid-cols-2">{clinics.map((clinic) => { const count = tokens.filter((token) => token.clinicId === clinic.id).length; return <button type="button" key={clinic.id} onClick={() => onSelectClinic(clinic.id)} className="rounded-2xl border border-slate-200 bg-white p-5 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-emerald-300 hover:shadow-md"><div className="flex items-start justify-between"><div><h3 className="text-lg font-bold text-slate-900">{clinic.name}</h3><p className="mt-1 text-sm text-slate-500">{clinic.specialty} · {clinic.address || 'Address not set'}</p><p className="mt-1 text-xs font-semibold text-slate-400">Clinic ID: {clinic.id}</p><p className="mt-1 break-all text-xs text-slate-500">{clinic.phone || 'Phone not set'} · {clinic.email || 'Email not set'}</p></div><div className="flex items-center gap-2"><span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-700">{clinic.onlineTokenEnabled ? 'Online' : 'Offline'}</span><span onClick={(e) => e.stopPropagation()} className="flex gap-1"><button type="button" title="Edit clinic" onClick={() => startEditClinic(clinic)} className="rounded-lg border border-slate-200 p-2 text-slate-500 hover:text-emerald-700"><Pencil className="h-3.5 w-3.5" /></button><button type="button" title="Delete clinic" onClick={() => deleteClinic(clinic)} className="rounded-lg border border-rose-100 p-2 text-rose-500 hover:bg-rose-50"><Trash2 className="h-3.5 w-3.5" /></button></span></div></div><div className="mt-5 flex justify-between border-t border-slate-100 pt-4 text-xs text-slate-500"><span>{count} tokens today</span><span>Open dashboard →</span></div></button>})}<button type="button" onClick={openRegister} className="flex min-h-36 items-center justify-center rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50 text-sm font-bold text-slate-500 hover:border-emerald-400 hover:text-emerald-700"><Plus className="mr-2 h-4 w-4" />Register new clinic</button></div>
    {showRegister && <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4"><form autoComplete="off" onSubmit={saveClinic} className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl"><div className="flex items-start justify-between"><div><p className="text-xs font-bold uppercase tracking-[0.18em] text-emerald-700">Owner workspace</p><h2 className="mt-1 text-2xl font-bold text-slate-900">{editingClinic ? 'Edit clinic' : 'Register a new clinic'}</h2><p className="mt-1 text-sm text-slate-500">Add the clinic details to your network.</p>{!editingClinic && oneTimePassword && <p className="mt-3 rounded-xl bg-emerald-50 px-3 py-2 text-sm font-semibold text-emerald-800">One-time password: <span className="font-black tracking-wider">{oneTimePassword}</span></p>}</div><button type="button" onClick={() => setShowRegister(false)} className="text-xl text-slate-400">×</button></div><div className="mt-5 grid gap-3 sm:grid-cols-2"><input required placeholder="Clinic name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm" /><input required={!editingClinic} placeholder="Specialty" value={form.specialty} onChange={(e) => setForm({ ...form, specialty: e.target.value })} className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm" /><input required={!editingClinic} placeholder="Address" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm sm:col-span-2" /><input required={!editingClinic} placeholder="Phone number" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm" /><input required={!editingClinic} type="email" autoComplete="new-email" name="clinic-registration-email" placeholder="Clinic email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm" />{!editingClinic && <input required type="password" autoComplete="new-password" name="clinic-registration-password" minLength={4} placeholder="One-time clinic admin password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm" />}</div><div className="mt-5 flex justify-end gap-2"><button type="button" onClick={() => setShowRegister(false)} className="rounded-xl px-4 py-2.5 text-sm font-bold text-slate-600">Cancel</button><button type="submit" className="rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-bold text-white">{editingClinic ? 'Update clinic' : 'Add clinic'}</button></div></form></div>}
  </div>;
}

export function OwnerClinicDashboard({ state, clinicId, onBack }) {
  const clinic = state.clinics?.find((item) => item.id === clinicId);
  const tokens = state.tokens.filter((token) => token.day === 'today' && token.clinicId === clinicId && token.status !== 'CANCELLED');
  const [staff, setStaff] = useState([]);
  useEffect(() => { fetchStaff().then(setStaff).catch(() => setStaff([])); }, []);
  const clinicStaff = getClinicStaff(staff, state.doctors, clinicId, state.clinics);
  const reportState = getClinicReportState(state, clinicId);
  return (
    <div className="min-w-0 space-y-4 px-3 py-3 sm:space-y-6 sm:p-0">
      <DailyReportScreen state={reportState} clinicName={clinic?.name} onNotify={() => {}} />
      <div className="grid grid-cols-3 gap-2 sm:gap-4">
        {[["Today’s tokens", tokens.length], ['Waiting', tokens.filter((t) => t.status === 'WAITING').length], ['Completed', tokens.filter((t) => t.status === 'COMPLETED').length]].map(([label, value]) => (
          <div key={label} className="min-w-0 rounded-xl border border-slate-200 bg-white p-3 shadow-sm sm:rounded-2xl sm:p-5">
            <p className="text-[10px] font-bold uppercase leading-4 text-slate-500 sm:text-xs">{label}</p>
            <p className="mt-2 break-words text-2xl font-black text-slate-900 sm:text-3xl">{value}</p>
          </div>
        ))}
      </div>
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 flex-1 basis-40"><h2 className="text-base font-bold text-slate-900 sm:text-lg">Admin & staff details</h2><p className="mt-1 text-xs leading-5 text-slate-500 sm:text-sm">Admin and staff assigned to this clinic.</p></div>
          <span className="shrink-0 rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-700">{clinicStaff.length} members</span>
        </div>
        <div className="mt-4 space-y-2">
          {clinicStaff.length === 0 && <p className="rounded-xl bg-slate-50 p-3 text-sm text-slate-500">No staff assigned to this clinic yet.</p>}
          {clinicStaff.map((member) => (
            <div key={member.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 p-3 sm:px-4">
              <div className="min-w-0 flex-1 basis-40"><p className="break-words text-sm font-bold text-slate-800">{member.name}</p><p className="break-all text-xs text-slate-500">{member.email}</p>{member.phone && <p className="mt-1 text-xs text-slate-500">{member.phone}</p>}</div>
              <span className="text-xs font-semibold capitalize text-emerald-700">{member.role === 'clinic_admin' ? 'Clinic admin' : member.role.replace('_', ' ')}</span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
