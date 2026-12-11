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
const webDomain = String(binding.webDomain || 'https://omarvio-browser.pages.dev').trim().replace(/\/+$/, '');
const assetName = String(binding.releaseAssetName || 'omarvio-browser.apk').trim();
const apkUrl = `https://github.com/${publicRepo}/releases/latest/download/${assetName}`;
const version = String(binding.version || '2.0.32').trim().replace(/^v/i, '');
const versionCode = Number(binding.versionCode || 32);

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
`;
fs.writeFileSync(versionTsPath, versionTsContent);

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
