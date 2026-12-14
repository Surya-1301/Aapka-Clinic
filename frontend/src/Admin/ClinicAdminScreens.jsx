import React, { useState, useEffect, useRef } from 'react';
import { BarChart3 } from 'lucide-react';
import {
  ArrowRight,
  Download,
  Plus,
  Trash2,
  LogOut,
  ShieldCheck,
  Check,
  Eye,
  EyeOff,
  Lock,
  Pencil,
  User,
  Phone,
  Copy,
} from 'lucide-react';
import {
  updateSettings,
  updateClinic,
  addDoctor,
  updateDoctor,
  removeDoctor,
  staffLogin,
  changePassword,
  fetchStaff,
  createStaffAccount,
  updateStaffAccount,
  resetStaffPassword,
  deleteStaffAccount,
  simulateCallBooking,
  getApiUrl,
} from '../api.js';
import { getStatusLabel } from '../displayText.js';

const STAFF_ROLE_LABELS = {
  reception: 'Reception',
  doctor: 'Doctor',
  clinic_admin: 'Clinic Admin',
  owner: 'Owner',
};

export function DailyReportScreen({ state, onNotify, clinicName }) {
  const todayTokens = state.tokens.filter((t) => t.day === 'today' && t.status !== 'CANCELLED');
  const noShowCount = todayTokens.filter((t) => t.status === 'NO_SHOW').length;
  const completedCount = todayTokens.filter((t) => t.status === 'COMPLETED').length;
  const waitingCount = todayTokens.filter((t) => t.status === 'WAITING').length;
  const onlineCount = todayTokens.filter((t) => t.source === 'online').length;
  const walkinCount = todayTokens.filter((t) => t.source === 'walk-in').length;
  const callCount = todayTokens.filter((t) => t.source === 'call').length;
  const avgDocMins = state.doctors[0]?.avgConsultMins || 5;
  const avgWaitMins = waitingCount > 0 ? Math.max(avgDocMins, Math.round((waitingCount * avgDocMins) / 2)) : avgDocMins;


  function handleDownloadXls() {
    const rows = [['Token', 'Patient Name', 'Phone', 'Doctor/OPD', 'Source', 'Status'], ...todayTokens.map((t) => [`#${t.number}`, t.patientName, t.phone, t.opdName, t.source, getStatusLabel(t.status)])];
    const table = `<table>${rows.map((row) => `<tr>${row.map((cell) => `<td>${String(cell ?? '').replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]))}</td>`).join('')}</tr>`).join('')}</table>`;
    const blob = new Blob([`<html><body>${table}</body></html>`], { type: 'application/vnd.ms-excel' });
    const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = `aapka-clinic-report-${new Date().toISOString().slice(0, 10)}.xls`; a.click(); URL.revokeObjectURL(url); onNotify("Today's report XLS downloaded.");
  }

  function handleDownloadPdf() {
    const printWindow = window.open('', '_blank', 'width=900,height=700');
    if (!printWindow) return onNotify('Allow pop-ups to download the PDF.');
    printWindow.document.write(`<html><head><title>Daily Report</title><style>body{font-family:Arial;padding:32px}table{width:100%;border-collapse:collapse}th,td{border:1px solid #ddd;padding:8px;text-align:left}h1{color:#047857}</style></head><body><h1>Daily Report</h1><p>${clinicName || state.clinics?.[0]?.name || 'Clinic'} · Today</p><table><tr><th>Token</th><th>Patient</th><th>Phone</th><th>Doctor/OPD</th><th>Status</th></tr>${todayTokens.map((t) => `<tr><td>#${t.number}</td><td>${t.patientName}</td><td>${t.phone}</td><td>${t.opdName}</td><td>${getStatusLabel(t.status)}</td></tr>`).join('')}</table></body></html>`); printWindow.document.close(); printWindow.focus(); printWindow.print();
  }

  return (
    <div className="w-full min-w-0 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3 bg-gradient-to-br from-slate-950 via-slate-900 to-emerald-950 p-4 text-white sm:px-5 sm:py-5">
        <div className="min-w-0 flex-1 basis-40">
          <div className="flex items-center gap-2.5">
            <BarChart3 className="h-5 w-5 shrink-0 text-emerald-400" />
            <h2 className="text-lg font-bold leading-tight">Daily Report</h2>
          </div>
          <p className="mt-1 break-words text-xs text-slate-300">{clinicName || state.clinics?.[0]?.name || 'Clinic Admin'} · Today</p>
        </div>
        <div className="flex shrink-0 items-center gap-1.5"><button type="button" onClick={handleDownloadPdf} className="flex items-center justify-center gap-1 rounded-lg border border-white/15 bg-white/10 px-2 py-1 text-[11px] font-semibold hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-900"><Download className="h-3 w-3" />PDF</button><button type="button" onClick={handleDownloadXls} className="flex items-center justify-center gap-1 rounded-lg border border-white/15 bg-white/10 px-2 py-1 text-[11px] font-semibold hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-900"><Download className="h-3 w-3" />XLS</button></div>
      </div>

      <div className="p-3 sm:p-5">
        {/* KPI Cards */}
        <div className="grid grid-cols-2 gap-2 sm:gap-3">
          <div className="min-w-0 rounded-xl bg-emerald-50 p-3 sm:rounded-2xl sm:p-4">
            <p className="text-[10px] font-bold tracking-wider text-slate-500">PATIENTS</p>
            <p className="mt-1 break-words text-2xl font-black sm:text-3xl text-slate-900">{todayTokens.length}</p>
            <p className="mt-0.5 text-[11px] font-medium text-emerald-700">
              {completedCount} seen
            </p>
          </div>
          <div className="min-w-0 rounded-xl bg-slate-100 p-3 sm:rounded-2xl sm:p-4">
            <p className="text-[10px] font-bold tracking-wider text-slate-500">AVG WAIT</p>
            <p className="mt-1 break-words text-2xl font-black sm:text-3xl text-slate-900">{avgWaitMins}m</p>
            <p className="mt-0.5 text-[11px] font-medium text-rose-600">
              {noShowCount} skipped
            </p>
          </div>
        </div>

        {/* Online vs Walk-in vs Call Pill */}
        <div className="mt-3 grid grid-cols-4 gap-1 divide-x divide-slate-200 rounded-xl bg-slate-50 px-1 py-3 text-center text-[11px] font-semibold text-slate-600">
          <span>Online: {onlineCount}</span>
          <span>Walk-in: {walkinCount}</span>
          <span>Call: {callCount}</span>
          <span>Waiting: {waitingCount}</span>
        </div>

      </div>
    </div>
  );
}

export function SettingsScreen({ state, staffUser, selectedClinicId, onNotify, onBack, onLogout }) {
  const { settings, doctors } = state;
  const selectedClinic = state.clinics?.find((clinic) => clinic.id === selectedClinicId) || state.clinics?.[0];
  const [editingClinicDetails, setEditingClinicDetails] = useState(false);
  const [clinicDetailName, setClinicDetailName] = useState(selectedClinic?.name || '');
  const [clinicSpecialty, setClinicSpecialty] = useState(selectedClinic?.specialty || '');
  const [clinicAddress, setClinicAddress] = useState(selectedClinic?.address || '');
  const [clinicPhone, setClinicPhone] = useState(selectedClinic?.phone || '');
  const [clinicEmail, setClinicEmail] = useState(selectedClinic?.email || '');
  const [savingClinicDetails, setSavingClinicDetails] = useState(false);

  async function handleSaveClinicDetails(e) {
    e.preventDefault();
    if (!selectedClinic?.id) return;
    setSavingClinicDetails(true);
    try {
      await updateClinic(selectedClinic.id, {
        name: clinicDetailName,
        specialty: clinicSpecialty,
        address: clinicAddress,
        phone: clinicPhone,
        email: clinicEmail,
      });
      setEditingClinicDetails(false);
      onNotify('Clinic details updated.');
    } catch (err) {
      onNotify(err.message);
    } finally {
      setSavingClinicDetails(false);
    }
  }
  const [clinicName, setClinicName] = useState(selectedClinic?.name || settings.clinicName);
  const [limit, setLimit] = useState(String(selectedClinic?.tokenLimit ?? settings.tokenLimit));
  const [timing, setTiming] = useState(selectedClinic?.opdTiming || settings.opdTiming);
  const [editingRule, setEditingRule] = useState(false);

  useEffect(() => {
    if (!editingRule) {
      setClinicName(selectedClinic?.name || settings.clinicName);
      setLimit(String(selectedClinic?.tokenLimit ?? settings.tokenLimit));
      setTiming(selectedClinic?.opdTiming || settings.opdTiming);
    }
  }, [selectedClinic?.id, selectedClinic?.name, selectedClinic?.tokenLimit, selectedClinic?.opdTiming, settings.clinicName, settings.tokenLimit, settings.opdTiming, editingRule]);

  const [showAddDoc, setShowAddDoc] = useState(false);
  const [docName, setDocName] = useState('');
  const [docOpd, setDocOpd] = useState('');
  const [docTime, setDocTime] = useState('10 AM – 2 PM');

  // Call / IVR Booking config & simulator state
  const [showCallConfig, setShowCallConfig] = useState(false);
  const [callPhone, setCallPhone] = useState(settings.callBookingPhone || '');
  const [callSecret, setCallSecret] = useState(settings.callBookingWebhookSecret || '');
  const [savingCallConfig, setSavingCallConfig] = useState(false);
  const [simName, setSimName] = useState('');
  const [simPhone, setSimPhone] = useState('');
  const [simDoctorId, setSimDoctorId] = useState(doctors[0]?.id || '');
  const [simDay, setSimDay] = useState('today');
  const [simTranscript, setSimTranscript] = useState('');
  const [simRunning, setSimRunning] = useState(false);
  const [simResult, setSimResult] = useState(null);

  useEffect(() => {
    setCallPhone(selectedClinic?.callBookingPhone || settings.callBookingPhone || '');
    setCallSecret(settings.callBookingWebhookSecret || '');
  }, [selectedClinic?.callBookingPhone, settings.callBookingPhone, settings.callBookingWebhookSecret]);

  useEffect(() => {
    if (!simDoctorId && doctors[0]?.id) {
      setSimDoctorId(doctors[0].id);
    }
  }, [doctors, simDoctorId]);

  async function toggleCallBooking() {
    try {
      const nextVal = settings.callBookingEnabled === false;
      await updateSettings({ callBookingEnabled: nextVal });
      onNotify(`Call / IVR booking ${nextVal ? 'enabled' : 'disabled'}.`);
    } catch (err) {
      onNotify(err.message);
    }
  }

  async function handleSaveCallConfig(e) {
    e.preventDefault();
    setSavingCallConfig(true);
    try {
      await updateSettings({
        callBookingPhone: callPhone,
        callBookingWebhookSecret: callSecret,
      });
      if (selectedClinic?.id) {
        await updateClinic(selectedClinic.id, { callBookingPhone: callPhone });
      }
      onNotify('Call booking settings saved.');
    } catch (err) {
      onNotify(err.message);
    } finally {
      setSavingCallConfig(false);
    }
  }

  async function handleSimulateCall(e) {
    e.preventDefault();
    if (!simPhone.trim()) return onNotify('Enter a caller phone number to simulate.');
    setSimRunning(true);
    setSimResult(null);
    try {
      const res = await simulateCallBooking({
        patientName: simName.trim() || undefined,
        callerPhone: simPhone.trim(),
        clinicId: selectedClinic?.id || undefined,
        doctorId: simDoctorId || undefined,
        day: simDay,
        transcript: simTranscript.trim() || 'Simulated AI voice call booking',
      });
      setSimResult(res);
      setSimName('');
      setSimPhone('');
      setSimTranscript('');
      onNotify(`Call booking simulated: Token #${res.token?.number} created.`);
    } catch (err) {
      onNotify(err.message);
    } finally {
      setSimRunning(false);
    }
  }
  const [docMins, setDocMins] = useState('5');
  const [editingDocId, setEditingDocId] = useState(null);
  const [editDocName, setEditDocName] = useState('');
  const [editDocOpd, setEditDocOpd] = useState('');
  const [editDocTime, setEditDocTime] = useState('');
  const [editDocMins, setEditDocMins] = useState('5');
  const [currentPwd, setCurrentPwd] = useState('');
  const [newPwd, setNewPwd] = useState('');
  const [changingPwd, setChangingPwd] = useState(false);
  const [editingOwnerProfile, setEditingOwnerProfile] = useState(false);
  const [ownerName, setOwnerName] = useState(staffUser?.name || '');
  const [ownerEmail, setOwnerEmail] = useState(staffUser?.email || '');
  const [ownerPhone, setOwnerPhone] = useState(staffUser?.phone || '');
  const [savingOwnerProfile, setSavingOwnerProfile] = useState(false);
  const doctorProfile = doctors.find((doc) => doc.id === staffUser?.doctorId) || doctors[0];
  const [editingDoctorProfile, setEditingDoctorProfile] = useState(false);
  const [doctorProfileName, setDoctorProfileName] = useState(doctorProfile?.name || '');
  const [doctorProfileOpd, setDoctorProfileOpd] = useState(doctorProfile?.opdName || '');
  const [doctorProfileTiming, setDoctorProfileTiming] = useState(doctorProfile?.timing || '');
  const [doctorProfileMins, setDoctorProfileMins] = useState(String(doctorProfile?.avgConsultMins || 5));
  const [savingDoctorProfile, setSavingDoctorProfile] = useState(false);

  const [staffList, setStaffList] = useState([]);
  const [showAddStaff, setShowAddStaff] = useState(false);
  const [staffName, setStaffName] = useState('');
  const [staffEmail, setStaffEmail] = useState('');
  const [staffPhone, setStaffPhone] = useState('');
  const [staffRole, setStaffRole] = useState('reception');
  const [staffPwd, setStaffPwd] = useState('');
  const [resetTargetId, setResetTargetId] = useState(null);
  const [resetPwd, setResetPwd] = useState('');
  const [editingStaffId, setEditingStaffId] = useState(null);
  const [editStaffName, setEditStaffName] = useState('');
  const [editStaffEmail, setEditStaffEmail] = useState('');
  const [editStaffPhone, setEditStaffPhone] = useState('');
  const [editStaffRole, setEditStaffRole] = useState('reception');

  useEffect(() => {
    fetchStaff()
      .then((list) => setStaffList(list.filter((member) => member.role !== 'owner')))
      .catch(() => {});
  }, []);

  async function handleCreateStaff(e) {
    e.preventDefault();
    try {
      const created = await createStaffAccount({
        name: staffName,
        email: staffEmail,
        phone: staffPhone,
        role: staffRole,
        password: staffPwd,
        doctorId: doctors[0]?.id,
      });
      if (created.role !== 'owner') setStaffList((prev) => [...prev, created]);
      setStaffName('');
      setStaffEmail('');
      setStaffPhone('');
      setStaffPwd('');
      setShowAddStaff(false);
      onNotify(`Staff account created for ${created.name}.`);
    } catch (err) {
      onNotify(err.message);
    }
  }

  async function handleResetStaffPassword(e, member) {
    e.preventDefault();
    try {
      await resetStaffPassword(member.id, resetPwd);
      setResetTargetId(null);
      setResetPwd('');
      onNotify(`Password reset for ${member.name}.`);
    } catch (err) {
      onNotify(err.message);
    }
  }

  async function handleDeleteStaff(member) {
    try {
      await deleteStaffAccount(member.id);
      setStaffList((prev) => prev.filter((item) => item.id !== member.id));
      if (resetTargetId === member.id) {
        setResetTargetId(null);
        setResetPwd('');
      }
      if (editingStaffId === member.id) {
        setEditingStaffId(null);
      }
      onNotify(`${member.name} deleted permanently.`);
    } catch (err) {
      onNotify(err.message);
    }
  }

  function startEditStaff(member) {
    setEditingStaffId(member.id);
    setEditStaffName(member.name || '');
    setEditStaffEmail(member.email || '');
    setEditStaffPhone(member.phone || '');
    setEditStaffRole(member.role || 'reception');
    setResetTargetId(null);
  }

  async function handleSaveStaff(e, member) {
    e.preventDefault();
    try {
      const updated = await updateStaffAccount(member.id, {
        name: editStaffName,
        email: editStaffEmail,
        phone: editStaffPhone,
        role: editStaffRole,
      });
      setStaffList((prev) => prev.map((item) => (item.id === member.id ? updated : item)));
      setEditingStaffId(null);
      onNotify(`${updated.name} updated.`);
    } catch (err) {
      onNotify(err.message);
    }
  }

  async function handleChangePassword(e) {
    e.preventDefault();
    if (!currentPwd || newPwd.length < 4) {
      onNotify('New password must be at least 4 characters.');
      return;
    }
    setChangingPwd(true);
    try {
      await changePassword(currentPwd, newPwd);
      setCurrentPwd('');
      setNewPwd('');
      onNotify('Password updated successfully.');
    } catch (err) {
      onNotify(err.message);
    } finally {
      setChangingPwd(false);
    }
  }

  async function toggleOnline() {
    try {
      const nextVal = !settings.onlineTokenEnabled;
      await updateSettings({ onlineTokenEnabled: nextVal });
      onNotify(`Online token booking turned ${nextVal ? 'on' : 'off'}.`);
    } catch (err) {
      onNotify(err.message);
    }
  }

  async function saveRules(e) {
    e.preventDefault();
    const cleanName = clinicName.trim() || selectedClinic?.name || 'Aapka Clinic';
    const nextLimit = Math.max(1, Number(limit) || 60);
    const nextTiming = timing.trim() || selectedClinic?.opdTiming || '10-2 · 5-9';
    try {
      await updateSettings({
        clinicName: cleanName,
        tokenLimit: nextLimit,
        opdTiming: nextTiming,
      });
      if (selectedClinic?.id) {
        await updateClinic(selectedClinic.id, {
          name: cleanName,
          tokenLimit: nextLimit,
          opdTiming: nextTiming,
        });
      }
      setEditingRule(false);
      onNotify('Clinic rules updated.');
    } catch (err) {
      onNotify(err.message);
    }
  }

  async function handleAddDoctor(e) {
    e.preventDefault();
    if (!docName.trim()) return;
    try {
      await addDoctor({
        clinicId: selectedClinic?.id,
        name: docName,
        opdName: docOpd,
        timing: docTime,
        avgConsultMins: Number(docMins) || 5,
      });
      setDocName('');
      setDocOpd('');
      setDocMins('5');
      setShowAddDoc(false);
      onNotify(`${docName} added.`);
    } catch (err) {
      onNotify(err.message);
    }
  }

  async function handleRemoveDoctor(doc) {
    try {
      await removeDoctor(doc.id);
      onNotify(`${doc.name} removed.`);
    } catch (err) {
      onNotify(err.message);
    }
  }

  function startEditDoctor(doc) {
    setEditingDocId(doc.id);
    setEditDocName(doc.name || '');
    setEditDocOpd(doc.opdName || '');
    setEditDocTime(doc.timing || '');
    setEditDocMins(String(doc.avgConsultMins || 5));
  }

  async function handleSaveDoctor(e, doc) {
    e.preventDefault();
    if (!editDocName.trim()) return;
    try {
      await updateDoctor(doc.id, {
        name: editDocName,
        opdName: editDocOpd,
        timing: editDocTime,
        avgConsultMins: Number(editDocMins) || 5,
      });
      setEditingDocId(null);
      onNotify(`${editDocName.trim()} updated.`);
    } catch (err) {
      onNotify(err.message);
    }
  }

  async function handleSaveOwnerProfile(e) {
    e.preventDefault();
    if (!staffUser?.id) return;
    setSavingOwnerProfile(true);
    try {
      const updated = await updateStaffAccount(staffUser.id, {
        name: ownerName,
        email: ownerEmail,
        phone: ownerPhone,
      });
      Object.assign(staffUser, updated);
      try {
        const storage = localStorage.getItem('aapka_clinic_staff_user') !== null ? localStorage : sessionStorage;
        storage.setItem('aapka_clinic_staff_user', JSON.stringify(staffUser));
      } catch {
        // Ignore storage errors; the server update has already completed.
      }
      setEditingOwnerProfile(false);
      onNotify('Owner profile updated.');
    } catch (err) {
      onNotify(err.message);
    } finally {
      setSavingOwnerProfile(false);
    }
  }

  async function handleSaveDoctorProfile(e) {
    e.preventDefault();
    if (!doctorProfile?.id || !doctorProfileName.trim()) return;
    setSavingDoctorProfile(true);
    try {
      await updateDoctor(doctorProfile.id, {
        name: doctorProfileName.trim(),
        opdName: doctorProfileOpd.trim(),
        timing: doctorProfileTiming.trim(),
        avgConsultMins: Number(doctorProfileMins) || 5,
      });
      setEditingDoctorProfile(false);
      onNotify('Doctor profile updated.');
    } catch (err) {
      onNotify(err.message);
    } finally {
      setSavingDoctorProfile(false);
    }
  }

  if (staffUser?.role === 'owner') {
    return (
      <div className="w-full min-w-0 flex-1 space-y-4 bg-slate-50 px-3 pb-24 pt-3 sm:flex-none sm:space-y-5 sm:rounded-2xl sm:px-0 sm:pb-0 sm:pt-0">
        <button type="button" onClick={onBack} className="ml-1 mt-2 hidden items-center rounded-full border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-600 shadow-sm hover:border-emerald-400 hover:text-emerald-700 sm:inline-flex">←&nbsp; Back</button>
        <div className="relative overflow-hidden rounded-2xl border border-slate-900/20 bg-gradient-to-br from-slate-950 via-slate-900 to-emerald-950 p-5 text-white shadow-sm sm:rounded-3xl sm:p-8 sm:shadow-lg">
          <div className="min-w-0 sm:pl-3"><p className="text-[11px] font-bold uppercase tracking-[0.2em] text-emerald-300">Owner settings</p><h2 className="mt-2 text-2xl font-bold leading-tight tracking-tight sm:text-4xl">Your account</h2><p className="mt-2 max-w-2xl text-sm leading-5 text-slate-300 sm:text-base sm:leading-6">Update your profile and keep your clinic access secure.</p></div>
        </div>
        <div className="hidden grid gap-4 lg:grid-cols-2">
          {(state.clinics || []).map((clinic) => (
            <div key={clinic.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-start justify-between gap-3"><div><h3 className="font-bold text-slate-900">{clinic.name}</h3><p className="mt-1 text-xs text-slate-500">{clinic.specialty}</p></div><span className="rounded-full bg-emerald-100 px-2.5 py-1 text-[10px] font-bold text-emerald-700">{clinic.onlineTokenEnabled ? 'Online' : 'Offline'}</span></div>
              <div className="mt-5 space-y-2 rounded-xl bg-slate-50 p-3 text-xs text-slate-600"><p><span className="font-semibold text-slate-800">Clinic ID:</span> {clinic.id}</p><p><span className="font-semibold text-slate-800">Address:</span> {clinic.address || 'Not set'}</p><p><span className="font-semibold text-slate-800">Phone:</span> {clinic.phone || 'Not set'}</p></div>
            </div>
          ))}
          <button type="button" className="min-h-44 rounded-2xl border-2 border-dashed border-slate-300 bg-white text-sm font-bold text-slate-500 hover:border-emerald-400 hover:text-emerald-700">+ Register new clinic</button>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-gradient-to-br from-white to-slate-50 p-5 shadow-sm sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-slate-400">Owner profile</p>
            <button type="button" onClick={() => setEditingOwnerProfile((value) => !value)} className="shrink-0 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 shadow-sm hover:border-emerald-400 hover:text-emerald-700">{editingOwnerProfile ? 'Cancel' : 'Edit profile'}</button>
          </div>
          <div className="mt-3 flex min-w-0 items-start gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-sm font-black text-emerald-700">{(staffUser.name || 'O').slice(0, 1).toUpperCase()}</div>
            <div className="min-w-0">
              <p className="break-words font-bold text-slate-900">{staffUser.name}</p>
              <p className="break-all text-sm text-slate-500">{staffUser.email || staffUser.phone}</p>
            </div>
          </div>
          {editingOwnerProfile && <form onSubmit={handleSaveOwnerProfile} className="mt-5 grid min-w-0 gap-3 lg:grid-cols-3">
            <input required value={ownerName} onChange={(e) => setOwnerName(e.target.value)} placeholder="Full name" className="min-h-11 w-full min-w-0 rounded-xl border border-slate-200 px-3 py-2.5 text-base sm:text-sm" />
            <input required type="email" value={ownerEmail} onChange={(e) => setOwnerEmail(e.target.value)} placeholder="Email" className="min-h-11 w-full min-w-0 rounded-xl border border-slate-200 px-3 py-2.5 text-base sm:text-sm" />
            <input required value={ownerPhone} onChange={(e) => setOwnerPhone(e.target.value)} placeholder="Phone number" className="min-h-11 w-full min-w-0 rounded-xl border border-slate-200 px-3 py-2.5 text-base sm:text-sm" />
            <button type="submit" disabled={savingOwnerProfile} className="min-h-11 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-60 lg:col-span-3">{savingOwnerProfile ? 'Saving…' : 'Save profile'}</button>
          </form>}
          <div className="mt-6 border-t border-slate-100 pt-5"><p className="text-sm font-bold text-slate-800">Password & security</p><p className="mt-1 text-xs text-slate-500">Use a strong password to protect owner access.</p></div>
          <div className="mt-3 flex flex-col gap-3 lg:flex-row lg:items-end">
            <form onSubmit={handleChangePassword} className="grid min-w-0 flex-1 gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]">
              <input type="password" required value={currentPwd} onChange={(e) => setCurrentPwd(e.target.value)} placeholder="Current password" className="min-h-11 w-full min-w-0 rounded-xl border border-slate-200 px-3 py-2.5 text-base sm:text-sm" />
              <input type="password" required minLength={4} value={newPwd} onChange={(e) => setNewPwd(e.target.value)} placeholder="New password" className="min-h-11 w-full min-w-0 rounded-xl border border-slate-200 px-3 py-2.5 text-base sm:text-sm" />
              <button type="submit" disabled={changingPwd} className="min-h-11 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-bold text-white hover:bg-slate-800 disabled:opacity-60">{changingPwd ? 'Saving…' : 'Change password'}</button>
            </form>
            <button type="button" onClick={onLogout} className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl border border-rose-200 bg-white px-4 py-2.5 text-sm font-bold text-rose-600 hover:bg-rose-50"><LogOut className="h-4 w-4" /> Log out</button>
          </div>
        </div>
      </div>
    );
  }

  if (staffUser?.role === 'doctor') {
    return (
      <div className="w-full flex-1 space-y-5 bg-slate-50 pb-24 sm:flex-none sm:rounded-2xl sm:pb-0">
        <div className="rounded-2xl bg-gradient-to-br from-slate-950 via-slate-900 to-emerald-950 p-5 text-white shadow-sm sm:p-6">
          <h2 className="text-lg font-bold leading-tight">Doctor Settings</h2>
          <p className="mt-2 text-sm text-slate-300">Manage your clinical profile and account access.</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-slate-400">Doctor profile</p>
              <div className="mt-3 flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-full bg-emerald-100 text-sm font-black text-emerald-700">{(doctorProfile?.name || staffUser.name || 'D').slice(0, 1).toUpperCase()}</div>
                <div><p className="font-bold text-slate-900">{doctorProfile?.name || staffUser.name}</p><p className="text-sm text-slate-500">{staffUser.email || staffUser.phone}</p></div>
              </div>
            </div>
            <button type="button" onClick={() => setEditingDoctorProfile((value) => !value)} className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 shadow-sm hover:border-emerald-400 hover:text-emerald-700">{editingDoctorProfile ? 'Cancel' : 'Edit profile'}</button>
          </div>
          {!editingDoctorProfile && doctorProfile && <div className="mt-5 grid gap-3 rounded-xl bg-slate-50 p-4 text-sm sm:grid-cols-3"><div><p className="text-xs font-semibold uppercase text-slate-400">Department</p><p className="mt-1 font-semibold text-slate-800">{doctorProfile.opdName || 'General OPD'}</p></div><div><p className="text-xs font-semibold uppercase text-slate-400">OPD timing</p><p className="mt-1 font-semibold text-slate-800">{doctorProfile.timing || 'Not set'}</p></div><div><p className="text-xs font-semibold uppercase text-slate-400">Consultation</p><p className="mt-1 font-semibold text-slate-800">{doctorProfile.avgConsultMins || 5} min average</p></div></div>}
          {editingDoctorProfile && <form onSubmit={handleSaveDoctorProfile} className="mt-5 grid gap-2 sm:grid-cols-2"><input required value={doctorProfileName} onChange={(e) => setDoctorProfileName(e.target.value)} placeholder="Full name" className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm" /><input value={doctorProfileOpd} onChange={(e) => setDoctorProfileOpd(e.target.value)} placeholder="Department / OPD" className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm" /><input value={doctorProfileTiming} onChange={(e) => setDoctorProfileTiming(e.target.value)} placeholder="OPD timing" className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm" /><input type="number" min={1} max={60} value={doctorProfileMins} onChange={(e) => setDoctorProfileMins(e.target.value)} placeholder="Average consultation minutes" className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm" /><button type="submit" disabled={savingDoctorProfile} className="rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-emerald-700 disabled:opacity-60 sm:col-span-2">{savingDoctorProfile ? 'Saving…' : 'Save profile'}</button></form>}
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"><p className="text-sm font-bold text-slate-800">Password & security</p><p className="mt-1 text-xs text-slate-500">Use a strong password to protect your doctor account.</p><div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end"><form onSubmit={handleChangePassword} className="grid min-w-0 flex-1 gap-2 sm:grid-cols-[1fr_1fr_auto]"><input type="password" required value={currentPwd} onChange={(e) => setCurrentPwd(e.target.value)} placeholder="Current password" className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm" /><input type="password" required minLength={4} value={newPwd} onChange={(e) => setNewPwd(e.target.value)} placeholder="New password" className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm" /><button type="submit" disabled={changingPwd} className="rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-bold text-white">{changingPwd ? 'Saving…' : 'Change password'}</button></form><button type="button" onClick={onLogout} className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl border border-rose-200 px-4 py-2.5 text-sm font-bold text-rose-600 hover:bg-rose-50"><LogOut className="h-4 w-4" /> Log out</button></div></div>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-6xl min-w-0 flex-1 overflow-hidden rounded-2xl border border-slate-200 bg-white pb-20 shadow-sm sm:flex-none sm:pb-0">
      <div className="bg-gradient-to-br from-slate-950 via-slate-900 to-emerald-950 p-4 text-white sm:px-5 sm:py-5">
        <h2 className="text-lg font-bold leading-tight">
          {staffUser?.role === 'owner' ? 'Owner settings' : 'Clinic settings'}
        </h2>
        <p className="mt-1 text-xs text-slate-300">
          {staffUser?.role === 'owner'
            ? `${selectedClinic?.name || 'Clinic'} options`
            : 'Configure this clinic workspace'}
        </p>
      </div>

      <div className="divide-y divide-slate-100 bg-white px-4 py-2 sm:px-6">
        {staffUser?.role === 'owner' && (
          <div className="my-4 rounded-xl border border-blue-100 bg-blue-50 px-4 py-3 text-xs leading-5 text-blue-800">
            Owner access is enabled across the clinic network. These options apply to {selectedClinic?.name || 'the selected clinic'}.
          </div>
        )}
        {selectedClinic && (staffUser?.role === 'clinic_admin' || staffUser?.role === 'owner') && (
          <div className="py-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-slate-800">Clinic details</p>
                <p className="text-xs text-slate-500">
                  {selectedClinic.name}
                  {selectedClinic.specialty ? ` · ${selectedClinic.specialty}` : ''}
                  {selectedClinic.address ? ` · ${selectedClinic.address}` : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setClinicDetailName(selectedClinic.name || '');
                  setClinicSpecialty(selectedClinic.specialty || '');
                  setClinicAddress(selectedClinic.address || '');
                  setClinicPhone(selectedClinic.phone || '');
                  setClinicEmail(selectedClinic.email || '');
                  setEditingClinicDetails((v) => !v);
                }}
                className="shrink-0 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:border-emerald-400 hover:text-emerald-700"
              >
                {editingClinicDetails ? 'Cancel' : 'Edit'}
              </button>
            </div>
            {editingClinicDetails && (
              <form onSubmit={handleSaveClinicDetails} className="mt-3 grid gap-2.5 sm:grid-cols-2">
                <input required value={clinicDetailName} onChange={(e) => setClinicDetailName(e.target.value)} placeholder="Clinic name" className="rounded-xl border border-slate-200 px-3 py-2 text-xs sm:text-sm" />
                <input value={clinicSpecialty} onChange={(e) => setClinicSpecialty(e.target.value)} placeholder="Specialty (e.g. General Medicine)" className="rounded-xl border border-slate-200 px-3 py-2 text-xs sm:text-sm" />
                <input value={clinicAddress} onChange={(e) => setClinicAddress(e.target.value)} placeholder="Address" className="rounded-xl border border-slate-200 px-3 py-2 text-xs sm:text-sm sm:col-span-2" />
                <input value={clinicPhone} onChange={(e) => setClinicPhone(e.target.value)} placeholder="Phone" className="rounded-xl border border-slate-200 px-3 py-2 text-xs sm:text-sm" />
                <input type="email" value={clinicEmail} onChange={(e) => setClinicEmail(e.target.value)} placeholder="Email" className="rounded-xl border border-slate-200 px-3 py-2 text-xs sm:text-sm" />
                <button type="submit" disabled={savingClinicDetails} className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-60 sm:col-span-2">
                  {savingClinicDetails ? 'Saving…' : 'Save clinic details'}
                </button>
              </form>
            )}
          </div>
        )}
        {/* Online Token Toggle */}
        <div className="flex items-center justify-between py-4">
          <span className="text-sm font-semibold text-slate-800">Online token</span>
          <button
            type="button"
            onClick={toggleOnline}
            className={`relative h-7 w-12 rounded-full transition ${
              settings.onlineTokenEnabled ? 'bg-emerald-600' : 'bg-slate-300'
            }`}
          >
            <span
              className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-all ${
                settings.onlineTokenEnabled ? 'left-6' : 'left-1'
              }`}
            />
          </button>
        </div>

        {/* AI Voice / IVR Call Booking */}
        <div className="py-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <span className="flex items-center gap-1.5 text-sm font-semibold text-slate-800">
                <Phone className="h-4 w-4 text-indigo-600" />
                Call / IVR booking
              </span>
              <p className="mt-0.5 text-xs text-slate-500">
                AI voice &amp; phone call token booking.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowCallConfig((prev) => !prev)}
                className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                {showCallConfig ? 'Hide' : 'Configure'}
              </button>
              <button
                type="button"
                onClick={toggleCallBooking}
                className={`relative h-7 w-12 rounded-full transition ${
                  settings.callBookingEnabled !== false ? 'bg-indigo-600' : 'bg-slate-300'
                }`}
              >
                <span
                  className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-all ${
                    settings.callBookingEnabled !== false ? 'left-6' : 'left-1'
                  }`}
                />
              </button>
            </div>
          </div>

          {showCallConfig && (
            <div className="mt-3 space-y-4 rounded-xl border border-slate-200 bg-slate-50 p-3.5">
              <form onSubmit={handleSaveCallConfig} className="grid gap-2.5 sm:grid-cols-2">
                <div>
                  <label className="text-[11px] font-bold text-slate-500">BOOKING PHONE NUMBER</label>
                  <input
                    type="tel"
                    value={callPhone}
                    onChange={(e) => setCallPhone(e.target.value)}
                    placeholder="+91 98765 43210"
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs sm:text-sm"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-slate-500">WEBHOOK SECRET (OPTIONAL)</label>
                  <input
                    type="text"
                    value={callSecret}
                    onChange={(e) => setCallSecret(e.target.value)}
                    placeholder="x-webhook-secret"
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs sm:text-sm"
                  />
                </div>
                <div className="sm:col-span-2 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-emerald-50/70 px-3 py-2">
                  <div className="min-w-0">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">AI Voice Webhook (Twilio)</p>
                    <p className="truncate font-mono text-[11px] text-emerald-950">
                      {/^https?:\/\//i.test(getApiUrl('/api/webhooks/ai-voice'))
                        ? getApiUrl('/api/webhooks/ai-voice')
                        : `${typeof window !== 'undefined' ? window.location.origin : ''}${getApiUrl('/api/webhooks/ai-voice')}`}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const p = getApiUrl('/api/webhooks/ai-voice');
                      const url = /^https?:\/\//i.test(p) ? p : `${window.location.origin}${p}`;
                      navigator.clipboard?.writeText(url);
                      onNotify('AI Voice Webhook URL copied.');
                    }}
                    className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-700"
                  >
                    <Copy className="h-3 w-3" /> Copy
                  </button>
                </div>
                <div className="sm:col-span-2 rounded-lg border border-amber-200 bg-amber-50/70 px-3 py-2 text-[11px] text-amber-950">
                  <p className="font-bold">Normal SIM Forwarding ({callPhone || '+91 ...'})</p>
                  <p className="mt-0.5 text-amber-900">
                    Dial <span className="font-mono font-semibold">*21*&lt;VirtualNo&gt;#</span> (all calls) or
                    <span className="ml-1 font-mono font-semibold">*61*&lt;VirtualNo&gt;#</span> (unanswered). Off: <span className="font-mono font-semibold">##21#</span> / <span className="font-mono font-semibold">##61#</span>.
                  </p>
                </div>
                <button
                  type="submit"
                  disabled={savingCallConfig}
                  className="sm:col-span-2 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-bold text-white hover:bg-indigo-700 disabled:opacity-60"
                >
                  {savingCallConfig ? 'Saving…' : 'Save Call Booking Settings'}
                </button>
              </form>

              <form onSubmit={handleSimulateCall} className="space-y-2.5 border-t border-slate-200 pt-3">
                <p className="text-xs font-bold text-slate-700">Test Call Booking Simulator</p>
                <div className="grid gap-2 sm:grid-cols-2">
                  <input
                    type="text"
                    value={simName}
                    onChange={(e) => setSimName(e.target.value)}
                    placeholder="Caller name (optional)"
                    className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs"
                  />
                  <input
                    type="tel"
                    value={simPhone}
                    onChange={(e) => setSimPhone(e.target.value)}
                    placeholder="Caller phone (e.g. 9876543210)"
                    className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs"
                  />
                  <select
                    value={simDoctorId}
                    onChange={(e) => setSimDoctorId(e.target.value)}
                    className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs"
                  >
                    {doctors.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name} ({d.opdName})
                      </option>
                    ))}
                  </select>
                  <select
                    value={simDay}
                    onChange={(e) => setSimDay(e.target.value)}
                    className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs"
                  >
                    <option value="today">Today</option>
                    <option value="tomorrow">Tomorrow</option>
                  </select>
                </div>
                <input
                  type="text"
                  value={simTranscript}
                  onChange={(e) => setSimTranscript(e.target.value)}
                  placeholder="Call transcript / note (optional)"
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs"
                />
                <button
                  type="submit"
                  disabled={simRunning}
                  className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-bold text-white hover:bg-slate-800 disabled:opacity-60"
                >
                  {simRunning ? 'Simulating…' : 'Simulate Incoming Call Booking'}
                </button>
                {simResult?.token && (
                  <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-2.5 text-xs text-emerald-900">
                    <p className="font-bold">Booked Token #{simResult.token.number} ({simResult.token.patientName})</p>
                    <p className="mt-1 text-[11px] text-emerald-800">EN: {simResult.spokenReplyEn}</p>
                    <p className="mt-0.5 text-[11px] text-emerald-800">HI: {simResult.spokenReplyHi}</p>
                  </div>
                )}
              </form>

              {(state.callBookings || []).length > 0 && (
                <div className="border-t border-slate-200 pt-3">
                  <p className="mb-2 text-xs font-bold text-slate-700">Recent Call Bookings</p>
                  <div className="max-h-40 space-y-1.5 overflow-y-auto">
                    {(state.callBookings || []).slice(0, 8).map((cb) => (
                      <div key={cb.id} className="flex items-center justify-between gap-2 rounded-lg bg-white px-2.5 py-1.5 text-[11px] border border-slate-200">
                        <div className="min-w-0">
                          <span className="font-semibold text-slate-800">
                            {cb.tokenNumber ? `#${cb.tokenNumber} · ` : ''}{cb.patientName || cb.callerPhone}
                          </span>
                          <span className="ml-1.5 text-slate-400">({cb.callerPhone}) · {cb.provider}</span>
                        </div>
                        <span className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-bold ${cb.status === 'BOOKED' ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'}`}>
                          {cb.status}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Token Limit & OPD Timing */}
        {!editingRule ? (
          <>
            <div
              onClick={() => setEditingRule(true)}
              className="flex cursor-pointer items-center justify-between py-4 hover:bg-slate-50"
            >
              <span className="text-sm font-semibold text-slate-800">Token limit</span>
              <span className="text-sm font-bold text-emerald-600">
                {selectedClinic?.tokenLimit ?? settings.tokenLimit} / day
              </span>
            </div>
            <div
              onClick={() => setEditingRule(true)}
              className="flex cursor-pointer items-center justify-between py-4 hover:bg-slate-50"
            >
              <span className="text-sm font-semibold text-slate-800">OPD timing</span>
              <span className="text-sm font-bold text-emerald-600">{selectedClinic?.opdTiming || settings.opdTiming}</span>
            </div>
          </>
        ) : (
          <form onSubmit={saveRules} className="space-y-3 py-4">
            <div>
              <label className="text-[11px] font-bold text-slate-400">CLINIC NAME</label>
              <input
                type="text"
                value={clinicName}
                onChange={(e) => setClinicName(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-1.5 text-sm"
              />
            </div>
            <div>
              <label className="text-[11px] font-bold text-slate-400">TOKEN LIMIT (PER DAY)</label>
              <input
                type="number"
                value={limit}
                onChange={(e) => setLimit(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-1.5 text-sm"
              />
            </div>
            <div>
              <label className="text-[11px] font-bold text-slate-400">OPD TIMING</label>
              <input
                type="text"
                value={timing}
                onChange={(e) => setTiming(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-1.5 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingRule(false)}
                className="rounded-lg px-3 py-1 text-xs font-semibold text-slate-500"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1 text-xs font-bold text-white"
              >
                <Check className="h-3.5 w-3.5" /> Save
              </button>
            </div>
          </form>
        )}

        {/* Doctors */}
        <div className="py-4">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-slate-800">Doctors</span>
            <div className="flex items-center gap-2">
              <span className="text-sm font-bold text-emerald-600">{doctors.length}</span>
              <button
                type="button"
                onClick={() => setShowAddDoc(!showAddDoc)}
                className="rounded-lg bg-emerald-50 p-1 text-emerald-700 hover:bg-emerald-100"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="mt-3 space-y-2">
            {doctors.map((doc) => (
              <div key={doc.id} className="rounded-xl bg-slate-50 px-3 py-2 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate font-bold text-slate-800">{doc.name}</p>
                    <p className="truncate text-slate-500">
                      {doc.opdName} · {doc.timing}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <button
                      type="button"
                      aria-label={`Edit ${doc.name}`}
                      title="Edit doctor"
                      onClick={() =>
                        editingDocId === doc.id ? setEditingDocId(null) : startEditDoctor(doc)
                      }
                      className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-100"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete ${doc.name}`}
                      title="Delete permanently"
                      onClick={() => handleRemoveDoctor(doc)}
                      className="rounded-lg border border-rose-200 bg-white p-1.5 text-rose-600 hover:bg-rose-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {editingDocId === doc.id && (
                  <form
                    onSubmit={(e) => handleSaveDoctor(e, doc)}
                    className="mt-2.5 space-y-2 border-t border-slate-200 pt-2.5"
                  >
                    <input
                      type="text"
                      required
                      value={editDocName}
                      onChange={(e) => setEditDocName(e.target.value)}
                      placeholder="Doctor name"
                      className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                    />
                    <input
                      type="text"
                      value={editDocOpd}
                      onChange={(e) => setEditDocOpd(e.target.value)}
                      placeholder="OPD name"
                      className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="text"
                        value={editDocTime}
                        onChange={(e) => setEditDocTime(e.target.value)}
                        placeholder="Timing"
                        className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                      />
                      <input
                        type="number"
                        min={1}
                        max={60}
                        value={editDocMins}
                        onChange={(e) => setEditDocMins(e.target.value)}
                        placeholder="Avg mins"
                        className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                      />
                    </div>
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingDocId(null)}
                        className="rounded-lg px-2.5 py-1 text-xs font-semibold text-slate-500 hover:bg-slate-200/70"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        className="flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1 text-xs font-bold text-white hover:bg-emerald-700"
                      >
                        <Check className="h-3.5 w-3.5" /> Save
                      </button>
                    </div>
                  </form>
                )}
              </div>
            ))}
          </div>

          {showAddDoc && (
            <form onSubmit={handleAddDoctor} className="mt-3 space-y-2 rounded-xl border border-slate-200 p-3">
              <input
                type="text"
                value={docName}
                onChange={(e) => setDocName(e.target.value)}
                placeholder="Doctor name"
                required
                className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs"
              />
              <input
                type="text"
                value={docOpd}
                onChange={(e) => setDocOpd(e.target.value)}
                placeholder="OPD (e.g. Dental OPD)"
                className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs"
              />
              <input
                type="text"
                value={docTime}
                onChange={(e) => setDocTime(e.target.value)}
                placeholder="Timing (e.g. 5 PM – 9 PM)"
                className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs"
              />
              <input
                type="number"
                min={1}
                max={60}
                value={docMins}
                onChange={(e) => setDocMins(e.target.value)}
                placeholder="Avg consult mins (e.g. 5)"
                className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs"
              />
              <button
                type="submit"
                className="w-full rounded-lg bg-emerald-600 py-1.5 text-xs font-bold text-white"
              >
                Add Doctor
              </button>
            </form>
          )}
        </div>

        {/* Staff Accounts (Admin Only) */}
        {(staffUser?.role === 'clinic_admin' || staffUser?.role === 'owner') && (
        <div className="py-4">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-slate-800">Staff accounts</span>
            <div className="flex items-center gap-2">
              <span className="text-sm font-bold text-emerald-600">{staffList.length}</span>
              <button
                type="button"
                onClick={() => setShowAddStaff(!showAddStaff)}
                className="rounded-lg bg-emerald-50 p-1 text-emerald-700 hover:bg-emerald-100"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="mt-3 space-y-2">
            {staffList.map((member) => (
              <div key={member.id} className="rounded-xl bg-slate-50 px-3 py-3 text-xs">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-bold text-slate-800">
                      {member.name} ·{' '}
                      <span className="font-semibold text-emerald-700">
                        {STAFF_ROLE_LABELS[member.role] || member.role}
                      </span>
                    </p>
                    <p className="truncate text-slate-500">
                      {member.email} · +91 {member.phone}
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-wrap items-center gap-2 sm:justify-end">
                    <button
                      type="button"
                      onClick={() => {
                        setResetTargetId(resetTargetId === member.id ? null : member.id);
                        setEditingStaffId(null);
                        setResetPwd('');
                      }}
                      className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                    >
                      Reset password
                    </button>
                    <button
                      type="button"
                      aria-label={`Edit ${member.name}`}
                      title="Edit staff"
                      onClick={() =>
                        editingStaffId === member.id ? setEditingStaffId(null) : startEditStaff(member)
                      }
                      className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-100"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    {member.id !== staffUser?.id && (
                      <button
                        type="button"
                        aria-label={`Delete ${member.name}`}
                        title="Delete permanently"
                        onClick={() => handleDeleteStaff(member)}
                        className="rounded-lg border border-rose-200 bg-white p-1.5 text-rose-600 hover:bg-rose-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
                {editingStaffId === member.id && (
                  <form
                    onSubmit={(e) => handleSaveStaff(e, member)}
                    className="mt-2.5 space-y-2 border-t border-slate-200 pt-2.5"
                  >
                    <input
                      type="text"
                      required
                      value={editStaffName}
                      onChange={(e) => setEditStaffName(e.target.value)}
                      placeholder="Full name"
                      className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                    />
                    <input
                      type="email"
                      required
                      value={editStaffEmail}
                      onChange={(e) => setEditStaffEmail(e.target.value)}
                      placeholder="Email address"
                      className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="tel"
                        maxLength={10}
                        required
                        value={editStaffPhone}
                        onChange={(e) => setEditStaffPhone(e.target.value.replace(/\D/g, ''))}
                        placeholder="10-digit mobile"
                        className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                      />
                      <select
                        value={editStaffRole}
                        onChange={(e) => setEditStaffRole(e.target.value)}
                        className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800"
                      >
                        <option value="reception">Reception</option>
                        <option value="doctor">Doctor</option>
                        <option value="clinic_admin">Clinic Admin</option>
                      </select>
                    </div>
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingStaffId(null)}
                        className="rounded-lg px-2.5 py-1 text-xs font-semibold text-slate-500 hover:bg-slate-200/70"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        className="flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1 text-xs font-bold text-white hover:bg-emerald-700"
                      >
                        <Check className="h-3.5 w-3.5" /> Save
                      </button>
                    </div>
                  </form>
                )}
                {resetTargetId === member.id && (
                  <form
                    onSubmit={(e) => handleResetStaffPassword(e, member)}
                    className="mt-2 flex gap-2"
                  >
                    <input
                      type="password"
                      minLength={4}
                      required
                      value={resetPwd}
                      onChange={(e) => setResetPwd(e.target.value)}
                      placeholder="New password (min 4 chars)"
                      className="flex-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs focus:border-emerald-600 focus:outline-none"
                    />
                    <button
                      type="submit"
                      className="rounded-lg bg-emerald-600 px-3 py-1 text-xs font-bold text-white hover:bg-emerald-700"
                    >
                      Save
                    </button>
                  </form>
                )}
              </div>
            ))}
          </div>

          {showAddStaff && (
            <form onSubmit={handleCreateStaff} className="mt-3 space-y-2 rounded-xl border border-slate-200 p-3">
              <input
                type="text"
                required
                value={staffName}
                onChange={(e) => setStaffName(e.target.value)}
                placeholder="Full name"
                className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs"
              />
              <input
                type="email"
                required
                value={staffEmail}
                onChange={(e) => setStaffEmail(e.target.value)}
                placeholder="Email address"
                className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs"
              />
              <input
                type="tel"
                maxLength={10}
                required
                value={staffPhone}
                onChange={(e) => setStaffPhone(e.target.value.replace(/\D/g, ''))}
                placeholder="10-digit mobile number"
                className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs"
              />
              <select
                value={staffRole}
                onChange={(e) => setStaffRole(e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800"
              >
                <option value="reception">Reception</option>
                <option value="doctor">Doctor</option>
                <option value="clinic_admin">Clinic Admin</option>
              </select>
              <input
                type="password"
                minLength={4}
                required
                value={staffPwd}
                onChange={(e) => setStaffPwd(e.target.value)}
                placeholder="Initial password (min 4 chars)"
                className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs"
              />
              <button
                type="submit"
                className="w-full rounded-lg bg-emerald-600 py-1.5 text-xs font-bold text-white"
              >
                Create Staff Account
              </button>
            </form>
          )}
        </div>
        )}

        {/* Account Password */}
        <div className="py-4">
          <p className="text-sm font-semibold text-slate-800">Change password</p>
          <div className="mt-3 flex flex-col gap-2">
            <form onSubmit={handleChangePassword} className="space-y-2">
              <input
                type="password"
                value={currentPwd}
                onChange={(e) => setCurrentPwd(e.target.value)}
                placeholder="Current password"
                required
                className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs focus:border-emerald-600 focus:outline-none"
              />
              <input
                type="password"
                value={newPwd}
                onChange={(e) => setNewPwd(e.target.value)}
                placeholder="New password (min 4 chars)"
                minLength={4}
                required
                className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs focus:border-emerald-600 focus:outline-none"
              />
              <button
                type="submit"
                disabled={changingPwd}
                className="inline-flex w-full items-center justify-center rounded-xl border border-slate-300 bg-white py-2.5 text-xs font-bold text-slate-900 hover:bg-slate-50 disabled:opacity-60"
              >
                {changingPwd ? 'Updating...' : 'Update password'}
              </button>
            </form>
            <button
              type="button"
              onClick={onLogout}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-rose-200 py-2.5 text-xs font-bold text-rose-600 hover:bg-rose-50"
            >
              <LogOut className="h-4 w-4" /> Log out
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function StaffLoginScreen({ currentUser, onLoginSuccess, onLogout, onNavigate, onNotify }) {
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [capsLockOn, setCapsLockOn] = useState(false);
  const [slowWakeup, setSlowWakeup] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const identifierInputRef = useRef(null);

  useEffect(() => {
    if (!currentUser) {
      identifierInputRef.current?.focus();
    }
  }, [currentUser]);

  async function handleLogin(e) {
    e.preventDefault();
    setError('');
    const trimmed = identifier.trim();
    if (!trimmed) {
      return setError('Please enter your email or mobile number.');
    }
    if (trimmed.includes('@')) {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
        return setError('Please enter a valid email address.');
      }
    } else if (trimmed.replace(/\D/g, '').length < 10) {
      return setError('Please enter a valid email or 10-digit mobile number.');
    }
    if (!password) {
      return setError('Please enter your password.');
    }
    setLoading(true);
    setSlowWakeup(false);
    const slowTimer = setTimeout(() => setSlowWakeup(true), 3000);
    try {
      const res = await staffLogin({ identifier: trimmed, password });
      onLoginSuccess(res.user, res.token, true);
      onNotify(`${res.user.name} (${STAFF_ROLE_LABELS[res.user.role] || res.user.role}) logged in.`);
    } catch (err) {
      setError(err.message);
    } finally {
      clearTimeout(slowTimer);
      setSlowWakeup(false);
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto flex min-h-screen w-full max-w-2xl flex-col justify-start rounded-none border-0 bg-gradient-to-b from-white via-white to-slate-50 px-5 pb-8 pt-6 shadow-none sm:min-h-0 sm:w-full sm:justify-center sm:rounded-3xl sm:border sm:border-slate-200 sm:p-10 sm:shadow-sm">
      <div className="flex items-center">
        <img
          src="/logo.png"
          alt="Aapka Clinic"
          className="h-14 w-auto object-contain"
        />
      </div>

      <div className="mt-8">
        <h2 className="text-3xl font-bold tracking-tight text-slate-900">Welcome back</h2>
        <p className="mt-2 max-w-xl text-base leading-7 text-slate-600">
          Sign in securely to access your clinic workspace.
        </p>
      </div>

      {currentUser ? (
        <div className="mt-6 space-y-4 rounded-2xl border border-slate-200 bg-slate-50/70 p-5">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-800">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-slate-900">{currentUser.name}</p>
              <p className="text-xs font-semibold text-emerald-800">
                {STAFF_ROLE_LABELS[currentUser.role] || currentUser.role}
              </p>
              <p className="truncate text-xs text-slate-500">
                {currentUser.email ? `${currentUser.email} · ` : ''}+91 {currentUser.phone}
              </p>
            </div>
          </div>

          <div className="space-y-2.5 pt-1">
            {onNavigate && (
              <button
                type="button"
                onClick={() => {
                  if (currentUser.role === 'reception') onNavigate(4);
                  else if (currentUser.role === 'doctor') onNavigate(7);
                  else if (currentUser.role === 'clinic_admin' || currentUser.role === 'owner') onNavigate(10);
                }}
                className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-emerald-800 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-700"
              >
                {currentUser.role === 'reception'
                  ? 'Open reception'
                  : currentUser.role === 'doctor'
                  ? 'Open doctor console'
                  : currentUser.role === 'owner'
                  ? 'Open owner dashboard'
                  : 'Open clinic admin'}
                <ArrowRight className="h-4 w-4" />
              </button>
            )}
            <button
              type="button"
              onClick={onLogout}
              className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white py-2.5 text-sm font-semibold text-slate-700 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700"
            >
              <LogOut className="h-4 w-4" />
              Sign out
            </button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleLogin} className="mt-6 flex flex-1 flex-col space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              Email or mobile
            </label>
            <div className="flex items-center rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 transition focus-within:border-emerald-700 focus-within:ring-2 focus-within:ring-emerald-700/15">
              <User className="mr-2.5 h-4 w-4 shrink-0 text-slate-400" />
              <input
                ref={identifierInputRef}
                type="text"
                autoComplete="username"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="Enter email or mobile number"
                className="w-full bg-transparent text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              Password
            </label>
            <div className="flex items-center rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 transition focus-within:border-emerald-700 focus-within:ring-2 focus-within:ring-emerald-700/15">
              <Lock className="mr-2.5 h-4 w-4 shrink-0 text-slate-400" />
              <input
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                onKeyDown={(e) => setCapsLockOn(Boolean(e.getModifierState?.('CapsLock')))}
                onKeyUp={(e) => setCapsLockOn(Boolean(e.getModifierState?.('CapsLock')))}
                placeholder="Enter your password"
                className="w-full bg-transparent text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none"
              />
              <button
                type="button"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                onClick={() => setShowPassword((prev) => !prev)}
                className="ml-2 rounded-md p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            {capsLockOn && (
              <p className="mt-1 text-[11px] font-medium text-amber-700">Caps Lock is on</p>
            )}
          </div>

          {slowWakeup && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-800">
              Waking up clinic database, please wait...
            </div>
          )}

          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="mt-2 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-emerald-800 px-5 py-3 text-sm font-semibold text-white transition hover:bg-emerald-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading ? 'Signing in...' : 'Sign in'}
            {!loading && <ArrowRight className="h-4 w-4" />}
          </button>
        </form>
      )}
    </div>
  );
}
