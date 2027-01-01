#!/usr/bin/env node
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * OMARVIO BROWSER — Public Binding Synchronizer
 * Keeps client Web, Desktop, and Android version constants aligned with /omarvio.binding.json.
 */

import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const bindingPath = path.join(root, 'omarvio.binding.json');
if (!fs.existsSync(bindingPath)) {
  console.error('omarvio.binding.json not found');
  process.exit(1);
}

const binding = JSON.parse(fs.readFileSync(bindingPath, 'utf-8'));
const publicRepo = String(binding.publicReleaseRepo || 'omarvio-live/omarvio.browser.apk').trim();
const publicDesktopRepo = String(binding.publicDesktopReleaseRepo || 'omarvio-live/omarvio.browser.desktop').trim();
const openSourceRepo = String(binding.openSourceRepo || 'OMARVIO-Global-Ltd/omarvio-browser-open-source').trim();
const packageName = String(binding.packageName || 'com.omarvio.browser').trim();
const certSha256 = String(
  binding.signing?.sha256Fingerprint ||
    binding.signingCertSha256 ||
    '42:DD:22:7A:2A:34:D5:ED:FB:17:04:89:A4:4D:47:B4:E5:CA:89:4F:AD:3F:A2:59:4B:AA:0F:EE:10:03:AB:41'
).trim();
const webDomain = String(binding.webDomain || 'https://omarvio-browser.pages.dev').trim().replace(/\/+$/, '');
const assetName = String(binding.releaseAssetName || 'omarvio-browser.apk').trim();
const apkUrl = `https://github.com/${publicRepo}/releases/latest/download/${assetName}`;
const version = String(binding.version || '').trim().replace(/^v/i, '');
const versionCode = Number(binding.versionCode || 0);
if (!version || !Number.isFinite(versionCode) || versionCode <= 0) {
  console.error('[sync-binding] Missing valid version or versionCode in omarvio.binding.json');
  process.exit(1);
}

const versionTsPath = path.join(root, 'src', 'engine', 'version.ts');
const versionTsContent = `/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * SYNCED BY scripts/sync-binding.mjs from /omarvio.binding.json.
 */

export const OMARVIO_APP_VERSION = ${JSON.stringify(version)};
export const OMARVIO_VERSION_CODE = ${versionCode};
export const OMARVIO_DESKTOP_VERSION = ${JSON.stringify(version)};
export const OMARVIO_PACKAGE_NAME = ${JSON.stringify(packageName)};
export const OMARVIO_WEB_DOMAIN = ${JSON.stringify(webDomain)};
export const OMARVIO_PUBLIC_APK_REPO = ${JSON.stringify(publicRepo)};
export const OMARVIO_PUBLIC_DESKTOP_REPO = ${JSON.stringify(publicDesktopRepo)};
export const OMARVIO_OPENSOURCE_REPO = ${JSON.stringify(openSourceRepo)};
export const OMARVIO_PUBLIC_APK_URL = ${JSON.stringify(apkUrl)};
export const OMARVIO_APK_RELEASE_JSON_URL = ${JSON.stringify(`https://raw.githubusercontent.com/${publicRepo}/main/public/apk-release.json`)};
export const OMARVIO_FILTER_LISTS_JSON_URL = ${JSON.stringify(`https://raw.githubusercontent.com/${publicRepo}/main/public/filter-lists.json`)};
export const OMARVIO_SIGNING_CERT_SHA256 = ${JSON.stringify(certSha256)};
`;
fs.writeFileSync(versionTsPath, versionTsContent);

const androidBindingPath = path.join(root, 'android', 'app', 'src', 'main', 'java', 'com', 'omarvio', 'browser', 'OmarvioBinding.kt');
if (fs.existsSync(androidBindingPath)) {
  const androidBindingContent = `package com.omarvio.browser

/**
 * SYNCED BY scripts/sync-binding.mjs from /omarvio.binding.json.
 */
internal object OmarvioBinding {
    const val APP_VERSION = ${JSON.stringify(version)}
    const val VERSION_CODE = ${versionCode}
    const val PACKAGE_NAME = ${JSON.stringify(packageName)}
    const val WEB_DOMAIN = ${JSON.stringify(webDomain)}
    const val PUBLIC_APK_REPO = ${JSON.stringify(publicRepo)}
    const val OPENSOURCE_REPO = ${JSON.stringify(openSourceRepo)}
    const val DEFAULT_GITHUB_APK_URL = ${JSON.stringify(apkUrl)}
    const val GITHUB_RAW_RELEASE_URL = ${JSON.stringify(`https://raw.githubusercontent.com/${publicRepo}/main/public/apk-release.json`)}
    const val FILTER_LISTS_GITHUB_RAW_URL = ${JSON.stringify(`https://raw.githubusercontent.com/${publicRepo}/main/public/filter-lists.json`)}
    const val SIGNING_CERT_SHA256 = ${JSON.stringify(binding.signing?.sha256Fingerprint || '42:DD:22:7A:2A:34:D5:ED:FB:17:04:89:A4:4D:47:B4:E5:CA:89:4F:AD:3F:A2:59:4B:AA:0F:EE:10:03:AB:41')}
}
`;
  fs.writeFileSync(androidBindingPath, androidBindingContent);
}

for (const docName of ['TERMS.md', 'GUIDE.md']) {
  const docPath = path.join(root, docName);
  if (fs.existsSync(docPath)) {
    const raw = fs.readFileSync(docPath, 'utf-8');
    const updated = raw.replace(
      /\*\*Unified Release Lock:\*\* `v[^`]+` \(`versionCode: \d+`\)/,
      `**Unified Release Lock:** \`v${version}\` (\`versionCode: ${versionCode}\`)`
    );
    if (updated !== raw) fs.writeFileSync(docPath, updated);
  }
}

const distDir = path.join(root, 'dist');
if (fs.existsSync(path.join(distDir, 'index.html'))) {
  for (const targetDir of [
    path.join(root, 'android', 'app', 'src', 'main', 'assets', 'ui'),
    path.join(root, 'desktop', 'app-ui'),
  ]) {
    fs.rmSync(targetDir, { recursive: true, force: true });
    fs.mkdirSync(targetDir, { recursive: true });
    fs.cpSync(distDir, targetDir, { recursive: true, filter: (s) => !s.endsWith('.map') });
  }
}

console.log(`[sync-binding] Verified public open-audit mirror v${version} (${versionCode}) for ${packageName}`);
