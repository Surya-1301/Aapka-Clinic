import { normalizeCallPhone } from './callBooking.js';

const SESSION_TTL_MS = 15 * 60 * 1000;
const sessions = new Map();

function escapeXml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function pruneExpiredSessions() {
  const now = Date.now();
  for (const [id, session] of sessions.entries()) {
    if (now - session.updatedAt > SESSION_TTL_MS) {
      sessions.delete(id);
    }
  }
}

export function getOrCreateCallSession(callSid) {
  pruneExpiredSessions();
  const key = String(callSid || `call-${Date.now()}`);
  if (!sessions.has(key)) {
    sessions.set(key, {
      callSid: key,
      history: [],
      collected: {
        patientName: '',
        phone: '',
        doctorName: '',
        day: 'today',
      },
      updatedAt: Date.now(),
    });
  }
  const session = sessions.get(key);
  session.updatedAt = Date.now();
  return session;
}

export function clearCallSession(callSid) {
  if (callSid) sessions.delete(String(callSid));
}

export function parseAiJsonResponse(rawText) {
  const text = String(rawText || '').trim();
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : text;
  const start = candidate.indexOf('{');
  const end = candidate.lastIndexOf('}');
  if (start === -1 || end === -1 || end <= start) return null;
  try {
    return JSON.parse(candidate.slice(start, end + 1));
  } catch {
    return null;
  }
}

function extractPhoneFromText(text) {
  const digitsOnly = String(text || '').replace(/\D/g, '');
  if (digitsOnly.length >= 10) {
    return digitsOnly.slice(-10);
  }
  return '';
}

function extractDayFromText(text) {
  const lower = String(text || '').toLowerCase();
  if (/\b(tomorrow|kal|next day)\b/.test(lower)) return 'tomorrow';
  return 'today';
}

function extractDoctorFromText(text, doctors = []) {
  const lower = String(text || '').toLowerCase();
  if (!lower) return '';
  for (const doc of doctors) {
    const cleanDoc = doc.name.toLowerCase().replace(/^dr\.?\s*/, '');
    if (
      lower.includes(doc.name.toLowerCase()) ||
      (cleanDoc && lower.includes(cleanDoc)) ||
      (doc.opdName && lower.includes(doc.opdName.toLowerCase()))
    ) {
      return doc.name;
    }
  }
  return '';
}

function extractNameFromText(text) {
  const cleaned = String(text || '').trim();
  if (!cleaned) return '';
  const match = cleaned.match(/(?:my name is|i am|this is|name is|mera naam|main)\s+([a-zA-Z\s]{2,40})/i);
  if (match?.[1]) return match[1].trim();
  if (/^[a-zA-Z\s]{2,40}$/.test(cleaned) && !/\b(today|tomorrow|kal|aaj|book|token|appointment|hello|hi|yes|no)\b/i.test(cleaned)) {
    return cleaned;
  }
  return '';
}

function runFallbackTurn({ session, userInput, clinicName, doctors }) {
  const { collected } = session;

  if (!userInput) {
    return {
      reply: `Welcome to ${clinicName}. I am your AI booking assistant. Please tell me your full name to book an OPD token.`,
      language: 'en-IN',
      readyToBook: false,
    };
  }

  const foundPhone = extractPhoneFromText(userInput);
  if (foundPhone) collected.phone = foundPhone;

  const foundDoc = extractDoctorFromText(userInput, doctors);
  if (foundDoc) collected.doctorName = foundDoc;

  if (/\b(tomorrow|kal|today|aaj)\b/i.test(userInput)) {
    collected.day = extractDayFromText(userInput);
  }

  if (!collected.patientName) {
    const foundName = extractNameFromText(userInput);
    if (foundName) collected.patientName = foundName;
  }

  if (!collected.patientName) {
    return {
      reply: 'Please tell me the patient full name.',
      language: 'en-IN',
      readyToBook: false,
    };
  }

  if (!collected.phone || collected.phone.length < 10) {
    return {
      reply: `Thank you, ${collected.patientName}. Please say or enter your 10 digit mobile number.`,
      language: 'en-IN',
      readyToBook: false,
    };
  }

  return {
    reply: `Got it, ${collected.patientName}. Booking your token now.`,
    language: 'en-IN',
    readyToBook: true,
  };
}

async function callGemini({ systemPrompt, history, userInput }) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;
  const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const contents = [
    ...history.map((m) => ({
      role: m.role === 'model' ? 'model' : 'user',
      parts: [{ text: m.text }],
    })),
    { role: 'user', parts: [{ text: userInput || 'Caller just connected. Greet them and start.' }] },
  ];

  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: systemPrompt }] },
      contents,
      generationConfig: {
        temperature: 0.2,
        responseMimeType: 'application/json',
      },
    }),
  });

  if (!res.ok) return null;
  const data = await res.json();
  const raw = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
  return parseAiJsonResponse(raw);
}

