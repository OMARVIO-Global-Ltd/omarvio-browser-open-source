# User Guide & Global Benefits — OMARVIO BROWSER

**Unified Release Lock:** `v2.0.46` (`versionCode: 46`)  
**Worldwide Edition · Android APK, Windows PC, Linux Desktop, and 100% Zero-Server Web Hub**  
Online Version: [https://omarvio-browser.pages.dev/guide.html](https://omarvio-browser.pages.dev/guide.html)

---

> **Zero-Server Hosting Note:** The Web/PWA version lives statically on **Cloudflare Pages only**. We have **zero central server, zero database, and zero admin panel** — no user data ever goes to Cloudflare or to us. For **100% engine-level privacy shields**, use the native **Android APK** or **Windows/Linux** app.


## 1. Getting Started by Platform (Honest Platform Guide)

### Android APK (`com.omarvio.browser` — Full 28 Native Shields)
- Download `omarvio-browser.apk` from the [Official Release Page](https://github.com/omarvio-live/omarvio.browser.apk/releases/latest).
- Tap **Open** to install. Future updates check GitHub Releases directly and download cleanly inside the Android installer.
- Runs native **Pooled Chromium WebView** with direct zero-proxy site loading, **28 Local Shields** (8 filter lists including AdGuard & Regional, `WebViewCompat.addDocumentStartJavaScript`, DoH CNAME checks, bounce-tracking cookie eviction, anti-adblock `##+js` defuser, lossless binary EXIF stripper, WebRTC/Chameleon), **Biometric/PIN Privacy Vault**, **Background Audio**, **`.mht` Offline Page Saver**, and **Live 1-Click Privacy Self-Test**.

### Windows & Linux Desktop (`OMARVIO BROWSER Desktop` — Full 28 Native Shields)
- **Windows:** Download either the NSIS Setup Installer (`.exe`) or Portable Edition (`.exe`).
- **Linux:** Run the universal `.AppImage` (`chmod +x` then double-click) or install the `.deb` package on Ubuntu/Debian (`sudo apt install ./OMARVIO-BROWSER-*.deb`).
- Runs native **Chromium `WebContentsView`** directly from your PC with `session.webRequest` 8-list ad/tracker blocking, all-frame `document-start` preload, WebRTC non-proxied UDP disable, Node CNAME checks, lossless binary EXIF upload stripping, bounce-tracking eviction, DoH configuration, Download Hub, and built-in **1-Click Live Privacy Self-Test**.

### Web PWA (`omarvio-browser.pages.dev` — 100% Zero-Server Preview, Tools & Download Hub)
- Open directly in Chrome, Edge, Safari, or Firefox, or click **Install App / Add to Home Screen** to preview the interface and use built-in client tools (Vault, Offline `IndexedDB` Downloads, Document PDF Signer, Camera Lens OCR/QR, Link Clinic URL analyzer, Lossless Binary EXIF Cleaner, and local **1-Click Privacy Self-Test**) with zero server/proxy backend.
- **Explicit Web/PWA Privacy Shield Disclosure:**
  > “Due to browser sandbox limitations, the Web/PWA version cannot perform network-level privacy protections such as ad/tracker blocking, fingerprinting protection, or redirect tracking prevention. These shields are fully functional only on Android, Windows, and Linux versions.”
  Specifically, the Web/PWA version **cannot** perform **network-level ad/tracker blocking**, **fingerprinting protection**, **redirect/bounce tracking blocking**, **script-level blocking**, **third-party storage isolation**, **mixed-content blocking**, or **live tracking detection**, because the host browser does not allow a PWA to intercept or modify outgoing network requests.

---

## 2. Smart Search & 28-Layer Privacy Shield Controls (Android, Windows & Linux)

- **Multi-Source Search:** Search cleanly with **OMARVIO Smart** (100% client-side CORS + direct engine routing) or switch anytime between Google, DuckDuckGo, Brave, Bing, YouTube, Wikipedia, GitHub, and Stack Overflow.
- **Direct Native Loading (Android / Windows / Linux Only):** Android and Desktop engines connect directly to websites with engine-level 28-layer shield filtering (`shouldInterceptRequest` / `webRequest` + `document-start`, script blocking, storage isolation, mixed-content blocking, and live tracking detection).
- **8 Filter Lists & Anti-Adblock Defuser:** Toggle EasyList, EasyPrivacy, Privacy Badger, Peter Lowe, Malware/Phishing, Annoyances, AdGuard, and Regional filters, plus `##+js` anti-adblock neutralization and `utm_*`/`fbclid`/`gclid`/`mc_eid`/`msclkid` URL cleaning.
- **Lossless EXIF Stripper & Live 1-Click Self-Test:** Strip GPS/EXIF metadata losslessly before upload and tap **Run Self-Test** inside Settings anytime to verify local rule matching and device protections.

---

## 3. World AI Hub & Local On-Device AI

Tap **AI** from the Omnibox, Floating Action Menu, or Top Bar:
1. **Direct Keyless AI & On-Device Gemini Nano:** Uses built-in browser `LanguageModel` / `window.ai` or direct keyless endpoints (zero OMARVIO server relay).
2. **Local Ollama (`127.0.0.1:11434`):** Connect your own local LLM (`llama3.2`, `qwen2.5`, `gemma2`, `deepseek-r1`, etc.) on Windows/Linux/macOS for 100% offline private AI chat.
3. **On-Device Page Extract + Wikipedia & 12 World AI Platforms:** Summarize active pages locally or launch **ChatGPT**, **Google Gemini**, **Duck.ai**, **Claude**, **DeepSeek**, **Grok**, **Perplexity**, **Microsoft Copilot**, **Meta AI**, **Mistral Le Chat**, **Qwen Chat**, and **HuggingChat** directly.

---

## 4. Navigation, Built-In Productivity Tools & Instant Panic Wipe

- **Per-Site Isolation & Link Clinic:** Control JavaScript, Popups, Trackers, 3rd-Party Cookies, and Fingerprint Resist independently per website, and inspect links before opening via **Link Clinic**.
- **Native Find in Page & Live Page Translator:** Search inside any active page with match counts (`active/total`) and translate entire pages across 20+ global languages.
- **Slow-Net Lite, GPU Acceleration & Night Shield:** Save real data by skipping heavy third-party images/videos on slow networks, tune GPU hardware compositing, and enable **Night Shield** or **OLED Dark Mode**.
- **Persistent Offline Downloads, Document Viewer & Camera Lens:** Save downloads offline in Web **IndexedDB** (`omarvio_downloads_db`), Desktop Download Hub, or Android `.mht`; edit/sign PDFs in **Document Viewer**; and scan QR codes or OCR text via **Camera Lens**.
- **Split-View, Floating Media, Auto-Scroll & Ghost Profile:** Browse side by side, control audio speed, use **Auto-Scroll**, generate alias profiles via **Ghost Profile**, and inspect genuine RAM/CPU/Battery telemetry.
- **Unified Back/Forward History, Clean QR Share & 1-Tap Panic Wipe:** Navigate cleanly across history, share sanitized tracking-free URLs via **QR Code / Native Share**, sleep background tabs, or wipe active tabs and memory in one tap.

---

## বাংলা সংক্ষিপ্ত নির্দেশিকা (স্বচ্ছ ব্যবহার গাইড — `v2.0.42`)

- **১০০% Zero-Server ওয়েব ও নেটিভ অ্যাপ:** ওয়েবসাইটটি সম্পূর্ণ স্ট্যাটিক ক্লায়েন্ট-সাইড প্রিভিউ, টুলস ও ডাউনলোড পোর্টাল (কোনো কেন্দ্রীয় সার্ভার, প্রক্সি বা KV নেই)। আর শতভাগ **২৮টি অন-ডিভাইস অ্যাড-ব্লক, `document-start` শিল্ড, DoH/CNAME ও লসলেস EXIF ক্লিনিং** পেতে অফিশিয়াল **Android APK** অথবা **Windows/Linux ডেস্কটপ অ্যাপ** ব্যবহার করুন।
- **১-ক্লিক লাইভ সেলফ-টেস্ট:** সেটিংসের প্রাইভেসি প্যানেল থেকেই ১ ক্লিকে পরীক্ষা করে দেখতে পারবেন WebRTC, Canvas, Audio, EXIF ও ফিল্টার লিস্ট সচল আছে কি না।
- **দৈনন্দিন সব টুল একসাথে:** Reader Mode + Voice Listen, ২০+ ভাষায় Live Page Translator, Slow-Net ডেটা সেভার, Find in Page, Document PDF Signer, Camera Lens OCR/QR, Split-View, Auto-Scroll, Night Shield ও Quick Scratchpad সবই তৈরি আছে।
- **বিশ্বের সব AI ও ডাইরেক্ট আপডেট:** **Ollama / Chrome Built-in AI** সহ ১২টি জনপ্রিয় AI এবং সরাসরি GitHub Releases থেকে আপডেট যাচাই ও ইনস্টলের সুবিধা রয়েছে।
