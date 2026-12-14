function escapeXml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function normalizeCallPhone(raw) {
  const digits = String(raw || '').replace(/\D/g, '');
  return digits.length > 10 ? digits.slice(-10) : digits;
}

export function parseCallBookingPayload(body = {}) {
  const nestedArgs = body.message?.toolCalls?.[0]?.function?.arguments || body.args || {};
  const src = typeof nestedArgs === 'string'
    ? (() => {
        try { return { ...body, ...JSON.parse(nestedArgs) }; } catch { return body; }
      })()
    : { ...body, ...nestedArgs };

  const rawPhone =
    src.callerPhone ||
    src.phone ||
    src.From ||
    src.from ||
    src.CallFrom ||
    src.caller ||
    src.customer?.number ||
    src.call?.from_number ||
    src.message?.customer?.number ||
    '';

  const phone = normalizeCallPhone(rawPhone);
  const rawName =
    src.patientName ||
    src.name ||
    src.CallerName ||
    src.callerName ||
    src.customer?.name ||
    src.message?.customer?.name ||
    '';

  const name = String(rawName || '').trim() || (phone ? `Caller ${phone.slice(-4)}` : '');
  const day = String(src.day || '').toLowerCase() === 'tomorrow' ? 'tomorrow' : 'today';

  const provider =
    src.provider ||
    (src.CallSid || src.AccountSid ? 'twilio'
      : src.CallFrom ? 'exotel'
      : src.call?.call_id ? 'retell'
      : src.message?.call ? 'vapi'
      : 'webhook');

  const externalCallId = String(
    src.callId ||
      src.callSid ||
      src.CallSid ||
      src.call?.call_id ||
      src.message?.call?.id ||
      ''
  ).trim();

  return {
    name,
    phone,
    rawPhone: String(rawPhone || '').trim(),
    toPhone: normalizeCallPhone(src.To || src.to || src.Called || src.CallTo || src.to_number || src.clinicPhone || ''),
    clinicId: String(src.clinicId || src.clinic_id || '').trim(),
    doctorId: String(src.doctorId || src.doctor_id || '').trim(),
    doctorName: String(src.doctorName || src.doctor || src.opdName || src.department || '').trim(),
    day,
    provider: String(provider).toLowerCase(),
    externalCallId,
    transcript: String(src.transcript || src.notes || src.summary || '').trim(),
  };
}

export function resolveCallBookingTarget({ clinics = [], doctors = [], clinicId = '', doctorId = '', doctorName = '', toPhone = '' }) {
  const activeDoctors = doctors.filter((d) => d.active !== false);
  let doctor = null;

  if (!clinicId && toPhone) {
    const matchedClinic = clinics.find(
      (c) => normalizeCallPhone(c.callBookingPhone) === toPhone || normalizeCallPhone(c.phone) === toPhone
    );
    if (matchedClinic) clinicId = matchedClinic.id;
  }

  if (doctorId) {
    doctor = activeDoctors.find((d) => d.id === doctorId) || doctors.find((d) => d.id === doctorId) || null;
  }

  if (!doctor && doctorName) {
    const needle = doctorName.toLowerCase();
    const scoped = clinicId ? activeDoctors.filter((d) => d.clinicId === clinicId) : activeDoctors;
    doctor =
      scoped.find((d) => d.name.toLowerCase().includes(needle) || d.opdName.toLowerCase().includes(needle)) ||
      null;
  }

  let clinic = null;
  if (doctor) {
    clinic = clinics.find((c) => c.id === doctor.clinicId) || null;
  } else if (clinicId) {
    clinic = clinics.find((c) => c.id === clinicId) || null;
  } else if (clinics.length > 0) {
    clinic = clinics[0];
  }

  if (!doctor && clinic) {
    doctor = activeDoctors.find((d) => d.clinicId === clinic.id) || doctors.find((d) => d.clinicId === clinic.id) || null;
  }

  return { clinic, doctor };
}

export function buildCallBookingReply({ token, clinic, doctor }) {
  const clinicLabel = clinic?.name || 'the clinic';
  const doctorLabel = doctor?.name || token?.opdName || 'the doctor';
  const dayLabelEn = token?.day === 'tomorrow' ? 'tomorrow' : 'today';
  const dayLabelHi = token?.day === 'tomorrow' ? 'kal' : 'aaj';
  const est = token?.estimatedTime ? ` Estimated time is ${token.estimatedTime}.` : '';
  const estHi = token?.estimatedTime ? ` Anumanit samay ${token.estimatedTime} hai.` : '';

  const spokenReplyEn = `Your token number ${token.number} is booked for ${dayLabelEn} with ${doctorLabel} at ${clinicLabel}.${est} Please arrive 10 minutes before your turn.`;
  const spokenReplyHi = `${clinicLabel} mein ${dayLabelHi} ke liye ${doctorLabel} ke paas aapka token number ${token.number} book ho gaya hai.${estHi} Kripya apni baari se 10 minute pehle pahunchein.`;
  const twiml = `<?xml version="1.0" encoding="UTF-8"?><Response><Say language="en-IN">${escapeXml(spokenReplyEn)}</Say></Response>`;

  return { spokenReplyEn, spokenReplyHi, twiml };
}

export function buildTwilioGatherNameXml({ clinicName = 'Aapka Clinic', actionUrl }) {
  return `<?xml version="1.0" encoding="UTF-8"?><Response><Gather input="speech" language="en-IN" speechTimeout="auto" action="${escapeXml(actionUrl)}" method="POST"><Say language="en-IN">Welcome to ${escapeXml(clinicName)}. To book your OPD token, please say your full name.</Say></Gather><Say language="en-IN">We did not hear your name. Please call again. Goodbye.</Say></Response>`;
}

export function buildTwilioGatherPhoneXml({ name, actionUrl }) {
  return `<?xml version="1.0" encoding="UTF-8"?><Response><Gather input="dtmf speech" numDigits="10" timeout="10" language="en-IN" action="${escapeXml(actionUrl)}" method="POST"><Say language="en-IN">Thank you, ${escapeXml(name)}. Please enter or say your 10 digit mobile number.</Say></Gather><Say language="en-IN">We did not receive your mobile number. Please call again. Goodbye.</Say></Response>`;
}

export function buildTwilioErrorXml(message = 'Sorry, we could not complete your booking. Please contact clinic reception.') {
  return `<?xml version="1.0" encoding="UTF-8"?><Response><Say language="en-IN">${escapeXml(message)}</Say></Response>`;
}
