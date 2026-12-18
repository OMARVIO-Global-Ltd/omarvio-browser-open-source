<p align="center">
  <img src="public/assets/omarvio-company-banner.jpg" alt="OMARVIO GLOBAL LTD. — My Phone, My Data – Why Surrender It To Others!" width="100%" />
</p>

<p align="center">
  <img src="public/assets/omarvio-search-logo.png" alt="OMARVIO BROWSER Emblem" width="88" />
</p>

<h1 align="center">OMARVIO BROWSER — Global Edition (v2.0.46)</h1>

<p align="center">
  <strong>"My Phone, My Data – Why Surrender It To Others!"</strong><br />
  100% Zero-Server Architecture · Zero Central Browsing Database · 28 On-Device Privacy &amp; Tracker Shields · Built-In 1-Click Live Privacy Self-Test
</p>

<p align="center">
  <a href="https://omarvio-browser.pages.dev"><strong>Open Web Preview &amp; Tools Hub</strong></a> ·
  <a href="https://github.com/omarvio-live/omarvio.browser.apk/releases/latest/download/omarvio-browser.apk"><strong>Download Android APK</strong></a> ·
  <a href="https://github.com/omarvio-live/omarvio.browser.desktop/releases/latest"><strong>Download Windows &amp; Linux</strong></a> ·
  <a href="https://omarvio-app.pages.dev"><strong>OMARVIO App Store</strong></a> ·
  <a href="https://omarvio.cc.cc"><strong>Web Portal</strong></a>
</p>

<p align="center">
  <img src="public/assets/omarvio-og-preview.jpg" alt="OMARVIO BROWSER — Worldwide Privacy Edition Poster" width="760" />
</p>

---

> **Explicit Disclosure — Privacy Shield Limitations on Web/PWA Version:**  
> “Due to browser sandbox limitations, the Web/PWA version cannot perform network-level privacy protections such as ad/tracker blocking, fingerprinting protection, or redirect tracking prevention. These shields are fully functional only on Android, Windows, and Linux versions.”
>
> Because the **Web/PWA version (`omarvio-browser.pages.dev`)** runs inside your existing host browser (Chrome, Safari, Edge, Firefox), the host browser sandbox does not allow interception or modification of outgoing network requests. Therefore, Web/PWA **cannot** perform **network-level ad/tracker blocking**, **fingerprinting protection**, **redirect/bounce tracking blocking**, **script-level blocking**, **third-party storage isolation**, **mixed-content blocking**, or **live tracking detection**. Web/PWA serves strictly as a **100% Zero-Server static preview, local utilities hub (Link Clinic URL checker, Lossless EXIF cleaner, Vault, Self-Test), and official release download portal**. Install the official **Android APK** or **Windows/Linux Desktop** apps for genuine engine-level Privacy Shields.

---

## Official Downloads & Unified Version (`v2.0.46` · `versionCode 46`)

All platforms are synchronized from a single binding manifest (`omarvio.binding.json`):

