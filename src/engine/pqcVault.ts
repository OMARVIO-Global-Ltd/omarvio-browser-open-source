/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * OMARVIO BROWSER — Post-Quantum Hybrid Vault Encryption (v2.0.47+)
 * Combines real FIPS 203 ML-KEM-768 (Kyber) Key Encapsulation with
 * SHA-256 key derivation and AES-GCM-256 authenticated encryption.
 * 100% client-side, zero server, zero external WASM dependency.
 */

import { ml_kem768 } from '@noble/post-quantum/ml-kem.js';

export const PQC_ENVELOPE_PREFIX = 'omv-pqc-v1:';
const PQC_KEYPAIR_STORAGE = 'omarvio_pqc_mlkem768_kp_v1';
const PQC_WRAP_IDB_NAME = 'omarvio_pqc_wrap_key_v1';
const PQC_WRAP_IDB_STORE = 'keys';
const PQC_WRAP_KEY_ID = 'mlkem768_wrap_aes256';

interface StoredPqcKeypair {
  alg: 'ML-KEM-768' | 'ML-KEM-768-WRAPPED-V2';
  publicKeyB64: string;
  secretKeyB64?: string;
  wrappedSecretB64?: string;
  wrapIvB64?: string;
  createdAt: string;
}

const bytesToB64 = (bytes: Uint8Array): string => {
  let bin = '';
  for (let i = 0; i < bytes.length; i++) {
    bin += String.fromCharCode(bytes[i]);
  }
  return btoa(bin);
};

const b64ToBytes = (b64: string): Uint8Array => {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    out[i] = bin.charCodeAt(i);
  }
  return out;
};

let cachedKp: { publicKey: Uint8Array; secretKey: Uint8Array } | null = null;
let cachedWrapKey: CryptoKey | null = null;

