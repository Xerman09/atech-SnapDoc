import { describe, expect, it } from 'vitest';
import {
  decryptBackupPayload,
  encryptBackupPayload,
} from '../utils/backupCrypto';

describe('encrypted offline .snapdoc backup codec', () => {
  it('encrypts and decrypts backup JSON round-trip cleanly', () => {
    const sample = JSON.stringify({
      version: 1,
      documents: [{ id: 'd1', title: 'Tax Return 2026' }],
    });
    const encrypted = encryptBackupPayload(sample, 'MyStrongPass123');
    expect(encrypted).not.toContain('Tax Return 2026');
    const decrypted = decryptBackupPayload(encrypted, 'MyStrongPass123');
    expect(decrypted).toBe(sample);
  });

  it('rejects an incorrect passphrase', () => {
    const encrypted = encryptBackupPayload('{"ok":true}', 'CorrectPass99');
    expect(() => decryptBackupPayload(encrypted, 'WrongPass99')).toThrow(
      /Incorrect passphrase/i
    );
  });

  it('rejects tampered ciphertext via integrity MAC', () => {
    const encrypted = encryptBackupPayload('{"secret":"value"}', 'Pass1234');
    const parsed = JSON.parse(encrypted) as {
      magic: string;
      salt: string;
      mac: string;
      ciphertext: string;
    };
    const flipped =
      (parsed.ciphertext[0] === 'a' ? 'b' : 'a') + parsed.ciphertext.slice(1);
    const tampered = JSON.stringify({ ...parsed, ciphertext: flipped });
    expect(() => decryptBackupPayload(tampered, 'Pass1234')).toThrow(
      /tampered|passphrase/i
    );
  });
});
