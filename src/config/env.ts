/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * OMARVIO BROWSER - Type-Safe Client & Local Runtime Configuration Interface
 * 100% Zero-Server Architecture (v2.0.42+): Zero KV, zero D1, zero backend proxy secrets.
 */

import { OMARVIO_APP_VERSION } from '../engine/version.ts';

export interface OmarvioRuntimeEnv {
  APP_NAME?: string;
  APP_VERSION?: string;
  SLOGAN?: string;
  DEFAULT_SEARCH_ENGINE?: string;
  ENCRYPTION_STANDARD?: string;
  NODE_ENV?: string;
  GOOGLE_CSE_KEY?: string;
  GOOGLE_CSE_CX?: string;
  BRAVE_API_KEY?: string;
}

export interface SearchEngineSecrets {
  googleCseKey: string;
  googleCseCx: string;
  braveApiKey: string;
}

export interface AppConfig {
  appName: string;
  appVersion: string;
  slogan: string;
  defaultSearchEngine: string;
  isProduction: boolean;
}

let workerEnvContext: Partial<OmarvioRuntimeEnv> = {};

export function setWorkerEnv(env: Partial<OmarvioRuntimeEnv>): void {
  workerEnvContext = { ...workerEnvContext, ...env };
}

export function getEnv(key: keyof OmarvioRuntimeEnv | string, defaultValue = ''): string {
  if (workerEnvContext && (workerEnvContext as any)[key] !== undefined) {
    const val = (workerEnvContext as any)[key];
    if (typeof val === 'string') return val;
  }

  if (typeof globalThis !== 'undefined' && (globalThis as any)[key] !== undefined) {
    const val = (globalThis as any)[key];
    if (typeof val === 'string') return val;
  }

  if (typeof process !== 'undefined' && process.env && process.env[key] !== undefined) {
    return process.env[key] || defaultValue;
  }

  try {
    if (typeof import.meta !== 'undefined' && (import.meta as any).env) {
      const metaEnv = (import.meta as any).env;
      if (metaEnv[key] !== undefined) {
        return metaEnv[key] || defaultValue;
      }
      const viteKey = `VITE_${key}`;
      if (metaEnv[viteKey] !== undefined) {
        return metaEnv[viteKey] || defaultValue;
      }
    }
  } catch {}

  return defaultValue;
}

export function getSearchSecrets(): SearchEngineSecrets {
  return {
    googleCseKey: getEnv('GOOGLE_CSE_KEY'),
    googleCseCx: getEnv('GOOGLE_CSE_CX'),
    braveApiKey: getEnv('BRAVE_API_KEY'),
  };
}

export function getAppConfig(): AppConfig {
  return {
    appName: getEnv('APP_NAME', 'OMARVIO BROWSER'),
    appVersion: getEnv('APP_VERSION', `v${OMARVIO_APP_VERSION}`),
    slogan: getEnv('SLOGAN', 'My Phone, My Data – Why Surrender It To Others!'),
    defaultSearchEngine: getEnv('DEFAULT_SEARCH_ENGINE', 'omarvio'),
    isProduction: getEnv('NODE_ENV') === 'production',
  };
}
