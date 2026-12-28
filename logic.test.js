// Run with: node --test
import test from 'node:test';
import assert from 'node:assert/strict';
import * as L from './logic.js';

test('comeback only after a missed day', () => {
  assert.equal(L.isComeback('2026-12-28', '2026-12-29'), false);
  assert.equal(L.isComeback('2026-12-27', '2026-12-29'), true);
  assert.equal(L.isComeback('', '2026-12-29'), false);
});
test('knee bend then straighten counts one rep', () => {
  const count = L.createRepCounter();
  assert.deepEqual([170, 130, 90, 100, 170, 175].map(count), [false, false, false, false, true, false]);
  assert.equal(Math.round(L.angle({ x: 0, y: 0 }, { x: 0, y: 1 }, { x: 1, y: 1 })), 90);
});
test('invite link round trip and merge', () => {
  const data = L.decodeInvite(L.encodeInvite('s1', [{ id: 'a', name: 'ನಿಶಾ', metres: 30, last: '2026-12-29' }]));
  assert.equal(data.members[0].name, 'ನಿಶಾ');
  assert.equal(L.mergeMembers([{ id: 'a', metres: 50 }], data.members, 'me')[0].metres, 50);
  assert.equal(L.decodeInvite('rubbish'), null);
});
