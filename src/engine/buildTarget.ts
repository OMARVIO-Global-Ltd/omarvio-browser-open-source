/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * OMARVIO BROWSER — Strict Build Target & Distribution Guard (v2.0.47+)
 * Ensures website-only SEO, FAQ, marketing, and comparison copy ONLY renders
 * on the public Web Hub (omarvio-browser.pages.dev), NEVER inside the
 * Android WebView app or Windows/Linux Electron Desktop shell.
 */

export type OmarvioBuildTarget = 'web' | 'app';

export function getBuildTarget(): OmarvioBuildTarget {
  const envTarget = String((import.meta as any)?.env?.VITE_BUILD_TARGET || '').trim().toLowerCase();
  if (envTarget === 'app') return 'app';
  if (envTarget === 'web') return 'web';

  if (typeof window !== 'undefined') {
    const w = window as any;
    if (Boolean(w.OmarvioAndroid) || Boolean(w.OmarvioDesktop)) {
      return 'app';
    }
    const proto = String(window.location?.protocol || '').toLowerCase();
    if (proto === 'file:' || proto === 'app:') {
      return 'app';
    }
  }
  return 'web';
}

export function isWebHubTarget(): boolean {
  return getBuildTarget() === 'web';
}

export function isNativeAppTarget(): boolean {
  return getBuildTarget() === 'app';
}
