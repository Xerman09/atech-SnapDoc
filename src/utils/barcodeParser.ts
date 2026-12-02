import { z } from 'zod';

export type BarcodePayloadType =
  | 'url'
  | 'wifi'
  | 'vcard'
  | 'email'
  | 'phone'
  | 'product_barcode'
  | 'plain_text';

export interface ParsedWifiPayload {
  ssid: string;
  password?: string;
  encryption?: string;
}

export interface ParsedBarcodePayload {
  payloadType: BarcodePayloadType;
  rawValue: string;
  displayLabel: string;
  safeUrl?: string;
  wifi?: ParsedWifiPayload;
  email?: string;
  phone?: string;
}

const RawBarcodeSchema = z.string().trim().min(1).max(4096);

const PRODUCT_FORMATS = new Set([
  'ean13',
  'ean8',
  'upc_a',
  'upc_e',
  'code128',
  'code39',
  'codabar',
  'itf14',
]);

function extractWifiField(raw: string, key: string): string | undefined {
  const match = raw.match(new RegExp(`${key}:([^;]*)`, 'i'));
  return match?.[1]?.trim() || undefined;
}

/**
 * Validates and classifies a scanned QR or barcode string offline using zod.
 * Strictly allows only http:// and https:// URLs for external link opening.
 */
export function parseBarcodePayload(
  rawInput: string,
  format = 'qr'
): ParsedBarcodePayload {
  const parsed = RawBarcodeSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      payloadType: 'plain_text',
      rawValue: '',
      displayLabel: 'Empty code',
    };
  }

  const raw = parsed.data;
  const lower = raw.toLowerCase();

  // Retail / 1D product barcode (check before phone heuristic so 13-digit EANs aren't misclassified)
  if (PRODUCT_FORMATS.has(format.toLowerCase()) && /^[A-Za-z0-9\-_.]{4,64}$/.test(raw)) {
    return {
      payloadType: 'product_barcode',
      rawValue: raw,
      displayLabel: `Barcode (${format.toUpperCase()}): ${raw}`,
    };
  }

  // Wi-Fi QR (WIFI:T:WPA;S:MyNetwork;P:secret;;)
  if (lower.startsWith('wifi:')) {
    const ssid = extractWifiField(raw, 'S') ?? 'Unknown Network';
    const password = extractWifiField(raw, 'P');
    const encryption = extractWifiField(raw, 'T');
    return {
      payloadType: 'wifi',
      rawValue: raw,
      displayLabel: `Wi-Fi: ${ssid}`,
      wifi: { ssid, password, encryption },
    };
  }

  // vCard / MECARD contact
  if (lower.startsWith('begin:vcard') || lower.startsWith('mecard:')) {
    const fnMatch = raw.match(/(?:FN:|N:)([^\r\n;]+)/i);
    const name = fnMatch?.[1]?.trim() || 'Contact Card';
    return {
      payloadType: 'vcard',
      rawValue: raw,
      displayLabel: `Contact: ${name}`,
    };
  }

  // Email
  if (lower.startsWith('mailto:') || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(raw)) {
    const email = lower.startsWith('mailto:') ? raw.slice(7).split('?')[0].trim() : raw;
    return {
      payloadType: 'email',
      rawValue: raw,
      displayLabel: email,
      email,
    };
  }

  // Phone number
  if (lower.startsWith('tel:') || /^\+?[0-9][0-9\s\-()]{6,18}$/.test(raw)) {
    const phone = lower.startsWith('tel:') ? raw.slice(4).trim() : raw;
    return {
      payloadType: 'phone',
      rawValue: raw,
      displayLabel: phone,
      phone,
    };
  }

  // Safe HTTP/HTTPS URLs only (blocks javascript:, file:, data:, etc.)
  if (lower.startsWith('https://') || lower.startsWith('http://')) {
    try {
      const url = new URL(raw);
      if (url.protocol === 'http:' || url.protocol === 'https:') {
        return {
          payloadType: 'url',
          rawValue: raw,
          displayLabel: url.hostname + (url.pathname !== '/' ? url.pathname : ''),
          safeUrl: url.toString(),
        };
      }
    } catch {
      // Fall through to plain_text
    }
  }

  return {
    payloadType: 'plain_text',
    rawValue: raw,
    displayLabel: raw.length > 72 ? `${raw.slice(0, 72)}…` : raw,
  };
}
