<p align="center">
  <img src="public/assets/omarvio-company-banner.jpg" alt="OMARVIO GLOBAL LTD. — My Phone, My Data – Why Surrender It To Others!" width="100%" />
</p>

<p align="center">
  <img src="public/assets/omarvio-icon-192.png" alt="OMARVIO BROWSER 2027 Rebrand Emblem" width="96" />
</p>

<h1 align="center">OMARVIO BROWSER — 2027 Rebrand Edition (v2.0.57)</h1>

<p align="center">
  <strong>"My Phone, My Data – Why Surrender It To Others!"</strong><br />
  100% Zero-Server Architecture · Zero Central Browsing Database · 38-Layer On-Device Privacy &amp; Tracker Shields · Built-In 13-Probe Live Privacy Self-Test
</p>

<p align="center">
  <a href="https://omarvio.pages.dev"><strong>OMARVIO GLOBAL LTD. (Official Website)</strong></a> ·
  <a href="https://omarvio-browser.pages.dev"><strong>Open Browser Hub</strong></a> ·
  <a href="https://github.com/omarvio-live/omarvio.browser.apk/releases/latest/download/omarvio-browser.apk"><strong>Download Android APK</strong></a> ·
  <a href="https://github.com/omarvio-live/omarvio.browser.desktop/releases/latest"><strong>Download Windows &amp; Linux</strong></a> ·
  <a href="https://omarvio-app.pages.dev"><strong>OMARVIO App Store</strong></a> ·
  <a href="https://omarvio.cc.cc"><strong>Alt Portal</strong></a>
</p>

<p align="center">
  <img src="public/assets/omarvio-og-preview.jpg" alt="OMARVIO BROWSER — 2027 Rebrand Edition Poster" width="760" />
</p>

---

> **2027 Rebrand & Visual Upgrade Announcement:**  
> Starting in **2027**, **OMARVIO BROWSER** officially transitioned to a brighter, higher-contrast **2027 HD visual identity** featuring the updated privacy shield, lock emblem, and crisp thin white safe-zone framing unified across **Web PWA, browser tabs & history favicons, OpenGraph link previews, search engine structured data, Android APK launcher icons, Windows & Linux Desktop icons, and this open-source repository poster**.  
> The parent company emblem (**OMARVIO GLOBAL LTD.**) remains distinct, and **the locked Android signing certificate fingerprint (`42:DD:22:7A:...:03:AB:41`) is 100% unchanged** for safe seamless upgrades.

---

> **Explicit Disclosure — Privacy Shield Limitations on Web/PWA Version:**  
> “Due to browser sandbox limitations, the Web/PWA version cannot perform network-level privacy protections such as ad/tracker blocking, fingerprinting protection, or redirect tracking prevention. These shields are fully functional only on Android, Windows, and Linux versions.”
>
> Because the **Web/PWA version (`omarvio-browser.pages.dev`)** runs inside your existing host browser (Chrome, Safari, Edge, Firefox), the host browser sandbox does not allow interception or modification of outgoing network requests. Therefore, Web/PWA **cannot** perform **network-level ad/tracker blocking**, **fingerprinting protection**, **redirect/bounce tracking blocking**, **script-level blocking**, **third-party storage isolation**, **mixed-content blocking**, or **live tracking detection**. Web/PWA serves strictly as a **100% Zero-Server static preview, local utilities hub (Link Clinic URL checker, Lossless EXIF cleaner, Vault, Self-Test), and official release download portal**. Install the official **Android APK** or **Windows/Linux Desktop** apps for genuine engine-level Privacy Shields.

---

## Official Downloads & Unified Version (`v2.0.58` · `versionCode 58`)

All platforms are synchronized from a single binding manifest (`omarvio.binding.json`):

