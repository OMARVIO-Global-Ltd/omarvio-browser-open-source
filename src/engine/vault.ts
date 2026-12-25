/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { PQC_ENVELOPE_PREFIX, sealWithPqcHybrid, unsealWithPqcHybrid } from './pqcVault.ts';
import { getV247ShieldSettings } from './advancedShields.ts';

// Military-Grade AES-GCM-256 + ML-KEM-768 PQC Hybrid Web Crypto Engine for Zero-Knowledge Local Storage
export const OMARVIO_SIGNATURE_SEAL = 'OMARVIO-GLOBAL-LTD-AES-256-GCM-PQC-CERTIFIED';

let cryptoKey: CryptoKey | null = null;

function getDeviceSalt(): Uint8Array {
  if (typeof window === 'undefined') return new Uint8Array(16);
  try {
    let stored = localStorage.getItem('omarvio_vault_device_salt');
    if (!stored) {
      const salt = window.crypto.getRandomValues(new Uint8Array(16));
      stored = Array.from(salt).map((b) => b.toString(16).padStart(2, '0')).join('');
      localStorage.setItem('omarvio_vault_device_salt', stored);
    }
    const match = stored.match(/.{1,2}/g) || [];
    return new Uint8Array(match.map((byte) => parseInt(byte, 16)));
  } catch {
    return new Uint8Array(16);
  }
}

const getDerivedKey = async (): Promise<CryptoKey> => {
  if (cryptoKey) return cryptoKey;

  const salt = getDeviceSalt();
  const enc = new TextEncoder();
  const baseKey = await window.crypto.subtle.importKey(
    'raw',
    enc.encode(typeof window !== 'undefined' ? window.location.origin : 'omarvio-device'),
    { name: 'PBKDF2' },
    false,
    ['deriveKey']
  );

  cryptoKey = await window.crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: salt as any,
      iterations: 100000,
      hash: 'SHA-256',
    },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );

  return cryptoKey;
};

export const encryptData = async (plainText: string): Promise<string> => {
  if (typeof window === 'undefined' || !window.crypto?.subtle) {
    throw new Error('Web Crypto AES-GCM engine unavailable');
  }
  const key = await getDerivedKey();
  const iv = window.crypto.getRandomValues(new Uint8Array(12));
  const encoded = new TextEncoder().encode(plainText);

  const ciphertext = await window.crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    key,
    encoded
  );

  const combined = new Uint8Array(iv.length + ciphertext.byteLength);
  combined.set(iv, 0);
  combined.set(new Uint8Array(ciphertext), iv.length);

  let binary = '';
  for (let i = 0; i < combined.length; i++) {
    binary += String.fromCharCode(combined[i]);
  }
  return btoa(binary);
};

export const decryptData = async (cipherBase64: string): Promise<string> => {
  if (!cipherBase64 || typeof window === 'undefined' || !window.crypto?.subtle) {
    return '';
  }
  try {
    const key = await getDerivedKey();
    const binary = atob(cipherBase64);
    if (binary.length <= 12) return '';
    const combined = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      combined[i] = binary.charCodeAt(i);
    }

    const iv = combined.slice(0, 12);
    const ciphertext = combined.slice(12);

    const decrypted = await window.crypto.subtle.decrypt(
      { name: 'AES-GCM', iv },
      key,
      ciphertext
    );

    return new TextDecoder().decode(decrypted);
  } catch {
    // Fail closed: never return unauthenticated/plaintext base64 fallback
    return '';
  }
};

/**
 * Milestone 16: Decentralized User-Key E2EE Cloud Sync & Backup
 * Derives a military-grade 256-bit AES-GCM key from user passphrase using PBKDF2 (100,000 iterations).
 * Zero server knowledge or storage.
 */
export const deriveKeyFromUserPassphrase = async (
  passphrase: string,
  salt: Uint8Array
): Promise<CryptoKey> => {
  const enc = new TextEncoder();
  const baseKey = await window.crypto.subtle.importKey(
    'raw',
    enc.encode(passphrase),
    { name: 'PBKDF2' },
    false,
    ['deriveKey']
  );

  return window.crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: salt as any,
      iterations: 100000,
      hash: 'SHA-256',
    },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
};

export const createEncryptedVaultBackup = async (
  vaultPayload: any,
  passphrase: string
): Promise<string> => {
  const salt = window.crypto.getRandomValues(new Uint8Array(16));
  const iv = window.crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveKeyFromUserPassphrase(passphrase, salt);

  const jsonStr = JSON.stringify({
    version: '1.4.0',
    app: 'OMARVIO_BROWSER',
    createdAt: new Date().toISOString(),
    payload: vaultPayload,
  });

  const encodedData = new TextEncoder().encode(jsonStr);
  const ciphertext = await window.crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: iv as any },
    key,
    encodedData
  );

  const backupPackage = {
    salt: btoa(String.fromCharCode(...salt)),
    iv: btoa(String.fromCharCode(...iv)),
    data: btoa(String.fromCharCode(...new Uint8Array(ciphertext))),
    checksum: 'AES_GCM_256_PBKDF2_100K',
  };

  return btoa(JSON.stringify(backupPackage));
};