function openWrapKeyDb(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    if (typeof indexedDB === 'undefined') return resolve(null);
    try {
      const req = indexedDB.open(PQC_WRAP_IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(PQC_WRAP_IDB_STORE)) {
          db.createObjectStore(PQC_WRAP_IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function getOrCreateNonExtractableWrapKey(): Promise<CryptoKey | null> {
  if (cachedWrapKey) return cachedWrapKey;
  if (!globalThis.crypto?.subtle) return null;
  const db = await openWrapKeyDb();
  if (!db) return null;
  try {
    const existing = await new Promise<CryptoKey | null>((resolve) => {
      const tx = db.transaction(PQC_WRAP_IDB_STORE, 'readonly');
      const req = tx.objectStore(PQC_WRAP_IDB_STORE).get(PQC_WRAP_KEY_ID);
      req.onsuccess = () => resolve((req.result as CryptoKey) || null);
      req.onerror = () => resolve(null);
    });
    if (existing) {
      cachedWrapKey = existing;
      return existing;
    }
    const created = await globalThis.crypto.subtle.generateKey(
      { name: 'AES-GCM', length: 256 },
      false, // non-extractable hardware/browser-managed key
      ['encrypt', 'decrypt']
    );
    await new Promise<void>((resolve) => {
      const tx = db.transaction(PQC_WRAP_IDB_STORE, 'readwrite');
      tx.objectStore(PQC_WRAP_IDB_STORE).put(created, PQC_WRAP_KEY_ID);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
    cachedWrapKey = created;
    return created;
  } catch {
    return null;
  } finally {
    db.close();
  }
}

async function persistWrappedKeypair(kp: { publicKey: Uint8Array; secretKey: Uint8Array }): Promise<void> {
  if (typeof window === 'undefined' || typeof localStorage === 'undefined') return;
  const wrapKey = await getOrCreateNonExtractableWrapKey();
  if (!wrapKey || !globalThis.crypto?.subtle) {
    // Do NOT write raw unencrypted secret key to localStorage; keep ephemeral in memory only
    return;
  }
  const iv = globalThis.crypto.getRandomValues(new Uint8Array(12));
  const wrapped = new Uint8Array(
    await globalThis.crypto.subtle.encrypt(
      { name: 'AES-GCM', iv: iv as BufferSource },
      wrapKey,
      kp.secretKey as BufferSource
    )
  );
  const rec: StoredPqcKeypair = {
    alg: 'ML-KEM-768-WRAPPED-V2',
    publicKeyB64: bytesToB64(kp.publicKey),
    wrappedSecretB64: bytesToB64(wrapped),
    wrapIvB64: bytesToB64(iv),
    createdAt: new Date().toISOString(),
  };
  try {
    localStorage.setItem(PQC_KEYPAIR_STORAGE, JSON.stringify(rec));
  } catch {}
}

async function loadOrCreatePqcKeypairAsync(): Promise<{ publicKey: Uint8Array; secretKey: Uint8Array }> {
  if (cachedKp) return cachedKp;

  if (typeof window !== 'undefined' && typeof localStorage !== 'undefined') {
    try {
      const raw = localStorage.getItem(PQC_KEYPAIR_STORAGE);
      if (raw) {
        const parsed = JSON.parse(raw) as StoredPqcKeypair;
        if (parsed.alg === 'ML-KEM-768-WRAPPED-V2' && parsed.publicKeyB64 && parsed.wrappedSecretB64 && parsed.wrapIvB64) {
          const wrapKey = await getOrCreateNonExtractableWrapKey();
          if (wrapKey && globalThis.crypto?.subtle) {
            const pub = b64ToBytes(parsed.publicKeyB64);
            const iv = b64ToBytes(parsed.wrapIvB64);
            const wrapped = b64ToBytes(parsed.wrappedSecretB64);
            const secBuf = await globalThis.crypto.subtle.decrypt(
              { name: 'AES-GCM', iv: iv as BufferSource },
              wrapKey,
              wrapped as BufferSource
            );
            const sec = new Uint8Array(secBuf);
            if (pub.length === 1184 && sec.length === 2400) {
              cachedKp = { publicKey: pub, secretKey: sec };
              return cachedKp;
            }
          }
        } else if (parsed.alg === 'ML-KEM-768' && parsed.publicKeyB64 && parsed.secretKeyB64) {
          // One-time migration: re-wrap legacy plaintext keypair under non-extractable IDB key
          const pub = b64ToBytes(parsed.publicKeyB64);
          const sec = b64ToBytes(parsed.secretKeyB64);
          if (pub.length === 1184 && sec.length === 2400) {
            cachedKp = { publicKey: pub, secretKey: sec };
            await persistWrappedKeypair(cachedKp);
            return cachedKp;
          }
        }
      }
    } catch {}
  }

  const kp = ml_kem768.keygen();
  cachedKp = { publicKey: kp.publicKey, secretKey: kp.secretKey };
  await persistWrappedKeypair(cachedKp);
  return cachedKp;
}

export function getOrCreatePqcKeypair(): { publicKey: Uint8Array; secretKey: Uint8Array } {
  if (cachedKp) return cachedKp;
  const kp = ml_kem768.keygen();
  cachedKp = { publicKey: kp.publicKey, secretKey: kp.secretKey };
  void persistWrappedKeypair(cachedKp);
  return cachedKp;
}

async function deriveAesKeyFromSharedSecret(sharedSecret: Uint8Array, salt: Uint8Array): Promise<CryptoKey> {
  const combined = new Uint8Array(sharedSecret.length + salt.length);
  combined.set(sharedSecret, 0);
  combined.set(salt, sharedSecret.length);
  const hashBuf = await globalThis.crypto.subtle.digest('SHA-256', combined);
  return globalThis.crypto.subtle.importKey(
    'raw',
    hashBuf,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

/**
 * Encrypts plaintext with FIPS 203 ML-KEM-768 encapsulation + AES-GCM-256.
 * Protects stored local vault records against future quantum decryption attacks.
 */
export async function sealWithPqcHybrid(plainText: string): Promise<string> {
  if (!globalThis.crypto?.subtle) {
    throw new Error('Web Crypto AES-GCM unavailable');
  }
  const { publicKey } = await loadOrCreatePqcKeypairAsync();
  const { cipherText: kemCipher, sharedSecret } = ml_kem768.encapsulate(publicKey);
  const salt = globalThis.crypto.getRandomValues(new Uint8Array(16));
  const iv = globalThis.crypto.getRandomValues(new Uint8Array(12));
  const aesKey = await deriveAesKeyFromSharedSecret(sharedSecret, salt);

  const encoded = new TextEncoder().encode(plainText);
  const aesCipher = new Uint8Array(
    await globalThis.crypto.subtle.encrypt({ name: 'AES-GCM', iv }, aesKey, encoded)
  );

  const envelope = {
    a: 'ML-KEM-768+AES-256-GCM',
    k: bytesToB64(kemCipher),
    s: bytesToB64(salt),
    i: bytesToB64(iv),
    d: bytesToB64(aesCipher),
  };
  return `${PQC_ENVELOPE_PREFIX}${btoa(JSON.stringify(envelope))}`;
}

/**
 * Decrypts an `omv-pqc-v1:` hybrid envelope using the local ML-KEM-768 secret key.
 */
export async function unsealWithPqcHybrid(sealedBlob: string): Promise<string | null> {
  if (!sealedBlob.startsWith(PQC_ENVELOPE_PREFIX) || !globalThis.crypto?.subtle) {
    return null;
  }
  try {
    const json = JSON.parse(atob(sealedBlob.slice(PQC_ENVELOPE_PREFIX.length)));
    const kemCipher = b64ToBytes(String(json.k || ''));
    const salt = b64ToBytes(String(json.s || ''));
    const iv = b64ToBytes(String(json.i || ''));
    const data = b64ToBytes(String(json.d || ''));

    const { secretKey } = await loadOrCreatePqcKeypairAsync();
    const sharedSecret = ml_kem768.decapsulate(kemCipher, secretKey);
    const aesKey = await deriveAesKeyFromSharedSecret(sharedSecret, salt);
    const plainBuf = await globalThis.crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: iv as BufferSource },
      aesKey,
      data as BufferSource
    );
    return new TextDecoder().decode(plainBuf);
  } catch {
    return null;
  }
}

export async function runPqcSelfTest(): Promise<{ ok: boolean; detail: string }> {
  try {
    const probe = `omarvio-pqc-probe-${Date.now()}`;
    const sealed = await sealWithPqcHybrid(probe);
    const opened = await unsealWithPqcHybrid(sealed);
    const ok = sealed.startsWith(PQC_ENVELOPE_PREFIX) && opened === probe;
    return {
      ok,
      detail: ok
        ? 'ML-KEM-768 (1184B pk / 1088B ct) + AES-GCM-256 round-trip verified offline'
        : 'ML-KEM-768 hybrid round-trip mismatch',
    };
  } catch (err: any) {
    return { ok: false, detail: String(err?.message || err) };
  }
}
