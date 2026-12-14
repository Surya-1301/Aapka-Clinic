import React, { useState, useEffect, useRef } from 'react';
import { Capacitor } from '@capacitor/core';
import { getT } from '../i18n.js';
import {
  Stethoscope,
  Check,
  ArrowRight,
  ArrowLeft,
  ChevronRight,
  Bell,
  XCircle,
  AlertTriangle,
  Building2,
  Clock,
  MapPin,
  Phone,
  Mic,
  MicOff,
  Send,
  Sparkles,
  X,
} from 'lucide-react';
import { bookToken, updateToken, deleteToken, sendPatientAiVoiceTurn } from '../api.js';
import { getDayLabel, getStatusLabel } from '../displayText.js';

function PatientPageHeader({ title, subtitle, lang = 'en', onToggleLang, children }) {
  return (
    <header className="relative overflow-hidden bg-gradient-to-br from-slate-950 via-emerald-950 to-emerald-700 px-5 pb-6 pt-6 text-white shadow-sm">
      <div className="pointer-events-none absolute -right-12 -top-14 h-36 w-36 rounded-full bg-emerald-400/15 blur-2xl" />
      <div className="relative flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.22em] text-emerald-200">
            <Building2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Aapka Clinic</span>
          </div>
          <h2 className="mt-2 text-[1.85rem] font-extrabold leading-none tracking-tight sm:text-2xl">{title}</h2>
          {subtitle && <p className="mt-2 text-sm leading-5 text-emerald-50/90">{subtitle}</p>}
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {onToggleLang && (
            <button
              type="button"
              onClick={onToggleLang}
              className="rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-bold text-white transition hover:bg-white/20"
            >
              {lang === 'hi' ? 'EN' : 'हिं'}
            </button>
          )}
          {children}
        </div>
      </div>
    </header>
  );
}

