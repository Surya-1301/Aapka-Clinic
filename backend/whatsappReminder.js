const DEFAULT_COUNTRY_CODE = '91';

export function formatWhatsAppPhone(phone, countryCode = DEFAULT_COUNTRY_CODE) {
  const digits = String(phone || '').replace(/\D/g, '');
  if (digits.length === 10) return `${countryCode}${digits}`;
  if (digits.length > 10) return digits;
  return '';
}

export function buildReminderMessage({ token, doctor, clinic, aheadCount }) {
  const clinicName = clinic?.name || 'Aapka Clinic';
  const doctorName = doctor?.name || 'Doctor';
  const avgMins = Math.max(1, Number(doctor?.avgConsultMins) || 5);
  const estMins = Math.max(1, aheadCount) * avgMins;
  const aheadText = aheadCount === 1 ? '1 patient' : `${aheadCount} patients`;

  return [
    `${clinicName} Reminder !`,
    `Hello ${token.patientName}, your Token #${token.number} (${doctorName}) is coming up soon — ${aheadText} ahead (~${estMins} min). Please arrive at the clinic.`,
    `आपका टोकन #${token.number} जल्द आने वाला है (${aheadCount} मरीज आगे)। कृपया क्लिनिक पहुँचें।`,
  ].join('\n');
}

export function buildWaMeLink(phone, message, countryCode = DEFAULT_COUNTRY_CODE) {
  const to = formatWhatsAppPhone(phone, countryCode);
  if (!to) return '';
  return `https://wa.me/${to}?text=${encodeURIComponent(message)}`;
}

export function findTwoTokensLeftTargets(snapshot, doctorId, remindedIds = new Set()) {
  if (!snapshot || !doctorId) return [];

  const activeQueue = (snapshot.tokens || [])
    .filter(
      (t) =>
        t.day === 'today' &&
        t.doctorId === doctorId &&
        (t.status === 'IN_PROGRESS' || t.status === 'WAITING')
    )
    .sort((a, b) => a.number - b.number);

  const doctor = (snapshot.doctors || []).find((d) => d.id === doctorId) || null;
  const clinic =
    (snapshot.clinics || []).find((c) => c.id === doctor?.clinicId) ||
    { name: snapshot.settings?.clinicName || 'Aapka Clinic' };

  const targets = [];
  for (let i = 0; i < activeQueue.length; i += 1) {
    const token = activeQueue[i];
    if (token.status !== 'WAITING') continue;
    if (remindedIds.has(token.id)) continue;

    const aheadCount = i; // number of IN_PROGRESS + WAITING tokens strictly ahead
    if (aheadCount >= 1 && aheadCount <= 2 && formatWhatsAppPhone(token.phone)) {
      const message = buildReminderMessage({ token, doctor, clinic, aheadCount });
      targets.push({
        tokenId: token.id,
        tokenNumber: token.number,
        patientName: token.patientName,
        phone: token.phone,
        clinicId: token.clinicId,
        doctorId: token.doctorId,
        aheadCount,
        message,
        waMeUrl: buildWaMeLink(token.phone, message),
      });
    }
  }
  return targets;
}

export async function sendWhatsAppCloudMessage({
  to,
  message,
  env = process.env,
  fetchImpl = globalThis.fetch,
}) {
  const accessToken = env.WHATSAPP_CLOUD_TOKEN;
  const phoneNumberId = env.WHATSAPP_PHONE_NUMBER_ID;
  const graphVersion = env.WHATSAPP_GRAPH_VERSION || 'v21.0';
  const templateName = env.WHATSAPP_REMINDER_TEMPLATE;
  const templateLang = env.WHATSAPP_REMINDER_LANG || 'en';

  if (!accessToken || !phoneNumberId) {
    return { sent: false, mode: 'manual', reason: 'not_configured' };
  }
  if (typeof fetchImpl !== 'function') {
    return { sent: false, mode: 'manual', reason: 'fetch_unavailable' };
  }

  const normalizedTo = formatWhatsAppPhone(to, env.WHATSAPP_COUNTRY_CODE || DEFAULT_COUNTRY_CODE);
  if (!normalizedTo) {
    return { sent: false, mode: 'manual', reason: 'invalid_phone' };
  }

  const body = templateName
    ? {
        messaging_product: 'whatsapp',
        to: normalizedTo,
        type: 'template',
        template: {
          name: templateName,
          language: { code: templateLang },
          components: [
            {
              type: 'body',
              parameters: [{ type: 'text', text: message.slice(0, 1000) }],
            },
          ],
        },
      }
    : {
        messaging_product: 'whatsapp',
        to: normalizedTo,
        type: 'text',
        text: { body: message },
      };

  const url = `https://graph.facebook.com/${graphVersion}/${phoneNumberId}/messages`;
  const res = await fetchImpl(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    return {
      sent: false,
      mode: 'cloud_api',
      reason: `http_${res.status}`,
      error: errText.slice(0, 300),
    };
  }

  const data = await res.json().catch(() => ({}));
  return {
    sent: true,
    mode: 'cloud_api',
    messageId: data?.messages?.[0]?.id || null,
  };
}

export async function processTwoTokensLeftReminders({
  snapshot,
  doctorId,
  remindedIds = new Set(),
  env = process.env,
  fetchImpl = globalThis.fetch,
}) {
  const targets = findTwoTokensLeftTargets(snapshot, doctorId, remindedIds);
  const results = [];

  for (const target of targets) {
    remindedIds.add(target.tokenId);
    const delivery = await sendWhatsAppCloudMessage({
      to: target.phone,
      message: target.message,
      env,
      fetchImpl,
    }).catch((err) => ({
      sent: false,
      mode: 'cloud_api',
      reason: 'network_error',
      error: err.message,
    }));

    results.push({
      ...target,
      ...delivery,
      createdAt: new Date().toISOString(),
    });
  }

  return results;
}
