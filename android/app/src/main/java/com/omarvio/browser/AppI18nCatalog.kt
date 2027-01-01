package com.omarvio.browser

/**
 * Compact translation catalog for Android native UI.
 * Guarantees zero stray Bengali text when English or any non-Bengla locale is selected.
 */
internal object AppI18nCatalog {
    fun lookup(key: String, lang: String): String {
        val table = when (lang) {
            "bn" -> BN
            "hi" -> HI
            "ar" -> AR
            "ur" -> UR
            "es" -> ES
            "fr" -> FR
            "pt" -> PT
            "de" -> DE
            "zh" -> ZH
            "ja" -> JA
            "ko" -> KO
            "ru" -> RU
            "tr" -> TR
            "id" -> ID
            "it" -> IT
            "vi" -> VI
            "th" -> TH
            "nl" -> NL
            "pl" -> PL
            else -> EN
        }
        return table[key] ?: EN[key] ?: key
    }

    private val EN = mapOf(
        // Home Screen
        "shield_active" to "Protection Active",
        "shield_paused" to "Shields Paused",
        "shield_blocked_session" to "blocked this session",
        "home_slogan" to "My Phone, My Data – Why Surrender It To Others!",
        "search_placeholder" to "Search or enter web address...",
        "ai_mode" to "AI Mode",
        "incognito" to "Incognito",
        "downloads" to "Downloads",
        "bookmarks" to "Bookmarks",
        "history" to "History",
        "web_hub" to "Web Hub",
        "top_sites" to "TOP SITES",
        "add" to "+ Add",
        "edit" to "Edit",
        "done" to "Done",
        "reset" to "Reset",
        "home_footer" to "Zero Telemetry · Direct Speed Engine",
        "close" to "Close",
        "copy" to "Copy",

        // 3-Dot Overflow Menu
        "menu_new_tab" to "New tab",
        "menu_incognito_tab" to "New Incognito tab",
        "menu_delete_data" to "Delete browsing data",
        "menu_tabs" to "Tabs",
        "menu_search_engine" to "Search engine",
        "menu_translate" to "Translate page",
        "menu_listen" to "Listen to this page",
        "menu_tap_read_on" to "Tap-to-read active",
        "menu_tap_read_off" to "Tap text to listen",
        "menu_reader_enter" to "Reading mode",
        "menu_reader_exit" to "Exit Reading mode",
        "menu_add_pwa" to "Add to Home screen",
        "menu_save_mht" to "Save page offline (.mht)",
        "menu_export_pdf" to "Print / Export PDF",
        "menu_mini_window" to "Floating Mini-Window",
        "menu_split_enter" to "2-Pane Split Screen",
        "menu_split_exit" to "Exit Split Screen",
        "menu_find" to "Find in page",
        "menu_desktop_site" to "Desktop site",
        "menu_tracker_radar" to "Tracker Radar",
        "menu_paused" to "Paused",
        "menu_blocked" to "blocked",
        "menu_qr_scanner" to "QR, OCR & Lens Scanner",
        "menu_power_tools" to "Power Tools (Focus / Night)",
        "menu_link_clinic" to "Link Clinic (Safety Audit)",
        "menu_site_controls" to "Site Controls & Permissions",
        "menu_open_doc" to "Document Viewer (PDF / TXT / MD)",
        "menu_installed_pwas" to "Installed Apps (PWA)",
        "menu_apps_suite" to "Apps & Power Suite",
        "menu_ai_assistant" to "OMARVIO AI & Voice",
        "menu_user_guide" to "User Guide & Offline Docs",
        "menu_privacy_terms" to "Privacy Policy & Terms",
        "menu_check_update" to "Check for App Update",
        "menu_language" to "App Language",
        "menu_settings" to "Settings & Privacy",
        "menu_web_hub" to "Open Official Web Hub",

        // Apps & Power Suite
        "suite_title" to "OMARVIO Apps & Power Suite",
        "suite_sub" to "All productivity & privacy tools in one tap",
        "suite_sandbox_tab" to "Open Isolated Sandboxed Tab",
        "suite_app_store" to "OMARVIO App Store",
        "suite_full_settings" to "Full Settings & Privacy Controls",

        // Tracker Radar
        "radar_title" to "Tracker Radar",
        "radar_tab_live" to "Live Trackers",
        "radar_tab_shields" to "Site Shields",
        "radar_tab_health" to "Health & Battery",
        "radar_all_tabs" to "All Tabs",
        "radar_this_tab" to "This Tab",
        "radar_blocked_kpi" to "Blocked",
        "radar_fp_kpi" to "Fingerprint",
        "radar_heuristic_kpi" to "Heuristic",
        "radar_session_sub" to "This session",
        "radar_auto_block" to "Auto-blocked",
        "radar_sparkline_title" to "LIVE TRACKER ACTIVITY (2m)",
        "radar_sparkline_idle" to "No new trackers in last 2m",
        "radar_search_hint" to "Search domain or company...",
        "radar_filter_all" to "All",
        "radar_filter_ad" to "Ads",
        "radar_filter_tracker" to "Trackers",
        "radar_filter_fp" to "Fingerprint",
        "radar_filter_heuristic" to "Heuristic/Script",
        "radar_table_who" to "Table 1 · Who Is Tracking You",
        "radar_table_log" to "Table 2 · Live Block Event Log",
        "radar_col_domain" to "DOMAIN & COMPANY",
        "radar_col_hits" to "HITS",
        "radar_col_type" to "TYPE",
        "radar_col_time" to "TIME",
        "radar_col_reason" to "Why caught",
        "radar_empty_filtered" to "No trackers match this filter.",
        "radar_empty_who" to "No third-party trackers detected yet — your browsing is clean.",
        "radar_empty_log" to "No block events logged yet. Load a website to inspect live detections.",
        "radar_open_settings" to "Full Shield & Browser Settings",
        "radar_allow_site" to "Pause Shields on",
        "radar_allow_site_sub" to "Only turn off temporarily if this specific site breaks.",
        "radar_shields_tip" to "Tip: Switch to Live Trackers or Health & Battery above for full tables and RAM usage.",
        "why_on_label" to "Protects",
        "when_off_label" to "When to turn OFF",
        "recommended_on" to "Keep ON",
        "default_off" to "Default OFF",

        // Settings
        "settings_title" to "OMARVIO Settings",
        "settings_sub" to "Native Controls",
        "settings_updates" to "APP UPDATES & VERSION",
        "settings_check_update" to "Check & Install App Update",
        "settings_current_version" to "Current version",
        "settings_appearance" to "LANGUAGE, APPEARANCE & THEME",
        "lang_section_title" to "App Language",
        "lang_section_sub" to "Changes the entire app instantly — English stays paired with your phone language.",
        "lang_auto_label" to "Auto (Phone)",
        "lang_bilingual_title" to "Show English alongside local language",
        "lang_bilingual_sub" to "Keep English visible next to Bangla, Hindi, or other languages.",
        "lang_more_toggle" to "Show all 20 languages",
        "lang_less_toggle" to "Hide extra languages",
        "lang_search_hint" to "Search language or country...",
        "browser_theme" to "Browser Theme (applies everywhere)",
        "theme_light" to "Light",
        "theme_dark" to "Dark",
        "theme_oled" to "OLED",
        "web_theme_sync" to "Website Theme Harmonization",
        "web_theme_sync_sub" to "Matches websites to your current app theme while preserving photos and logos.",
        "text_size" to "Text Size",
        "text_size_sub" to "Page font zoom",
        "desktop_zoom" to "Desktop Mode Zoom Scale",
        "desktop_zoom_sub" to "Desktop viewport scale",
        "engine_title" to "Search engine",
        "engine_sub" to "Choose your default private search engine",
        "shields_header" to "PRIVACY & SECURITY SHIELDS",
        "live_telemetry_header" to "LIVE SHIELD ACTIVITY & ENGINE STATUS"
    )

