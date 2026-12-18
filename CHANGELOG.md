# OMARVIO BROWSER — Public Open-Source Changelog (`v2.0.46`)

All public client platforms (**Web Preview Hub**, **Windows & Linux Desktop**, and **Android Kotlin**) stay synchronized under [`omarvio.binding.json`](./omarvio.binding.json) (`version: 2.0.46`, `versionCode: 46`).

---

## `v2.0.46` (`versionCode: 46`) — Client Stability, Privacy Shield Hardening & Transparency

1. **Explicit Web/PWA Transparency Disclosure (`PRIVACY.md`, `TERMS.md`, `GUIDE.md`, `README.md`):**
   - Clearly documents that due to host browser sandbox limitations, the **Web/PWA** version cannot perform network-level ad/tracker blocking, fingerprinting protection, redirect/bounce tracking blocking, script-level blocking, third-party storage isolation, mixed-content blocking, or live tracking detection. These protections are fully functional only on **Android, Windows, and Linux** native builds.
2. **Android Native Stability, Thermal, Download & Media Fixes (`MainActivity.kt`, `PwaAppActivity.kt`, `OmarVioWebViewClient.kt`, `AdBlockEngine.kt`):**
   - Pooled WebView lifecycle cleanup and non-blocking download/upload I/O streaming across images, ZIP files, and documents without UI-thread hangs.
   - Normalized plain-text clipboard copy sanitization and immediate WebView + Android AudioManager stop/suspend synchronization from the notification and floating media controls.
3. **28 Engine-Level Privacy Shields (`AdBlockEngine.kt`, `desktop/main.cjs`, `src/engine/adblocker.ts`):**
   - Domain-level heuristic tracking memory, per-site third-party script control, extended dynamic tracking parameter stripping (`mc_eid`, `msclkid`, `_hsenc`, `utm_*`), multi-hop redirect unwrapping, bounce-cookie eviction, Chameleon fingerprint hardening, lossless binary JPEG/PNG EXIF stripping, and 1-Click Live Privacy Self-Test.
