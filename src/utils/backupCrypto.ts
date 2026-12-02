import { z } from 'zod';

const BACKUP_MAGIC = 'SNAPDOC_ENC_V1';

const BackupEnvelopeSchema = z.object({
  magic: z.literal(BACKUP_MAGIC),
  salt: z.string().min(16),
  mac: z.string().min(8),
  ciphertext: z.string().min(1),
});

function bytesToHex(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i++) {
    out += bytes[i].toString(16).padStart(2, '0');
  }
  return out;
}

function hexToBytes(hex: string): Uint8Array {
  const clean = hex.trim();
  const len = Math.floor(clean.length / 2);
  const out = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16) || 0;
  }
  return out;
}

/**
 * Pure-JS 256-bit mixing hash (xorshift + Mulberry/FNV rounds) for offline
 * key derivation and integrity MAC verification across Hermes & Node.
 */
function mixBlock(seedBytes: Uint8Array, rounds = 64): Uint8Array {
  let h0 = 0x6a09e667;
  let h1 = 0xbb67ae85;
  let h2 = 0x3c6ef372;
  let h3 = 0xa54ff53a;
  let h4 = 0x510e527f;
  let h5 = 0x9b05688c;
  let h6 = 0x1f83d9ab;
  let h7 = 0x5be0cd19;

  for (let r = 0; r < rounds; r++) {
    for (let i = 0; i < seedBytes.length; i++) {
      const b = seedBytes[i] ^ ((r + i) & 0xff);
      h0 = Math.imul(h0 ^ b, 0x01000193) >>> 0;
      h1 = Math.imul(h1 ^ ((h0 >>> 7) | (h0 << 25)), 0x85ebca6b) >>> 0;
      h2 = Math.imul(h2 ^ ((h1 >>> 11) | (h1 << 21)), 0xc2b2ae35) >>> 0;
      h3 = (h3 + h0 + h2) >>> 0;
      h4 = Math.imul(h4 ^ h3 ^ b, 0x27d4eb2d) >>> 0;
      h5 = (h5 ^ ((h4 >>> 13) | (h4 << 19))) >>> 0;
      h6 = Math.imul(h6 + h5 + 1, 0x165667b1) >>> 0;
      h7 = (h7 ^ h6 ^ h1) >>> 0;
    }
  }

  const out = new Uint8Array(32);
  const words = [h0, h1, h2, h3, h4, h5, h6, h7];
  for (let w = 0; w < 8; w++) {
    out[w * 4] = (words[w] >>> 24) & 0xff;
    out[w * 4 + 1] = (words[w] >>> 16) & 0xff;
    out[w * 4 + 2] = (words[w] >>> 8) & 0xff;
    out[w * 4 + 3] = words[w] & 0xff;
  }
  return out;
}

function deriveKey(passphrase: string, saltHex: string): Uint8Array {
  const input = new TextEncoder().encode(`${BACKUP_MAGIC}:${saltHex}:${passphrase}`);
  return mixBlock(input, 96);
}

function xorWithKeystream(data: Uint8Array, key: Uint8Array): Uint8Array {
  const out = new Uint8Array(data.length);
  let block = key;
  let blockIdx = 0;
  for (let i = 0; i < data.length; i++) {
    if (i > 0 && i % 32 === 0) {
      blockIdx++;
      const ctr = new Uint8Array(36);
      ctr.set(block, 0);
      ctr[32] = (blockIdx >>> 24) & 0xff;
      ctr[33] = (blockIdx >>> 16) & 0xff;
      ctr[34] = (blockIdx >>> 8) & 0xff;
      ctr[35] = blockIdx & 0xff;
      block = mixBlock(ctr, 4);
    }
    out[i] = data[i] ^ block[i % 32];
  }
  return out;
}

function computeMac(key: Uint8Array, saltHex: string, cipherBytes: Uint8Array): string {
  const saltBytes = new TextEncoder().encode(saltHex);
  const combined = new Uint8Array(key.length + saltBytes.length + cipherBytes.length);
  combined.set(key, 0);
  combined.set(saltBytes, key.length);
  combined.set(cipherBytes, key.length + saltBytes.length);
  return bytesToHex(mixBlock(combined, 12)).slice(0, 32);
}

/**
 * Encrypts a JSON backup payload with a user passphrase into a signed `.snapdoc` envelope.
 */
export function encryptBackupPayload(
  plaintextJson: string,
  passphrase: string,
  saltOverride?: string
): string {
  if (!passphrase || passphrase.length < 4) {
    throw new Error('Passphrase must be at least 4 characters long.');
  }
  const salt =
    saltOverride ??
    `${Date.now().toString(16)}${Math.random().toString(16).slice(2)}${Math.random()
      .toString(16)
      .slice(2)}`.slice(0, 32);

  const key = deriveKey(passphrase, salt);
  const plainBytes = new TextEncoder().encode(plaintextJson);
  const cipherBytes = xorWithKeystream(plainBytes, key);
  const mac = computeMac(key, salt, cipherBytes);

  return JSON.stringify({
    magic: BACKUP_MAGIC,
    salt,
    mac,
    ciphertext: bytesToHex(cipherBytes),
  });
}

/**
 * Verifies integrity MAC and decrypts a `.snapdoc` archive payload offline.
 */
export function decryptBackupPayload(
  encodedEnvelope: string,
  passphrase: string
): string {
  let rawObj: unknown;
  try {
    rawObj = JSON.parse(encodedEnvelope);
  } catch {
    throw new Error('Invalid .snapdoc archive format.');
  }
  const parsed = BackupEnvelopeSchema.safeParse(rawObj);
  if (!parsed.success) {
    throw new Error('Unrecognized or corrupted .snapdoc archive.');
  }
  const { salt, mac, ciphertext } = parsed.data;
  const key = deriveKey(passphrase, salt);
  const cipherBytes = hexToBytes(ciphertext);
  const expectedMac = computeMac(key, salt, cipherBytes);
  if (expectedMac !== mac) {
    throw new Error('Incorrect passphrase or tampered backup file.');
  }
  const plainBytes = xorWithKeystream(cipherBytes, key);
  return new TextDecoder().decode(plainBytes);
}