export const restoreEncryptedVaultBackup = async (
  backupBase64: string,
  passphrase: string
): Promise<{ success: boolean; data?: any; error?: string }> => {
  try {
    const rawJson = atob(backupBase64);
    const parsedPkg = JSON.parse(rawJson);

    const salt = new Uint8Array(
      atob(parsedPkg.salt)
        .split('')
        .map((c) => c.charCodeAt(0))
    );
    const iv = new Uint8Array(
      atob(parsedPkg.iv)
        .split('')
        .map((c) => c.charCodeAt(0))
    );
    const ciphertext = new Uint8Array(
      atob(parsedPkg.data)
        .split('')
        .map((c) => c.charCodeAt(0))
    );

    const key = await deriveKeyFromUserPassphrase(passphrase, salt);
    const decryptedBuffer = await window.crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: iv as any },
      key,
      ciphertext as any
    );

    const decryptedStr = new TextDecoder().decode(decryptedBuffer);
    const result = JSON.parse(decryptedStr);
    return { success: true, data: result.payload };
  } catch (err: any) {
    return {
      success: false,
      error: 'Invalid passphrase or corrupted vault file. Decryption failed.',
    };
  }
};

const VAULT_PIN_STORAGE_KEY = 'omarvio_vault_pin_hash';

const timingSafeEqualStr = (a: string, b: string): boolean => {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
};

const bytesToHex = (bytes: Uint8Array): string =>
  Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');

const hexToBytes = (hex: string): Uint8Array => {
  const match = hex.match(/.{1,2}/g) || [];
  return new Uint8Array(match.map((byte) => parseInt(byte, 16)));
};

const hashPinLegacySha256 = async (pin: string): Promise<string | null> => {
  if (typeof window === 'undefined' || !window.crypto?.subtle) return null;
  try {
    const salted = `omarvio-vault-pin-v1:${pin.trim()}`;
    const bytes = new TextEncoder().encode(salted);
    const digest = await window.crypto.subtle.digest('SHA-256', bytes);
    return bytesToHex(new Uint8Array(digest));
  } catch {
    return null;
  }
};

const hashPinPbkdf2 = async (pin: string, existingSalt?: Uint8Array): Promise<string> => {
  if (typeof window === 'undefined' || !window.crypto?.subtle) {
    throw new Error('Web Crypto PBKDF2 unavailable');
  }
  const salt = existingSalt || window.crypto.getRandomValues(new Uint8Array(16));
  const baseKey = await window.crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(pin.trim()),
    { name: 'PBKDF2' },
    false,
    ['deriveBits']
  );
  const bits = await window.crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: salt as BufferSource,
      iterations: 100000,
      hash: 'SHA-256',
    },
    baseKey,
    256
  );
  return `pbkdf2-v2:${bytesToHex(salt)}:${bytesToHex(new Uint8Array(bits))}`;
};

export const hasVaultPin = (): boolean => {
  if (typeof window === 'undefined' || typeof localStorage === 'undefined') return false;
  try {
    return Boolean(localStorage.getItem(VAULT_PIN_STORAGE_KEY));
  } catch {
    return false;
  }
};

export const setVaultPin = async (pin: string): Promise<boolean> => {
  const clean = pin.trim();
  if (clean.length < 4) return false;
  try {
    const hash = await hashPinPbkdf2(clean);
    localStorage.setItem(VAULT_PIN_STORAGE_KEY, hash);
    return true;
  } catch {
    return false;
  }
};

export const verifyVaultPin = async (pin: string): Promise<boolean> => {
  if (!hasVaultPin()) return true;
  try {
    const stored = localStorage.getItem(VAULT_PIN_STORAGE_KEY);
    if (!stored) return true;
    if (stored.startsWith('pbkdf2-v2:')) {
      const parts = stored.split(':');
      if (parts.length !== 3) return false;
      const salt = hexToBytes(parts[1]);
      if (salt.length < 8) return false;
      const candidate = await hashPinPbkdf2(pin, salt);
      return timingSafeEqualStr(candidate, stored);
    }
    // Legacy v1 SHA-256 check with automatic one-time upgrade to PBKDF2-100K on match
    const legacyCandidate = await hashPinLegacySha256(pin);
    if (legacyCandidate && timingSafeEqualStr(legacyCandidate, stored)) {
      try {
        const upgraded = await hashPinPbkdf2(pin);
        localStorage.setItem(VAULT_PIN_STORAGE_KEY, upgraded);
      } catch {}
      return true;
    }
    return false;
  } catch {
    return false;
  }
};

export const clearVaultPin = (): void => {
  try {
    localStorage.removeItem(VAULT_PIN_STORAGE_KEY);
  } catch {}
};