    private val BN = mapOf(
        "shield_active" to "সুরক্ষা সক্রিয়",
        "shield_paused" to "শিল্ড পজড",
        "shield_blocked_session" to "সেশন ব্লকড",
        "home_slogan" to "আমার ফোন, আমার ডেটা – কাউকে দেব না!",
        "search_placeholder" to "সার্চ বা ওয়েব ঠিকানা লিখুন...",
        "ai_mode" to "এআই মোড",
        "incognito" to "গোপন ট্যাব",
        "downloads" to "ডাউনলোড",
        "bookmarks" to "বুকমার্ক",
        "history" to "হিস্ট্রি",
        "web_hub" to "ওয়েব হাব",
        "top_sites" to "জনপ্রিয় সাইট",
        "add" to "+ যোগ করুন",
        "edit" to "এডিট",
        "done" to "সম্পন্ন",
        "reset" to "রিসেট",
        "home_footer" to "জিরো টেলিমেট্রি · ডাইরেক্ট স্পিড ইঞ্জিন",
        "close" to "বন্ধ করুন",
        "copy" to "কপি",

        "menu_new_tab" to "নতুন ট্যাব",
        "menu_incognito_tab" to "নতুন গোপন ট্যাব",
        "menu_delete_data" to "ব্রাউজিং ডেটা মুছুন",
        "menu_tabs" to "ট্যাব",
        "menu_search_engine" to "সার্চ ইঞ্জিন",
        "menu_translate" to "পেজ অনুবাদ করুন",
        "menu_listen" to "পেজ শুনে পড়ুন",
        "menu_tap_read_on" to "টাচ করে পড়া চালু",
        "menu_tap_read_off" to "লেখায় টাচ করে শুনুন",
        "menu_reader_enter" to "রিডিং মোড",
        "menu_reader_exit" to "রিডিং মোড বন্ধ",
        "menu_add_pwa" to "হোম স্ক্রিনে যোগ করুন",
        "menu_save_mht" to "অফলাইনে সেভ করুন (.mht)",
        "menu_export_pdf" to "প্রিন্ট / PDF তৈরি",
        "menu_mini_window" to "ভাসমান মিনি-উইন্ডো",
        "menu_split_enter" to "২-পেন স্প্লিট স্ক্রিন",
        "menu_split_exit" to "স্প্লিট স্ক্রিন বন্ধ",
        "menu_find" to "পেজে খুঁজুন",
        "menu_desktop_site" to "ডেস্কটপ সাইট",
        "menu_tracker_radar" to "ট্র্যাকার রাডার",
        "menu_paused" to "বন্ধ",
        "menu_blocked" to "ব্লকড",
        "menu_qr_scanner" to "QR, OCR ও ক্যামেরা স্ক্যানার",
        "menu_power_tools" to "পাওয়ার টুলস (ফোকাস / নাইট)",
        "menu_link_clinic" to "লিংক ক্লিনিক (নিরাপত্তা যাচাই)",
        "menu_site_controls" to "সাইট নিয়ন্ত্রণ ও অনুমতি",
        "menu_open_doc" to "ডকুমেন্ট ভিউয়ার (PDF / TXT / MD)",
        "menu_installed_pwas" to "ইনস্টল করা অ্যাপ (PWA)",
        "menu_apps_suite" to "অ্যাপস ও পাওয়ার সুইট",
        "menu_ai_assistant" to "ওমারভিও এআই ও ভয়েস",
        "menu_user_guide" to "ব্যবহার নির্দেশিকা ও ডক্স",
        "menu_privacy_terms" to "প্রাইভেসি পলিসি ও শর্তাবলী",
        "menu_check_update" to "আপডেট চেক করুন",
        "menu_language" to "অ্যাপের ভাষা",
        "menu_settings" to "সেটিংস ও প্রাইভেসি",
        "menu_web_hub" to "অফিশিয়াল ওয়েব হাব",

        "suite_title" to "ওমারভিও অ্যাপস ও পাওয়ার সুইট",
        "suite_sub" to "এক ক্লিকে সব প্রোডাক্টিভিটি ও প্রাইভেসি টুল",
        "suite_sandbox_tab" to "বিচ্ছিন্ন স্যান্ডবক্স ট্যাব খুলুন",
        "suite_app_store" to "ওমারভিও অ্যাপ স্টোর",
        "suite_full_settings" to "সব সেটিংস ও প্রাইভেসি নিয়ন্ত্রণ",

        "radar_title" to "ট্র্যাকার রাডার",
        "radar_tab_live" to "লাইভ ট্র্যাকার",
        "radar_tab_shields" to "সাইট শিল্ড",
        "radar_tab_health" to "হেলথ ও ব্যাটারি",
        "radar_all_tabs" to "সব ট্যাব",
        "radar_this_tab" to "এই ট্যাব",
        "radar_blocked_kpi" to "ব্লকড",
        "radar_fp_kpi" to "ফিঙ্গারপ্রিন্ট",
        "radar_heuristic_kpi" to "হিউরিস্টিক",
        "radar_session_sub" to "মোট সেশন",
        "radar_auto_block" to "অটো-ব্লক",
        "radar_sparkline_title" to "লাইভ ট্র্যাকার অ্যাক্টিভিটি (২ মিনিট)",
        "radar_sparkline_idle" to "গত ২ মিনিটে নতুন ট্র্যাকার নেই",
        "radar_search_hint" to "ডোমেইন বা কোম্পানি খুঁজুন...",
        "radar_filter_all" to "সব",
        "radar_filter_ad" to "অ্যাড",
        "radar_filter_tracker" to "ট্র্যাকার",
        "radar_filter_fp" to "ফিঙ্গারপ্রিন্ট",
        "radar_filter_heuristic" to "হিউরিস্টিক/স্ক্রিপ্ট",
        "radar_table_who" to "টেবিল ১ · কে ট্র্যাক করছে",
        "radar_table_log" to "টেবিল ২ · কখন ও কী ব্লক হয়েছে",
        "radar_col_domain" to "ডোমেইন ও কোম্পানি",
        "radar_col_hits" to "বার",
        "radar_col_type" to "ধরন",
        "radar_col_time" to "সময়",
        "radar_col_reason" to "কেন ধরা হয়েছে",
        "radar_empty_filtered" to "এই ফিল্টারে কোনো ট্র্যাকার পাওয়া যায়নি।",
        "radar_empty_who" to "এখনো কোনো থার্ড-পার্টি ট্র্যাকার শনাক্ত হয়নি — ব্রাউজার সুরক্ষিত আছে।",
        "radar_empty_log" to "লাইভ ইভেন্ট লগে এখনো কোনো এন্ট্রি নেই। কোনো সাইট লোড হলে সাথে সাথে দেখাবে।",
        "radar_open_settings" to "সব শিল্ড ও ব্রাউজার সেটিংস",
        "radar_allow_site" to "শিল্ড বিরতি দিন",
        "radar_allow_site_sub" to "শুধুমাত্র এই সাইট ভেঙে গেলে সাময়িক বন্ধ রাখুন।",
        "radar_shields_tip" to "পরামর্শ: আলাদা ট্র্যাকার টেবিল দেখতে 'লাইভ ট্র্যাকার' এবং RAM/ব্যাটারি দেখতে 'হেলথ ও ব্যাটারি' ট্যাবে যান।",
        "why_on_label" to "সুরক্ষা",
        "when_off_label" to "কখন/কেন বন্ধ করবেন",
        "recommended_on" to "চালু রাখুন",
        "default_off" to "ডিফল্ট বন্ধ",

        "settings_title" to "ওমারভিও সেটিংস",
        "settings_sub" to "নেটিভ কন্ট্রোল",
        "settings_updates" to "অ্যাপ আপডেট ও ভার্সন",
        "settings_check_update" to "আপডেট চেক ও ইনস্টল করুন",
        "settings_current_version" to "বর্তমান সংস্করণ",
        "settings_appearance" to "ভাষা, থিম ও ডিসপ্লে",
        "lang_section_title" to "অ্যাপের ভাষা",
        "lang_section_sub" to "এক জায়গায় বদলালেই পুরো অ্যাপ বদলে যাবে — ফোনের ভাষার সাথে ইংরেজি পাশে থাকে।",
        "lang_auto_label" to "অটো (ফোনের ভাষা)",
        "lang_bilingual_title" to "দেশের ভাষার পাশে ইংরেজি দেখান",
        "lang_bilingual_sub" to "বাংলা, হিন্দি বা অন্য ভাষার পাশাপাশি ইংরেজি পরিষ্কারভাবে দেখাবে।",
        "lang_more_toggle" to "সব ২০টি ভাষা দেখান",
        "lang_less_toggle" to "অতিরিক্ত ভাষা লুকান",
        "lang_search_hint" to "ভাষা বা দেশ খুঁজুন...",
        "browser_theme" to "ব্রাউজার থিম (সব পেজ ও সেটিংসে কার্যকর)",
        "theme_light" to "লাইট",
        "theme_dark" to "ডার্ক",
        "theme_oled" to "OLED",
        "web_theme_sync" to "ওয়েবসাইট থিম সামঞ্জস্য",
        "web_theme_sync_sub" to "বর্তমান অ্যাপ থিম অনুযায়ী সাইট সাজায় — ছবি ও লোগো অক্ষত থাকে।",
        "text_size" to "লেখার আকার",
        "text_size_sub" to "পেজের ফন্ট জুম",
        "desktop_zoom" to "ডেস্কটপ মোড জুম স্কেল",
        "desktop_zoom_sub" to "ডেস্কটপ পেজের স্কেল",
        "engine_title" to "সার্চ ইঞ্জিন",
        "engine_sub" to "ডিফল্ট প্রাইভেট সার্চ ইঞ্জিন বেছে নিন",
        "shields_header" to "প্রাইভেসি ও সিকিউরিটি শিল্ড",
        "live_telemetry_header" to "লাইভ শিল্ড কার্যক্রম ও ইঞ্জিন অবস্থা"
    )

