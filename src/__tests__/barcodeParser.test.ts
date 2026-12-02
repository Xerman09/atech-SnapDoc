import { describe, expect, it } from 'vitest';
import { parseBarcodePayload } from '../utils/barcodeParser';

describe('barcodeParser', () => {
  it('classifies safe HTTPS URLs and extracts host display label', () => {
    const res = parseBarcodePayload('https://example.com/docs/invoice', 'qr');
    expect(res.payloadType).toBe('url');
    expect(res.safeUrl).toBe('https://example.com/docs/invoice');
    expect(res.displayLabel).toBe('example.com/docs/invoice');
  });

  it('rejects unsafe javascript: URLs as plain_text with no safeUrl', () => {
    const res = parseBarcodePayload('javascript:alert(1)', 'qr');
    expect(res.payloadType).toBe('plain_text');
    expect(res.safeUrl).toBeUndefined();
  });

  it('parses Wi-Fi QR payloads offline', () => {
    const res = parseBarcodePayload('WIFI:T:WPA;S:OfficeNet;P:Secret123;;', 'qr');
    expect(res.payloadType).toBe('wifi');
    expect(res.wifi?.ssid).toBe('OfficeNet');
    expect(res.wifi?.password).toBe('Secret123');
    expect(res.wifi?.encryption).toBe('WPA');
  });

  it('parses email, phone, vCard, and 1D product barcodes', () => {
    expect(parseBarcodePayload('mailto:hello@snapdoc.app').payloadType).toBe('email');
    expect(parseBarcodePayload('tel:+15551234567').payloadType).toBe('phone');
    expect(
      parseBarcodePayload('BEGIN:VCARD\nVERSION:3.0\nFN:Ada Lovelace\nEND:VCARD').payloadType
    ).toBe('vcard');
    expect(parseBarcodePayload('4901234567894', 'ean13').payloadType).toBe('product_barcode');
  });
});