| Platform | Role & Engine | Official Verified Link |
| :--- | :--- | :--- |
| **Android APK (Primary Mobile)** | Kotlin + Pooled Chromium `WebView` + `WebViewCompat.addDocumentStartJavaScript` + `AdBlockEngine` | [Direct Download `omarvio-browser.apk`](https://github.com/omarvio-live/omarvio.browser.apk/releases/latest/download/omarvio-browser.apk) · [Release Page](https://github.com/omarvio-live/omarvio.browser.apk/releases/latest) |
| **Windows PC (`x64`)** | Native Electron `WebContentsView` + `webRequest` + Early Preload Shields | [Direct Download Windows `.exe`](https://github.com/omarvio-live/omarvio.browser.desktop/releases/download/desktop-latest/OMARVIO-BROWSER-2.0.58-win-x64.exe) |
| **Linux Universal (`x86_64`)** | Portable `AppImage` (`WebContentsView` + 38-Layer Native Shields) | [Direct Download Linux `.AppImage`](https://github.com/omarvio-live/omarvio.browser.desktop/releases/download/desktop-latest/OMARVIO-BROWSER-2.0.58-linux-x86_64.AppImage) |
| **Linux Debian / Ubuntu** | `.deb` Package (`OMARVIO-BROWSER-2.0.58-linux-amd64.deb`) | [Direct Download Linux `.deb`](https://github.com/omarvio-live/omarvio.browser.desktop/releases/download/desktop-latest/OMARVIO-BROWSER-2.0.58-linux-amd64.deb) |
| **Web PWA (Zero-Server Hub)** | Static React + Vite + Service Worker + IndexedDB Offline Tools | [https://omarvio-browser.pages.dev](https://omarvio-browser.pages.dev) |
| **Public Open-Source Audit** | Zero-Stub Open Client, Search Core, 38-Layer Shields, EXIF Stripper, Android & Desktop Source | [https://github.com/OMARVIO-Global-Ltd/omarvio-browser-open-source](https://github.com/OMARVIO-Global-Ltd/omarvio-browser-open-source) |

---

## Open-Source Client Scope & Platform Capabilities (`v2.0.58`)

- **Native Android APK & Windows/Linux Desktop:** Run engine-level **38-Layer on-device Privacy Shields (Core L1–L28 + Advanced L29–L38)** (`shouldInterceptRequest` / `webRequest`, `document-start` subframe injection, 8 filter lists with uBO syntax, explicit ad/tracker host guard never bypassed by compatibility rules, per-site third-party script control, anti-adblock `##+js` defuser, bounce-tracking eviction, fingerprinting protection, passive HTTP compatibility with **active** insecure HTTP subresources blocked unless HTTPS-Only is OFF or Per-Site Compatibility Mode is enabled, lossless JPEG/PNG EXIF stripping, double-extension download guard, clipboard read-guard, and anti-AI session-replay blocking) plus the **Unified `Downloads/OMARVIO/` Folder**.
- **Per-Platform Nuances:** ETag cache eviction (L31) runs on **Desktop Electron**; TLS cert-change warning (L35) runs on **Android WebView** (Desktop uses Chromium native TLS); **Web/Desktop JS Vault** uses FIPS 203 **ML-KEM-768 + AES-GCM-256** while **Android Vault** uses **Hardware Keystore AES-256-GCM + Hybrid Envelope** (with `allowBackup="false"` and local on-device ML Kit QR/OCR).
- **Web/PWA Static Hub (`https://omarvio-browser.pages.dev`):** Operates cleanly inside the host browser as a **100% Zero-Server preview, Link Clinic URL checker, Lossless EXIF cleaner, encrypted local Vault, 13-Probe Live Self-Test, and official download hub**—with zero central user databases or tracking servers. Official Company Website: `https://omarvio.pages.dev`.
- **Public Verification:** All client UI, genuine multi-source search core (`src/engine/search/smartSearchCore.ts`), shield modules, Desktop shell, Android Kotlin shell, [`PRIVACY.md`](./PRIVACY.md), [`TERMS.md`](./TERMS.md), [`GUIDE.md`](./GUIDE.md), and [`NOTICE`](./NOTICE) are included cleanly for open inspection and compilation (`npm run verify:audit`).

---

## Verified 38-Layer Privacy & Security Shields Audit (`v2.0.58` Platform Matrix)

> **Web/PWA Sandbox Limitation:** “Due to browser sandbox limitations, the Web/PWA version cannot perform network-level privacy protections such as ad/tracker blocking, fingerprinting protection, or redirect tracking prevention. These shields are fully functional only on Android, Windows, and Linux versions.”

| # | Shield Layer | Android APK | Windows / Linux Desktop | Web PWA (Host Browser Sandbox) |
| :---: | :--- | :--- | :--- | :--- |
| **1–2** | **EasyList + uBO & EasyPrivacy (Network Ad/Tracker Blocking)** | Active (`shouldInterceptRequest` + uBO rules + CSS) | Active (`webRequest` + uBO rules + CSS) | **Not supported** (Link Clinic rule evaluator only; no network blocking) |
| **3–4** | **AdGuard, Regional, Peter Lowe & Heuristic Memory** | Active (8 lists + cross-site heuristic memory) | Active (`webRequest` 8-list matching) | **Not supported** (no live tracking detection across host browser tabs) |
| **5–7** | **Cosmetic Zapper, Script Blocking & Anti-Adblock (`##+js`)** | Active (`document-start` + per-site 3P script control) | Active (`preload` + `##+js` defuser) | **Not supported** (no script-level blocking on external browsing) |
| **8–9** | **Malware/Crypto-Miner & Homograph (`xn--`) Anti-Phishing** | Active (PayPal/Google/Microsoft/BD banks safe) | Active (PayPal/Google/Microsoft/BD banks safe) | Link Clinic URL check only (manual tool) |
| **10–12** | **CNAME Cloaking, Encrypted DoH DNS & Mixed-Content Guard** | Active (DoH CNAME + passive HTTP via `MIXED_CONTENT_COMPATIBILITY_MODE`; **active** HTTP subresources `script`/`iframe`/`worker`/`object`/`embed`/`style` blocked unless HTTPS-Only is OFF or Per-Site Compatibility Mode is enabled) | Active (`configureHostResolver` + `dns.resolveCname`) | **Not supported** (mixed-content controlled by host browser) |
| **13** | **Document-Start Subframe Injection** | Active (`WebViewCompat.addDocumentStartJavaScript`) | Active (all-frames isolated `preload`) | **Not supported** for external tabs |
| **14–16** | **Canvas/`OffscreenCanvas`, WebGL & AudioContext/`AnalyserNode`** | Active (per-site farbling + live FP counter) | Active (per-site farbling; OAuth/Maps safe) | **Not supported** (no fingerprinting protection in Web/PWA) |
| **17–18** | **Ultrasonic Blocker (`>=17.5 kHz`) & Font/`DOMRect` Jitter** | Active (`OscillatorNode`/Audio clamp + rect jitter) | Active (`OscillatorNode`/Audio clamp + rect jitter) | **Not supported** (local Self-Test probe only) |
| **19–22** | **Behavior/`sendBeacon` Limiter, Sensor/HW Norm & WebRTC Kill** | Active (`hardwareConcurrency`/screen norm + ICE filter) | Active (`disable_non_proxied_udp` + HW norm) | **Not supported** on external sites |
| **23** | **Lossless Binary EXIF/GPS/PNG Upload Stripper** | Active (JPEG/PNG byte stripper on `<input>`, `FileReader`) | Active (`exifStripper` on `<input>`, `FileReader`, `FormData`) | Active inside OMARVIO's local Image/Upload tool only |
| **24–25** | **URL/Clipboard Token Cleaner & LAN Port-Scan Shield** | Active (multi-hop unwrap + dynamic tracking params) | Active (`onBeforeRequest` + URL cleaner) | Link Clinic / Omnibox URL cleaner only (no network redirect blocking) |
| **26–27** | **3P Storage Isolation, Bounce Eviction & Referrer/`DNT`/`Sec-GPC`** | Active (per-site storage isolation + bounce eviction) | Active (`webRequest` eviction + headers) | **Not supported** (no 3P storage isolation or redirect/bounce blocking) |
| **28** | **13-Probe Live Privacy Self-Test & Local Vault Entry** | Active (In-App Self-Test UI) | Active (Settings Self-Test) | Client Self-Test runner only |
| **29–30** | **Persona Storage Partitioning & Favicon Supercookie Guard** | Active (persona flush + favicon `?` query strip) | Active (Chromium partitions + favicon `?` query strip) | Persona UI / preview only |
| **31** | **Third-Party ETag Cache Eviction** | Not exposed by Android WebView API | **Active** (`webRequest` strips `ETag`/`If-None-Match` on 3P subresources) | **Not supported** |
| **32–34** | **Double-Ext Download Guard, Clipboard Read-Guard & Permission Firewall** | Active (download + paste-window + HTTP/bg guard) | Active (`will-download` + paste-window + request & check handlers) | Download ext checker in Self-Test only |
| **35** | **TLS Certificate-Change Warning (Pinning)** | **Active** (Android WebView per-host leaf-cert hash warning) | Uses Chromium native TLS validation | Host browser TLS |
| **36–37** | **Anti-AI Replay / `tdm-reservation` & Optional Strict Blind Mode** | Active (16 replay hosts + meta + timer coarsener) | Active (16 replay hosts + meta + timer coarsener) | Local Self-Test probe only |
| **38** | **Post-Quantum Hybrid Vault Envelope** | **Hardware Keystore AES-256-GCM + Hybrid Envelope** (`allowBackup="false"`) | **FIPS 203 ML-KEM-768 + AES-GCM-256** (`@noble/post-quantum`) | **FIPS 203 ML-KEM-768 + AES-GCM-256** (local Web Crypto) |

---

## Direct Open-Source Code Audit Map (`Apache-2.0` · Zero Stubs)

| Audited Component | Direct Source Path |
| :--- | :--- |
| **Features, User Guide & Release Notes** | [`README.md`](./README.md) · [`GUIDE.md`](./GUIDE.md) · [`CHANGELOG.md`](./CHANGELOG.md) |
| **38-Layer Privacy Shields, Filter Lists & Self-Test** | [`src/engine/adblocker.ts`](./src/engine/adblocker.ts) · [`src/engine/advancedShields.ts`](./src/engine/advancedShields.ts) · [`src/engine/contentScripts.ts`](./src/engine/contentScripts.ts) · [`src/engine/privacySelfTest.ts`](./src/engine/privacySelfTest.ts) |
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
| **Official Company Website** | [https://omarvio.pages.dev](https://omarvio.pages.dev) |
| **Official Slogan** | **My Phone, My Data – Why Surrender It To Others!** |
| **Official Browser Hub (Separate)** | [https://omarvio-browser.pages.dev](https://omarvio-browser.pages.dev) |
| **App Store Brand** | **OMARVIO App Store** ([https://omarvio-app.pages.dev](https://omarvio-app.pages.dev)) |
| **Hybrid Store** | [https://com-omarvio-hybridstore.pages.dev/](https://com-omarvio-hybridstore.pages.dev/) |
| **Alt Web Portal** | [https://omarvio.cc.cc](https://omarvio.cc.cc) |
| **Organization Portal** | [https://omarvio-global-ltd.pages.dev/](https://omarvio-global-ltd.pages.dev/) |
| **Developer** | **MR OMAR** (`omarvio.official`) |
| **Registry IDs** | `OID: 01` · `ODR: 025-80` · `OMA: 01` |
| **ORCID** | [https://orcid.org/0009-0000-4326-3343](https://orcid.org/0009-0000-4326-3343) |

---

## Cryptographic Integrity & Certificate Verification

- **Single Binding Manifest:** [`omarvio.binding.json`](./omarvio.binding.json) (`version: 2.0.58`, `versionCode: 58`, `packageName: com.omarvio.browser`)
- **Company & Brand Single Source of Truth:** [`src/config/companyProfile.ts`](./src/config/companyProfile.ts)
- **Permissive Dependency Attributions:** [`NOTICE`](./NOTICE) (100% Apache-2.0 / MIT / ISC / BSD-2-Clause; zero GPL/AGPL)
- **Android APK Manifest & Checksum:** [`public/apk-release.json`](./public/apk-release.json)
- **Desktop Manifest & Checksums:** [`public/desktop-release.json`](./public/desktop-release.json)
- **Locked Android Signing Certificate (`SHA-256`):**  
  `42:DD:22:7A:2A:34:D5:ED:FB:17:04:89:A4:4D:47:B4:E5:CA:89:4F:AD:3F:A2:59:4B:AA:0F:EE:10:03:AB:41`

---

## Documentation, Policies & Official Helpline

- **[Release Changelog (`v2.0.58`)](./CHANGELOG.md)**
- **[Third-Party Permissive Licenses (`NOTICE`)](./NOTICE)**
- **[Simple User Guide](https://omarvio-browser.pages.dev/guide.html)** · [`GUIDE.md`](./GUIDE.md)
- **[Data Protection & Privacy Policy](https://omarvio-browser.pages.dev/privacy.html)** · [`PRIVACY.md`](./PRIVACY.md)
- **[Terms & Conditions](https://omarvio-browser.pages.dev/terms.html)** · [`TERMS.md`](./TERMS.md)

### Official Helpline & Social Channels
- **Email Helpline:** `omarvio@cc.cc`
- **Telegram Official:** [https://t.me/omarvio_app](https://t.me/omarvio_app)
- **Facebook / Instagram / Threads:** `@omarvio.official`
- **YouTube:** [https://youtube.com/@omarvio](https://youtube.com/@omarvio) · **X:** [@omarvio_app](https://x.com/omarvio_app) · **LinkedIn:** [in/omarvio](https://www.linkedin.com/in/omarvio)