    private val HI = mapOf(
        "shield_active" to "सुरक्षा सक्रिय",
        "shield_paused" to "शील्ड रुकी",
        "shield_blocked_session" to "ब्लॉक हुए",
        "home_slogan" to "मेरा फ़ोन, मेरा डेटा – कोई समझौता नहीं!",
        "search_placeholder" to "खोजें या वेबसाइट पता लिखें...",
        "ai_mode" to "AI मोड",
        "incognito" to "गुप्त टैब",
        "downloads" to "डाउनलोड",
        "bookmarks" to "बुकमार्क",
        "history" to "इतिहास",
        "web_hub" to "वेब हब",
        "top_sites" to "प्रमुख साइटें",
        "add" to "+ जोड़ें",
        "edit" to "संपादित",
        "done" to "पूर्ण",
        "reset" to "रीसेट",
        "home_footer" to "जीरो टेलीमेट्री · डायरेक्ट स्पीड इंजन",
        "menu_new_tab" to "नया टैब",
        "menu_incognito_tab" to "नया गुप्त टैब",
        "menu_delete_data" to "ब्राउज़िंग डेटा हटाएं",
        "menu_tabs" to "टैब",
        "menu_search_engine" to "खोज इंजन",
        "menu_tracker_radar" to "ट्रैकर रडार",
        "menu_apps_suite" to "ऐप्स और पावर सुइट",
        "menu_language" to "ऐप भाषा",
        "menu_settings" to "सेटिंग्स और प्राइवेसी",
        "menu_check_update" to "अपडेट जांचें",
        "radar_tab_live" to "लाइव ट्रैकर",
        "radar_tab_shields" to "साइट शील्ड",
        "radar_tab_health" to "हेल्थ और बैटरी",
        "radar_table_who" to "टेबल 1 · कौन ट्रैक कर रहा है",
        "radar_table_log" to "टेबल 2 · लाइव ब्लॉक लॉग",
        "radar_col_reason" to "क्यों पकड़ा गया",
        "why_on_label" to "सुरक्षा",
        "when_off_label" to "कब बंद करें",
        "recommended_on" to "चालू रखें",
        "default_off" to "डिफ़ॉल्ट बंद",
        "settings_title" to "ओमार्वियो सेटिंग्स",
        "settings_updates" to "ऐप अपडेट और संस्करण",
        "settings_check_update" to "अपडेट जांचें और इंस्टॉल करें",
        "settings_current_version" to "वर्तमान संस्करण",
        "settings_appearance" to "भाषा, थीम और डिस्प्ले",
        "lang_section_title" to "ऐप भाषा",
        "lang_section_sub" to "एक जगह से पूरा ऐप बदलें — अंग्रेजी साथ रहती है।",
        "lang_auto_label" to "ऑटो (फ़ोन)",
        "lang_bilingual_title" to "स्थानीय भाषा के साथ अंग्रेजी दिखाएं",
        "lang_bilingual_sub" to "हिंदी या अन्य भाषा के साथ अंग्रेजी स्पष्ट दिखेगी।",
        "browser_theme" to "ब्राउज़र थीम"
    )

