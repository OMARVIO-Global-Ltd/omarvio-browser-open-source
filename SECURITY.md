# Security, Integrity Verification & Zero-Tracking Policy — OMARVIO BROWSER

> **"My Phone, My Data – Why Surrender It To Others!"**  
> **OMARVIO BROWSER** operates with **Zero Behavioral Telemetry**, **Zero Central User Database**, and **100% On-Device Data Ownership**.

---

## 1. Zero Hardcoded Secrets & Clean Open-Audit Architecture
- This open-audit repository **never** contains signing keystores, private certificates, deployment tokens, admin credentials, or proprietary backend/edge code.
- **Public Verification Only:** Only public cryptographic verification fingerprints (`SHA-256`) and binary release checksums are published so any user or security researcher worldwide can independently verify the authenticity of installed binaries.
- **No Unaudited Network Telemetry:** No Google Analytics, Firebase Analytics, advertising SDKs, or third-party crash/tracking beacons exist anywhere in the client browser, Android native shell, or Desktop Electron shell.

---

## 2. Official Cryptographic Verification (Signing Certificate & Checksums)

Before installing any release package, verify both the **Release SHA-256 Checksum** and the **Android Signing Certificate Fingerprint**:

| Verification Field | Official Verified Value |
| :--- | :--- |
| **Publisher** | **OMARVIO GLOBAL LTD.** (`Developer: 0MR OMAR` · `OID: 01 · ODR: 025-80 · OMA: 01`) |
| **Android Package ID** | `com.omarvio.browser` |
| **Desktop App ID** | `com.omarvio.browser.desktop` |
| **Signing Key Alias** | `omarvio` (`strictReleaseLock: true`) |
| **Android Signing Cert SHA-256** | `42:DD:22:7A:2A:34:D5:ED:FB:17:04:89:A4:4D:47:B4:E5:CA:89:4F:AD:3F:A2:59:4B:AA:0F:EE:10:03:AB:41` |
| **AssetLinks Proof** | [`public/.well-known/assetlinks.json`](./public/.well-known/assetlinks.json) |
| **APK Manifest & Checksum** | [`public/apk-release.json`](./public/apk-release.json) |
| **Desktop Manifest & Checksums** | [`public/desktop-release.json`](./public/desktop-release.json) |

### How to Verify Your Downloaded Android APK Locally
```bash
apksigner verify --print-certs omarvio-browser.apk
```
Confirm that the output certificate `SHA-256` digest matches:
`42dd227a2a34d5edfb170489a44d47b4e5ca894fad3fa2594baa0fee1003ab41`

---

## 3. Verifiable Local-First Privacy Architecture
- **100% On-Device Storage:** Bookmarks, browsing history, vault PIN/biometric locks, site permissions, and downloaded files remain strictly inside your device storage (`SharedPreferences`, local IndexedDB/localStorage, or Electron userData).
- **Pre-Load Privacy Shield:** EasyList, EasyPrivacy, Privacy Badger heuristics, tracking-parameter stripping (`utm_*`, `fbclid`, `gclid`, `msclkid`, etc.), and HTTPS-Only upgrades execute locally before page resources finish loading.
- **Direct Site Loading:** Android (`Pooled WebView + NativeBridge`) and Desktop (`Electron WebContentsView`) load external sites directly from the user's device—never routing browsing traffic through a central surveillance proxy.

---

## 4. Official Distribution Channels & Anti-Tampering Policy
Official releases are distributed exclusively via **OMARVIO GLOBAL LTD.** portals:
- **Official Browser & Web PWA:** [https://omarvio-browser.pages.dev](https://omarvio-browser.pages.dev)
- **OMARVIO App Store:** [https://omarvio-app.pages.dev](https://omarvio-app.pages.dev)
- **OMARVIO Hybrid Store:** [https://com-omarvio-hybridstore.pages.dev/](https://com-omarvio-hybridstore.pages.dev/)
- **OMARVIO Web Portal:** [https://omarvio.cc.cc](https://omarvio.cc.cc)
- **Official Android APK Releases:** [https://github.com/omarvio-live/omarvio.browser.apk](https://github.com/omarvio-live/omarvio.browser.apk)
- **Official Windows & Linux Desktop Releases:** [https://github.com/omarvio-live/omarvio.browser.desktop](https://github.com/omarvio-live/omarvio.browser.desktop)
- **Official Open-Source Audit Mirror:** [https://github.com/OMARVIO-Global-Ltd/omarvio-browser-open-source](https://github.com/OMARVIO-Global-Ltd/omarvio-browser-open-source)

> **Anti-Reverse-Engineering Warning:** Decompiling, reverse engineering, patching, or re-signing compiled official `.apk`, `.aab`, `.exe`, `.AppImage`, or `.deb` packages is strictly prohibited under our [License](./LICENSE) and [Terms & Conditions](./TERMS.md). Always discard any file whose SHA-256 signature fails verification.

---

## 5. Responsible Vulnerability Disclosure
If you discover a security vulnerability, please report it confidentially to our engineering team before any public disclosure:
- **Security Email:** `omarvio.official@gmail.com`
- **Telegram Official:** [https://t.me/omarvio_app](https://t.me/omarvio_app)
- **ORCID Developer Record:** [https://orcid.org/0009-0000-4326-3343](https://orcid.org/0009-0000-4326-3343)
