import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildReminderMessage,
  buildWaMeLink,
  findTwoTokensLeftTargets,
  formatWhatsAppPhone,
  processTwoTokensLeftReminders,
  sendWhatsAppCloudMessage,
} from './whatsappReminder.js';

function createQueueSnapshot() {
  return {
    settings: { clinicName: 'Aapka Clinic' },
    clinics: [{ id: 'c1', name: 'City Care' }],
    doctors: [{ id: 'd1', clinicId: 'c1', name: 'Dr. Rao', avgConsultMins: 5 }],
    tokens: [
      { id: 't1', number: 1, patientName: 'A', phone: '9000000001', doctorId: 'd1', clinicId: 'c1', day: 'today', status: 'IN_PROGRESS' },
      { id: 't2', number: 2, patientName: 'B', phone: '9000000002', doctorId: 'd1', clinicId: 'c1', day: 'today', status: 'WAITING' },
      { id: 't3', number: 3, patientName: 'C', phone: '9000000003', doctorId: 'd1', clinicId: 'c1', day: 'today', status: 'WAITING' },
      { id: 't4', number: 4, patientName: 'D', phone: '9000000004', doctorId: 'd1', clinicId: 'c1', day: 'today', status: 'WAITING' },
    ],
  };
}

test('formatWhatsAppPhone normalizes 10-digit Indian numbers', () => {
  assert.equal(formatWhatsAppPhone('98765 43210'), '919876543210');
  assert.equal(formatWhatsAppPhone('+91-9876543210'), '919876543210');
  assert.equal(formatWhatsAppPhone('12345'), '');
});

test('findTwoTokensLeftTargets selects waiting tokens with 1-2 patients ahead and deduplicates', () => {
  const snapshot = createQueueSnapshot();
  const reminded = new Set();

  const targets = findTwoTokensLeftTargets(snapshot, 'd1', reminded);
  assert.deepEqual(
    targets.map((t) => ({ id: t.tokenId, aheadCount: t.aheadCount })),
    [
      { id: 't2', aheadCount: 1 },
      { id: 't3', aheadCount: 2 },
    ]
  );
  assert.match(targets[1].waMeUrl, /^https:\/\/wa\.me\/919000000003\?text=/);

  reminded.add('t2');
  reminded.add('t3');
  assert.equal(findTwoTokensLeftTargets(snapshot, 'd1', reminded).length, 0);
});

test('buildReminderMessage and buildWaMeLink produce EN/HI message', () => {
  const msg = buildReminderMessage({
    token: { number: 12, patientName: 'Ravi' },
    doctor: { name: 'Dr. Rao', avgConsultMins: 5 },
    clinic: { name: 'City Care' },
    aheadCount: 2,
  });
  assert.match(msg, /Token #12/);
  assert.match(msg, /2 patients ahead \(~10 min\)/);
  assert.match(msg, /टोकन #12/);

  const link = buildWaMeLink('9876543210', msg);
  assert.ok(link.startsWith('https://wa.me/919876543210?text='));
});

test('sendWhatsAppCloudMessage falls back cleanly when unconfigured and posts when configured', async () => {
  const fallback = await sendWhatsAppCloudMessage({
    to: '9876543210',
    message: 'Hi',
    env: {},
  });
  assert.equal(fallback.sent, false);
  assert.equal(fallback.mode, 'manual');

  let captured = null;
  const result = await sendWhatsAppCloudMessage({
    to: '9876543210',
    message: 'Token #12 soon',
    env: {
      WHATSAPP_CLOUD_TOKEN: 'tok_test',
      WHATSAPP_PHONE_NUMBER_ID: '123456',
    },
    fetchImpl: async (url, init) => {
      captured = { url, body: JSON.parse(init.body) };
      return { ok: true, async json() { return { messages: [{ id: 'wamid.1' }] }; } };
    },
  });
  assert.equal(result.sent, true);
  assert.equal(result.messageId, 'wamid.1');
  assert.equal(captured.url, 'https://graph.facebook.com/v21.0/123456/messages');
  assert.equal(captured.body.to, '919876543210');
});

test('processTwoTokensLeftReminders marks tokens reminded even in manual mode', async () => {
  const snapshot = createQueueSnapshot();
  const reminded = new Set();
  const firstRun = await processTwoTokensLeftReminders({ snapshot, doctorId: 'd1', remindedIds: reminded, env: {} });
  assert.equal(firstRun.length, 2);
  assert.equal(firstRun[0].mode, 'manual');

  const secondRun = await processTwoTokensLeftReminders({ snapshot, doctorId: 'd1', remindedIds: reminded, env: {} });
  assert.equal(secondRun.length, 0);
});
