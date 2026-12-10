import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseOperatorInfo } from '../apps/api/src/operator.ts';

const file = {
  schemaVersion: 1,
  brand: { name: 'Haxurus', contactEmail: 'brand@example.com', discord: null },
  owner: { legalName: 'Mario Rossi', email: 'owner@example.com', pec: null, address: null },
  tax: { vatNumber: null, regime: null },
  privacy: { controller: 'owner', email: 'privacy@example.com' }
};

test('maps the published file, nulls stay null', () => {
  assert.deepEqual(parseOperatorInfo(file), {
    brandName: 'Haxurus', legalName: 'Mario Rossi', contactEmail: 'brand@example.com',
    privacyEmail: 'privacy@example.com', pec: null, address: null, vatNumber: null
  });
});

test('privacy email falls back to the owner, address is formatted', () => {
  const info = parseOperatorInfo({ ...file, privacy: null, owner: { ...file.owner,
    address: { street: 'Via Roma 1', postalCode: '00100', city: 'Roma', province: 'RM', country: 'IT' } } });
  assert.equal(info?.privacyEmail, 'owner@example.com');
  assert.equal(info?.address, 'Via Roma 1, 00100 Roma (RM), IT');
});

test('rejects malformed files', () => {
  assert.equal(parseOperatorInfo(null), null);
  assert.equal(parseOperatorInfo({ ...file, brand: { name: 'x', contactEmail: 'not-an-email' } }), null);
  assert.equal(parseOperatorInfo({ owner: file.owner }), null);
});
