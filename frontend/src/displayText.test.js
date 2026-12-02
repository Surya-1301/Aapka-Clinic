import test from 'node:test';
import assert from 'node:assert/strict';

let displayText;
try {
  displayText = await import('./displayText.js');
} catch (error) {
  if (error.code !== 'ERR_MODULE_NOT_FOUND') throw error;
  displayText = {};
}

test('formats stored day and token status values in English', () => {
  assert.equal(displayText.getDayLabel?.('aaj'), 'Today');
  assert.equal(displayText.getDayLabel?.('kal'), 'Tomorrow');
  assert.equal(displayText.getDayLabel?.('Mangal'), 'Tue');
  assert.equal(displayText.getStatusLabel?.('CHAL RAHA'), 'In Progress');
  assert.equal(displayText.getStatusLabel?.('AAYA NAHI'), 'Skipped');
  assert.equal(displayText.getStatusLabel?.('CANCELLED'), 'Cancelled');
});

test('preserves unknown day and status values', () => {
  assert.equal(displayText.getDayLabel?.('custom-day'), 'custom-day');
  assert.equal(displayText.getStatusLabel?.('CUSTOM'), 'CUSTOM');
});
