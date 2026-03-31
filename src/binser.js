// binser.js — Binary serialization with type tags and varint encoding

const TYPE = { NULL: 0, BOOL_F: 1, BOOL_T: 2, INT: 3, FLOAT: 4, STRING: 5, ARRAY: 6, OBJECT: 7, UINT8: 8 };

// Varint encoding (protobuf style)
function writeVarint(buf, value) {
  while (value > 0x7f) { buf.push((value & 0x7f) | 0x80); value >>>= 7; }
  buf.push(value & 0x7f);
}

function readVarint(data, offset) {
  let value = 0, shift = 0;
  while (true) {
    const byte = data[offset++];
    value |= (byte & 0x7f) << shift;
    if (!(byte & 0x80)) break;
    shift += 7;
  }
  return { value, offset };
}

export function encode(value) {
  const buf = [];
  encodeValue(buf, value);
  return new Uint8Array(buf);
}

function encodeValue(buf, value) {
  if (value === null || value === undefined) {
    buf.push(TYPE.NULL);
    return;
  }
  if (typeof value === 'boolean') {
    buf.push(value ? TYPE.BOOL_T : TYPE.BOOL_F);
    return;
  }
  if (typeof value === 'number') {
    if (Number.isInteger(value) && value >= 0 && value < 256) {
      buf.push(TYPE.UINT8);
      buf.push(value);
      return;
    }
    if (Number.isInteger(value)) {
      buf.push(TYPE.INT);
      // Zigzag encode for negative numbers
      const zigzag = (value << 1) ^ (value >> 31);
      writeVarint(buf, zigzag >>> 0);
      return;
    }
    buf.push(TYPE.FLOAT);
    const f64 = new Float64Array([value]);
    const bytes = new Uint8Array(f64.buffer);
    for (let i = 0; i < 8; i++) buf.push(bytes[i]);
    return;
  }
  if (typeof value === 'string') {
    buf.push(TYPE.STRING);
    const encoded = new TextEncoder().encode(value);
    writeVarint(buf, encoded.length);
    for (let i = 0; i < encoded.length; i++) buf.push(encoded[i]);
    return;
  }
  if (Array.isArray(value)) {
    buf.push(TYPE.ARRAY);
    writeVarint(buf, value.length);
    for (const item of value) encodeValue(buf, item);
    return;
  }
  if (typeof value === 'object') {
    buf.push(TYPE.OBJECT);
    const entries = Object.entries(value);
    writeVarint(buf, entries.length);
    for (const [key, val] of entries) {
      const keyBytes = new TextEncoder().encode(key);
      writeVarint(buf, keyBytes.length);
      for (let i = 0; i < keyBytes.length; i++) buf.push(keyBytes[i]);
      encodeValue(buf, val);
    }
    return;
  }
}

export function decode(data) {
  if (!(data instanceof Uint8Array)) data = new Uint8Array(data);
  const { value } = decodeValue(data, 0);
  return value;
}

function decodeValue(data, offset) {
  const type = data[offset++];
  switch (type) {
    case TYPE.NULL: return { value: null, offset };
    case TYPE.BOOL_F: return { value: false, offset };
    case TYPE.BOOL_T: return { value: true, offset };
    case TYPE.UINT8: return { value: data[offset], offset: offset + 1 };
    case TYPE.INT: {
      const { value: zigzag, offset: newOff } = readVarint(data, offset);
      const value = (zigzag >>> 1) ^ -(zigzag & 1);
      return { value, offset: newOff };
    }
    case TYPE.FLOAT: {
      const buf = new ArrayBuffer(8);
      const bytes = new Uint8Array(buf);
      for (let i = 0; i < 8; i++) bytes[i] = data[offset + i];
      return { value: new Float64Array(buf)[0], offset: offset + 8 };
    }
    case TYPE.STRING: {
      const { value: len, offset: off1 } = readVarint(data, offset);
      const str = new TextDecoder().decode(data.slice(off1, off1 + len));
      return { value: str, offset: off1 + len };
    }
    case TYPE.ARRAY: {
      const { value: len, offset: off1 } = readVarint(data, offset);
      const arr = [];
      let off = off1;
      for (let i = 0; i < len; i++) {
        const { value, offset: newOff } = decodeValue(data, off);
        arr.push(value);
        off = newOff;
      }
      return { value: arr, offset: off };
    }
    case TYPE.OBJECT: {
      const { value: len, offset: off1 } = readVarint(data, offset);
      const obj = {};
      let off = off1;
      for (let i = 0; i < len; i++) {
        const { value: keyLen, offset: off2 } = readVarint(data, off);
        const key = new TextDecoder().decode(data.slice(off2, off2 + keyLen));
        const { value, offset: off3 } = decodeValue(data, off2 + keyLen);
        obj[key] = value;
        off = off3;
      }
      return { value: obj, offset: off };
    }
    default: throw new Error(`Unknown type tag: ${type}`);
  }
}