| Platform | Role & Engine | Official Verified Link |
| :--- | :--- | :--- |
| **Android APK (Primary Mobile)** | Kotlin + Pooled Chromium `WebView` + `WebViewCompat.addDocumentStartJavaScript` + `AdBlockEngine` | [Direct Download `omarvio-browser.apk`](https://github.com/omarvio-live/omarvio.browser.apk/releases/latest/download/omarvio-browser.apk) · [Release Page](https://github.com/omarvio-live/omarvio.browser.apk/releases/latest) |
| **Windows PC (`x64`)** | Native Electron `WebContentsView` + `webRequest` + Early Preload Shields | [Direct Download Windows `.exe`](https://github.com/omarvio-live/omarvio.browser.desktop/releases/download/desktop-latest/OMARVIO-BROWSER-2.0.46-win-x64.exe) |
| **Linux Universal (`x86_64`)** | Portable `AppImage` (`WebContentsView` + 28 Native Shields) | [Direct Download Linux `.AppImage`](https://github.com/omarvio-live/omarvio.browser.desktop/releases/download/desktop-latest/OMARVIO-BROWSER-2.0.46-linux-x86_64.AppImage) |
| **Linux Debian / Ubuntu** | `.deb` Package (`OMARVIO-BROWSER-2.0.46-linux-amd64.deb`) | [Direct Download Linux `.deb`](https://github.com/omarvio-live/omarvio.browser.desktop/releases/download/desktop-latest/OMARVIO-BROWSER-2.0.46-linux-amd64.deb) |
| **Web PWA (Zero-Server Hub)** | Static React + Vite + Service Worker + IndexedDB Offline Tools | [https://omarvio-browser.pages.dev](https://omarvio-browser.pages.dev) |
| **Public Open-Source Audit** | Zero-Stub Open Client, Search Core, 28 Shields, EXIF Stripper, Android & Desktop Source | [https://github.com/OMARVIO-Global-Ltd/omarvio-browser-open-source](https://github.com/OMARVIO-Global-Ltd/omarvio-browser-open-source) |

---

## Open-Source Client Scope & Platform Capabilities (`v2.0.46`)

- **Native Android APK & Windows/Linux Desktop:** Run engine-level **28 on-device Privacy Shields** (`shouldInterceptRequest` / `webRequest`, `document-start` subframe injection, 8 filter lists with uBO syntax, per-site third-party script control, anti-adblock `##+js` defuser, bounce-tracking eviction, fingerprinting protection, strict mixed-content blocking, lossless JPEG/PNG EXIF stripping, and local AES-GCM-256 / Keystore Vault).
- **Web/PWA Static Hub (`https://omarvio-browser.pages.dev`):** Operates cleanly inside the host browser as a **100% Zero-Server preview, Link Clinic URL checker, Lossless EXIF cleaner, encrypted local Vault, 1-Click Self-Test, and official download hub**—with zero central user databases or tracking servers.
- **Public Verification:** All client UI, genuine multi-source search core (`src/engine/search/smartSearchCore.ts`), shield modules, Desktop shell, Android Kotlin shell, [`PRIVACY.md`](./PRIVACY.md), [`TERMS.md`](./TERMS.md), [`GUIDE.md`](./GUIDE.md), and [`NOTICE`](./NOTICE) are included cleanly for open inspection and compilation (`npm run verify:audit`).

---

## Verified 28 Privacy & Security Shields Audit (`v2.0.45` Platform Matrix)

> **Web/PWA Sandbox Limitation:** “Due to browser sandbox limitations, the Web/PWA version cannot perform network-level privacy protections such as ad/tracker blocking, fingerprinting protection, or redirect tracking prevention. These shields are fully functional only on Android, Windows, and Linux versions.”

| # | Shield Layer | Android APK | Windows / Linux Desktop | Web PWA (Host Browser Sandbox) |
| :---: | :--- | :--- | :--- | :--- |
| **1–2** | **EasyList + uBO & EasyPrivacy (Network Ad/Tracker Blocking)** | Active (`shouldInterceptRequest` + uBO rules + CSS) | Active (`webRequest` + uBO rules + CSS) | **Not supported** (Link Clinic rule evaluator only; no network blocking) |
| **3–4** | **AdGuard, Regional, Peter Lowe & Heuristic Memory** | Active (8 lists + cross-site heuristic memory) | Active (`webRequest` 8-list matching) | **Not supported** (no live tracking detection across host browser tabs) |
| **5–7** | **Cosmetic Zapper, Script Blocking & Anti-Adblock (`##+js`)** | Active (`document-start` + per-site 3P script control) | Active (`preload` + `##+js` defuser) | **Not supported** (no script-level blocking on external browsing) |
| **8–9** | **Malware/Crypto-Miner & Homograph (`xn--`) Anti-Phishing** | Active (PayPal/Google/Microsoft/BD banks safe) | Active (PayPal/Google/Microsoft/BD banks safe) | Link Clinic URL check only (manual tool) |
| **10–12** | **CNAME Cloaking, Encrypted DoH DNS & Strict Mixed-Content** | Active (DoH CNAME + `MIXED_CONTENT_NEVER_ALLOW`) | Active (`configureHostResolver` + `dns.resolveCname`) | **Not supported** (mixed-content controlled by host browser) |
| **13** | **Document-Start Subframe Injection** | Active (`WebViewCompat.addDocumentStartJavaScript`) | Active (all-frames isolated `preload`) | **Not supported** for external tabs |
| **14–16** | **Canvas/`OffscreenCanvas`, WebGL & AudioContext/`AnalyserNode`** | Active (per-site farbling + live FP counter) | Active (per-site farbling; OAuth/Maps safe) | **Not supported** (no fingerprinting protection in Web/PWA) |
| **17–18** | **Ultrasonic Blocker (`>=17.5 kHz`) & Font/`DOMRect` Jitter** | Active (`OscillatorNode`/Audio clamp + rect jitter) | Active (`OscillatorNode`/Audio clamp + rect jitter) | **Not supported** (local Self-Test probe only) |
| **19–22** | **Behavior/`sendBeacon` Limiter, Sensor/HW Norm & WebRTC Kill** | Active (`hardwareConcurrency`/screen norm + ICE filter) | Active (`disable_non_proxied_udp` + HW norm) | **Not supported** on external sites |
| **23** | **Lossless Binary EXIF/GPS/PNG Upload Stripper** | Active (JPEG/PNG byte stripper on `<input>`, `FileReader`) | Active (`exifStripper` on `<input>`, `FileReader`, `FormData`) | Active inside OMARVIO's local Image/Upload tool only |
| **24–25** | **URL/Clipboard Token Cleaner & LAN Port-Scan Shield** | Active (multi-hop unwrap + dynamic tracking params) | Active (`onBeforeRequest` + URL cleaner) | Link Clinic / Omnibox URL cleaner only (no network redirect blocking) |
| **26–27** | **3P Storage Isolation, Bounce Eviction & Referrer/`DNT`/`Sec-GPC`** | Active (per-site storage isolation + bounce eviction) | Active (`webRequest` eviction + headers) | **Not supported** (no 3P storage isolation or redirect/bounce blocking) |
| **28** | **Hardware Keystore/AES-256 Vault + 1-Click Live Self-Test** | Active (Android Keystore + In-App Self-Test UI) | Active (AES-GCM-256 + Settings Self-Test) | Local AES-GCM-256 Vault + Client Self-Test runner only |

---

## Direct Open-Source Code Audit Map (`Apache-2.0` · Zero Stubs)

| Audited Component | Direct Source Path |
| :--- | :--- |
| **Features, User Guide & Release Notes** | [`README.md`](./README.md) · [`GUIDE.md`](./GUIDE.md) · [`CHANGELOG.md`](./CHANGELOG.md) |
| **28 Privacy Shields, Filter Lists & Self-Test** | [`src/engine/adblocker.ts`](./src/engine/adblocker.ts) · [`src/engine/contentScripts.ts`](./src/engine/contentScripts.ts) · [`src/engine/privacySelfTest.ts`](./src/engine/privacySelfTest.ts) |
| **Lossless Binary EXIF/PNG Stripper** | [`src/engine/exifStripper.ts`](./src/engine/exifStripper.ts) |
| **Genuine Multi-Source Search Core** | [`src/engine/search/smartSearchCore.ts`](./src/engine/search/smartSearchCore.ts) |
| **Per-Site Controls, Security & Translation** | [`src/engine/siteControls.ts`](./src/engine/siteControls.ts) · [`src/engine/security.ts`](./src/engine/security.ts) · [`src/engine/translator.ts`](./src/engine/translator.ts) |
| **Encrypted Vault & Offline Store** | [`src/engine/vault.ts`](./src/engine/vault.ts) · [`src/engine/offlineBlobDb.ts`](./src/engine/offlineBlobDb.ts) |
| **Android Native Kotlin Shell** | [`android/app/src/main/java/com/omarvio/browser`](./android/app/src/main/java/com/omarvio/browser) |
| **Windows & Linux Desktop Shell** | [`desktop/main.cjs`](./desktop/main.cjs) · [`desktop/preload.cjs`](./desktop/preload.cjs) · [`desktop/shell.html`](./desktop/shell.html) |
| **Permissive Licenses & Attribution** | [`LICENSE`](./LICENSE) · [`NOTICE`](./NOTICE) |
| **Privacy & Terms Verification** | [`PRIVACY.md`](./PRIVACY.md) · [`TERMS.md`](./TERMS.md) · [`public/apk-release.json`](./public/apk-release.json) |

---

## Official Company Verification & Stores

| Identity Field | Verified Value |
| :--- | :--- |
| **Company** | **OMARVIO GLOBAL LTD.** |
| **Official Slogan** | **My Phone, My Data – Why Surrender It To Others!** |
| **Official Browser Hub** | [https://omarvio-browser.pages.dev](https://omarvio-browser.pages.dev) |
| **App Store Brand** | **OMARVIO App Store** ([https://omarvio-app.pages.dev](https://omarvio-app.pages.dev)) |
| **Hybrid Store** | [https://com-omarvio-hybridstore.pages.dev/](https://com-omarvio-hybridstore.pages.dev/) |
| **Web Portal** | [https://omarvio.cc.cc](https://omarvio.cc.cc) |
| **Organization Portal** | [https://omarvio-global-ltd.pages.dev/](https://omarvio-global-ltd.pages.dev/) |
| **Developer** | **MR OMAR** (`omarvio.official`) |
| **Registry IDs** | `OID: 01` · `ODR: 025-80` · `OMA: 01` |
| **ORCID** | [https://orcid.org/0009-0000-4326-3343](https://orcid.org/0009-0000-4326-3343) |

---

## Cryptographic Integrity & Certificate Verification

- **Single Binding Manifest:** [`omarvio.binding.json`](./omarvio.binding.json) (`version: 2.0.46`, `versionCode: 46`, `packageName: com.omarvio.browser`)
- **Company & Brand Single Source of Truth:** [`src/config/companyProfile.ts`](./src/config/companyProfile.ts)
- **Permissive Dependency Attributions:** [`NOTICE`](./NOTICE) (100% Apache-2.0 / MIT / ISC / BSD-2-Clause; zero GPL/AGPL)
- **Android APK Manifest & Checksum:** [`public/apk-release.json`](./public/apk-release.json)
- **Desktop Manifest & Checksums:** [`public/desktop-release.json`](./public/desktop-release.json)
- **Locked Android Signing Certificate (`SHA-256`):**  
  `42:DD:22:7A:2A:34:D5:ED:FB:17:04:89:A4:4D:47:B4:E5:CA:89:4F:AD:3F:A2:59:4B:AA:0F:EE:10:03:AB:41`

---

## Documentation, Policies & Official Helpline

- **[Release Changelog (`v2.0.46`)](./CHANGELOG.md)**
- **[Third-Party Permissive Licenses (`NOTICE`)](./NOTICE)**
- **[Simple User Guide](https://omarvio-browser.pages.dev/guide.html)** · [`GUIDE.md`](./GUIDE.md)
- **[Data Protection & Privacy Policy](https://omarvio-browser.pages.dev/privacy.html)** · [`PRIVACY.md`](./PRIVACY.md)
- **[Terms & Conditions](https://omarvio-browser.pages.dev/terms.html)** · [`TERMS.md`](./TERMS.md)

### Official Helpline & Social Channels
- **Email Helpline:** `omarvio@cc.cc`
- **Telegram Official:** [https://t.me/omarvio_app](https://t.me/omarvio_app)
- **Facebook / Instagram / Threads:** `@omarvio.official`
- **YouTube:** [https://youtube.com/@omarvio](https://youtube.com/@omarvio) · **X:** [@omarvio_app](https://x.com/omarvio_app) · **LinkedIn:** [in/omarvio](https://www.linkedin.com/in/omarvio)
