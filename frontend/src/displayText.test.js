import test from 'node:test';
import assert from 'node:assert/strict';

let displayText;
try {
  displayText = await import('./displayText.js');
} catch (error) {
  if (error.code !== 'ERR_MODULE_NOT_FOUND') throw error;
  displayText = {};
}

test('formats English day and token status values', () => {
  assert.equal(displayText.getDayLabel?.('today'), 'Today');
  assert.equal(displayText.getDayLabel?.('tomorrow'), 'Tomorrow');
  assert.equal(displayText.getStatusLabel?.('IN_PROGRESS'), 'In Progress');
  assert.equal(displayText.getStatusLabel?.('NO_SHOW'), 'Skipped');
  assert.equal(displayText.getStatusLabel?.('CANCELLED'), 'Cancelled');
});

test('preserves unknown day and status values', () => {
  assert.equal(displayText.getDayLabel?.('custom-day'), 'custom-day');
  assert.equal(displayText.getStatusLabel?.('CUSTOM'), 'CUSTOM');
});