async function callOpenAiCompatible({ systemPrompt, history, userInput }) {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) return null;
  const baseUrl = (process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1').replace(/\/+$/, '');
  const model = process.env.OPENAI_MODEL || 'gpt-4o-mini';

  const messages = [
    { role: 'system', content: systemPrompt },
    ...history.map((m) => ({
      role: m.role === 'model' ? 'assistant' : 'user',
      content: m.text,
    })),
    { role: 'user', content: userInput || 'Caller just connected. Greet them and start.' },
  ];

  const res = await fetch(`${baseUrl}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      messages,
      temperature: 0.2,
      response_format: { type: 'json_object' },
    }),
  });

  if (!res.ok) return null;
  const data = await res.json();
  const raw = data?.choices?.[0]?.message?.content || '';
  return parseAiJsonResponse(raw);
}

export async function processAiVoiceTurn({
  callSid,
  userInput = '',
  callerFrom = '',
  clinicName = 'Aapka Clinic',
  doctors = [],
}) {
  const session = getOrCreateCallSession(callSid);
  const cleanInput = String(userInput || '').trim();
  const doctorListText = doctors.map((d) => `${d.name} (${d.opdName})`).join(', ') || 'General OPD';

  const systemPrompt = [
    `You are the polite AI phone receptionist for ${clinicName}.`,
    `Available doctors/OPDs: ${doctorListText}.`,
    `Already collected: ${JSON.stringify(session.collected)}.`,
    `Caller ID (use only if caller asks to use their calling number): ${normalizeCallPhone(callerFrom) || 'unknown'}.`,
    'Ask short, clear questions suitable for a phone call (under 25 words).',
    'You must collect patientName and a 10-digit phone number before setting readyToBook=true.',
    'Respond ONLY with JSON: {"reply":"...","language":"en-IN or hi-IN","patientName":"string or null","phone":"10-digit string or null","doctorName":"string or null","day":"today or tomorrow","readyToBook":boolean}.',
  ].join(' ');

  let aiResult = null;
  try {
    if (process.env.GEMINI_API_KEY) {
      aiResult = await callGemini({ systemPrompt, history: session.history, userInput: cleanInput });
    } else if (process.env.OPENAI_API_KEY) {
      aiResult = await callOpenAiCompatible({ systemPrompt, history: session.history, userInput: cleanInput });
    }
  } catch {
    aiResult = null;
  }

  if (aiResult && typeof aiResult.reply === 'string') {
    if (aiResult.patientName) session.collected.patientName = String(aiResult.patientName).trim();
    if (aiResult.phone) {
      const normalized = normalizeCallPhone(aiResult.phone);
      if (normalized.length >= 10) session.collected.phone = normalized;
    }
    if (aiResult.doctorName) session.collected.doctorName = String(aiResult.doctorName).trim();
    if (aiResult.day === 'tomorrow') session.collected.day = 'tomorrow';
  } else {
    aiResult = runFallbackTurn({ session, userInput: cleanInput, clinicName, doctors });
  }

  if (cleanInput) {
    session.history.push({ role: 'user', text: cleanInput });
  }
  session.history.push({ role: 'model', text: aiResult.reply });

  const canBook =
    Boolean(aiResult.readyToBook) &&
    Boolean(session.collected.patientName) &&
    session.collected.phone.length >= 10;

  return {
    reply: aiResult.reply,
    language: aiResult.language === 'hi-IN' ? 'hi-IN' : 'en-IN',
    collected: { ...session.collected },
    readyToBook: canBook,
  };
}

export function buildAiGatherTwiml({ reply, language = 'en-IN', actionUrl, endCall = false }) {
  const safeLang = language === 'hi-IN' ? 'hi-IN' : 'en-IN';
  if (endCall) {
    return `<?xml version="1.0" encoding="UTF-8"?><Response><Say language="${safeLang}">${escapeXml(reply)}</Say><Hangup/></Response>`;
  }
  return `<?xml version="1.0" encoding="UTF-8"?><Response><Gather input="speech dtmf" language="${safeLang}" speechTimeout="auto" timeout="8" action="${escapeXml(actionUrl)}" method="POST"><Say language="${safeLang}">${escapeXml(reply)}</Say></Gather><Say language="${safeLang}">I did not catch that. Please repeat.</Say><Redirect method="POST">${escapeXml(actionUrl)}</Redirect></Response>`;
}