    private val AR = mapOf(
        "shield_active" to "الحماية نشطة",
        "shield_paused" to "الحماية متوقفة",
        "home_slogan" to "هاتفي، بياناتي – بلا تنازل!",
        "search_placeholder" to "ابحث أو أدخل عنوان الموقع...",
        "ai_mode" to "وضع الذكاء",
        "incognito" to "تصفح خفي",
        "downloads" to "التنزيلات",
        "bookmarks" to "الإشارات",
        "history" to "السجل",
        "web_hub" to "بوابة الويب",
        "top_sites" to "أهم المواقع",
        "menu_new_tab" to "تبويب جديد",
        "menu_incognito_tab" to "تبويب خفي جديد",
        "menu_language" to "لغة التطبيق",
        "menu_settings" to "الإعدادات والخصوصية",
        "menu_tracker_radar" to "رادار التتبع",
        "radar_tab_live" to "المتتبعون",
        "radar_tab_shields" to "دروع الموقع",
        "radar_tab_health" to "الصحة والبطارية",
        "radar_table_who" to "الجدول 1 · من يتتبعك",
        "radar_table_log" to "الجدول 2 · سجل الحظر المباشر",
        "radar_col_reason" to "سبب الحظر",
        "why_on_label" to "يحمي من",
        "when_off_label" to "متى توقفه",
        "recommended_on" to "مُوصى بالتشغيل",
        "default_off" to "مغلق افتراضياً",
        "settings_title" to "إعدادات أومافيو",
        "lang_section_title" to "لغة التطبيق",
        "lang_auto_label" to "تلقائي (الهاتف)"
    )

