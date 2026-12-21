import React, { useState } from 'react';
import { ClipboardList, UserPlus } from 'lucide-react';
import {
  Search,
  User,
  ChevronRight,
  Printer,
  MessageSquare,
  CheckCircle2,
  UserCheck,
  UserX,
  Play,
  XCircle,
} from 'lucide-react';
import { bookToken, updateToken } from '../api.js';
import { getDayLabel, getStatusLabel } from '../displayText.js';

const STATUS_BADGE = {
  IN_PROGRESS: 'bg-emerald-100 text-emerald-700',
  WAITING: 'bg-amber-100 text-amber-700',
  NO_SHOW: 'bg-slate-200 text-slate-600',
  COMPLETED: 'bg-blue-100 text-blue-700',
  CANCELLED: 'bg-rose-100 text-rose-700',
};

export function TodayQueueScreen({ state, onNotify }) {
  const [dayFilter, setDayFilter] = useState('today');
  const [doctorFilter, setDoctorFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('active');

  const dayAllTokens = state.tokens.filter(
    (t) => t.day === dayFilter && t.status !== 'CANCELLED'
  );
  const waitingCount = dayAllTokens.filter((t) => t.status === 'WAITING').length;
  const arrivedCount = dayAllTokens.filter((t) => t.arrived && t.status === 'WAITING').length;
  const inCabinCount = dayAllTokens.filter((t) => t.status === 'IN_PROGRESS').length;
  const completedCount = dayAllTokens.filter((t) => t.status === 'COMPLETED').length;

  const filteredTokens = dayAllTokens
    .filter((t) => (doctorFilter === 'all' ? true : t.doctorId === doctorFilter))
    .filter((t) => {
      if (statusFilter === 'active') return t.status !== 'COMPLETED';
      return true;
    })
    .filter((t) => {
      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();
      return (
        t.patientName.toLowerCase().includes(q) ||
        t.phone.includes(q) ||
        String(t.number).includes(q)
      );
    })
    .sort((a, b) => a.number - b.number);

  async function handleStatusChange(token, newStatus) {
    try {
      await updateToken(token.id, { status: newStatus });
      onNotify(`Token #${token.number} status: ${getStatusLabel(newStatus)}.`);
    } catch (err) {
      onNotify(err.message);
    }
  }

  async function toggleArrived(token) {
    try {
      await updateToken(token.id, { arrived: !token.arrived });
      onNotify(
        !token.arrived
          ? `Token #${token.number} (${token.patientName}) marked as arrived.`
          : `Arrival status cleared for token #${token.number}.`
      );
    } catch (err) {
      onNotify(err.message);
    }
  }

  return (
    <div className="w-full min-w-0 flex-1 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm sm:flex-none">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-gradient-to-br from-slate-950 via-slate-900 to-emerald-950 p-4 text-white sm:px-5 sm:py-5">
        <div className="flex items-center gap-3">
          <ClipboardList className="h-5 w-5 text-emerald-400" />
          <h2 className="text-lg font-bold leading-tight">
            {getDayLabel(dayFilter)}'s Queue
          </h2>
          <div className="flex rounded-lg bg-white/10 p-0.5 text-[11px] font-semibold">
            {['today', 'tomorrow'].map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setDayFilter(d)}
                className={`rounded-md px-2.5 py-0.5 capitalize transition ${
                  dayFilter === d ? 'bg-white text-slate-900' : 'text-slate-200'
                }`}
              >
                {getDayLabel(d)}
              </button>
            ))}
          </div>
        </div>
        <span className="text-xs font-bold tracking-widest text-emerald-100">
          {dayAllTokens.length} PATIENTS
        </span>
      </div>

      {/* Live Queue Summary Strip */}
      <div className="grid grid-cols-4 divide-x divide-slate-100 border-b border-slate-100 bg-white text-center text-[11px]">
        <div className="py-2">
          <span className="font-bold text-slate-900">{inCabinCount}</span>{' '}
          <span className="text-slate-500">Cabin</span>
        </div>
        <div className="py-2">
          <span className="font-bold text-amber-600">{waitingCount}</span>{' '}
          <span className="text-slate-500">Waiting</span>
        </div>
        <div className="py-2">
          <span className="font-bold text-emerald-600">{arrivedCount}</span>{' '}
          <span className="text-slate-500">Arrived</span>
        </div>
        <div className="py-2">
          <span className="font-bold text-blue-600">{completedCount}</span>{' '}
          <span className="text-slate-500">Done</span>
        </div>
      </div>

      {/* Filters */}
      <div className="grid grid-cols-1 gap-3 border-b border-slate-100 bg-slate-50 px-4 py-4 sm:flex sm:flex-wrap sm:items-center sm:px-6 sm:py-3">
        <div className="relative min-w-0 flex-1 sm:min-w-[200px]">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by name or token number..."
            className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-xs focus:border-emerald-500 focus:outline-none sm:text-sm"
          />
        </div>

        <select
          value={doctorFilter}
          onChange={(e) => setDoctorFilter(e.target.value)}
          className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-semibold text-slate-700 focus:border-emerald-500 focus:outline-none sm:w-auto"
        >
          <option value="all">All doctors</option>
          {state.doctors.map((d) => (
            <option key={d.id} value={d.id}>
              {d.name} ({d.opdName})
            </option>
          ))}
        </select>

        <div className="flex w-full rounded-xl border border-slate-200 bg-white p-0.5 text-xs font-semibold sm:w-auto">
          <button
            type="button"
            onClick={() => setStatusFilter('active')}
            className={`flex-1 rounded-lg px-3 py-2.5 sm:flex-none sm:py-1.5 ${
              statusFilter === 'active' ? 'bg-slate-900 text-white' : 'text-slate-600'
            }`}
          >
            Active Queue
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter('all')}
            className={`flex-1 rounded-lg px-3 py-2.5 sm:flex-none sm:py-1.5 ${
              statusFilter === 'all' ? 'bg-slate-900 text-white' : 'text-slate-600'
            }`}
          >
            All ({dayAllTokens.length})
          </button>
        </div>
      </div>

      {/* Token List */}
      <div className="divide-y divide-slate-100 sm:max-h-[420px] sm:overflow-y-auto">
        {filteredTokens.length === 0 ? (
          <div className="py-12 text-center text-sm text-slate-500">
            No tokens found.
          </div>
        ) : (
          filteredTokens.map((token) => (
            <div
              key={token.id}
              className="flex flex-wrap items-center justify-between gap-3 px-6 py-3.5 transition hover:bg-slate-50"
            >
              <div className="flex items-center gap-4">
                <span className="w-10 text-sm font-bold text-slate-900">#{token.number}</span>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-slate-900">
                      {token.patientName}
                    </span>
                    <span
                      className={`rounded px-1.5 py-0.5 text-[10px] font-medium ${
                        token.source === 'call'
                          ? 'bg-indigo-50 text-indigo-700'
                          : 'bg-slate-100 text-slate-500'
                      }`}
                    >
                      {token.source === 'walk-in' ? 'Walk-in' : token.source === 'call' ? 'Call / IVR' : 'Online'}
                    </span>
                    {token.arrived && (
                      <span className="inline-flex items-center gap-0.5 rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700">
                        <CheckCircle2 className="h-3 w-3" /> Arrived
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-400">
                    +91 {token.phone} · {token.opdName}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => toggleArrived(token)}
                  title={token.arrived ? 'Unmark Arrived' : 'Mark Arrived'}
                  className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition ${
                    token.arrived
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  <UserCheck className="mr-1 inline h-3 w-3" />
                  {token.arrived ? 'Arrived' : 'Mark Arrived'}
                </button>

                {token.status === 'WAITING' && (
                  <button
                    type="button"
                    onClick={() => handleStatusChange(token, 'IN_PROGRESS')}
                    title="Send to the doctor's room"
                    className="rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-100"
                  >
                    <Play className="mr-1 inline h-3 w-3" />
                    Send In
                  </button>
                )}

                {token.status !== 'IN_PROGRESS' && token.status !== 'COMPLETED' && (
                  <button
                    type="button"
                    onClick={() =>
                      handleStatusChange(
                        token,
                        token.status === 'NO_SHOW' ? 'WAITING' : 'NO_SHOW'
                      )
                    }
                    className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-100"
                  >
                    <UserX className="mr-1 inline h-3 w-3" />
                    {token.status === 'NO_SHOW' ? 'Return to waiting' : 'Mark as skipped'}
                  </button>
                )}

                {token.status !== 'IN_PROGRESS' && token.status !== 'COMPLETED' && (
                  <button
                    type="button"
                    onClick={() => handleStatusChange(token, 'CANCELLED')}
                    title="Cancel token"
                    className="rounded-lg border border-rose-200 bg-white px-2 py-1 text-[11px] font-semibold text-rose-600 hover:bg-rose-50"
                  >
                    <XCircle className="inline h-3.5 w-3.5" />
                  </button>
                )}

                <span
                  className={`rounded-md px-2.5 py-1 text-[11px] font-bold tracking-wider ${
                    STATUS_BADGE[token.status] || 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {getStatusLabel(token.status)}
                </span>

                {token.status === 'WAITING' && (() => {
                  const activeForDoc = state.tokens
                    .filter(
                      (t) =>
                        t.day === token.day &&
                        t.doctorId === token.doctorId &&
                        (t.status === 'IN_PROGRESS' || t.status === 'WAITING')
                    )
                    .sort((a, b) => a.number - b.number);
                  const aheadCount = Math.max(0, activeForDoc.findIndex((t) => t.id === token.id));
                  const digits = String(token.phone || '').replace(/\D/g, '');
                  const waPhone = digits.length === 10 ? `91${digits}` : digits;
                  if (waPhone.length < 10) return null;
                  const doc = state.doctors.find((d) => d.id === token.doctorId);
                  const clinic = state.clinics?.find((c) => c.id === doc?.clinicId);
                  const estMins = aheadCount * (Number(doc?.avgConsultMins) || 5);
                  const isDueSoon = aheadCount <= 2;
                  const msg =
                    aheadCount === 0
                      ? `${clinic?.name || 'Aapka Clinic'} Reminder\nHello ${token.patientName}, your Token #${token.number} (${doc?.name || 'Doctor'}) is NEXT! Please come to the cabin.\nआपका टोकन #${token.number} अगला है। कृपया केबिन के पास पहुँचें।`
                      : `${clinic?.name || 'Aapka Clinic'} Reminder\nHello ${token.patientName}, your Token #${token.number} (${doc?.name || 'Doctor'}) is coming up soon — ${aheadCount === 1 ? '1 patient' : `${aheadCount} patients`} ahead (~${estMins} min). Please arrive at the clinic.\nआपका टोकन #${token.number} जल्द आने वाला है (${aheadCount} मरीज आगे)। कृपया क्लिनिक पहुँचें।`;
                  const waUrl = `https://wa.me/${waPhone}?text=${encodeURIComponent(msg)}`;
                  const label = aheadCount === 0 ? 'WhatsApp (Next)' : isDueSoon ? `WhatsApp (${aheadCount} left)` : 'WhatsApp';
                  return (
                    <a
                      href={waUrl}
                      target="_blank"
                      rel="noreferrer"
                      title={`Send WhatsApp reminder (${aheadCount} ahead)`}
                      className={
                        isDueSoon
                          ? 'rounded-lg border border-green-300 bg-green-50 px-2.5 py-1 text-[11px] font-semibold text-green-700 hover:bg-green-100'
                          : 'rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-100'
                      }
                    >
                      <MessageSquare className="mr-1 inline h-3 w-3" />
                      {label}
                    </a>
                  );
                })()}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

export function WalkInEntryScreen({ state, onNotify }) {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [doctorId, setDoctorId] = useState(state.doctors[0]?.id || '');
  const effectiveDoctorId = state.doctors.some((d) => d.id === doctorId)
    ? doctorId
    : state.doctors[0]?.id || '';
  const [createdToken, setCreatedToken] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const nextPredicted =
    state.tokens
      .filter((t) => t.day === 'today' && t.status !== 'CANCELLED')
      .reduce((m, t) => Math.max(m, t.number), 0) + 1;

  async function handleCreate(e) {
    e.preventDefault();
    setError('');
    if (!name.trim()) return setError('Please enter the patient name.');
    if (phone.replace(/\D/g, '').length < 10) {
      return setError('Please enter a valid 10-digit phone number.');
    }
    setLoading(true);
    try {
      const token = await bookToken({
        name: name.trim(),
        phone: phone.trim(),
        doctorId: effectiveDoctorId,
        day: 'today',
        source: 'walk-in',
      });
      setCreatedToken(token);
      setName('');
      setPhone('');
      onNotify(`Walk-in token #${token.number} created.`);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="w-full min-w-0 flex-1 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm sm:flex-none">
      <div className="flex items-center gap-2.5 bg-gradient-to-br from-slate-950 via-slate-900 to-emerald-950 p-4 text-white sm:px-5 sm:py-5">
        <UserPlus className="h-5 w-5 text-emerald-400" />
        <h2 className="text-lg font-bold leading-tight">Walk-in Entry</h2>
      </div>

      <div className="grid gap-6 p-6 md:grid-cols-5">
        {/* Form */}
        <form onSubmit={handleCreate} className="space-y-4 md:col-span-3">
          <div>
            <label className="mb-1 block text-[11px] font-semibold tracking-wider text-slate-400">
              NAME
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="New patient"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-emerald-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-semibold tracking-wider text-slate-400">
              PHONE
            </label>
            <div className="flex items-center rounded-xl border border-slate-200 px-3.5 py-2.5 focus-within:border-emerald-500">
              <span className="mr-2 text-sm font-semibold text-slate-500">+91</span>
              <input
                type="tel"
                maxLength={10}
                value={phone}
                onChange={(e) => setPhone(e.target.value.replace(/\D/g, ''))}
                placeholder="10-digit mobile number"
                className="w-full bg-transparent text-sm focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-semibold tracking-wider text-slate-400">
              DOCTOR
            </label>
            <select
              value={effectiveDoctorId}
              onChange={(e) => setDoctorId(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-800 focus:border-emerald-500 focus:outline-none"
            >
              {state.doctors.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.opdName} ({d.name})
                </option>
              ))}
            </select>
          </div>

          {error && <p className="text-xs font-medium text-rose-600">{error}</p>}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-emerald-600 py-3 text-sm font-bold tracking-wide text-white shadow-md shadow-emerald-600/20 transition hover:bg-emerald-700 disabled:bg-slate-300"
          >
            {loading ? 'CREATING...' : 'CREATE TOKEN'}
          </button>
        </form>

        {/* Generated Token Card */}
        <div className="flex flex-col items-center justify-center rounded-2xl bg-emerald-50/70 p-6 text-center md:col-span-2">
          <p className="text-[11px] font-bold tracking-[0.2em] text-slate-500">NEW TOKEN</p>
          <p className="my-2 text-6xl font-black text-emerald-600">
            #{createdToken ? createdToken.number : nextPredicted}
          </p>
          <p className="text-xs font-medium text-slate-600">
            {createdToken
              ? `${createdToken.patientName} · ${createdToken.estimatedTime}`
              : 'Next walk-in number'}
          </p>

          <div className="mt-5 flex gap-2">
            <button
              type="button"
              onClick={() => {
                if (!createdToken) {
                  onNotify('Create a token before printing the slip.');
                  return;
                }
                const win = window.open('', '_blank', 'width=360,height=440');
                if (win) {
                  win.document.write(`
                    <html><head><title>Token #${createdToken.number}</title>
                    <style>body{font-family:sans-serif;text-align:center;padding:24px;}h1{font-size:48px;margin:8px 0;}p{margin:4px 0;color:#334155;font-size:13px;}</style>
                    </head><body>
                    <p><strong>${state.settings.clinicName}</strong></p>
                    <hr/>
                    <h1>#${createdToken.number}</h1>
                    <p><strong>${createdToken.patientName}</strong></p>
                    <p>${createdToken.opdName}</p>
                    <p>Est. Time: ${createdToken.estimatedTime}</p>
                    <hr/>
                    <p>${new Date().toLocaleDateString('en-IN')}</p>
                    <script>window.print();</script>
                    </body></html>
                  `);
                  win.document.close();
                  onNotify(`Token #${createdToken.number} slip opened for printing.`);
                } else {
                  window.print?.();
                  onNotify('Token slip print dialog opened.');
                }
              }}
              className="flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-emerald-50"
            >
              <Printer className="h-3.5 w-3.5 text-emerald-600" />
              Print
            </button>
            <button
              type="button"
              onClick={() => {
                if (!createdToken) {
                  onNotify('Create a token before sending a WhatsApp message.');
                  return;
                }
                const digits = String(createdToken.phone || '').replace(/\D/g, '');
                const waPhone = digits.length === 10 ? `91${digits}` : digits;
                const doc = state.doctors.find((d) => d.id === createdToken.doctorId);
                const clinic = state.clinics?.find((c) => c.id === (createdToken.clinicId || doc?.clinicId));
                const hospitalName = clinic?.name || state.settings.clinicName || 'Aapka Clinic';
                const doctorLine = doc?.name ? `${doc.name} (${createdToken.opdName})` : createdToken.opdName;
                const addressLine = clinic?.address ? `\n📍 ${clinic.address}` : '';
                const text = [
                  `*${hospitalName}* — Token Confirmed`,
                  `Hello ${createdToken.patientName},`,
                  `Token: *#${createdToken.number}*`,
                  `Department: ${doctorLine}`,
                  `Est. Time: ${createdToken.estimatedTime}${addressLine}`,
                  '',
                  `नमस्ते ${createdToken.patientName}, ${hospitalName} में आपका टोकन *#${createdToken.number}* (${doctorLine}) कन्फर्म हो गया है। अनुमानित समय: ${createdToken.estimatedTime}।`,
                  '',
                  `Powered by Aapka Clinic`,
                ].join('\n');
                const body = encodeURIComponent(text);
                window.open(`https://wa.me/${waPhone}?text=${body}`, '_blank', 'noopener,noreferrer');
                onNotify(`WhatsApp message ready for +${waPhone}.`);
              }}
              className="flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-emerald-50"
            >
              <MessageSquare className="h-3.5 w-3.5 text-emerald-600" />
              Send WhatsApp
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function PatientSearchScreen({ state, onSelectPatient }) {
  const [query, setQuery] = useState('');

  const filtered = state.patients.filter((p) => {
    if (!query.trim()) return true;
    const q = query.toLowerCase();
    return p.name.toLowerCase().includes(q) || p.phone.includes(q);
  });

  return (
    <div className="w-full min-w-0 flex-1 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm sm:flex-none">
      <div className="flex items-center gap-2.5 bg-gradient-to-br from-slate-950 via-slate-900 to-emerald-950 p-4 text-white sm:px-5 sm:py-5">
        <Search className="h-5 w-5 text-emerald-400" />
        <h2 className="text-lg font-bold leading-tight">Patient Search</h2>
      </div>

      <div className="p-6">
        <div className="relative mb-5">
          <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by phone number or name..."
            className="w-full rounded-xl border-2 border-emerald-500 bg-white py-2.5 pl-10 pr-4 text-sm font-medium text-slate-900 focus:outline-none"
          />
        </div>

        <div className="space-y-3">
          {filtered.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500">No patients found.</p>
          ) : (
            filtered.map((patient) => {
              const visitCount = patient.visits.length;
              const lastDate = patient.visits[0]?.date || 'New patient';
              const todayToken = state.tokens.find(
                (t) =>
                  t.day === 'today' &&
                  t.patientId === patient.id &&
                  t.status !== 'CANCELLED' &&
                  t.status !== 'COMPLETED'
              );
              return (
                <button
                  key={patient.id}
                  type="button"
                  onClick={() => onSelectPatient(patient)}
                  className="flex w-full items-center justify-between rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-sm transition hover:border-emerald-400 hover:bg-emerald-50/30"
                >
                  <div className="flex items-center gap-3.5">
                    <div className="flex h-11 w-11 items-center justify-center rounded-full bg-slate-100 text-slate-700">
                      <User className="h-5 w-5" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-bold text-slate-900">{patient.name}</p>
                        {todayToken && (
                          <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700">
                                          #{todayToken.number} · {getStatusLabel(todayToken.status)}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-500">
                        {visitCount} {visitCount === 1 ? 'visit' : 'visits'} · Last: {lastDate} · +91{' '}
                        {patient.phone}
                      </p>
                    </div>
                  </div>
                  <ChevronRight className="h-5 w-5 text-emerald-600" />
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
