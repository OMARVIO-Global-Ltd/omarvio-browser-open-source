package com.omarvio.browser

/**
 * Dedicated explanations for:
 * 1) Why each blocked tracker/ad/fingerprint/script was caught (Tracker Radar Tables).
 * 2) Both why to keep each Privacy Shield ON and when/why you may want to turn it OFF.
 * Supports clean pure-English, pure-Bangla, Hindi, and bilingual pairing with zero stray leaks.
 */
internal data class ShieldExplanation(
    val title: String,
    val whyOn: String,
    val whenOff: String,
    val recommendedOn: Boolean = true
)

internal object TrackerShieldReasons {
    fun explainTracker(category: String, detail: String = "", locale: ActiveAppLocale): String {
        val c = category.lowercase()
        val (en, bn, hi) = when {
            c.contains("malware") || c.contains("phish") -> Triple(
                "Blocked as a suspected phishing or malware resource.",
                "ক্ষতিকর ফিশিং বা ম্যালওয়্যার রিসোর্স সন্দেহে ব্লক করা হয়েছে।",
                "संदिग्ध फ़िशिंग या मैलवेयर संसाधन के रूप में ब्लॉक किया गया।"
            )
            c.contains("fingerprint") || c.contains("fp") -> Triple(
                "Stopped an attempt to identify your device/browser fingerprint.",
                "আপনার ডিভাইস বা ব্রাউজার ফিঙ্গারপ্রিন্ট শনাক্ত করার চেষ্টা থামানো হয়েছে।",
                "आपके डिवाइस या ब्राउज़र फ़िंगरप्रिंट की पहचान का प्रयास रोका गया।"
            )
            c.contains("heuristic") -> Triple(
                "Auto-blocked because this domain followed you across 3+ sites.",
                "একাধিক (৩+) সাইটে আপনাকে অনুসরণ করায় অটো-ব্লক করা হয়েছে।",
                "कई (3+) साइटों पर ट्रैक करने के कारण ऑटो-ब्लॉक किया गया।"
            )
            c.contains("bounce") -> Triple(
                "Evicted a redirect/bounce tracking cookie left in the URL chain.",
                "রিডাইরেক্ট বা বাউন্স ট্র্যাকিং কুকি তাৎক্ষণিক মুছে দেওয়া হয়েছে।",
                "रीडायरेक्ट/बाउंस ट्रैकिंग कुकी तुरंत हटा दी गई।"
            )
            c.contains("script") -> Triple(
                "Blocked a third-party tracking script from executing.",
                "থার্ড-পার্টি ট্র্যাকিং স্ক্রিপ্ট চালু হতে দেওয়া হয়নি।",
                "थर्ड-पार्टी ट्रैकिंग स्क्रिप्ट चलने से रोकी गई।"
            )
            c.contains("ad") -> Triple(
                "Blocked an advertising network request or ad-tracking beacon.",
                "বিজ্ঞাপন নেটওয়ার্ক ও অ্যাড-ট্র্যাকিং রিকোয়েস্ট ব্লক করা হয়েছে।",
                "विज्ञापन नेटवर्क और ऐड-ट्रैकिंग अनुरोध ब्लॉक किया गया।"
            )
            c.contains("tracker") || c.contains("analytics") || c.contains("social") -> Triple(
                "Blocked analytics or cross-site user behavior tracking.",
                "আপনার ব্রাউজিং নজরদারি ও অ্যানালিটিক্স ট্র্যাকার ব্লক করা হয়েছে।",
                "उपयोगकर्ता गतिविधि और एनालिटिक्स ट्रैकिंग ब्लॉक की गई।"
            )
            else -> Triple(
                detail.ifBlank { "Blocked by the on-device third-party privacy shield." },
                detail.ifBlank { "অন-ডিভাইস প্রাইভেসি শিল্ডের মাধ্যমে ব্লক করা হয়েছে।" },
                detail.ifBlank { "ऑन-डिवाइस प्राइवेसी शील्ड द्वारा ब्लॉक किया गया।" }
            )
        }
        return when (locale.code) {
            "bn" -> bn
            "hi" -> hi
            else -> en
        }
    }

