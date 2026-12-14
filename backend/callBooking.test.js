import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCallBookingReply,
  buildTwilioErrorXml,
  buildTwilioGatherNameXml,
  buildTwilioGatherPhoneXml,
  normalizeCallPhone,
  parseCallBookingPayload,
  resolveCallBookingTarget,
} from './callBooking.js';

test('normalizeCallPhone keeps last 10 digits', () => {
  assert.equal(normalizeCallPhone('+91 98765-43210'), '9876543210');
  assert.equal(normalizeCallPhone('09876543210'), '9876543210');
});

test('parseCallBookingPayload supports Twilio, Exotel, Vapi, and generic JSON payloads', () => {
  const twilio = parseCallBookingPayload({
    From: '+919876543210',
    CallSid: 'CA123',
    CallerName: 'Ramesh Kumar',
    day: 'tomorrow',
  });
  assert.equal(twilio.phone, '9876543210');
  assert.equal(twilio.name, 'Ramesh Kumar');
  assert.equal(twilio.provider, 'twilio');
  assert.equal(twilio.externalCallId, 'CA123');
  assert.equal(twilio.day, 'tomorrow');

  const exotel = parseCallBookingPayload({
    CallFrom: '09123456789',
  });
  assert.equal(exotel.phone, '9123456789');
  assert.equal(exotel.name, 'Caller 6789');
  assert.equal(exotel.provider, 'exotel');

  const vapi = parseCallBookingPayload({
    message: {
      call: { id: 'vapi-1' },
      customer: { number: '+919988776655', name: 'Anita' },
      toolCalls: [{ function: { arguments: JSON.stringify({ doctorName: 'Sharma' }) } }],
    },
  });
  assert.equal(vapi.phone, '9988776655');
  assert.equal(vapi.name, 'Anita');
  assert.equal(vapi.doctorName, 'Sharma');
  assert.equal(vapi.provider, 'vapi');
});

test('resolveCallBookingTarget resolves by doctorId, doctorName, and clinic fallback', () => {
  const clinics = [
    { id: 'c1', name: 'City Care' },
    { id: 'c2', name: 'Metro Clinic' },
  ];
  const doctors = [
    { id: 'd1', clinicId: 'c1', name: 'Dr. Sharma', opdName: 'General OPD', active: true },
    { id: 'd2', clinicId: 'c2', name: 'Dr. Verma', opdName: 'Dental', active: true },
  ];

  const byId = resolveCallBookingTarget({ clinics, doctors, doctorId: 'd2' });
  assert.equal(byId.clinic.id, 'c2');
  assert.equal(byId.doctor.id, 'd2');

  const byName = resolveCallBookingTarget({ clinics, doctors, doctorName: 'dental' });
  assert.equal(byName.clinic.id, 'c2');
  assert.equal(byName.doctor.id, 'd2');

  const fallback = resolveCallBookingTarget({ clinics, doctors, clinicId: 'c1' });
  assert.equal(fallback.clinic.id, 'c1');
  assert.equal(fallback.doctor.id, 'd1');
});

test('buildCallBookingReply formats English, Hindi, and XML-safe TwiML', () => {
  const reply = buildCallBookingReply({
    token: { number: 7, day: 'today', estimatedTime: '11:15 AM' },
    clinic: { name: 'Care & Cure' },
    doctor: { name: 'Dr. Rao' },
  });

  assert.match(reply.spokenReplyEn, /token number 7/);
  assert.match(reply.spokenReplyEn, /Dr\. Rao/);
  assert.match(reply.spokenReplyHi, /token number 7/);
  assert.match(reply.twiml, /Care &amp; Cure/);
  assert.match(reply.twiml, /^<\?xml version="1\.0" encoding="UTF-8"\?><Response><Say/);
});

test('Twilio multi-step IVR helpers generate valid Gather and Say TwiML', () => {
  const nameXml = buildTwilioGatherNameXml({
    clinicName: 'City & Care',
    actionUrl: '/api/webhooks/twilio-voice/phone?secret=123',
  });
  assert.match(nameXml, /<Gather input="speech"/);
  assert.match(nameXml, /City &amp; Care/);
  assert.match(nameXml, /\/api\/webhooks\/twilio-voice\/phone\?secret=123/);

  const phoneXml = buildTwilioGatherPhoneXml({
    name: 'Rahul',
    actionUrl: '/api/webhooks/twilio-voice/complete?name=Rahul',
  });
  assert.match(phoneXml, /<Gather input="dtmf speech" numDigits="10"/);
  assert.match(phoneXml, /Thank you, Rahul/);

  const errXml = buildTwilioErrorXml('Limit reached');
  assert.match(errXml, /<Say language="en-IN">Limit reached<\/Say>/);
});