    private val UR = mapOf(
        "shield_active" to "تحفظ فعال ہے",
        "shield_paused" to "شیلڈ بند ہے",
        "search_placeholder" to "تلاش کریں یا ویب پتہ لکھیں...",
        "downloads" to "ڈاؤن لوڈز",
        "bookmarks" to "بک مارکس",
        "history" to "ہسٹری",
        "menu_language" to "ایپ کی زبان",
        "menu_settings" to "سیٹنگز اور پرائیویسی",
        "radar_tab_live" to "لائیو ٹریکر",
        "radar_tab_shields" to "سائٹ شیلڈ",
        "radar_tab_health" to "ہیلتھ اور بیٹری",
        "settings_title" to "اومارویو سیٹنگز",
        "lang_section_title" to "ایپ کی زبان",
        "lang_auto_label" to "آٹو (فون)",
        "why_on_label" to "تحفظ",
        "when_off_label" to "کب بند کریں",
        "recommended_on" to "آن رکھیں",
        "default_off" to "ڈیفالٹ بند"
    )

    private val ES = mapOf(
        "shield_active" to "Protección activa",
        "shield_paused" to "Escudos en pausa",
        "search_placeholder" to "Buscar o escribir dirección web...",
        "downloads" to "Descargas",
        "bookmarks" to "Marcadores",
        "history" to "Historial",
        "menu_new_tab" to "Nueva pestaña",
        "menu_language" to "Idioma de la app",
        "menu_settings" to "Ajustes y privacidad",
        "radar_tab_live" to "Rastreadores",
        "radar_tab_shields" to "Escudos",
        "radar_tab_health" to "Salud y batería",
        "settings_title" to "Ajustes de OMARVIO",
        "lang_section_title" to "Idioma de la app",
        "lang_auto_label" to "Auto (Teléfono)",
        "why_on_label" to "Protege",
        "when_off_label" to "Cuándo desactivar",
        "recommended_on" to "Mantener ON",
        "default_off" to "OFF por defecto"
    )