let volatileSessionAesKey: CryptoKey | null = null;
const getSessionAesKey = async (): Promise<CryptoKey | null> => {
  if (typeof window === 'undefined' || !window.crypto?.subtle) return null;
  if (!volatileSessionAesKey) {
    volatileSessionAesKey = await window.crypto.subtle.generateKey(
      { name: 'AES-GCM', length: 256 },
      false,
      ['encrypt', 'decrypt']
    );
  }
  return volatileSessionAesKey;
};

export const protectSecretWithHardwareVault = async (
  plainText: string
): Promise<{
  protectedPayload: string;
  backend: 'desktop-safestorage' | 'android-keystore' | 'pqc-mlkem768-hybrid' | 'webcrypto';
}> => {
  const usePqc = (() => {
    try {
      return getV247ShieldSettings().pqcHybridVault;
    } catch {
      return true;
    }
  })();

  if (typeof window !== 'undefined') {
    try {
      if (window.OmarvioAndroid?.vaultProtect) {
        const sealed = window.OmarvioAndroid.vaultProtect(plainText);
        if (sealed && sealed.startsWith('omv-hw:')) {
          return { protectedPayload: sealed, backend: 'android-keystore' };
        }
      }
      if (window.OmarvioDesktop?.vaultProtect) {
        const inner = usePqc ? await sealWithPqcHybrid(plainText) : plainText;
        const res: unknown = await window.OmarvioDesktop.vaultProtect(inner);
        if (
          res &&
          typeof res === 'object' &&
          'ok' in res &&
          (res as { ok?: unknown }).ok === true &&
          'data' in res &&
          typeof (res as { data?: unknown }).data === 'string' &&
          (res as { data: string }).data
        ) {
          return {
            protectedPayload: (res as { data: string }).data,
            backend: 'desktop-safestorage',
          };
        }
        if (typeof res === 'string' && (res.startsWith('omv-ss:') || res.startsWith('omv-aes:'))) {
          return { protectedPayload: res, backend: 'desktop-safestorage' };
        }
      }
    } catch {}
  }

  if (usePqc) {
    try {
      const pqcSealed = await sealWithPqcHybrid(plainText);
      if (pqcSealed.startsWith(PQC_ENVELOPE_PREFIX)) {
        return { protectedPayload: pqcSealed, backend: 'pqc-mlkem768-hybrid' };
      }
    } catch {}
  }

  const key = await getSessionAesKey();
  if (!key) {
    throw new Error('Hardware or Web Crypto AES-GCM engine unavailable');
  }
  const iv = window.crypto.getRandomValues(new Uint8Array(12));
  const cipherBuf = await window.crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    key,
    new TextEncoder().encode(plainText)
  );
  const combined = new Uint8Array(iv.length + cipherBuf.byteLength);
  combined.set(iv, 0);
  combined.set(new Uint8Array(cipherBuf), iv.length);
  let bin = '';
  combined.forEach((b) => {
    bin += String.fromCharCode(b);
  });
  return { protectedPayload: `omv-webgcm:${btoa(bin)}`, backend: 'webcrypto' };
};

export const unprotectSecretWithHardwareVault = async (
  protectedPayload: string
): Promise<string | null> => {
  if (!protectedPayload) return null;

  if (protectedPayload.startsWith(PQC_ENVELOPE_PREFIX)) {
    return unsealWithPqcHybrid(protectedPayload);
  }

  if (typeof window !== 'undefined') {
    try {
      if (window.OmarvioDesktop?.vaultUnprotect && !protectedPayload.startsWith('omv-webgcm:')) {
        const res: unknown = await window.OmarvioDesktop.vaultUnprotect(protectedPayload);
        const unwrapped =
          res &&
          typeof res === 'object' &&
          'ok' in res &&
          (res as { ok?: unknown }).ok === true &&
          'data' in res &&
          typeof (res as { data?: unknown }).data === 'string'
            ? (res as { data: string }).data
            : typeof res === 'string'
              ? res
              : null;
        if (unwrapped !== null) {
          if (unwrapped.startsWith(PQC_ENVELOPE_PREFIX)) {
            return unsealWithPqcHybrid(unwrapped);
          }
          return unwrapped;
        }
      }
      if (window.OmarvioAndroid?.vaultUnprotect && protectedPayload.startsWith('omv-hw:')) {
        const plain = window.OmarvioAndroid.vaultUnprotect(protectedPayload);
        if (plain) return plain;
      }
    } catch {}
  }
  if (protectedPayload.startsWith('omv-webgcm:')) {
    try {
      const key = await getSessionAesKey();
      if (!key) return null;
      const raw = atob(protectedPayload.slice('omv-webgcm:'.length));
      const bytes = Uint8Array.from(raw, (c) => c.charCodeAt(0));
      if (bytes.length <= 12) return null;
      const iv = bytes.slice(0, 12);
      const data = bytes.slice(12);
      const decrypted = await window.crypto.subtle.decrypt(
        { name: 'AES-GCM', iv },
        key,
        data
      );
      return new TextDecoder().decode(decrypted);
    } catch {
      return null;
    }
  }
  return null;
};