export function TokenBookingScreen({ state, lang = 'en', onToggleLang, onBooked, onNotify }) {
  const tr = getT(lang);
  const { settings, doctors, tokens } = state;
  // Never expose the legacy seeded clinic to patients. Clinics created by the
  // owner use generated numeric IDs and remain available for booking.
  const clinics = (state.clinics || []).filter((clinic) => clinic.id !== 'clinic-1');

  const [selectedClinicId, setSelectedClinicId] = useState(null);
  const selectedClinic = clinics.find((c) => c.id === selectedClinicId) || null;
  const clinicDoctors = selectedClinic
    ? doctors.filter((d) => !d.clinicId || d.clinicId === selectedClinic.id)
    : [];
  const visibleDoctors = clinicDoctors.length > 0 ? clinicDoctors : doctors;

  const [doctorId, setDoctorId] = useState(visibleDoctors[0]?.id || '');
  const effectiveDoctorId = visibleDoctors.some((d) => d.id === doctorId)
    ? doctorId
    : visibleDoctors[0]?.id || '';
  const [day, setDay] = useState('today');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // In-app "Talk to AI" voice booking assistant
  const [aiOpen, setAiOpen] = useState(false);
  const [aiCallSid, setAiCallSid] = useState('');
  const [aiMessages, setAiMessages] = useState([]);
  const [aiThinking, setAiThinking] = useState(false);
  const [aiListening, setAiListening] = useState(false);
  const [aiTextInput, setAiTextInput] = useState('');
  const recognitionRef = useRef(null);

  function speakAiReply(text, replyLang = lang) {
    if (typeof window === 'undefined' || !text) return;
    const langTag = replyLang === 'hi' || replyLang === 'hi-IN' ? 'hi-IN' : 'en-IN';
    if (window.AapkaNativeVoice?.isAvailable?.()) {
      try {
        window.AapkaNativeVoice.speak(text, langTag);
        return;
      } catch {
        // fall through to web speechSynthesis
      }
    }
    if (!('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = langTag;
      window.speechSynthesis.speak(utter);
    } catch {
      // Ignore speech synthesis errors on unsupported devices
    }
  }

  function stopAiAssistant() {
    try {
      recognitionRef.current?.stop();
    } catch {
      // ignore
    }
    if (typeof window !== 'undefined') {
      window.AapkaNativeVoice?.stopSpeaking?.();
      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    }
    setAiListening(false);
    setAiOpen(false);
  }

  async function sendAiMessage(userText, activeCallSid = aiCallSid) {
    if (!selectedClinic || aiThinking) return;
    const trimmed = String(userText || '').trim();
    if (trimmed) {
      setAiMessages((prev) => [...prev, { role: 'user', text: trimmed }]);
    }
    setAiThinking(true);
    try {
      const res = await sendPatientAiVoiceTurn({
        callSid: activeCallSid,
        message: trimmed,
        clinicId: selectedClinic.id,
        doctorId: effectiveDoctorId,
        lang,
      });
      setAiMessages((prev) => [...prev, { role: 'ai', text: res.reply }]);
      speakAiReply(res.reply, res.language || lang);
      if (res.booked && res.token) {
        onNotify(`Token #${res.token.number} booked via AI Voice!`);
        setTimeout(() => {
          setAiOpen(false);
          onBooked(res.token);
        }, 1800);
      }
    } catch (err) {
      setAiMessages((prev) => [...prev, { role: 'ai', text: err.message }]);
    } finally {
      setAiThinking(false);
    }
  }

  async function startAiAssistant() {
    if (!selectedClinic || isClosed) return;
    const newSid = `web-${Date.now()}`;
    setAiCallSid(newSid);
    setAiMessages([]);
    setAiTextInput('');
    setAiOpen(true);
    await sendAiMessage('', newSid);
  }

  function toggleAiMic() {
    if (typeof window !== 'undefined' && window.AapkaNativeVoice?.isAvailable?.()) {
      window.AapkaNativeVoice.stopSpeaking?.();
      setAiListening(true);
      window.__onNativeVoiceResult = (transcript) => {
        setAiListening(false);
        if (transcript && transcript.trim()) {
          sendAiMessage(transcript, aiCallSid);
        } else {
          onNotify('No speech detected. Tap the mic and speak, or type below.');
        }
      };
      window.__onNativeVoiceError = (msg) => {
        setAiListening(false);
        onNotify(msg || 'Could not hear clearly. Try again or type below.');
      };
      window.AapkaNativeVoice.startListening(lang === 'hi' ? 'hi-IN' : 'en-IN');
      return;
    }

    const SpeechRec = typeof window !== 'undefined' && (window.SpeechRecognition || window.webkitSpeechRecognition);
    if (!SpeechRec) {
      onNotify('Voice mic not supported in this browser. Type your reply below.');
      return;
    }
    if (aiListening) {
      try { recognitionRef.current?.stop(); } catch { /* ignore */ }
      setAiListening(false);
      return;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    const rec = new SpeechRec();
    rec.lang = lang === 'hi' ? 'hi-IN' : 'en-IN';
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    rec.onstart = () => setAiListening(true);
    rec.onend = () => setAiListening(false);
    rec.onerror = (event) => {
      setAiListening(false);
      const code = event?.error || '';
      if (code === 'not-allowed' || code === 'service-not-allowed') {
        onNotify('Microphone permission denied. Allow mic access or type below.');
      } else if (code === 'network') {
        onNotify('Voice recognition blocked by browser (e.g. Brave). Use Chrome/APK or type below.');
      } else if (code === 'audio-capture') {
        onNotify('No microphone found. Please type your reply below.');
      } else if (code === 'no-speech') {
        onNotify('No speech detected. Tap the mic and speak, or type below.');
      } else {
        onNotify('Could not hear clearly. Try again or type below.');
      }
    };
    rec.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript || '';
      if (transcript.trim()) {
        sendAiMessage(transcript);
      }
    };
    recognitionRef.current = rec;
    rec.start();
  }

  const dayCount = tokens.filter((t) => t.day === day && t.status !== 'CANCELLED').length;
  const clinicLimit = selectedClinic?.tokenLimit ?? settings.tokenLimit;
  const clinicOnlineEnabled = selectedClinic?.onlineTokenEnabled ?? settings.onlineTokenEnabled;
  const limitReached = dayCount >= clinicLimit;
  const isClosed = !clinicOnlineEnabled || limitReached;
  const showTalkToAi =
    !isClosed &&
    (import.meta.env.DEV ||
      import.meta.env.VITE_APP_MODE === 'patient' ||
      Capacitor.isNativePlatform());

  async function handleSubmit(e) {
    e.preventDefault();
    if (!selectedClinic) return;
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
        clinicId: selectedClinic.id,
        doctorId: effectiveDoctorId,
        day,
        source: 'online',
      });
      onBooked(token);
      onNotify(`Token #${token.number} has been booked.`);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  if (!selectedClinic) {
    return (
      <div className="min-h-screen w-full bg-white sm:mx-auto sm:min-h-0 sm:max-w-lg sm:overflow-hidden sm:rounded-2xl sm:border sm:border-slate-200 sm:shadow-sm">
        {/* Header */}
        <header className="relative overflow-hidden bg-gradient-to-br from-slate-950 via-emerald-950 to-emerald-700 px-5 pb-7 pt-7 text-white shadow-sm">
          <div className="pointer-events-none absolute -right-12 -top-14 h-36 w-36 rounded-full bg-emerald-400/15 blur-2xl" />
          <div className="relative flex items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.22em] text-emerald-200">
                <Building2 className="h-4 w-4" aria-hidden="true" />
                <span>Aapka Clinic</span>
              </div>
              <h2 className="mt-2 text-[2rem] font-extrabold leading-none tracking-tight sm:text-3xl">Book a visit</h2>
              <p className="mt-3 max-w-[19rem] text-sm leading-6 text-emerald-50/90 sm:text-base">
                Choose a clinic and reserve your token.
              </p>
            </div>
            <div className="mt-1 hidden h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-emerald-200/20 bg-white/10 text-emerald-200 sm:flex">
              <ArrowRight className="h-5 w-5" aria-hidden="true" />
            </div>
          </div>
        </header>

        {/* All Registered Clinics List */}
        <div className="space-y-3 p-5">
          <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500">
            <Building2 className="h-3.5 w-3.5 text-emerald-600" />
            All Clinics ({clinics.length})
          </div>

          {clinics.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-5 py-10 text-center">
              <Building2 className="mx-auto h-8 w-8 text-slate-300" />
              <p className="mt-3 text-sm font-semibold text-slate-700">No clinics available</p>
              <p className="mt-1 text-xs text-slate-500">Please try again later.</p>
            </div>
          ) : (
          <div className="space-y-2.5">
            {clinics.map((clinic) => (
              <button
                key={clinic.id}
                type="button"
                onClick={() => {
                  setSelectedClinicId(clinic.id);
                  setError('');
                  const firstDoc = doctors.find((d) => d.clinicId === clinic.id);
                  if (firstDoc) setDoctorId(firstDoc.id);
                }}
                className="group w-full rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-left transition hover:border-emerald-500 hover:bg-emerald-50/50"
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="font-semibold text-slate-900">{clinic.name}</p>
                  <span
                    className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                      clinic.onlineTokenEnabled
                        ? 'bg-emerald-100 text-emerald-700'
                        : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {clinic.onlineTokenEnabled ? 'Open' : 'Closed'}
                  </span>
                </div>
                <p className="mt-0.5 text-xs font-medium text-emerald-700">{clinic.specialty}</p>
                <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500">
                  <span className="flex items-center gap-1 truncate">
                    <MapPin className="h-3 w-3 shrink-0" />
                    {clinic.address || 'Clinic OPD'}
                  </span>
                  <span className="flex shrink-0 items-center gap-1">
                    <Clock className="h-3 w-3" />
                    {clinic.opdTiming || state.settings?.opdTiming}
                  </span>
                </div>
                <div className="mt-2.5 flex items-center justify-end gap-1 text-xs font-semibold text-emerald-700">
                  Book Token
                  <ChevronRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                </div>
              </button>
            ))}
          </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen w-full bg-white sm:mx-auto sm:min-h-0 sm:max-w-lg sm:overflow-hidden sm:rounded-2xl sm:border sm:border-slate-200 sm:shadow-sm">
      {/* Header */}
      <div className="relative overflow-hidden bg-gradient-to-br from-slate-950 via-emerald-950 to-emerald-700 px-5 pb-6 pt-5 text-white shadow-sm">
        <button
          type="button"
          onClick={() => {
            setSelectedClinicId(null);
            setError('');
          }}
          className="mb-3 inline-flex items-center gap-1 rounded-lg bg-white/15 px-2.5 py-1 text-xs font-semibold text-white hover:bg-white/25"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          All Clinics
        </button>
        <div className="mt-1">
          <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.2em] text-emerald-200">
            <Building2 className="h-4 w-4" aria-hidden="true" />
            <span>{selectedClinic.name}</span>
          </div>
          <h2 className="mt-2 text-2xl font-extrabold leading-none tracking-tight">Token booking</h2>
          <p className="mt-2 text-sm text-emerald-50/90">{selectedClinic.specialty}</p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-5 bg-slate-50 p-5">
        {/* Doctor / OPD Selector */}
        <div className="space-y-2">
          {visibleDoctors.map((doc) => {
            const selected = doc.id === effectiveDoctorId;
            const waitingForDoc = tokens.filter(
              (t) =>
                t.day === day &&
                t.doctorId === doc.id &&
                (t.status === 'WAITING' || t.status === 'IN_PROGRESS')
            ).length;
            const estMins = waitingForDoc * (doc.avgConsultMins || 5);
            return (
              <button
                key={doc.id}
                type="button"
                onClick={() => setDoctorId(doc.id)}
                className={`flex w-full items-center gap-3 rounded-2xl border p-3.5 text-left transition ${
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
                      {waitingForDoc} people ahead · ~{estMins} min
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Day selector */}
        <div className="flex items-center justify-between">
          <div className="flex gap-2 rounded-xl bg-slate-100 p-1">
            {[
              { id: 'today', label: 'Today' },
              { id: 'tomorrow', label: 'Tomorrow' },
            ].map((d) => (
              <button
                key={d.id}
                type="button"
                onClick={() => setDay(d.id)}
                className={`rounded-lg px-4 py-1.5 text-xs font-semibold transition ${
                  day === d.id
                    ? 'bg-white text-emerald-700 shadow-sm'
                    : 'text-slate-600 hover:bg-white/70'
                }`}
              >
                {d.label}
              </button>
            ))}
          </div>
          <span className="text-[11px] font-medium text-slate-500">
            {dayCount}/{clinicLimit} tokens
          </span>
        </div>

        {isClosed && (
          <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            <span>
              {!clinicOnlineEnabled
                ? 'Online token booking has been turned off by the clinic admin.'
                : `Today's token limit (${clinicLimit}) has been reached. Try booking for tomorrow.`}
            </span>
          </div>
        )}

        {/* Patient name */}
        <div>
          <label className="mb-1 block text-[11px] font-semibold tracking-wider text-slate-400">
            NAME
          </label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Patient name"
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
              placeholder="10-digit mobile number"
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
          {loading ? 'BOOKING...' : 'BOOK TOKEN'}
        </button>
      </form>

      {/* Bridge-free In-App Talk to AI Voice Booking (localhost dev + native patient APK only) */}
      {showTalkToAi && (
        <div className="mx-4 mt-4 rounded-2xl border border-emerald-200 bg-gradient-to-br from-emerald-50 to-teal-50/70 p-4">
          {!aiOpen ? (
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="flex items-center gap-1.5 text-xs font-bold text-emerald-950">
                  <Sparkles className="h-3.5 w-3.5 text-emerald-600" />
                  {tr.talkToAiTitle}
                </p>
                <p className="mt-0.5 text-[11px] leading-4 text-emerald-800/85">{tr.talkToAiDesc}</p>
              </div>
              <button
                type="button"
                onClick={startAiAssistant}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-emerald-700"
              >
                <Mic className="h-3.5 w-3.5" />
                {tr.talkToAiStart}
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-xs font-bold text-emerald-950">
                  <Sparkles className="h-3.5 w-3.5 text-emerald-600" />
                  {tr.talkToAiTitle}
                </span>
                <button
                  type="button"
                  onClick={stopAiAssistant}
                  className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold text-slate-600 hover:bg-white/70"
                >
                  <X className="h-3.5 w-3.5" /> {tr.talkToAiStop}
                </button>
              </div>

              <div className="max-h-44 space-y-2 overflow-y-auto rounded-xl border border-emerald-200/70 bg-white/80 p-2.5">
                {aiMessages.map((msg, idx) => (
                  <div
                    key={idx}
                    className={`rounded-xl px-3 py-2 text-xs leading-4 ${
                      msg.role === 'user'
                        ? 'ml-6 bg-emerald-600 text-white'
                        : 'mr-6 bg-slate-100 text-slate-800'
                    }`}
                  >
                    {msg.text}
                  </div>
                ))}
                {aiThinking && (
                  <p className="text-[11px] font-medium text-emerald-700">{tr.talkToAiThinking}</p>
                )}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={toggleAiMic}
                  disabled={aiThinking}
                  className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl px-3 py-2.5 text-xs font-bold text-white transition ${
                    aiListening
                      ? 'animate-pulse bg-rose-600 hover:bg-rose-700'
                      : 'bg-emerald-600 hover:bg-emerald-700'
                  } disabled:opacity-60`}
                >
                  {aiListening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
                  {aiListening ? tr.talkToAiListening : tr.talkToAiTapMic}
                </button>
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!aiTextInput.trim()) return;
                  const text = aiTextInput;
                  setAiTextInput('');
                  sendAiMessage(text);
                }}
                className="flex items-center gap-1.5"
              >
                <input
                  type="text"
                  value={aiTextInput}
                  onChange={(e) => setAiTextInput(e.target.value)}
                  placeholder={tr.talkToAiPlaceholder}
                  disabled={aiThinking}
                  className="min-w-0 flex-1 rounded-xl border border-emerald-200 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={aiThinking || !aiTextInput.trim()}
                  className="inline-flex items-center gap-1 rounded-xl bg-slate-900 px-3 py-2 text-xs font-bold text-white hover:bg-slate-800 disabled:opacity-50"
                >
                  <Send className="h-3.5 w-3.5" />
                </button>
              </form>
            </div>
          )}
        </div>
      )}

      {false && settings.callBookingEnabled !== false && (selectedClinic?.callBookingPhone || settings.callBookingPhone || selectedClinic?.phone) && (
        <div className="mx-4 mt-4 rounded-2xl border border-indigo-200 bg-indigo-50/70 p-4">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-bold text-indigo-950">{tr.callToBookTitle}</p>
              <p className="mt-0.5 text-[11px] leading-4 text-indigo-800/80">{tr.callToBookDesc}</p>
            </div>
            <a
              href={`tel:${String(selectedClinic?.callBookingPhone || settings.callBookingPhone || selectedClinic?.phone).replace(/[^\d+]/g, '')}`}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-indigo-700"
            >
              <Phone className="h-3.5 w-3.5" />
              {tr.callNow}
            </a>
          </div>
          <p className="mt-2 text-[11px] font-semibold text-indigo-700">
            {selectedClinic?.callBookingPhone || settings.callBookingPhone || selectedClinic?.phone}
          </p>
        </div>
      )}
    </div>
  );
}

export function TokenConfirmScreen({ state, lang = 'en', onToggleLang, activeToken, onViewQueue, onCancelled, onNotify }) {
  const tr = getT(lang);
  const token =
    state.tokens.find((t) => t.id === activeToken?.id) ||
    [...state.tokens].reverse().find((t) => t.status !== 'CANCELLED') ||
    state.tokens[state.tokens.length - 1] ||
    null;

  const [cancelling, setCancelling] = useState(false);

  async function handleCancel() {
    if (!token) return;
    setCancelling(true);
    try {
      await updateToken(token.id, { status: 'CANCELLED' });
      onNotify(`Token #${token.number} has been cancelled.`);
      onCancelled();
    } catch (err) {
      onNotify(err.message);
    } finally {
      setCancelling(false);
    }
  }

  return (
    <div className="min-h-screen w-full bg-white sm:mx-auto sm:min-h-0 sm:max-w-lg sm:overflow-hidden sm:rounded-2xl sm:border sm:border-slate-200 sm:shadow-sm">
      <PatientPageHeader
        title="Token confirmed"
        subtitle={`${state.settings.clinicName} · Your visit is reserved`}
      />

      <div className="flex flex-col items-center px-6 py-8 text-center">
        <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-emerald-500 text-white shadow-lg shadow-emerald-500/30">
          <Check className="h-7 w-7 stroke-[3]" />
        </div>

        <p className="text-[11px] font-bold tracking-[0.2em] text-slate-400">YOUR TOKEN</p>
        <p className="my-1 text-6xl font-black tracking-tight text-slate-900">
          {token ? `#${token.number}` : '—'}
        </p>
        <p className="text-xs font-medium text-slate-500">
          {token
            ? `${token.patientName} · ${token.opdName} · ${getDayLabel(token.day)}`
            : 'No active token'}
        </p>

        <div className="mt-4 rounded-xl bg-emerald-50 px-4 py-2 text-xs font-semibold text-emerald-800">
          {token?.status === 'CANCELLED'
            ? 'This token has been cancelled'
            : `Estimated time: ${token?.estimatedTime ?? '—'}`}
        </div>

        {token && token.status !== 'CANCELLED' && token.status !== 'COMPLETED' && (
          <button
            type="button"
            onClick={handleCancel}
            disabled={cancelling}
            className="mt-5 flex w-full items-center justify-center gap-2 border-t border-slate-100 pt-4 text-sm font-medium text-rose-600 hover:text-rose-700"
          >
            <XCircle className="h-4 w-4" />
            Cancel token
          </button>
        )}

        {token && token.status !== 'CANCELLED' ? (
          <button
            type="button"
            onClick={onViewQueue}
            className="mt-7 flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 py-3.5 text-sm font-bold tracking-wide text-white shadow-md shadow-blue-600/20 transition hover:bg-blue-700"
          >
            VIEW LIVE QUEUE
            <ArrowRight className="h-4 w-4" />
          </button>
        ) : (
          <button
            type="button"
            onClick={onCancelled}
            className="mt-7 flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 py-3.5 text-sm font-bold tracking-wide text-white shadow-md shadow-emerald-600/20 transition hover:bg-emerald-700"
          >
            BOOK ANOTHER TOKEN
            <ArrowRight className="h-4 w-4" />
          </button>
        )}

        {state.tokens.length > 0 && (
          <div className="mt-8 w-full border-t border-slate-100 pt-5 text-left">
            <h3 className="text-xs font-bold uppercase tracking-[0.16em] text-slate-400">
              All tokens
            </h3>
            <div className="mt-3 space-y-2">
              {[...state.tokens].reverse().map((item) => (
                <div key={item.id} className="flex items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2 text-xs">
                  <span className="font-semibold text-slate-700">#{item.number} · {item.patientName}</span>
                  <div className="flex items-center gap-2">
                    <span className="text-slate-500">{item.status}</span>
                    <button
                      type="button"
                      aria-label={`Remove token ${item.number}`}
                      onClick={async () => {
                        try {
                          await deleteToken(item.id);
                          onNotify?.(`Token #${item.number} removed.`);
                        } catch (err) {
                          onNotify?.(err.message);
                        }
                      }}
                      className="rounded p-0.5 text-rose-500 transition hover:bg-rose-50 hover:text-rose-700"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

      </div>
    </div>
  );
}

export function LiveQueueScreen({ state, lang = 'en', onToggleLang, activeToken, onSelectToken, onNotify }) {
  const tr = getT(lang);
  const [reminderOn, setReminderOn] = useState(() => localStorage.getItem('aapka_clinic_queue_reminder') === 'on');
  const alertedRef = useRef(false);

  const trackableTokens = state.tokens.filter(
    (t) => t.status !== 'CANCELLED' && t.status !== 'COMPLETED'
  );

  const myToken =
    state.tokens.find((t) => t.id === activeToken?.id) ||
    [...state.tokens].reverse().find((t) => t.status !== 'CANCELLED') ||
    state.tokens[state.tokens.length - 1] ||
    null;

  const myDoctorId = myToken?.doctorId || state.doctors[0]?.id || '';
  const myDay = myToken?.day || 'today';
  const doctorCurrentToken =
    state.tokens.find(
      (t) => t.day === myDay && t.doctorId === myDoctorId && t.status === 'IN_PROGRESS'
    ) || null;

  const currentNumber = doctorCurrentToken?.number ?? null;
  const myNumber = myToken?.number ?? null;
  const aheadCount =
    myNumber === null
      ? 0
      : Math.max(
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
      const message = `Token #${myNumber} is coming up soon (${aheadCount} ahead).`;
      onNotify(`Alert: ${message}`);
      if ('Notification' in window && Notification.permission === 'granted') {
        new Notification('Aapka Clinic reminder', { body: message });
      }
    }
    if (!reminderOn) {
      alertedRef.current = false;
    }
  }, [reminderOn, aheadCount, myToken?.status, myNumber, onNotify]);

  const progressPct = !myToken
    ? 0
    : myToken.status === 'COMPLETED' || myToken.status === 'IN_PROGRESS'
    ? 100
    : currentNumber === null
    ? 12
    : myNumber <= currentNumber
    ? 100
    : Math.max(12, Math.min(95, Math.round((currentNumber / myNumber) * 100)));

  return (
    <div className="min-h-screen w-full bg-white sm:mx-auto sm:min-h-0 sm:max-w-lg sm:overflow-hidden sm:rounded-2xl sm:border sm:border-slate-200 sm:shadow-sm">
      <PatientPageHeader
        title="Live queue"
        subtitle={`${state.settings.clinicName} · ${doctor?.opdName || 'OPD'}`}
      >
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
      </PatientPageHeader>

      <div className="p-5">
        {/* Dark Navy Current Token Card */}
        <div className="rounded-2xl bg-[#0B1221] p-6 text-center shadow-lg">
          <p className="text-[11px] font-bold tracking-[0.2em] text-slate-400">NOW SERVING</p>
          <p className="tv-glow mt-1 text-6xl font-black text-emerald-400">
            {currentNumber !== null ? `#${currentNumber}` : '—'}
          </p>
        </div>

        {/* My Token vs Ahead */}
        <div className="mt-5 flex items-center justify-between text-sm font-bold">
          <span className="text-slate-900">
            Your token: {myNumber !== null ? `#${myNumber}` : '—'}
          </span>
          <span className="text-emerald-600">
            {!myToken
              ? 'No active token'
              : myToken.status === 'IN_PROGRESS'
              ? "It's your turn!"
              : myToken.status === 'COMPLETED'
              ? 'Visit complete'
              : myToken.status === 'CANCELLED'
              ? 'Cancelled'
              : myToken.status === 'NO_SHOW'
              ? getStatusLabel(myToken.status)
              : `${aheadCount} ahead`}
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
          {!myToken
            ? 'Book a token to track your live queue position.'
            : myToken.status === 'IN_PROGRESS'
            ? "Please go to the doctor's room."
            : myToken.status === 'COMPLETED'
            ? 'Your visit is complete.'
            : myToken.status === 'CANCELLED'
            ? 'This token has been cancelled.'
            : myToken.status === 'NO_SHOW'
            ? 'Please contact reception.'
            : myDay === 'tomorrow'
            ? `Booked for tomorrow · Estimated ${myToken.estimatedTime}`
            : `~${estWaitMins} min until your turn`}
        </div>

        {/* Live Indicator */}
        <div className="mt-4 flex items-center justify-center gap-2 text-xs font-medium text-slate-500">
          <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" />
          <span>LIVE · Real-time sync</span>
        </div>

        {/* Optional Reminder */}
        {myToken && !['CANCELLED', 'COMPLETED', 'NO_SHOW'].includes(myToken.status) && <button
          type="button"
          onClick={async () => {
            if (reminderOn) {
              setReminderOn(false);
              localStorage.removeItem('aapka_clinic_queue_reminder');
              onNotify('Reminder turned off.');
              return;
            }
            if ('Notification' in window && Notification.permission === 'default') {
              await Notification.requestPermission();
            }
            setReminderOn(true);
            localStorage.setItem('aapka_clinic_queue_reminder', 'on');
            onNotify('Reminder on: you will be alerted when two tokens remain.');
          }}
          className={`mt-5 flex w-full items-center justify-center gap-2 rounded-xl border py-2.5 text-xs font-semibold transition ${
            reminderOn
              ? 'border-emerald-500 bg-emerald-50 text-emerald-700'
              : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
          }`}
        >
          <Bell className="h-3.5 w-3.5" />
          {reminderOn ? 'Turn reminder: On' : 'Get a reminder before your turn'}
        </button>}
      </div>
    </div>
  );
}