    private val FR = mapOf(
        "shield_active" to "Protection active",
        "shield_paused" to "Boucliers en pause",
        "search_placeholder" to "Rechercher ou saisir une adresse...",
        "downloads" to "Téléchargements",
        "bookmarks" to "Favoris",
        "history" to "Historique",
        "menu_new_tab" to "Nouvel onglet",
        "menu_language" to "Langue de l'app",
        "menu_settings" to "Paramètres et confidentialité",
        "radar_tab_live" to "Traceurs",
        "radar_tab_shields" to "Boucliers",
        "radar_tab_health" to "Santé & Batterie",
        "settings_title" to "Paramètres OMARVIO",
        "lang_section_title" to "Langue de l'app",
        "lang_auto_label" to "Auto (Téléphone)",
        "why_on_label" to "Protège",
        "when_off_label" to "Quand désactiver",
        "recommended_on" to "Garder ON",
        "default_off" to "OFF par défaut"
    )

    private val PT = mapOf(
        "why_on_label" to "Protege",
        "when_off_label" to "Quando desativar",
        "recommended_on" to "Manter ON",
        "default_off" to "OFF padrão"
    )

    private val DE = mapOf(
        "why_on_label" to "Schützt",
        "when_off_label" to "Wann deaktivieren",
        "recommended_on" to "AN lassen",
        "default_off" to "Standard AUS"
    )

