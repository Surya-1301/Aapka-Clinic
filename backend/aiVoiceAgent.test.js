import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildAiGatherTwiml,
  clearCallSession,
  parseAiJsonResponse,
  processAiVoiceTurn,
} from './aiVoiceAgent.js';

test('parseAiJsonResponse extracts JSON from raw or fenced output', () => {
  const parsed = parseAiJsonResponse('```json\n{"reply":"Hello","readyToBook":false}\n```');
  assert.equal(parsed.reply, 'Hello');
  assert.equal(parsed.readyToBook, false);
});

test('processAiVoiceTurn guides caller from greeting to name to phone to readyToBook', async () => {
  const callSid = 'test-ai-call-1';
  clearCallSession(callSid);
  const origGemini = process.env.GEMINI_API_KEY;
  const origOpenAi = process.env.OPENAI_API_KEY;
  delete process.env.GEMINI_API_KEY;
  delete process.env.OPENAI_API_KEY;

  try {
    const doctors = [{ id: 'd1', name: 'Dr. Sharma', opdName: 'General OPD' }];

    const turn1 = await processAiVoiceTurn({
      callSid,
      userInput: '',
      clinicName: 'Aapka Clinic',
      doctors,
    });
    assert.equal(turn1.readyToBook, false);
    assert.match(turn1.reply, /full name/i);

    const turn2 = await processAiVoiceTurn({
      callSid,
      userInput: 'My name is Rahul Verma',
      clinicName: 'Aapka Clinic',
      doctors,
    });
    assert.equal(turn2.readyToBook, false);
    assert.equal(turn2.collected.patientName, 'Rahul Verma');
    assert.match(turn2.reply, /mobile number/i);

    const turn3 = await processAiVoiceTurn({
      callSid,
      userInput: '9876543210 for tomorrow with Dr. Sharma',
      clinicName: 'Aapka Clinic',
      doctors,
    });
    assert.equal(turn3.readyToBook, true);
    assert.equal(turn3.collected.phone, '9876543210');
    assert.equal(turn3.collected.day, 'tomorrow');
    assert.equal(turn3.collected.doctorName, 'Dr. Sharma');
  } finally {
    clearCallSession(callSid);
    if (origGemini) process.env.GEMINI_API_KEY = origGemini;
    if (origOpenAi) process.env.OPENAI_API_KEY = origOpenAi;
  }
});

test('buildAiGatherTwiml generates Gather loop or Hangup XML', () => {
  const loopXml = buildAiGatherTwiml({
    reply: 'Please say your name.',
    language: 'en-IN',
    actionUrl: '/api/webhooks/ai-voice?callSid=1',
    endCall: false,
  });
  assert.match(loopXml, /<Gather input="speech dtmf"/);
  assert.match(loopXml, /<Redirect method="POST">/);

  const endXml = buildAiGatherTwiml({
    reply: 'Your token number is 4.',
    language: 'hi-IN',
    endCall: true,
  });
  assert.match(endXml, /language="hi-IN"/);
  assert.match(endXml, /<Hangup\/>/);
});
