# Global User Data Protection & Privacy Policy — OMARVIO BROWSER

**Unified Architecture Lock: `v2.0.54` (`versionCode: 54`)**  
**Effective Worldwide · Applies to Android APK, Windows PC, Linux Desktop, Web Preview Hub, and Open-Audit Mirror**  
Online Version: [https://omarvio-browser.pages.dev/privacy.html](https://omarvio-browser.pages.dev/privacy.html)

---

> **Zero-Server Hosting Note:** The Web/PWA version runs strictly as static client assets. We operate **zero central user server, zero database, and zero admin panel** — no browsing history or personal data ever leaves your device. For **100% engine-level privacy shields**, use the native **Android APK** or **Windows/Linux** app.


## 0. Platform Privacy Scope & Sandbox Limitations (`v2.0.54`)

```
┌────────────────────────────────────────────────────────────────────────────┐
│ 1. NATIVE APPS: Android APK & Windows/Linux Desktop (100% Direct Loading)  │
│  ├─► Connects directly to websites — ZERO proxy routing & ZERO OMARVIO API │
│  ├─► 38-Layer Privacy Shields (Core L1–L28 + Advanced L29–L38)             │
│  ├─► Lossless binary EXIF stripper + bounce-tracking cookie eviction       │
│  └─► Web/Desktop: ML-KEM-768 + AES-GCM-256 | Android: Keystore AES-256-GCM │
└────────────────────────────────────────────────────────────────────────────┘

┌────────────────────────────────────────────────────────────────────────────┐
│ 2. WEB PREVIEW & TOOLS HUB (omarvio-browser.pages.dev — 100% Zero-Server)  │
│  ├─► Pure static PWA running inside your existing browser (Chrome/Safari)  │
│  ├─► Local Tools: Link Clinic, Lossless EXIF Cleaner, AES Vault, Self-Test │
│  ├─► ZERO serverless functions, ZERO KV/D1 databases, ZERO proxy/admin API │
│  └─► SANDBOX LIMIT: Cannot enforce network/script/fingerprint/storage shields│
└────────────────────────────────────────────────────────────────────────────┘
```

> **Explicit Disclosure — Privacy Shield Limitations on Web/PWA Version:**  
> “Due to browser sandbox limitations, the Web/PWA version cannot perform network-level privacy protections such as ad/tracker blocking, fingerprinting protection, or redirect tracking prevention. These shields are fully functional only on Android, Windows, and Linux versions.”
>
> Because the **Web/PWA version** runs inside the user's existing host browser, the host browser does not allow interception or modification of outgoing network requests or cross-origin execution. Therefore, the Web/PWA version **cannot perform any of the following**:
> - **Network-level ad/tracker blocking**
> - **Fingerprinting protection**
> - **Redirect/bounce tracking blocking**
> - **Script-level blocking**
> - **Third-party storage isolation**
> - **Mixed-content blocking** (controlled solely by the host browser)
> - **Live tracking detection** (cannot observe real-time requests across external sites inside a PWA)
>
> * **Native Engine Enforcement:** All **38-Layer Privacy Shields** operate natively only inside the **Android APK** (`WebView` + `shouldInterceptRequest` + `WebViewCompat.addDocumentStartJavaScript`), **Windows Desktop**, and **Linux Desktop** (`Electron` `WebContentsView` + `session.webRequest` + `preload`) apps.

---

## 1. Zero User Profiling, Zero Surveillance & Zero Central Databases
- **OMARVIO GLOBAL LTD.** operates **zero user databases**, **zero analytics servers**, and **does not** collect, log, profile, rent, or sell your search queries, visited websites, bookmarks, downloads, passwords, IP address, or location coordinates.
- Zero third-party analytics or ad-tech SDKs (no Google Analytics, Firebase Analytics, Meta Pixel, behavioral ad networks, or crash beacons) exist anywhere in our Web PWA, Windows/Linux Desktop app, or Android APK.
- **On-Device ML Kit Disclosure (Android Camera Lens):** The Android APK includes `com.google.mlkit:barcode-scanning` and `com.google.mlkit:text-recognition` purely for **local on-device** QR/barcode and OCR scanning inside Camera Lens, with zero ad-tech or browsing telemetry.

---

## 2. 100% On-Device Storage, Encrypted Vault & Zero-Residue Reset
- **Strict Local Storage (Zero Cloud Backup):** All open tabs, browsing history, quick scratchpad notes, saved bookmarks, unified downloads (`Downloads/OMARVIO/` for audio, video, PDF/docs, images, `.mht`, and APKs), and per-origin site permissions reside exclusively inside your own device memory. On Android, cloud Auto-Backup is explicitly disabled (`android:allowBackup="false"` with all domains excluded in `backup_rules.xml` and `data_extraction_rules.xml`).
- **Encrypted Vault:** Your **Privacy Vault** uses **FIPS 203 ML-KEM-768 + AES-GCM-256** (`@noble/post-quantum`) inside the **Web/Desktop JS Vault** (secret key wrapped by a non-extractable IndexedDB AES-GCM-256 key; Vault PIN protected with per-user random salted PBKDF2-100K; strict fail-closed decryption with zero plaintext fallback), and hardware-backed **Android Keystore AES-256-GCM + Hybrid Envelope** (`PqcHybridShield.kt`) with Biometric/PIN protection on Android.
- **Zero-Residue Tracker Reset:** Every per-tab and global blocked-tracker counter resets cleanly to `0` the instant you close tabs, return Home, trigger **Clear Browsing Data**, tap **Panic Wipe**, or press **Reset** in Tracker Radar or Privacy Settings.
- **Incognito Tabs:** Private tabs isolate session storage and leave zero persistent navigation history once closed.

---

## 3. Verified 38-Layer Privacy & Security Shields (`v2.0.54` — Native Android, Windows & Linux Only)

> **Important Scope Clarification:** Network-level ad/tracker blocking, fingerprinting protection, redirect/bounce tracking blocking, script-level blocking, third-party storage isolation, mixed-content enforcement, and live tracking detection below execute **only on Android, Windows, and Linux native versions**. The **Web/PWA version** (`omarvio-browser.pages.dev`) cannot enforce these protections inside your host browser sandbox and operates strictly as a zero-server preview, local URL/EXIF utility, rule-evaluator self-test, and download hub.

1. **Full EasyList + uBO Network Engine** — Parses `$script`, `$third-party`, `$image`, `$subdocument`, `@@||`, and `##` rules locally on Android & Desktop (and as a URL/rule evaluator inside Web Link Clinic).
2. **EasyPrivacy Tracker Shield** — Blocks analytics scripts and tracking beacons natively on Android & Desktop.
3. **AdGuard & Regional Multi-Language Filters** — Adds AdGuard Social/Telemetry and Regional (Bangladesh/South-Asia/EU/Arab) filter lists across Web, Desktop, and Android.
4. **Peter Lowe Host Guard & Cross-Site Tracker/Param Shield** — Fast 0ms local host-level blocking across all 8 active lists (`public/filter-lists.json`) using static cross-site tracker lists, CNAME lookup, and tracking-parameter stripping.
5. **Cosmetic CSS & Element Zapper (`##`)** — Removes blank ad slots and sponsored containers without altering page functionality.
6. **Annoyances & Focus Mode Suppressor** — Declines cookie banners and hides Shorts/Reels/login overlays cleanly without breaking sign-in dialogs.
7. **Anti-Adblock Scriptlet Neutralizer (`##+js`)** — Defuses `fuckAdBlock`, `blockAdBlock`, `sniffAdBlock`, `canRunAds`, `isAdBlockActive`, and `adBlockDetected`.
8. **Malware, Cryptominer & Crypto-Drainer Blocker** — Stops known malicious/cryptomining domains at the network layer and Link Clinic.
9. **Semantic Brand & Homograph (`xn--`) Anti-Phishing Guard** — Detects lookalike phishing URLs while keeping legitimate PayPal, Google, Microsoft, GitHub, and Bangladesh banking sites untouched.
10. **CNAME Cloaking Defense** — Resolves CNAME records directly via DoH on Android and Node `dns.resolveCname` on Desktop to expose disguised first-party trackers.
11. **Native Encrypted Private DNS (DoH)** — Uses Cloudflare, Quad9, AdGuard, or Custom DoH natively on Android & Electron Desktop (`app.configureHostResolver`).
12. **HTTPS-Only Upgrade & Mixed-Content Guard** — Upgrades plain HTTP links to encrypted HTTPS automatically. On Android, passive HTTP images/media use `MIXED_CONTENT_COMPATIBILITY_MODE` for universal site compatibility while **active** insecure HTTP subresources (`script`, `iframe`, `worker`, `object`, `embed`, `style`) stay blocked unless HTTPS-Only is OFF or Per-Site Compatibility Mode is enabled.
13. **Document-Start Subframe Injection** — Registers protections before page scripts execute via `WebViewCompat.addDocumentStartJavaScript` (Android) and all-frames `preload` (Desktop).
14. **Canvas & `OffscreenCanvas` Per-Site Farbling** — Perturbs canvas readouts cleanly on Android & Desktop while preserving Maps/YouTube rendering.
15. **WebGL Vendor/Renderer & Shader Noise Spoofing** — Masks GPU fingerprint strings safely with OAuth/Maps compatibility.
16. **AudioContext + `AnalyserNode` Farbling** — Normalizes audio fingerprint vectors cleanly.
17. **Ultrasonic Cross-Device Blocker (`>= 17.5 kHz`)** — Attenuates ultrasonic audio tracking beacons across WebAudio nodes.
18. **Font & `DOMRect` / `ClientRects` Micro-Jitter** — Adds subtle sub-pixel jitter to font/bounding-box measurement probes.
19. **Behavioral Biometrics Anti-Profiler & 3P `sendBeacon` Limiter** — Dampens third-party tracking beacons and motion/input profiling without breaking forms.
20. **Sensor & Battery API Spoofing** — Wraps `navigator.getBattery()`, Gyro, Accelerometer, and AmbientLight constructors.
21. **Hardware Concurrency, `deviceMemory` & Screen Metrics Normalizer** — Prevents device-spec fingerprinting via normalized system metrics.
22. **WebRTC Strict UDP / Local IP Leak Kill** — Enforces `--force-webrtc-ip-handling-policy=disable_non_proxied_udp` on Desktop and early `RTCPeerConnection` ICE filtering.
23. **Lossless Binary Upload EXIF/GPS/XMP/PNG Stripper** — Strips JPEG APP1–APP13 and PNG `eXIf`/`tEXt`/`iTXt`/`zTXt` chunks at the byte level without re-encoding image pixels (`src/engine/exifStripper.ts`, Desktop `preload.cjs`, Android `AdBlockEngine.kt`), hooking `<input type="file">`, `FileReader`, and `FormData`.
24. **URL & Clipboard Tracking Token Cleaner** — Strips `utm_*`, `fbclid`, `gclid`, `mc_cid`, `igshid`, and messenger tracking wrappers across all platforms.
25. **Local Network Port-Scan Shield** — Blocks untrusted public pages from probing `localhost`, `127.0.0.1`, `192.168.x.x`, or `10.x.x.x` LAN endpoints.
26. **Third-Party Cookie & Bounce-Tracking Auto-Eviction** — Enforces per-site cookie policies and auto-evicts bounce-tracker cookies (`evictBounceTrackerCookiesIfNeeded` + Desktop session eviction).
27. **SSO-Safe Referrer Trimmer, `DNT: 1`, `Sec-GPC: 1` & Prompt/XSS Sanitizer** — Sends privacy signals, trims cross-origin referrers without breaking Google/Microsoft/PayPal SSO, and strips `1×1` pixels & prompt injections.
28. **Built-In Live 13-Probe Privacy Self-Test** — Lets every user verify WebRTC, Canvas/Audio masking, Lossless Binary EXIF stripping, URL/LAN defenses, download guard, AI-replay opt-out, and Vault protection live inside Settings.
29. **Persona Storage Partitioning** — Separates Default, Work, Research & Ephemeral browsing sessions (isolated Chromium partitions on Desktop; cookie/storage flush on Android).
30. **Favicon & Supercookie Guard** — Strips tracking query strings from favicon `<link>` tags at document start.
31. **Third-Party ETag Cache Eviction (Desktop Electron)** — Strips `ETag` and `If-None-Match` headers on cross-site subresources inside Desktop `session.webRequest` (not exposed by Android WebView API).
32. **Double-Extension Download Guard** — Cancels disguised executable downloads (e.g. `.pdf.exe`, `.jpg.apk`) across Android & Desktop tabs (including Incognito & Sandbox).
33. **Clipboard Read-Guard & Auto-Clear** — Blocks silent `navigator.clipboard.readText()` calls outside a 2.5-second user paste gesture.
34. **Silent Permission Firewall** — Blocks background `clipboard-read`, notification spam, and insecure HTTP hardware permission requests in both request and check handlers.
35. **TLS Certificate-Change Warning (Android WebView)** — Tracks leaf certificate hashes per host on Android WebView and alerts on unexpected cert changes; Desktop relies on Chromium native TLS validation.
36. **Anti-AI Session-Replay & TDM Reservation** — Blocks 16 known session-replay analytics domains, stubs replay globals, and sets `<meta name="tdm-reservation" content="1">`.
37. **Strict Blind Mode & Timer Quantizer (Optional)** — Coarsens high-resolution `performance.now()` timing and suppresses `DeviceMotionEvent`/`DeviceOrientationEvent` when enabled.
38. **Post-Quantum Hybrid Vault Envelope** — **Web/Desktop JS Vault** uses FIPS 203 **ML-KEM-768 + AES-GCM-256** (`@noble/post-quantum`); **Android Vault** uses **Hardware Keystore AES-256-GCM + Hybrid Envelope** (`PqcHybridShield.kt`).

---

## 4. Per-Site Controls, Selective HTTPS Permissions & Zero-Server Operations
- **Per-Site Isolation (`Allow JavaScript`, `Block Popups`, `Block Trackers`, `3rd-Party Cookies`, `Fingerprint Resist`, `Compatibility Mode`):** Settings apply strictly per host on your device.
- **Explicit Per-Origin Consent Only:** Location, Camera, and Microphone remain blocked on insecure pages and prompt per origin only over **HTTPS**.
- **100% Static Web & Zero Backend Telemetry (`v2.0.54`):** Community filter lists (`public/filter-lists.json`), release manifests (`public/apk-release.json` / `desktop-release.json` / GitHub Releases API), and FX conversions fetch directly client-side. Usage diagnostics stay strictly on-device (`localStorage` / Android `SharedPreferences`), temporary HTTP override allowances (`Continue to HTTP Once`) stay strictly in memory for the current session only on Web and Android, and optional user feedback submits via GitHub Issues or `mailto:omarvio@cc.cc`.
- **On-Demand Translation Disclosure (Desktop):** Only when you explicitly trigger **Translate Page** on Desktop, visible text snippets are sent directly to `translate.googleapis.com` to render your chosen language; no page text is transmitted otherwise.

---

## 5. Worldwide User Rights (GDPR, CCPA & International Standards)
- **Verify Live Anytime:** Run the **Live 13-Probe Privacy Self-Test** and inspect Tracker Radar reports directly inside Settings.
- **Zero-Residue Erasure:** Use **Clear Browsing Data**, **Panic Wipe**, or **Reset** anytime.
- **Open Audit:** Inspect 100% zero-stub client & search UI, all 38-Layer shields, lossless binary EXIF stripper, Android shell, Desktop shell, and [`NOTICE`](./NOTICE) openly at `OMARVIO-Global-Ltd/omarvio-browser-open-source`.

---

## বাংলা সংক্ষিপ্ত সারসংক্ষেপ (`v2.0.54` — ১০০% Zero-Server ও ৩৮-লেয়ার শিল্ড)

- **১০০% Zero-Server ওয়েব ও নেটিভ অ্যাপ:** কোনো কেন্দ্রীয় সার্ভার, প্রক্সি বা ডেটাবেস নেই। Android-এ Google ক্লাউড অটো-ব্যাকআপও বন্ধ (`allowBackup="false"`)। সব ডাউনলোড একটি একীভূত ফোল্ডারে (`Downloads/OMARVIO/`) সংরক্ষিত থাকে।
- **Web/PWA স্যান্ডবক্স সীমাবদ্ধতার স্বচ্ছ ঘোষণা:** আপনার ফোনের বা পিসির প্রচলিত ব্রাউজারের ভেতর চলার কারণে Web/PWA ভার্সনে নেটওয়ার্ক-লেভেল অ্যাড/ট্র্যাকার ব্লকিং, ফিঙ্গারপ্রিন্টিং সুরক্ষা, রিডাইরেক্ট/বাউন্স ট্র্যাকিং ব্লকিং, স্ক্রিপ্ট ব্লকিং, থার্ড-পার্টি স্টোরেজ আইসোলেশন, মিক্সড-কনটেন্ট ব্লকিং এবং লাইভ ট্র্যাকিং ডিটেকশন কাজ করে না। এগুলো কেবল **Android, Windows এবং Linux** নেটিভ অ্যাপে কার্যকর।
- **৩৮-লেয়ার অন-ডিভাইস প্রাইভেসি শিল্ড (Core L1–L28 + Advanced L29–L38):** ৮টি ফিল্টার তালিকা, YouTube অ্যাড-শিল্ড, `document-start` সাবফ্রেম ইনজেকশন, অ্যান্টি-অ্যাডব্লক ডিফিউজার, লসলেস EXIF রিমুভার, ডাবল-এক্সটেনশন ডাউনলোড গার্ড, ক্লিপবোর্ড গার্ড, অ্যান্টি-AI রিপ্লে/TDM এবং ভল্ট সুরক্ষা (Web/Desktop JS: ML-KEM-768 + AES-GCM-256; Android: Keystore AES-256-GCM)। ETag ইভিকশন (L31) Desktop-এ এবং TLS পরিবর্তন সতর্কতা (L35) Android-এ কার্যকর।
- **১৩-প্রোব লাইভ সেলফ-টেস্ট:** সেটিংসের ভেতর থেকেই ১ ক্লিকে পরীক্ষা করে দেখতে পারবেন প্রাইভেসি শিল্ড ও লোকাল টুলস সঠিকভাবে কাজ করছে কি না।

**Official Company Website:** [https://omarvio.pages.dev](https://omarvio.pages.dev) · **Browser Hub:** [https://omarvio-browser.pages.dev](https://omarvio-browser.pages.dev)  
**Official Contact:** `omarvio@cc.cc` · Telegram: [https://t.me/omarvio_app](https://t.me/omarvio_app) · GitHub: [https://github.com/omarvio-official](https://github.com/omarvio-official)
