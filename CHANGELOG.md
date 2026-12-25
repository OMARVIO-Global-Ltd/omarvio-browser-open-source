# OMARVIO BROWSER — Public Open-Source Changelog (`v2.0.54`)

All public client platforms (**Web Preview Hub**, **Windows & Linux Desktop**, and **Android Kotlin**) stay synchronized under [`omarvio.binding.json`](./omarvio.binding.json) (`version: 2.0.54`, `versionCode: 54`).

---

## `v2.0.54` (`versionCode: 54`) — 38-Layer Privacy Shields, Compatibility & Cross-Platform Parity

1. **Explicit Web/PWA Transparency Disclosure (`PRIVACY.md`, `TERMS.md`, `GUIDE.md`, `README.md`):**
   - Clearly documents that due to host browser sandbox limitations, the **Web/PWA** version cannot perform network-level ad/tracker blocking, fingerprinting protection, redirect/bounce tracking blocking, script-level blocking, third-party storage isolation, mixed-content blocking, or live tracking detection. These protections run natively on **Android, Windows, and Linux**.
2. **Android Native Stability, Cloud-Backup Lock & Media Hardening (`AndroidManifest.xml`, `MainActivity.kt`, `OmarVioWebViewClient.kt`, `AdBlockEngine.kt`):**
   - Disabled Android cloud Auto-Backup (`android:allowBackup="false"` + backup/extraction exclude rules) so browsing/vault preferences remain 100% on-device.
   - YouTube pre-player ad-slot stripping, safe auto-mute skip helper, browser chrome/system bar recovery, async popup WebView cleanup, and smooth multi-tab switching without pausing sibling WebViews.
3. **Desktop Windows & Linux Parity (`desktop/main.cjs`, `desktop/shell.html`):**
   - Persists all L29–L38 advanced shield flags and active persona across restarts; enforces storage partitioning, favicon supercookie guard, clipboard read-guard, anti-AI replay/TDM opt-out, strict blind mode timer coarsening, permission firewall in both request & check handlers, and download/media guards across incognito and sandboxed tabs.
4. **38-Layer On-Device Privacy Shields (`AdBlockEngine.kt`, `AdvancedPrivacyShields.kt`, `desktop/main.cjs`, `src/engine/advancedShields.ts`):**
   - Core L1–L28 (8 filter lists, uBO rule parser, CNAME, bounce eviction, Chameleon fingerprint hardening, lossless binary EXIF stripping) + Advanced L29–L38 (personas, supercookie guard, Desktop ETag eviction, double-extension download guard, clipboard guard, permission firewall, Android TLS cert-change warning, anti-AI replay/TDM, strict blind mode, and Vault hybrid protection).