    private val ZH = mapOf(
        "why_on_label" to "保护内容",
        "when_off_label" to "何时关闭",
        "recommended_on" to "建议开启",
        "default_off" to "默认关闭"
    )

    private val JA = mapOf(
        "why_on_label" to "保護内容",
        "when_off_label" to "オフにする場合",
        "recommended_on" to "ON推奨",
        "default_off" to "既定OFF"
    )

    private val KO = mapOf(
        "why_on_label" to "보호 대상",
        "when_off_label" to "끄는 경우",
        "recommended_on" to "켜기 권장",
        "default_off" to "기본 꺼짐"
    )

    private val RU = mapOf(
        "why_on_label" to "Защищает",
        "when_off_label" to "Когда отключать",
        "recommended_on" to "Держать ВКЛ",
        "default_off" to "ВЫКЛ по умолч."
    )

    private val TR = mapOf(
        "why_on_label" to "Korur",
        "when_off_label" to "Ne zaman kapatılır",
        "recommended_on" to "AÇIK tut",
        "default_off" to "Varsayılan KAPALI"
    )

    private val ID = mapOf(
        "why_on_label" to "Melindungi",
        "when_off_label" to "Kapan dimatikan",
        "recommended_on" to "Biarkan ON",
        "default_off" to "Default OFF"
    )

    private val IT = mapOf(
        "why_on_label" to "Protegge",
        "when_off_label" to "Quando disattivare",
        "recommended_on" to "Tieni ON",
        "default_off" to "OFF predefinito"
    )

    private val VI = mapOf(
        "why_on_label" to "Bảo vệ",
        "when_off_label" to "Khi nào tắt",
        "recommended_on" to "Nên BẬT",
        "default_off" to "Mặc định TẮT"
    )

    private val TH = mapOf(
        "why_on_label" to "ป้องกัน",
        "when_off_label" to "ควรปิดเมื่อ",
        "recommended_on" to "ควรเปิดไว้",
        "default_off" to "ค่าเริ่มต้นปิด"
    )

    private val NL = mapOf(
        "why_on_label" to "Beschermt",
        "when_off_label" to "Wanneer uitzetten",
        "recommended_on" to "AAN laten",
        "default_off" to "Standaard UIT"
    )

    private val PL = mapOf(
        "why_on_label" to "Chroni",
        "when_off_label" to "Kiedy wyłączyć",
        "recommended_on" to "Zostaw WŁ",
        "default_off" to "Domyślnie WYŁ"
    )
}
