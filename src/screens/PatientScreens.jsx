import React, { useState, useEffect, useRef } from 'react';
import {
  Stethoscope,
  Check,
  ArrowRight,
  Share2,
  Bell,
  XCircle,
  AlertTriangle,
  MessageSquare,
} from 'lucide-react';
import { bookToken, updateToken } from '../api.js';

export function TokenBookingScreen({ state, onBooked, onNotify }) {
  const { settings, doctors, tokens } = state;
  const [doctorId, setDoctorId] = useState(doctors[0]?.id || 'doc-1');
  const effectiveDoctorId = doctors.some((d) => d.id === doctorId)
    ? doctorId
    : doctors[0]?.id || 'doc-1';
  const [day, setDay] = useState('aaj');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const dayCount = tokens.filter((t) => t.day === day && t.status !== 'CANCELLED').length;
  const limitReached = dayCount >= settings.tokenLimit;
  const isClosed = !settings.onlineTokenEnabled || limitReached;

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    if (!name.trim()) return setError('Kripya mareez ka naam daalein.');
    if (phone.replace(/\D/g, '').length < 10) {
      return setError('Kripya 10-digit mobile number daalein.');
    }
    setLoading(true);
    try {
      const token = await bookToken({
        name: name.trim(),
        phone: phone.trim(),
        doctorId: effectiveDoctorId,
        day,
        source: 'online',
      });
      onBooked(token);
      onNotify(`Token #${token.number} book ho gaya!`);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleShare() {
    const url = `${window.location.origin}/booking?standalone=1`;
    if (navigator.share) {
      try {
        await navigator.share({
          title: `${settings.clinicName} — Online Token`,
          text: `${settings.clinicName} mein online token book karein:`,
          url,
        });
        return;
      } catch {
        // user cancelled or share failed; fall through to clipboard
      }
    }
    if (navigator.clipboard?.writeText) {
      navigator.clipboard
        .writeText(url)
        .then(() => onNotify('Booking link copy ho gaya! WhatsApp/Instagram par share karein.'))
        .catch(() => onNotify(`Booking link: ${url}`));
    } else {
      onNotify(`Booking link: ${url}`);
    }
  }

  return (
    <div className="mx-auto w-full max-w-[390px] overflow-hidden rounded-[2rem] border-4 border-slate-900 bg-white shadow-2xl">
      {/* Header */}
      <div className="bg-emerald-600 px-5 pb-5 pt-6 text-white">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold leading-tight">Token Booking</h2>
            <p className="text-xs text-emerald-100">{settings.clinicName}</p>
          </div>
          <button
            type="button"
            onClick={handleShare}
            title="Share booking link"
            className="flex items-center gap-1 rounded-lg bg-emerald-700/60 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-emerald-700"
          >
            <Share2 className="h-3.5 w-3.5" />
            Share
          </button>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4 p-5">
        {/* Doctor / OPD Selector */}
        <div className="space-y-2">
          {doctors.map((doc) => {
            const selected = doc.id === effectiveDoctorId;
            const waitingForDoc = tokens.filter(
              (t) =>
                t.day === day &&
                t.doctorId === doc.id &&
                (t.status === 'WAITING' || t.status === 'CHAL RAHA')
            ).length;
            const estMins = waitingForDoc * (doc.avgConsultMins || 5);
            return (
              <button
                key={doc.id}
                type="button"
                onClick={() => setDoctorId(doc.id)}
                className={`flex w-full items-center gap-3 rounded-xl border p-3 text-left transition ${
                  selected
                    ? 'border-emerald-500 bg-emerald-50/70 ring-1 ring-emerald-500'
                    : 'border-slate-200 bg-slate-50 hover:border-slate-300'
                }`}
              >
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
                  <Stethoscope className="h-5 w-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between">
                    <p className="font-semibold text-slate-900">{doc.opdName}</p>
                    <span className="text-xs font-medium text-emerald-700">{doc.name}</span>
                  </div>
                  <div className="mt-0.5 flex items-center justify-between text-xs text-slate-500">
                    <span>{doc.timing}</span>
                    <span className="font-medium text-slate-600">
                      {waitingForDoc} line mein · ~{estMins}m
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Day Selector: Aaj / Kal */}
        <div className="flex items-center justify-between">
          <div className="flex gap-2">
            {[
              { id: 'aaj', label: 'Aaj' },
              { id: 'kal', label: 'Kal' },
            ].map((d) => (
              <button
                key={d.id}
                type="button"
                onClick={() => setDay(d.id)}
                className={`rounded-lg px-4 py-1.5 text-xs font-semibold transition ${
                  day === d.id
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'border border-slate-200 bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {d.label}
              </button>
            ))}
          </div>
          <span className="text-[11px] font-medium text-slate-500">
            {dayCount}/{settings.tokenLimit} tokens
          </span>
        </div>

        {isClosed && (
          <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            <span>
              {!settings.onlineTokenEnabled
                ? 'Online token booking abhi Malik ne band ki hai.'
                : `Aaj ki token limit (${settings.tokenLimit}) poori ho chuki hai. Kal ke liye try karein.`}
            </span>
          </div>
        )}

        {/* Naam */}
        <div>
          <label className="mb-1 block text-[11px] font-semibold tracking-wider text-slate-400">
            NAAM
          </label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Mareez ka naam"
            disabled={isClosed}
            className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 disabled:bg-slate-100"
          />
        </div>

        {/* Phone */}
        <div>
          <label className="mb-1 block text-[11px] font-semibold tracking-wider text-slate-400">
            PHONE
          </label>
          <div className="flex items-center rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 focus-within:border-emerald-500 focus-within:ring-2 focus-within:ring-emerald-500/20">
            <span className="mr-2 text-sm font-semibold text-slate-500">+91</span>
            <input
              type="tel"
              maxLength={10}
              value={phone}
              onChange={(e) => setPhone(e.target.value.replace(/\D/g, ''))}
              placeholder="98765 43210"
              disabled={isClosed}
              className="w-full bg-transparent text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none disabled:bg-slate-100"
            />
          </div>
        </div>

        {error && <p className="text-xs font-medium text-rose-600">{error}</p>}

        <button
          type="submit"
          disabled={loading || isClosed}
          className="w-full rounded-xl bg-emerald-600 py-3 text-sm font-bold tracking-wide text-white shadow-md shadow-emerald-600/20 transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:shadow-none"
        >
          {loading ? 'BOOK HO RAHA HAI...' : 'TOKEN LO'}
        </button>
      </form>
    </div>
  );
}

export function TokenConfirmScreen({ state, activeToken, onViewQueue, onCancelled, onNotify }) {
  const token =
    state.tokens.find((t) => t.id === activeToken?.id) ||
    state.tokens.find((t) => t.status !== 'CANCELLED' && t.number === 18) ||
    [...state.tokens].reverse().find((t) => t.status !== 'CANCELLED') ||
    state.tokens[state.tokens.length - 1];

  const [cancelling, setCancelling] = useState(false);

  async function handleCancel() {
    if (!token) return;
    setCancelling(true);
    try {
      await updateToken(token.id, { status: 'CANCELLED' });
      onNotify(`Token #${token.number} cancel kar diya gaya.`);
      onCancelled();
    } catch (err) {
      onNotify(err.message);
    } finally {
      setCancelling(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-[390px] overflow-hidden rounded-[2rem] border-4 border-slate-900 bg-white shadow-2xl">
      <div className="bg-emerald-600 px-5 pb-5 pt-6 text-white">
        <h2 className="text-lg font-bold leading-tight">Token Confirm</h2>
        <p className="text-xs text-emerald-100">{state.settings.clinicName}</p>
      </div>

      <div className="flex flex-col items-center px-6 py-8 text-center">
        <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-emerald-500 text-white shadow-lg shadow-emerald-500/30">
          <Check className="h-7 w-7 stroke-[3]" />
        </div>

        <p className="text-[11px] font-bold tracking-[0.2em] text-slate-400">AAPKA TOKEN</p>
        <p className="my-1 text-6xl font-black tracking-tight text-slate-900">
          {token ? `#${token.number}` : '—'}
        </p>
        <p className="text-xs font-medium text-slate-500">
          {token
            ? `${token.patientName} · ${token.opdName} · ${token.day === 'kal' ? 'Kal' : 'Aaj'}`
            : 'Koi active token nahi hai'}
        </p>

        <div className="mt-4 rounded-xl bg-emerald-50 px-4 py-2 text-xs font-semibold text-emerald-800">
          {token?.status === 'CANCELLED'
            ? 'Yeh token cancel ho chuka hai'
            : `Andaazan time: ${token?.estimatedTime ?? '—'}`}
        </div>

        {token && token.status !== 'CANCELLED' ? (
          <button
            type="button"
            onClick={onViewQueue}
            className="mt-7 flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 py-3.5 text-sm font-bold tracking-wide text-white shadow-md shadow-blue-600/20 transition hover:bg-blue-700"
          >
            LIVE QUEUE DEKHEIN
            <ArrowRight className="h-4 w-4" />
          </button>
        ) : (
          <button
            type="button"
            onClick={onCancelled}
            className="mt-7 flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 py-3.5 text-sm font-bold tracking-wide text-white shadow-md shadow-emerald-600/20 transition hover:bg-emerald-700"
          >
            NAYA TOKEN BOOK KAREIN
            <ArrowRight className="h-4 w-4" />
          </button>
        )}

        <div className="mt-5 flex w-full items-center justify-between border-t border-slate-100 pt-4 text-xs">
          <button
            type="button"
            onClick={() => {
              if (!token) return;
              const msg = encodeURIComponent(
                `Namaste ${token.patientName}, ${state.settings.clinicName} mein aapka Token #${token.number} (${token.opdName}, ${token.day === 'kal' ? 'Kal' : 'Aaj'}) confirm ho gaya hai. Andaazan time: ${token.estimatedTime}.`
              );
              window.open(`https://wa.me/91${token.phone}?text=${msg}`, '_blank', 'noopener,noreferrer');
              onNotify(`WhatsApp message +91 ${token.phone} ke liye khul gaya.`);
            }}
            className="flex items-center gap-1.5 font-medium text-emerald-700 hover:text-emerald-800"
          >
            <MessageSquare className="h-3.5 w-3.5" />
            WhatsApp pe bhejo
          </button>

          {token && token.status !== 'CANCELLED' && token.status !== 'COMPLETED' && (
            <button
              type="button"
              onClick={handleCancel}
              disabled={cancelling}
              className="flex items-center gap-1 font-medium text-rose-600 hover:text-rose-700"
            >
              <XCircle className="h-3.5 w-3.5" />
              Token cancel karein
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export function LiveQueueScreen({ state, activeToken, onSelectToken, onNotify }) {
  const [reminderOn, setReminderOn] = useState(false);
  const alertedRef = useRef(false);

  const trackableTokens = state.tokens.filter(
    (t) => t.status !== 'CANCELLED' && t.status !== 'COMPLETED'
  );

  const myToken =
    state.tokens.find((t) => t.id === activeToken?.id) ||
    state.tokens.find((t) => t.status !== 'CANCELLED' && t.number === 18) ||
    [...state.tokens].reverse().find((t) => t.status !== 'CANCELLED') ||
    state.tokens[state.tokens.length - 1];

  const myDoctorId = myToken?.doctorId || state.doctors[0]?.id || 'doc-1';
  const myDay = myToken?.day || 'aaj';
  const doctorCurrentToken =
    state.tokens.find(
      (t) => t.day === myDay && t.doctorId === myDoctorId && t.status === 'CHAL RAHA'
    ) || null;

  const currentNumber = doctorCurrentToken?.number ?? null;
  const myNumber = myToken?.number ?? 18;
  const aheadCount = Math.max(
    0,
    state.tokens.filter(
      (t) =>
        t.day === myDay &&
        t.doctorId === myDoctorId &&
        t.status === 'WAITING' &&
        t.number < myNumber
    ).length + (doctorCurrentToken && doctorCurrentToken.number < myNumber ? 1 : 0)
  );

  const doctor = state.doctors.find((d) => d.id === myDoctorId) || state.doctors[0];
  const avgMins = doctor?.avgConsultMins || 5;
  const estWaitMins = aheadCount * avgMins;

  useEffect(() => {
    if (
      reminderOn &&
      myToken?.status === 'WAITING' &&
      aheadCount <= 2 &&
      !alertedRef.current
    ) {
      alertedRef.current = true;
      onNotify(`Alert: Token #${myNumber} ki baari jaldi aane wali hai (${aheadCount} aage)!`);
    }
    if (!reminderOn) {
      alertedRef.current = false;
    }
  }, [reminderOn, aheadCount, myToken?.status, myNumber, onNotify]);

  const progressPct =
    myToken?.status === 'COMPLETED' || myToken?.status === 'CHAL RAHA'
      ? 100
      : currentNumber === null
      ? 12
      : myNumber <= currentNumber
      ? 100
      : Math.max(12, Math.min(95, Math.round((currentNumber / myNumber) * 100)));

  return (
    <div className="mx-auto w-full max-w-[390px] overflow-hidden rounded-[2rem] border-4 border-slate-900 bg-white shadow-2xl">
      <div className="flex items-center justify-between gap-2 bg-emerald-600 px-5 pb-5 pt-6 text-white">
        <div>
          <h2 className="text-lg font-bold leading-tight">Live Queue</h2>
          <p className="text-xs text-emerald-100">
            {state.settings.clinicName} · {doctor?.opdName || 'OPD'}
          </p>
        </div>
        {trackableTokens.length > 1 && onSelectToken && (
          <select
            aria-label="Track token"
            value={myToken?.id || ''}
            onChange={(e) => {
              const found = state.tokens.find((t) => t.id === e.target.value);
              if (found) onSelectToken(found);
            }}
            className="max-w-[130px] rounded-lg bg-emerald-700/80 px-2 py-1 text-xs font-semibold text-white focus:outline-none"
          >
            {trackableTokens.map((t) => (
              <option key={t.id} value={t.id}>
                #{t.number} {t.patientName.split(' ')[0]}
              </option>
            ))}
          </select>
        )}
      </div>

      <div className="p-5">
        {/* Dark Navy Current Token Card */}
        <div className="rounded-2xl bg-[#0B1221] p-6 text-center shadow-lg">
          <p className="text-[11px] font-bold tracking-[0.2em] text-slate-400">ABHI CHAL RAHA</p>
          <p className="tv-glow mt-1 text-6xl font-black text-emerald-400">
            {currentNumber !== null ? `#${currentNumber}` : '—'}
          </p>
        </div>

        {/* My Token vs Ahead */}
        <div className="mt-5 flex items-center justify-between text-sm font-bold">
          <span className="text-slate-900">Aapka: #{myNumber}</span>
          <span className="text-emerald-600">
            {myToken?.status === 'CHAL RAHA'
              ? 'Aapki baari hai!'
              : myToken?.status === 'COMPLETED'
              ? 'Checkup ho gaya'
              : myToken?.status === 'CANCELLED'
              ? 'Cancelled'
              : myToken?.status === 'AAYA NAHI'
              ? 'Skipped (Aaya Nahi)'
              : `${aheadCount} aage`}
          </span>
        </div>

        {/* Progress Bar */}
        <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-slate-200">
          <div
            className="h-full rounded-full bg-emerald-500 transition-all duration-500"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        {/* Estimated Wait Time */}
        <div className="mt-5 rounded-xl bg-slate-100 px-4 py-3 text-center text-sm font-semibold text-slate-800">
          {myToken?.status === 'CHAL RAHA'
            ? 'Doctor cabin mein jaayein!'
            : myToken?.status === 'COMPLETED'
            ? 'Visit poori ho chuki hai'
            : myToken?.status === 'CANCELLED'
            ? 'Yeh token cancel ho chuka hai'
            : myToken?.status === 'AAYA NAHI'
            ? 'Reception par sampark karein'
            : myDay === 'kal'
            ? `Kal ke liye booked · Andaazan ${myToken?.estimatedTime}`
            : `~ ${estWaitMins} min mein aapki baari`}
        </div>

        {/* Live Indicator */}
        <div className="mt-4 flex items-center justify-center gap-2 text-xs font-medium text-slate-500">
          <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" />
          <span>LIVE · Real-time sync</span>
        </div>

        {/* Optional Reminder */}
        <button
          type="button"
          onClick={() => {
            setReminderOn(!reminderOn);
            onNotify(
              !reminderOn
                ? 'Reminder ON: 2 number pehle aapko alert milega.'
                : 'Reminder band kar diya gaya.'
            );
          }}
          className={`mt-5 flex w-full items-center justify-center gap-2 rounded-xl border py-2.5 text-xs font-semibold transition ${
            reminderOn
              ? 'border-emerald-500 bg-emerald-50 text-emerald-700'
              : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
          }`}
        >
          <Bell className="h-3.5 w-3.5" />
          {reminderOn ? 'Baari se pehle reminder: ON' : 'Baari aane se pehle reminder lagayein'}
        </button>
      </div>
    </div>
  );
}
