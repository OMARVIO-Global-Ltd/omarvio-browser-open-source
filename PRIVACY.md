# Global User Data Protection & Privacy Policy — OMARVIO BROWSER

**Unified Architecture Lock: `v2.0.46` (`versionCode: 46`)**  
**Effective Worldwide · Applies to Android APK, Windows PC, Linux Desktop, Web Preview Hub, and Open-Audit Mirror**  
Online Version: [https://omarvio-browser.pages.dev/privacy.html](https://omarvio-browser.pages.dev/privacy.html)

---

> **Zero-Server Hosting Note:** The Web/PWA version lives statically on **Cloudflare Pages only**. We have **zero central server, zero database, and zero admin panel** — no user data ever goes to Cloudflare or to us. For **100% engine-level privacy shields**, use the native **Android APK** or **Windows/Linux** app.


## 0. Platform Privacy Scope & Sandbox Limitations (`v2.0.42`)

```
┌────────────────────────────────────────────────────────────────────────────┐
│ 1. NATIVE APPS: Android APK & Windows/Linux Desktop (100% Direct Loading)  │
│  ├─► Connects directly to websites — ZERO proxy routing & ZERO OMARVIO API │
│  ├─► 28 Native Privacy Shields at document-start across all subframes      │
│  ├─► Lossless binary EXIF stripper + bounce-tracking cookie eviction       │
│  └─► Encrypted AES-GCM-256 Vault / Android Keystore / Biometric PIN        │
└────────────────────────────────────────────────────────────────────────────┘

┌────────────────────────────────────────────────────────────────────────────┐
│ 2. WEB PREVIEW & TOOLS HUB (omarvio-browser.pages.dev — 100% Zero-Server)  │
│  ├─► Pure static PWA running inside your existing browser (Chrome/Safari)  │
│  ├─► Local Tools: Link Clinic, Lossless EXIF Cleaner, AES Vault, Self-Test │
│  ├─► ZERO Cloudflare functions, ZERO KV/D1 databases, ZERO proxy/admin API │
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
> * **Native Engine Enforcement:** All 28 engine-level shields operate natively only inside the **Android APK** (`WebView` + `shouldInterceptRequest` + `WebViewCompat.addDocumentStartJavaScript`), **Windows Desktop**, and **Linux Desktop** (`Electron` `WebContentsView` + `session.webRequest` + `preload`) apps.

---

## 1. Zero User Profiling, Zero Surveillance & Zero Central Databases
- **OMARVIO GLOBAL LTD.** operates **zero user databases**, **zero analytics servers**, and **does not** collect, log, profile, rent, or sell your search queries, visited websites, bookmarks, downloads, passwords, IP address, or location coordinates.
- Zero third-party analytics or ad-tech SDKs (no Google Analytics, Firebase Analytics, Meta Pixel, behavioral ad networks, or crash beacons) exist anywhere in our Web PWA, Windows/Linux Desktop app, or Android APK.

---

## 2. 100% On-Device Storage, Encrypted Vault & Zero-Residue Reset
- **Strict Local Storage:** All open tabs, browsing history, quick scratchpad notes, saved bookmarks, downloads, and per-origin site permissions reside exclusively inside your own device memory.
- **Encrypted Vault:** Your **Privacy Vault** uses local `AES-GCM-256` Web Crypto encryption on Desktop/Web and hardware-backed Android Keystore / Biometric PIN protection on Android.
- **Zero-Residue Tracker Reset:** Every per-tab and global blocked-tracker counter resets cleanly to `0` the instant you close tabs, return Home, trigger **Clear Browsing Data**, tap **Panic Wipe**, or press **Reset** in Tracker Radar or Privacy Settings.
- **Incognito Tabs:** Private tabs isolate session storage and leave zero persistent navigation history once closed.

---

## 3. Verified 28 Privacy & Security Shields (`v2.0.42` — Native Android, Windows & Linux Only)

> **Important Scope Clarification:** Network-level ad/tracker blocking, fingerprinting protection, redirect/bounce tracking blocking, script-level blocking, third-party storage isolation, mixed-content enforcement, and live tracking detection below execute **only on Android, Windows, and Linux native versions**. The **Web/PWA version** (`omarvio-browser.pages.dev`) cannot enforce these protections inside your host browser sandbox and operates strictly as a zero-server preview, local URL/EXIF utility, rule-evaluator self-test, and download hub.

1. **Full EasyList + uBO Network Engine** — Parses `$script`, `$third-party`, `$image`, `$subdocument`, `@@||`, and `##` rules locally on Android & Desktop (and as a URL/rule evaluator inside Web Link Clinic).
2. **EasyPrivacy Tracker Shield** — Blocks analytics scripts and tracking beacons natively on Android & Desktop.
3. **AdGuard & Regional Multi-Language Filters** — Adds AdGuard Social/Telemetry and Regional (Bangladesh/South-Asia/EU/Arab) filter lists across Web, Desktop, and Android.
4. **Peter Lowe Host Guard & Privacy Badger Heuristics** — Fast 0ms local host-level blocking across all 8 active lists (`public/filter-lists.json`).
5. **Cosmetic CSS & Element Zapper (`##`)** — Removes blank ad slots and sponsored containers without altering page functionality.
6. **Annoyances & Focus Mode Suppressor** — Declines cookie banners and hides Shorts/Reels/login overlays cleanly without breaking sign-in dialogs.
7. **Anti-Adblock Scriptlet Neutralizer (`##+js`)** — Defuses `fuckAdBlock`, `blockAdBlock`, `sniffAdBlock`, `canRunAds`, `isAdBlockActive`, and `adBlockDetected`.
8. **Malware, Cryptominer & Crypto-Drainer Blocker** — Stops known malicious/cryptomining domains at the network layer and Link Clinic.
9. **Semantic Brand & Homograph (`xn--`) Anti-Phishing Guard** — Detects lookalike phishing URLs while keeping legitimate PayPal, Google, Microsoft, GitHub, and Bangladesh banking sites untouched.
10. **CNAME Cloaking Defense** — Resolves CNAME records directly via DoH on Android and Node `dns.resolveCname` on Desktop to expose disguised first-party trackers.
11. **Native Encrypted Private DNS (DoH)** — Uses Cloudflare, Quad9, AdGuard, or Custom DoH natively on Android & Electron Desktop (`app.configureHostResolver`).
12. **HTTPS-Only Strict Upgrade** — Upgrades plain HTTP links to encrypted HTTPS automatically.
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
28. **Hardware Keystore Lock + Built-in Live 1-Click Privacy Self-Test** — Lets every user verify WebRTC, Canvas/Audio masking, Lossless Binary EXIF stripping, URL/LAN defenses, and filter rules live inside Settings.

---

## 4. Per-Site Controls, Selective HTTPS Permissions & Zero-Server Operations
- **Per-Site Isolation (`Allow JavaScript`, `Block Popups`, `Block Trackers`, `3rd-Party Cookies`, `Fingerprint Resist`):** Settings apply strictly per host on your device.
- **Explicit Per-Origin Consent Only:** Location, Camera, and Microphone remain blocked on insecure pages and prompt per origin only over **HTTPS**.
- **100% Static Web & Zero Backend Telemetry (`v2.0.42`):** Community filter lists (`public/filter-lists.json`), release manifests (`public/apk-release.json` / `desktop-release.json` / GitHub Releases API), and FX conversions fetch directly client-side. Usage diagnostics stay strictly on-device (`localStorage` / Android `SharedPreferences`), and optional user feedback submits via GitHub Issues or `mailto:omarvio@cc.cc`.

---

## 5. Worldwide User Rights (GDPR, CCPA & International Standards)
- **Verify Live Anytime:** Run the **Live 1-Click Privacy Self-Test** and inspect Tracker Radar reports directly inside Settings.
- **Zero-Residue Erasure:** Use **Clear Browsing Data**, **Panic Wipe**, or **Reset** anytime.
- **Open Audit:** Inspect 100% zero-stub client & search UI, all 28 shields, lossless binary EXIF stripper, Android shell, Desktop shell, [`NOTICE`](./NOTICE) openly at `OMARVIO-Global-Ltd/omarvio-browser-open-source`.

---

## বাংলা সংক্ষিপ্ত সারসংক্ষেপ (`v2.0.42` — ১০০% Zero-Server ও ২৮টি শিল্ড)

- **১০০% Zero-Server ওয়েব ও নেটিভ অ্যাপ:** `v2.0.42`-এ কোনো কেন্দ্রীয় সার্ভার, প্রক্সি বা কেন্দ্রীয় ডেটাবেস নেই। Android APK ও Windows/Linux ডেস্কটপ অ্যাপ সরাসরি ওয়েবসাইটে সংযোগ দেয় এবং Web/PWA ভার্সন স্ট্যাটিক ক্লায়েন্ট-সাইড প্রিভিউ, টুলস ও ডাউনলোড পোর্টাল হিসেবে চলে।
- **Web/PWA স্যান্ডবক্স সীমাবদ্ধতার স্বচ্ছ ঘোষণা:** আপনার ফোনের বা পিসির প্রচলিত ব্রাউজারের ভেতর চলার কারণে Web/PWA ভার্সনে নেটওয়ার্ক-লেভেল অ্যাড/ট্র্যাকার ব্লকিং, ফিঙ্গারপ্রিন্টিং সুরক্ষা, রিডাইরেক্ট/বাউন্স ট্র্যাকিং ব্লকিং, স্ক্রিপ্ট ব্লকিং, থার্ড-পার্টি স্টোরেজ আইসোলেশন, মিক্সড-কনটেন্ট ব্লকিং এবং লাইভ ট্র্যাকিং ডিটেকশন কাজ করে না। এই প্রাইভেসি শিল্ডগুলো সম্পূর্ণভাবে কার্যকর কেবল **Android, Windows এবং Linux** নেটিভ অ্যাপে।
- **২৮টি অন-ডিভাইস প্রাইভেসি শিল্ড (Android/Desktop):** ৮টি ফিল্টার তালিকা (AdGuard ও Regional সহ), `document-start` সাবফ্রেম ইনজেকশন, অ্যান্টি-অ্যাডব্লক ডিফিউজার (`##+js`), বাউন্স-ট্র্যাকিং কুকি অপসারণ এবং পিক্সেল ক্ষতিহীন লসলেস বাইনারি EXIF/GPS রিমুভার নেটিভ অ্যাপে ডিভাইসেই কাজ করে।
- **১-ক্লিক লাইভ সেলফ-টেস্ট:** সেটিংসের ভেতর থেকেই ১ ক্লিকে পরীক্ষা করে দেখতে পারবেন প্রাইভেসি শিল্ড ও লোকাল টুলস সঠিকভাবে কাজ করছে কি না।

**Official Contact:** `omarvio@cc.cc` · Telegram: [https://t.me/omarvio_app](https://t.me/omarvio_app) · GitHub: [https://github.com/omarvio-official](https://github.com/omarvio-official)