    fun shield(id: String, locale: ActiveAppLocale): ShieldExplanation {
        val bn = locale.isBangla
        val bi = locale.bilingual
        fun pick(
            tEn: String,
            tBn: String,
            onEn: String,
            onBn: String,
            offEn: String,
            offBn: String,
            recOn: Boolean = true
        ): ShieldExplanation {
            val title = if (bn) (if (bi) "$tBn ($tEn)" else tBn) else tEn
            val why = if (bn) onBn else onEn
            val off = if (bn) offBn else offEn
            return ShieldExplanation(title, why, off, recommendedOn = recOn)
        }

        return when (id) {
            "adblock" -> pick(
                "Ad & Tracker Blocker", "অ্যাড ও ট্র্যাকার ব্লকার",
                "Blocks ads, pop-ups, and cross-site tracking scripts.",
                "বিজ্ঞাপন, পপ-আপ ও ট্র্যাকিং স্ক্রিপ্ট বন্ধ রাখে।",
                "Pause temporarily if a news article, embedded video, or download button refuses to load.",
                "কোনো নিউজ সাইট, ভিডিও প্লেয়ার বা ডাউনলোড বাটন লোড না হলে সাময়িক বন্ধ করুন।"
            )
            "cookies_3p" -> pick(
                "Block Third-Party Cookies", "থার্ড-পার্টি কুকি ব্লক",
                "Stops cross-site profiling cookies while keeping Google/Microsoft sign-in working.",
                "ক্রস-সাইট ট্র্যাকিং কুকি বন্ধ রাখে (Google/Microsoft লগইন সচল রেখে)।",
                "Turn off only if cross-domain login or a payment checkout keeps looping.",
                "ভিন্ন ডোমেইনের লগইন বা পেমেন্ট চেকআউট বারবার রিলোড হলে সাময়িক বন্ধ করুন।"
            )
            "dnt" -> pick(
                "Send 'Do Not Track' & GPC", "DNT ও GPC প্রাইভেসি সিগন্যাল",
                "Broadcasts DNT: 1 and Sec-GPC privacy opt-out headers to websites.",
                "ওয়েবসাইটগুলোতে DNT: 1 ও Sec-GPC প্রাইভেসি সিগন্যাল পাঠায়।",
                "Safe to keep ON always; disabling rarely fixes site issues.",
                "সবসময় চালু রাখা নিরাপদ; এটি বন্ধ করার প্রয়োজন সাধারণত হয় না।"
            )
            "referrer" -> pick(
                "SSO-Safe Link & Referrer Cleaner", "লিংক ও রেফারার ক্লিনার",
                "Strips fbclid, gclid, utm_* parameters and trims cross-origin referrers.",
                "fbclid, gclid, utm_* মুছে ফেলে এবং Cross-Origin Referrer ছাঁটাই করে।",
                "Turn off only if an affiliate, coupon, or partner redirect fails to verify your click.",
                "কোনো কুপন, রেফারেল বা পার্টনার লিংক ভেরিফাই না হলে সাময়িক বন্ধ করুন।"
            )
            "webrtc" -> pick(
                "WebRTC IP Leak Shield", "WebRTC IP লিক শিল্ড",
                "Prevents real-time connections from exposing your local or VPN IP address.",
                "রিয়েল-টাইম সংযোগে লোকাল বা VPN IP ফাঁস হওয়া আটকায়।",
                "Turn off only if browser-based voice/video calls or P2P sharing fail to connect.",
                "ব্রাউজারে অডিও/ভিডিও কল বা P2P ফাইল শেয়ার কানেক্ট না হলে বন্ধ করুন।"
            )
            "cookie_banner" -> pick(
                "Auto-Reject Cookie Banners", "কুকি ব্যানার অটো-রিজেক্ট",
                "Automatically declines annoying tracking consent pop-ups.",
                "বিরক্তিকর Cookie Consent পপ-আপে স্বয়ংক্রিয়ভাবে Reject করে।",
                "Turn off if a site hides its content behind a stuck consent overlay.",
                "কোনো সাইটের কন্টেন্ট কুকি পপ-আপের কারণে আটকে গেলে বন্ধ করুন।"
            )
            "chameleon" -> pick(
                "Chameleon Anti-Fingerprint", "ক্যামেলিয়ন অ্যান্টি-ফিঙ্গারপ্রিন্ট",
                "Masks Canvas, AudioContext, WebGL, and hardware fingerprints.",
                "Canvas, AudioContext, WebGL ও হার্ডওয়্যার ফিঙ্গারপ্রিন্ট সুরক্ষা দেয়।",
                "Pause if a banking check, CAPTCHA, or web design editor rejects masked graphics.",
                "ব্যাংকিং সিকিউরিটি চেক, CAPTCHA বা গ্রাফিক্স এডিটরে সমস্যা হলে সাময়িক বন্ধ করুন।"
            )
            "https_only" -> pick(
                "HTTPS-Only Mode", "শুধু HTTPS মোড",
                "Upgrades insecure HTTP links to encrypted HTTPS with warnings on fallback.",
                "সকল অনিরাপদ HTTP সাইট HTTPS-এ আপগ্রেড করে এবং অসমর্থিত সাইটে সতর্ক করে।",
                "Turn off for older HTTP-only sites or local router/LAN dashboards.",
                "পুরনো HTTP-only সাইট বা লোকাল রাউটার অ্যাডমিন পেজ খুলতে হলে বন্ধ করুন।"
            )
            "local_net" -> pick(
                "Local Network Port-Scan Shield", "লোকাল নেটওয়ার্ক পোর্ট-স্ক্যান শিল্ড",
                "Blocks public websites from scanning 192.168.x.x or localhost ports.",
                "পাবলিক ওয়েবপেজ থেকে 192.168.x.x / localhost পোর্ট স্ক্যান আটকায়।",
                "Turn off only while accessing your trusted router, printer, or local NAS web app.",
                "নিজের রাউটার, প্রিন্টার বা লোকাল সার্ভার পেজ ব্যবহার করলে সাময়িক বন্ধ করুন।"
            )
            "cname" -> pick(
                "CNAME Cloaking Defense", "CNAME ক্লোকিং সুরক্ষা",
                "Detects trackers hidden behind first-party subdomains via DNS CNAME checks.",
                "প্রথম-পক্ষ সাবডোমেইনের আড়ালে লুকানো ট্র্যাকার DNS CNAME প্রোব করে ধরে।",
                "Pause if a corporate portal or CDN subdomain stops loading resources.",
                "কোনো অফিসিয়াল পোর্টাল বা CDN সাবডোমেইন লোড হতে সমস্যা হলে বন্ধ করুন।"
            )
            "sensor_battery" -> pick(
                "Sensor & Battery API Spoofing", "সেন্সর ও ব্যাটারি স্পুফিং",
                "Hides battery level, accelerometer, and gyroscope telemetry from websites.",
                "ব্যাটারি লেভেল, মোশন ও জাইরোস্কোপ সেন্সর তথ্য ওয়েবসাইট থেকে লুকায়।",
                "Turn off for AR web apps, compass maps, or tilt-controlled browser games.",
                "AR অ্যাপ, কম্পাস ম্যাপ বা মোশন-কন্ট্রোল ওয়েব গেমের জন্য বন্ধ করুন।"
            )
            "ultrasonic" -> pick(
                "Ultrasonic Cross-Device Blocker", "আল্ট্রাসনিক ট্র্যাকিং ব্লকার",
                "Blocks 18–22 kHz inaudible audio beacons used for cross-device tracking.",
                "১৮–২২ kHz অদৃশ্য শব্দতরঙ্গের মাধ্যমে ক্রস-ডিভাইস ট্র্যাকিং আটকায়।",
                "Turn off if a web audio synthesizer, tuner, or ultrasonic pairing tool fails.",
                "কোনো অডিও এডিটর, টিউনার বা বিশেষ সাউন্ড অ্যাপে সমস্যা হলে বন্ধ করুন।"
            )
            "exif" -> pick(
                "EXIF & Metadata Upload Stripper", "EXIF ও মেটাডেটা ক্লিনার",
                "Removes GPS location, camera model, and hidden metadata before uploading photos.",
                "ছবি আপলোডের আগেই GPS লোকেশন, ক্যামেরা মডেল ও গোপন মেটাডেটা মুছে দেয়।",
                "Turn off only when sending original files that require camera/GPS metadata.",
                "যেখানে ছবির আসল GPS বা ক্যামেরা তথ্য রাখা জরুরি, কেবল তখন বন্ধ করুন।"
            )
            "prompt_sanitizer" -> pick(
                "AI Prompt & 1x1 Pixel Sanitizer", "AI প্রম্পট ও ১×১ পিক্সেল ক্লিনার",
                "Removes invisible 1x1 tracking pixels and hidden prompt injection text.",
                "অদৃশ্য ১×১ ট্র্যাকিং পিক্সেল ও লুকানো AI Prompt Injection ডোম থেকে সরায়।",
                "Turn off only if a specialized web app renders hidden accessibility text incorrectly.",
                "কোনো বিশেষ ওয়েব অ্যাপের লুকানো টেক্সট ঠিকভাবে কাজ না করলে বন্ধ করুন।"
            )
            "phishing" -> pick(
                "Semantic Anti-Phishing Shield", "অ্যান্টি-ফিশিং সতর্কতা",
                "Warns against fake bKash, Nagad, PayPal, Google, or Meta login pages.",
                "নকল bKash, Nagad, PayPal, Google বা Meta লগইন পেজ ধরলে সতর্ক করে।",
                "Recommended to keep ON always for financial safety.",
                "আর্থিক নিরাপত্তার জন্য সবসময় চালু রাখা জরুরি।"
            )
            "deception" -> pick(
                "Active Deception / Honey-Token", "হানি-টোকেন অ্যাক্টিভ সুরক্ষা",
                "Feeds harmless fake 200 OK responses to trackers so pages do not break.",
                "ট্র্যাকারে ভুয়া 200 OK সিগন্যাল পাঠায় যাতে সাইট না ভেঙে ট্র্যাকার অকেজো হয়।",
                "Turn off if a developer debugging tool or strict login script behaves oddly.",
                "কোনো ডেভেলপার টুল বা লগইন স্ক্রিপ্ট অদ্ভুত আচরণ করলে বন্ধ করুন।"
            )
            "jitter" -> pick(
                "Behavioral Biometrics Jitter", "ক্লিক/স্ক্রল জিটার সুরক্ষা",
                "Adds subtle timing noise to block behavioral profiling scripts.",
                "ক্লিক/স্ক্রল টাইমিংয়ে হালকা নয়েজ যোগ করে আচরণগত প্রোফাইলিং আটকায়।",
                "Turn off for rhythm games, fast drawing tools, or precision timing apps.",
                "রিদম গেম, ড্রয়িং অ্যাপ বা টাইমিং-সংবেদনশীল ওয়েব টুলে বন্ধ করুন।"
            )
            "decoy" -> pick(
                "Decoy Traffic & Chaff Generator", "ডিকয় ট্রাফিক (ঐচ্ছিক)",
                "Optional background chaff requests to blur ISP browsing patterns.",
                "ISP নজরদারি বিভ্রান্ত করতে ব্যাকগ্রাউন্ডে হালকা ডিকয় সিগন্যাল চালায়।",
                "Keep OFF on limited mobile data or low battery.",
                "মোবাইল ডেটা বা ব্যাটারি বাঁচাতে চাইলে এটি বন্ধ রাখুন।",
                recOn = false
            )
            "anti_adblock" -> pick(
                "Anti-Adblock Script Defuser", "অ্যান্টি-অ্যাডব্লক ডিফিউজার",
                "Neutralizes adblock-detector walls safely without breaking page layouts.",
                "সাইট না ভেঙে নিরাপদে adblock-ডিটেক্টর ওয়াল নিষ্ক্রিয় করে।",
                "Turn off if a legitimate paywall or article layout fails to render.",
                "কোনো পেজের লেআউট ভেঙে গেলে সাময়িক বন্ধ করুন।"
            )
            "bounce_evict" -> pick(
                "Bounce-Tracking Cookie Eviction", "বাউন্স-ট্র্যাকিং কুকি মুছে ফেলা",
                "Clears tracker cookies dropped during redirect hops (fbclid/bit.ly/id5).",
                "রিডাইরেক্ট ট্র্যাকার (fbclid/bit.ly/id5) হয়ে এলে ট্র্যাকার কুকি সাথে সাথে মুছে দেয়।",
                "Turn off only if SSO login redirects lose your session state.",
                "কোনো লগইন রিডাইরেক্ট সেশন হারিয়ে ফেললে সাময়িক বন্ধ করুন।"
            )
            "offscreen_webgl" -> pick(
                "OffscreenCanvas, DOMRect & WebGL Shield", "WebGL ও ক্যানভাস শিল্ড",
                "Masks GPU renderer strings and worker canvas entropy safely.",
                "ভিজ্যুয়াল/ওয়ার্কার ক্যানভাস ও জিপিইউ রেন্ডারার তথ্য নিরাপদে মাস্ক করে।",
                "Turn off for 3D maps, WebGL games, or heavy canvas design tools.",
                "3D ম্যাপ, WebGL গেম বা ডিজাইন টুলে গ্রাফিক্স সমস্যা হলে বন্ধ করুন।"
            )
            "hw_norm" -> pick(
                "Hardware Concurrency & Screen Norm", "হার্ডওয়্যার ও স্ক্রিন নরমালাইজ",
                "Normalizes reported CPU cores, RAM, and screen color-depth values.",
                "CPU কোর, RAM ও স্ক্রিন কালার-ডেপথ নরমালাইজ করে হার্ডওয়্যার ট্র্যাকিং আটকায়।",
                "Turn off if a web editor or game under-allocates graphics quality.",
                "কোনো ওয়েব এডিটর বা গেম পারফরম্যান্স কমিয়ে দিলে বন্ধ করুন।"
            )
            "storagePartitioning" -> pick(
                "Ephemeral Storage Partitioning", "ইফেমেরাল স্টোরেজ পার্টিশনিং",
                "Isolates third-party localStorage, IndexedDB, and cache per site to stop cross-site tracking.",
                "প্রতিটি সাইটের জন্য থার্ড-পার্টি স্টোরেজ ও ক্যাশ আলাদা রেখে ক্রস-সাইট ট্র্যাকিং আটকায়।",
                "Turn off only if an embedded widget or cross-domain login loses its saved state.",
                "কোনো এম্বেডেড উইজেট বা ক্রস-ডোমেইন লগইন সেশন হারিয়ে গেলে সাময়িক বন্ধ করুন।"
            )
            "supercookieGuard" -> pick(
                "Favicon & Cache Supercookie Guard", "ফেভিকন ও ক্যাশ সুপারকুকি গার্ড",
                "Prevents websites from using favicon or sub-resource cache timing to fingerprint returning visits.",
                "ফেভিকন ও ক্যাশ ব্যবহার করে গোপন সুপারকুকি ট্র্যাকিং করা বন্ধ রাখে।",
                "Safe to keep ON; turn off only if site icons repeatedly fail to load.",
                "সবসময় চালু রাখা নিরাপদ; কেবল সাইট আইকন লোড না হলে সাময়িক বন্ধ করুন।"
            )
            "etagEviction" -> pick(
                "ETag & If-None-Match Eviction", "ETag ও কন্ডিশনাল ক্যাশ ফিল্টার",
                "Strips third-party ETag and If-None-Match headers used for silent cookie-less tracking.",
                "থার্ড-পার্টি ETag ও If-None-Match হেডার সরিয়ে কুকি-বিহীন নজরদারি আটকায়।",
                "Turn off only if a heavy media app reloads assets slowly or hits rate limits.",
                "কোনো বড় মিডিয়া বা ড্যাশবোর্ড বারবার রিলোড হলে সাময়িক বন্ধ করুন।"
            )
            "downloadOriginGuard" -> pick(
                "Dangerous Download & Double-Ext Guard", "ক্ষতিকর ডাউনলোড ও ডাবল-এক্সটেনশন গার্ড",
                "Warns before saving disguised double-extension files (like .pdf.exe or .jpg.apk) and untrusted installers.",
                "ছদ্মবেশী ডাবল-এক্সটেনশন ফাইল (.pdf.exe, .jpg.apk) ও ঝুঁকিপূর্ণ ইনস্টলার নামানোর আগে সতর্ক করে।",
                "Recommended to keep ON always for device safety.",
                "ডিভাইসের নিরাপত্তার জন্য এটি সবসময় চালু রাখা জরুরি।"
            )
            "clipboardAutoClear" -> pick(
                "Clipboard Auto-Clear (30s) & Read Block", "ক্লিপবোর্ড অটো-ক্লিয়ার (৩০ সে.) ও রিড ব্লক",
                "Stops websites from silently reading your clipboard and clears sensitive copied data after 30 seconds.",
                "ওয়েবসাইটের গোপনে ক্লিপবোর্ড পড়া আটকায় এবং সংবেদনশীল কপি করা তথ্য ৩০ সেকেন্ড পরে মুছে দেয়।",
                "Turn off temporarily if a trusted web app needs one-click paste access.",
                "কোনো বিশ্বস্ত ওয়েব অ্যাপে সরাসরি Paste বাটন কাজ না করলে সাময়িক বন্ধ করুন।"
            )
            "permissionFirewall" -> pick(
                "Per-Site Permission Firewall", "পার-সাইট পারমিশন ফায়ারওয়াল",
                "Default-denies camera, mic, location, notifications, and clipboard reads per origin unless allowed.",
                "অনুমতি ছাড়া কোনো সাইটকে ক্যামেরা, মাইক, লোকেশন বা নোটিফিকেশন অ্যাক্সেস দেয় না।",
                "Turn off only temporarily if a trusted video call or map site needs quick access.",
                "বিশ্বস্ত ভিডিও কল বা ম্যাপ সাইটে দ্রুত অ্যাক্সেস দরকার হলে সাময়িক বন্ধ করুন।"
            )
            "tlsChangeWarning" -> pick(
                "TLS Certificate Change Warning", "TLS সার্টিফিকেট পরিবর্তন সতর্কতা",
                "Flags unexpected SSL/TLS certificate switches on previously visited websites to spot MITM risks.",
                "আগে ভিজিট করা সাইটে হঠাৎ SSL/TLS সার্টিফিকেট বদলে গেলে সম্ভাব্য ঝুঁকি সম্পর্কে সতর্ক করে।",
                "Turn off only if a corporate VPN or local proxy intentionally rotates certificates.",
                "অফিশিয়াল VPN বা লোকাল প্রক্সি নিজে সার্টিফিকেট বদলালে কেবল তখন বন্ধ করুন।"
            )
            "antiLlmEmotionShield" -> pick(
                "Anti-LLM & Session-Replay Blocker", "অ্যান্টি-LLM ও সেশন-রিপ্লে ব্লকার",
                "Sends TDM-Reservation: 1 and blocks known emotion-tracking, keylogger, and session-replay SDKs.",
                "TDM-Reservation: 1 সিগন্যাল পাঠায় এবং সেশন-রিপ্লে ও আচরণ-নজরদারি SDK ব্লক করে।",
                "Turn off if a customer support chat widget or feedback tool stops working.",
                "কোনো কাস্টমার সাপোর্ট চ্যাট বা ফিডব্যাক উইজেট কাজ না করলে সাময়িক বন্ধ করুন।"
            )
            "strictBlindMode" -> pick(
                "Strict Blind Mode (Optional)", "স্ট্রিক্ট ব্লাইন্ড মোড (ঐচ্ছিক)",
                "Aggressive anti-tracking mode blocking extra telemetry beacons, fonts, and remote diagnostics.",
                "অতিরিক্ত টেলিমেট্রি, রিমোট ফন্ট ও ডায়াগনস্টিক রিকোয়েস্ট কঠোরভাবে ব্লক করে।",
                "Default OFF: keep OFF if CAPTCHAs, banking portals, or web fonts look broken.",
                "ডিফল্ট বন্ধ: CAPTCHA, ব্যাংকিং পোর্টাল বা ফন্ট ভেঙে গেলে এটি বন্ধ রাখুন।",
                recOn = false
            )
            "pqcHybridVault" -> pick(
                "Quantum-Resistant Hybrid Vault (L38)", "পোস্ট-কোয়ান্টাম হাইব্রিড ভল্ট (L38)",
                "Android uses hardware-backed Keystore AES-256-GCM inside a versioned hybrid envelope (Web/Desktop uses ML-KEM-768 + AES-GCM-256).",
                "অ্যান্ড্রয়েডে হার্ডওয়্যার Keystore AES-256-GCM ও হাইব্রিড এনভেলপ ব্যবহার করে (ওয়েব/ডেস্কটপে ML-KEM-768 + AES-GCM-256)।",
                "Recommended to keep ON always to protect saved logins and vault items.",
                "সংরক্ষিত লগইন ও ভল্ট ডেটার সুরক্ষার জন্য সবসময় চালু রাখুন।"
            )
            else -> pick(
                "Block 3rd-Party Scripts (NoScript)", "থার্ড-পার্টি স্ক্রিপ্ট ব্লক (NoScript)",
                "Blocks non-essential external .js scripts (banking, SSO, CAPTCHA safe).",
                "অপ্রয়োজনীয় থার্ড-পার্টি .js স্ক্রিপ্ট বন্ধ রাখে (ব্যাংকিং/SSO/CAPTCHA নিরাপদ)।",
                "Default OFF: turn off immediately if interactive menus, maps, comments, or forms stop working.",
                "ডিফল্ট বন্ধ: কোনো মেনু, ম্যাপ, কমেন্ট বা ফর্ম কাজ না করলে সাথে সাথে বন্ধ করুন।",
                recOn = false
            )
        }
    }
}
