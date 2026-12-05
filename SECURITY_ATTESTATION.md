# Official Cryptographic Verification & Security Attestation — OMARVIO BROWSER

**Unified Release Lock:** `v2.0.33` (`versionCode: 33`)  
**Publisher:** **OMARVIO GLOBAL LTD.** (`Developer: 0MR OMAR` · `OID: 01 · ODR: 025-80 · OMA: 01`)  
**Ad/Tracker Filter List Version:** `2026.11.25.1`

---

## 1. Official Android Signing Certificate Lock
Every authentic Android release (`com.omarvio.browser`) is cryptographically signed by **OMARVIO GLOBAL LTD.** with strict key lock enforced:
- **Package Name:** `com.omarvio.browser`
- **Key Alias:** `omarvio`
- **Certificate SHA-256 Fingerprint:**  
  `42:DD:22:7A:2A:34:D5:ED:FB:17:04:89:A4:4D:47:B4:E5:CA:89:4F:AD:3F:A2:59:4B:AA:0F:EE:10:03:AB:41`
- **Digital Asset Links Verification:** [`public/.well-known/assetlinks.json`](./public/.well-known/assetlinks.json)

---

## 2. Official Binary Release Checksums (`v2.0.33`)

| Platform Asset | Official `SHA-256` Digest |
| :--- | :--- |
| `omarvio-browser.apk` (Android Universal) | `See public/apk-release.json` |
| `OMARVIO-BROWSER-2.0.33-win-x64.exe` | `7df2bcefecc5d109a44a411000ae47c10aada876bd61635ec5c0bd006240a3db` |
| `OMARVIO-BROWSER-2.0.33-linux-x86_64.AppImage` | `3b6bb32af67ca662e1eac80610526465c0a09b6dac36c323400afa301f5e3f37` |
| `OMARVIO-BROWSER-2.0.33-linux-amd64.deb` | `8288959db7d221878e7e1e1d2eaf599d4b681f0fa86233860b11b4c2f3c51a4a` |

### Direct Official Download Endpoints
- **Web PWA & Official Hub:** [https://omarvio-browser.pages.dev](https://omarvio-browser.pages.dev)
- **OMARVIO App Store:** [https://omarvio-app.pages.dev](https://omarvio-app.pages.dev)
- **Hybrid Store:** [https://com-omarvio-hybridstore.pages.dev/](https://com-omarvio-hybridstore.pages.dev/)
- **Web Portal:** [https://omarvio.cc.cc](https://omarvio.cc.cc)
- **Android APK Direct:** [https://github.com/omarvio-live/omarvio.browser.apk/releases/latest/download/omarvio-browser.apk](https://github.com/omarvio-live/omarvio.browser.apk/releases/latest/download/omarvio-browser.apk)
- **Windows x64 Installer:** [https://github.com/omarvio-live/omarvio.browser.desktop/releases/download/desktop-latest/OMARVIO-BROWSER-2.0.33-win-x64.exe](https://github.com/omarvio-live/omarvio.browser.desktop/releases/download/desktop-latest/OMARVIO-BROWSER-2.0.33-win-x64.exe)
- **Linux Universal AppImage:** [https://github.com/omarvio-live/omarvio.browser.desktop/releases/download/desktop-latest/OMARVIO-BROWSER-2.0.33-linux-x86_64.AppImage](https://github.com/omarvio-live/omarvio.browser.desktop/releases/download/desktop-latest/OMARVIO-BROWSER-2.0.33-linux-x86_64.AppImage)
- **Linux Debian / Ubuntu `.deb`:** [https://github.com/omarvio-live/omarvio.browser.desktop/releases/download/desktop-latest/OMARVIO-BROWSER-2.0.33-linux-amd64.deb](https://github.com/omarvio-live/omarvio.browser.desktop/releases/download/desktop-latest/OMARVIO-BROWSER-2.0.33-linux-amd64.deb)

---

## 3. Open-Audit Scope vs. Anti-Reverse-Engineering Protection
- **What is Public Here:** Client React UI, local Ad/Tracker/Phishing Shield rules, Android Kotlin WebView shell, Electron Chromium shell, official branding assets, and release verification manifests.
- **What is Excluded (Proprietary Edge Infrastructure):** Private server runtime, edge ranking consensus algorithms, administrative consoles, deployment secrets, and release signing keystores.
- **Strict Prohibition:** Reverse engineering, decompiling, disassembling, patching, repackaging, or re-signing compiled **Android APK/AAB (`com.omarvio.browser`)**, **Windows `.exe`**, or **Linux `.AppImage` / `.deb`** binaries is strictly prohibited under [`LICENSE`](./LICENSE) and [`TERMS.md`](./TERMS.md).
