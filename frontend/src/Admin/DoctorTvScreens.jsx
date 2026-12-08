import React, { useState, useEffect, useRef } from 'react';
import { buildVoiceAnnouncement, getT } from '../i18n.js';
import {
  Stethoscope,
  Play,
  SkipForward,
  FileText,
  Plus,
  Volume2,
  VolumeX,
  Paperclip,
  Maximize2,
  Minimize2,
} from 'lucide-react';
import { advanceDoctorQueue, addPatientVisit } from '../api.js';

export function NextPatientScreen({ state, staffUser, onOpenHistory, onNotify }) {
  const [doctorId, setDoctorId] = useState(
    staffUser?.doctorId || state.doctors[0]?.id || ''
  );
  const effectiveDoctorId = state.doctors.some((d) => d.id === doctorId)
    ? doctorId
    : state.doctors[0]?.id || '';
  const [loading, setLoading] = useState(false);

  const docTokens = state.tokens
    .filter((t) => t.day === 'today' && t.doctorId === effectiveDoctorId && t.status !== 'CANCELLED')
    .sort((a, b) => a.number - b.number);

  const current = docTokens.find((t) => t.status === 'IN_PROGRESS') || null;
  const upcoming = docTokens.filter((t) => t.status === 'WAITING').slice(0, 3);
  const completedCount = docTokens.filter((t) => t.status === 'COMPLETED').length;
  const waitingCount = docTokens.filter((t) => t.status === 'WAITING').length;
  const currentPatient = current
    ? state.patients.find((p) => p.id === current.patientId)
    : null;
  const visitCount = (currentPatient?.visits?.length || 0) + 1;

  async function handleAction(action) {
    setLoading(true);
    try {
      const res = await advanceDoctorQueue(effectiveDoctorId, action);
      if (res.current) {
        onNotify(
          action === 'skip'
            ? `Token #${res.previous?.number} skipped. Token #${res.current.number} (${res.current.patientName}) is now being seen.`
            : `It is now token #${res.current.number} (${res.current.patientName})'s turn.`
        );
      } else {
        onNotify('No other patients are waiting.');
      }
    } catch (err) {
      onNotify(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="w-full min-w-0 flex-1 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm sm:flex-none">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-gradient-to-br from-slate-950 via-slate-900 to-emerald-950 p-4 text-white sm:px-5 sm:py-5">
        <div className="flex items-center gap-2.5">
          <Stethoscope className="h-5 w-5 text-emerald-400" />
          <h2 className="text-lg font-bold leading-tight">Patient Queue</h2>
        </div>
        {state.doctors.length > 1 && <select
          value={effectiveDoctorId}
          onChange={(e) => setDoctorId(e.target.value)}
          className="rounded-lg bg-slate-800 px-2.5 py-1 text-xs font-medium text-slate-200 focus:outline-none"
        >
          {state.doctors.map((d) => (
            <option key={d.id} value={d.id}>
              {d.name}
            </option>
          ))}
        </select>}
      </div>

      <div className="p-6">
        {/* Current Patient Card */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-[11px] font-bold tracking-[0.18em] text-slate-400">CURRENT PATIENT</p>
              <p className="mt-1 text-5xl font-black text-slate-900">
                {current ? `#${current.number}` : '—'}
              </p>
              <p className="mt-1.5 text-xs font-medium text-slate-500">
                {current
                  ? `${current.patientName} · ${visitCount}${
                      visitCount === 1 ? 'st' : visitCount === 2 ? 'nd' : visitCount === 3 ? 'rd' : 'th'
                    } visit`
                  : 'No patient is currently in the room'}
              </p>
            </div>
            {currentPatient && (
              <button
                type="button"
                onClick={() => onOpenHistory(currentPatient)}
                className="flex items-center gap-1 rounded-lg bg-violet-50 px-2.5 py-1.5 text-xs font-semibold text-violet-700 hover:bg-violet-100"
              >
                <FileText className="h-3.5 w-3.5" />
                History
              </button>
            )}
          </div>
        </div>

        {/* Next 3 tokens */}
        <div className="mt-5 flex items-center justify-between px-1 text-xs font-semibold tracking-wide text-slate-500">
          <div>
            UP NEXT:{' '}
            {upcoming.length > 0 ? (
              <span className="inline-flex flex-wrap items-center gap-2 text-slate-700">
                {upcoming.map((t) => (
                  <span key={t.id} className="inline-flex items-center gap-1">
                    #{t.number}
                    {t.arrived && (
                      <span
                        title="Arrived"
                        className="inline-block h-1.5 w-1.5 rounded-full bg-emerald-500"
                      />
                    )}
                  </span>
                ))}
              </span>
            ) : (
              <span className="text-slate-400">No patients waiting</span>
            )}
          </div>
          <span className="text-[11px] font-medium text-slate-400">
            {completedCount} completed · {waitingCount} waiting
          </span>
        </div>

        {/* NEXT Button */}
        <div className="mt-10 space-y-2.5">
          <button
            type="button"
            disabled={loading}
            onClick={() => handleAction('next')}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-emerald-600 py-4 text-base font-extrabold tracking-wider text-white shadow-lg shadow-emerald-600/30 transition hover:bg-emerald-700 active:scale-[0.99] disabled:bg-slate-400"
          >
            NEXT
            <Play className="h-4 w-4 fill-current" />
          </button>

          {current && (
            <button
              type="button"
              disabled={loading}
              onClick={() => handleAction('skip')}
              className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white py-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-100"
            >
              <SkipForward className="h-3.5 w-3.5" />
              Skip / Hold (No-show)
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export function PatientHistoryScreen({ state, selectedPatient, onSelectPatient, onNotify }) {
  const patient = selectedPatient?.id
    ? state.patients.find((p) => p.id === selectedPatient.id) || null
    : null;

  const [showAdd, setShowAdd] = useState(false);
  const [summary, setSummary] = useState('');
  const [notes, setNotes] = useState('');
  const [advice, setAdvice] = useState('');
  const [attachment, setAttachment] = useState('');
  const [saving, setSaving] = useState(false);

  async function handleSaveVisit(e) {
    e.preventDefault();
    if (!summary.trim() || !patient) return;
    setSaving(true);
    try {
      await addPatientVisit(patient.id, {
        summary,
        notes,
        advice,
        attachments: attachment.trim() ? [attachment.trim()] : [],
      });
      setSummary('');
      setNotes('');
      setAdvice('');
      setAttachment('');
      setShowAdd(false);
      onNotify(`New visit history saved for ${patient.name}.`);
    } catch (err) {
      onNotify(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="w-full min-w-0 flex-1 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm sm:flex-none">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-gradient-to-br from-slate-950 via-slate-900 to-emerald-950 p-4 text-white sm:px-5 sm:py-5">
        <h2 className="text-lg font-bold leading-tight">Patient History</h2>
        {state.patients.length > 0 && <select
          value={patient?.id || ''}
          onChange={(e) => {
            const found = state.patients.find((p) => p.id === e.target.value);
            onSelectPatient(found || null);
          }}
          className="max-w-[160px] rounded-lg bg-slate-800 px-2.5 py-1 text-xs font-medium text-slate-200 focus:outline-none"
        >
          <option value="">Select patient...</option>
          {state.patients.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>}
      </div>

      <div className="p-5">
        {!patient ? (
          <p className="py-10 text-center text-sm text-slate-500">
            No patients recorded yet. Book or create a token first.
          </p>
        ) : (
          <>
        <div className="mb-4 flex items-center justify-between">
          <div>
            <p className="text-sm font-bold text-slate-900">
              {patient?.name} · {patient?.visits.length || 0} visits
            </p>
            {patient?.phone && (
              <p className="text-[11px] font-medium text-slate-400">+91 {patient.phone}</p>
            )}
          </div>
          <button
            type="button"
            onClick={() => setShowAdd(!showAdd)}
            className="flex items-center gap-1 rounded-lg bg-violet-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-violet-700"
          >
            <Plus className="h-3.5 w-3.5" />
            Visit Note
          </button>
        </div>

        {showAdd && (
          <form
            onSubmit={handleSaveVisit}
            className="mb-5 space-y-2.5 rounded-2xl border border-violet-200 bg-white p-4 shadow-sm"
          >
            <input
              type="text"
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="Short summary (e.g. Fever · Medication for 5 days)"
              required
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs focus:border-violet-500 focus:outline-none"
            />
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Visit notes / symptoms..."
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs focus:border-violet-500 focus:outline-none"
            />
            <input
              type="text"
              value={advice}
              onChange={(e) => setAdvice(e.target.value)}
              placeholder="Medication / advice..."
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs focus:border-violet-500 focus:outline-none"
            />
            <input
              type="text"
              value={attachment}
              onChange={(e) => setAttachment(e.target.value)}
              placeholder="Report / photo filename (optional)"
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs focus:border-violet-500 focus:outline-none"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowAdd(false)}
                className="rounded-lg px-3 py-1.5 text-xs font-semibold text-slate-500 hover:bg-slate-100"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-lg bg-emerald-600 px-4 py-1.5 text-xs font-bold text-white hover:bg-emerald-700"
              >
                {saving ? 'Saving...' : 'Save Visit'}
              </button>
            </div>
          </form>
        )}

        {/* Timeline */}
        <div className="relative space-y-4 pl-6 before:absolute before:bottom-2 before:left-[7px] before:top-2 before:w-0.5 before:bg-slate-200">
          {patient?.visits.length === 0 ? (
            <p className="py-6 text-xs text-slate-500">No previous visits recorded yet.</p>
          ) : (
            patient?.visits.map((visit, idx) => (
              <div key={visit.id} className="relative">
                <span
                  className={`absolute -left-[22px] top-4 h-3 w-3 rounded-full ring-4 ring-slate-50 ${
                    idx === 0 ? 'bg-emerald-500' : 'bg-slate-400'
                  }`}
                />
                <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm">
                  <p className="text-[11px] font-semibold text-slate-400">{visit.date}</p>
                  <p className="mt-0.5 text-sm font-bold text-slate-900">{visit.summary}</p>
                  {visit.notes && <p className="mt-1 text-xs text-slate-600">{visit.notes}</p>}
                  {visit.advice && (
                    <p className="mt-1.5 rounded-lg bg-emerald-50 px-2.5 py-1 text-[11px] font-medium text-emerald-800">
                      Medication / Advice: {visit.advice}
                    </p>
                  )}
                  {visit.attachments?.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {visit.attachments.map((file, i) => (
                        <span
                          key={i}
                          className="inline-flex items-center gap-1 rounded bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-600"
                        >
                          <Paperclip className="h-3 w-3" />
                          {file}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
          </>
        )}
      </div>
    </div>
  );
}

export function TVScreen({ state, lang = 'en', onToggleLang }) {
  const tr = getT(lang);
  const [voiceEnabled, setVoiceEnabled] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [clock, setClock] = useState(() =>
    new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true })
  );
  const containerRef = useRef(null);
  const lastAnnouncedRef = useRef(state.currentToken?.number);

  const activeTokens = state.tokens.filter(
    (t) => t.day === 'today' && t.status === 'IN_PROGRESS'
  );
  const primaryToken = state.currentToken || activeTokens[0] || null;
  const currentNumber = primaryToken?.number ?? null;
  const upcoming = (state.upcomingTokens || [])
    .filter((token) => token.number !== currentNumber)
    .slice(0, 3);

  useEffect(() => {
    const id = setInterval(() => {
      setClock(
        new Date().toLocaleTimeString('en-IN', {
          hour: '2-digit',
          minute: '2-digit',
          hour12: true,
        })
      );
    }, 15000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  function toggleFullscreen() {
    if (!document.fullscreenElement) {
      containerRef.current?.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  }

  useEffect(() => {
    if (
      voiceEnabled &&
      state.currentToken?.number &&
      state.currentToken.number !== lastAnnouncedRef.current &&
      'speechSynthesis' in window
    ) {
      lastAnnouncedRef.current = state.currentToken.number;
      const msg = new SpeechSynthesisUtterance(
        buildVoiceAnnouncement(state.currentToken, lang)
      );
      msg.lang = lang === 'hi' ? 'hi-IN' : 'en-IN';
      window.speechSynthesis.cancel();
      window.speechSynthesis.speak(msg);
    } else {
      lastAnnouncedRef.current = state.currentToken?.number;
    }
  }, [state.currentToken?.number, voiceEnabled, lang]);

  return (
    <div
      ref={containerRef}
      className="min-h-screen w-full bg-[#0B1221] p-5 text-white sm:mx-auto sm:min-h-0 sm:max-w-4xl sm:overflow-hidden sm:rounded-3xl sm:border-4 sm:border-slate-800 sm:p-8 sm:shadow-2xl md:p-12"
    >
      <div className="mb-8 flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-bold tracking-[0.25em] text-slate-400">
          {state.settings.clinicName.toUpperCase()} · OPD · {clock.toUpperCase()}
        </p>
        <div className="flex items-center gap-2">
          {onToggleLang && (
            <button
              type="button"
              onClick={onToggleLang}
              className="rounded-full bg-slate-800 px-3 py-1 text-xs font-bold text-slate-200 transition hover:bg-slate-700"
            >
              {lang === 'hi' ? 'EN' : 'हिं'}
            </button>
          )}
          <button
            type="button"
            onClick={() => setVoiceEnabled(!voiceEnabled)}
            className={`flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition ${
              voiceEnabled
                ? 'bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-500/40'
                : 'bg-slate-800 text-slate-400 hover:text-slate-200'
            }`}
          >
            {voiceEnabled ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
            {voiceEnabled ? tr.voiceOn : tr.voiceOff}
          </button>
          <button
            type="button"
            onClick={toggleFullscreen}
            title="Toggle Fullscreen"
            className="flex items-center gap-1 rounded-full bg-slate-800 px-3 py-1 text-xs font-semibold text-slate-300 hover:bg-slate-700"
          >
            {isFullscreen ? (
              <Minimize2 className="h-3.5 w-3.5" />
            ) : (
              <Maximize2 className="h-3.5 w-3.5" />
            )}
          </button>
        </div>
      </div>

      <div className="grid items-center gap-8 md:grid-cols-5">
        {/* Left: Current Token */}
        <div className="md:col-span-3">
          <p className="text-xs font-bold tracking-[0.22em] text-slate-400">{tr.nowServing}</p>
          <p className="tv-glow mt-2 text-8xl font-black tracking-tight text-emerald-400 md:text-[7.5rem] leading-none">
            {currentNumber !== null ? `#${currentNumber}` : '—'}
          </p>
          {primaryToken ? (
            <p className="mt-4 text-sm font-medium text-slate-400">
              {primaryToken.opdName} · {primaryToken.patientName}
            </p>
          ) : (
            <p className="mt-4 text-sm font-medium text-slate-400">{tr.noServing}</p>
          )}
          {activeTokens.length > 1 && (
            <div className="mt-4 flex flex-wrap gap-2">
              {activeTokens.slice(1).map((t) => (
                <span
                  key={t.id}
                  className="rounded-xl bg-[#151F33] px-3 py-1.5 text-xs font-semibold text-emerald-300"
                >
                  #{t.number} · {t.opdName}
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Right: Next 3 Tokens */}
        <div className="space-y-3 md:col-span-2">
          <p className="text-xs font-bold tracking-[0.2em] text-slate-400">{tr.upNext}</p>
          {upcoming.length === 0 ? (
            <div className="rounded-2xl bg-[#151F33] px-5 py-4 text-sm font-medium text-slate-400">
              {tr.noWaiting}
            </div>
          ) : (
            upcoming.map((t) => (
              <div
                key={t.id}
                className="flex items-center justify-between rounded-2xl bg-[#151F33] px-5 py-3.5"
              >
                <span className="text-2xl font-extrabold text-white">#{t.number}</span>
                <span className="text-xs font-medium text-slate-400">{t.opdName}</span>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
