// Run with: node --test
import test from 'node:test';
import assert from 'node:assert/strict';
import * as L from './logic.js';

test('comeback only after a missed day', () => {
  assert.equal(L.isComeback('2026-12-28', '2026-12-29'), false);
  assert.equal(L.isComeback('2026-12-27', '2026-12-29'), true);
  assert.equal(L.isComeback('', '2026-12-29'), false);
});
test('hips dropping then rising counts one rep', () => {
  const count = L.createRepCounter();
  assert.deepEqual([1, 0.8, 0.4, 0.7, 1, 1].map(count), [false, false, false, false, true, false]);
  assert.equal(L.squatDepth({ y: 0.4 }, { y: 0.6 }, { y: 0.8 }).toFixed(1), '1.0');
  assert.equal(L.squatDepth({ y: 0.6 }, { y: 0.6 }, { y: 0.8 }), 0);
});
test('invite link round trip and merge', () => {
  const data = L.decodeInvite(L.encodeInvite('s1', [{ id: 'a', name: 'ನಿಶಾ', metres: 30, last: '2026-12-29' }]));
  assert.equal(data.members[0].name, 'ನಿಶಾ');
  assert.equal(L.mergeMembers([{ id: 'a', metres: 50 }], data.members, 'me')[0].metres, 50);
  assert.equal(L.decodeInvite('rubbish'), null);
});
