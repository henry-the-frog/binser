import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { encode, decode } from '../src/index.js';

function roundtrip(value) {
  const encoded = encode(value);
  const decoded = decode(encoded);
  return { encoded, decoded, size: encoded.length };
}

describe('Primitives', () => {
  it('should encode/decode null', () => assert.equal(roundtrip(null).decoded, null));
  it('should encode/decode true', () => assert.equal(roundtrip(true).decoded, true));
  it('should encode/decode false', () => assert.equal(roundtrip(false).decoded, false));
  it('should encode/decode small int', () => assert.equal(roundtrip(42).decoded, 42));
  it('should encode/decode zero', () => assert.equal(roundtrip(0).decoded, 0));
  it('should encode/decode large int', () => assert.equal(roundtrip(100000).decoded, 100000));
  it('should encode/decode negative int', () => assert.equal(roundtrip(-42).decoded, -42));
  it('should encode/decode float', () => assert.equal(roundtrip(3.14).decoded, 3.14));
  it('should encode/decode string', () => assert.equal(roundtrip('hello').decoded, 'hello'));
  it('should encode/decode empty string', () => assert.equal(roundtrip('').decoded, ''));
});

describe('Collections', () => {
  it('should encode/decode array', () => {
    assert.deepEqual(roundtrip([1, 2, 3]).decoded, [1, 2, 3]);
  });
  it('should encode/decode empty array', () => {
    assert.deepEqual(roundtrip([]).decoded, []);
  });
  it('should encode/decode object', () => {
    assert.deepEqual(roundtrip({ name: 'Henry', age: 1 }).decoded, { name: 'Henry', age: 1 });
  });
  it('should encode/decode mixed array', () => {
    assert.deepEqual(roundtrip([1, 'two', true, null]).decoded, [1, 'two', true, null]);
  });
});

describe('Nested', () => {
  it('should handle nested objects', () => {
    const obj = { user: { name: 'Alice', scores: [95, 87, 92] }, active: true };
    assert.deepEqual(roundtrip(obj).decoded, obj);
  });
});

describe('Size efficiency', () => {
  it('should be compact for small ints', () => {
    assert.ok(roundtrip(42).size <= 3); // type + 1 byte
  });
  it('should be compact for booleans', () => {
    assert.equal(roundtrip(true).size, 1); // Just type tag
  });
  it('should be smaller than JSON for objects', () => {
    const obj = { a: 1, b: 2, c: 3, d: true, e: false };
    const jsonSize = JSON.stringify(obj).length;
    const binSize = roundtrip(obj).size;
    assert.ok(binSize < jsonSize);
  });
});

describe('Unicode', () => {
  it('should handle unicode strings', () => {
    assert.equal(roundtrip('hello 世界 🌍').decoded, 'hello 世界 🌍');
  });
});
