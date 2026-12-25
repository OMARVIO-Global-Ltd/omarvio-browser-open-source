package com.omarvio.browser

/**
 * Compact 20-language labels and shield titles for v2.0.48 (Layers 29–38 & Personas).
 * Matches all 20 languages registered in AppI18n.supportedLanguages.
 */
internal data class V247ShieldUiLabels(
    val sectionTitle: String,
    val onLabel: String,
    val offLabel: String,
    val protectsPrefix: String,
    val whenOffPrefix: String,
    val personaTitle: String,
    val wipeEphemeral: String,
    val firewallTitle: String,
    val firewallEmpty: String,
    val firewallClear: String,
    val threatMapTitle: String
)

internal object V247ShieldsI18n {
    fun labels(locale: ActiveAppLocale): V247ShieldUiLabels = when (locale.code) {
        "bn" -> V247ShieldUiLabels("উন্নত প্রাইভেসি শিল্ড (L29–L38)", "চালু", "বন্ধ", "সুরক্ষা: ", "কখন বন্ধ করবেন: ", "কন্টেইনার পার্সোনা", "ইফেমেরাল মুছুন", "পারমিশন ফায়ারওয়াল নিয়ম", "কোনো সংরক্ষিত সাইট নিয়ম নেই", "সব মুছুন", "অফলাইন থ্রেট ম্যাপ")
        "hi" -> V247ShieldUiLabels("उन्नत शील्ड (L29–L38)", "चालू", "बंद", "सुरक्षा: ", "कब बंद करें: ", "कंटेनर पर्सोना", "अस्थायी मिटाएं", "परमिशन फ़ायरवॉल नियम", "कोई सहेजा गया नियम नहीं", "सभी साफ़ करें", "ऑफ़लाइन थ्रेट मैप")
        "ar" -> V247ShieldUiLabels("الدروع المتقدمة (L29–L38)", "تشغيل", "إيقاف", "يحمي: ", "متى توقفه: ", "هوية الحاوية", "مسح المؤقت", "قواعد جدار الأذونات", "لا توجد قواعد محفوظة", "مسح الكل", "خريطة التهديدات")
        "ur" -> V247ShieldUiLabels("جدید شیلڈز (L29–L38)", "آن", "آف", "تحفظ: ", "کب بند کریں: ", "کنٹینر پرسونا", "عارضی مٹائیں", "پرمیشن فائر وال اصول", "کوئی محفوظ شدہ اصول نہیں", "سب صاف کریں", "آف لائن تھریٹ میپ")
        "es" -> V247ShieldUiLabels("Escudos Avanzados (L29–L38)", "ON", "OFF", "Protege: ", "Cuándo desactivar: ", "Perfil de contenedor", "Borrar efímero", "Reglas del firewall", "Sin reglas guardadas", "Borrar todo", "Mapa de amenazas")
        "fr" -> V247ShieldUiLabels("Boucliers Avancés (L29–L38)", "ON", "OFF", "Protège : ", "Quand désactiver : ", "Profil conteneur", "Effacer éphémère", "Règles pare-feu", "Aucune règle enregistrée", "Tout effacer", "Carte des menaces")
        "pt" -> V247ShieldUiLabels("Escudos Avançados (L29–L38)", "ON", "OFF", "Protege: ", "Quando desativar: ", "Perfil contêiner", "Limpar efêmero", "Regras do firewall", "Nenhuma regra salva", "Limpar tudo", "Mapa de ameaças")
        "de" -> V247ShieldUiLabels("Erweiterte Schilde (L29–L38)", "AN", "AUS", "Schützt: ", "Wann deaktivieren: ", "Container-Profil", "Temporär löschen", "Firewall-Regeln", "Keine Regeln gespeichert", "Alle löschen", "Bedrohungskarte")
        "zh" -> V247ShieldUiLabels("高级隐私护盾 (L29–L38)", "开启", "关闭", "保护：", "何时关闭：", "容器身份", "清除临时", "权限防火墙规则", "暂无保存的站点规则", "清空全部", "离线威胁地图")
        "ja" -> V247ShieldUiLabels("高度シールド (L29–L38)", "ON", "OFF", "保護: ", "オフにする場面: ", "コンテナプロファイル", "一時消去", "権限ファイアウォール", "保存されたルールなし", "すべて消去", "脅威マップ")
        "ko" -> V247ShieldUiLabels("고급 보호막 (L29–L38)", "켜짐", "꺼짐", "보호: ", "꺼야 할 때: ", "컨테이너 프로필", "임시 삭제", "권한 방화벽 규칙", "저장된 규칙 없음", "모두 지우기", "오프라인 위협 지도")
        "ru" -> V247ShieldUiLabels("Расширенные щиты (L29–L38)", "ВКЛ", "ВЫКЛ", "Защита: ", "Когда выключить: ", "Профиль контейнера", "Очистить", "Правила брандмауэра", "Нет сохраненных правил", "Очистить все", "Карта угроз")
        "tr" -> V247ShieldUiLabels("Gelişmiş Kalkanlar (L29–L38)", "AÇIK", "KAPALI", "Korur: ", "Ne zaman kapatılır: ", "Konteyner Profili", "Geçiciyi Temizle", "İzin Duvarı Kuralları", "Kayıtlı kural yok", "Tümünü Sil", "Tehdit Haritası")
        "id" -> V247ShieldUiLabels("Perisai Lanjutan (L29–L38)", "AKTIF", "MATI", "Melindungi: ", "Kapan dimatikan: ", "Profil Kontainer", "Hapus Sementara", "Aturan Firewall Izin", "Belum ada aturan situs", "Hapus Semua", "Peta Ancaman")
        "it" -> V247ShieldUiLabels("Scudi Avanzati (L29–L38)", "ON", "OFF", "Protegge: ", "Quando disattivare: ", "Profilo contenitore", "Cancella", "Regole firewall", "Nessuna regola salvata", "Cancella tutto", "Mappa minacce")
        "vi" -> V247ShieldUiLabels("Lá chắn nâng cao (L29–L38)", "BẬT", "TẮT", "Bảo vệ: ", "Khi nên tắt: ", "Hồ sơ vùng chứa", "Xóa tạm", "Quy tắc tường lửa", "Chưa có quy tắc nào", "Xóa tất cả", "Bản đồ mối đe dọa")
        "th" -> V247ShieldUiLabels("เกราะขั้นสูง (L29–L38)", "เปิด", "ปิด", "ปกป้อง: ", "เมื่อควรปิด: ", "โปรไฟล์คอนเทนเนอร์", "ล้างชั่วคราว", "กฎไฟร์วอลล์สิทธิ์", "ยังไม่มีกฎที่บันทึก", "ล้างทั้งหมด", "แผนที่ภัยคุกคาม")
        "nl" -> V247ShieldUiLabels("Geavanceerde schilden (L29–L38)", "AAN", "UIT", "Beschermt: ", "Wanneer uitschakelen: ", "Containerprofiel", "Wissen", "Firewallregels", "Geen opgeslagen regels", "Alles wissen", "Dreigingskaart")
        "pl" -> V247ShieldUiLabels("Zaawansowane osłony (L29–L38)", "WŁ", "WYŁ", "Chroni: ", "Kiedy wyłączyć: ", "Profil kontenera", "Wyczyść", "Reguły zapory", "Brak zapisanych reguł", "Wyczyść wszystko", "Mapa zagrożeń")
        else -> V247ShieldUiLabels("Advanced Privacy Shields (L29–L38)", "ON", "OFF", "Protects: ", "When to turn OFF: ", "Container Persona", "Wipe Ephemeral", "Permission Firewall Rules", "No saved per-site rules yet", "Clear All", "Offline Threat Map")
    }

    private val titlesByLang: Map<String, Map<String, String>> = mapOf(
        "hi" to mapOf("storagePartitioning" to "स्टोरेज पार्टिशनिंग", "supercookieGuard" to "सुपरकुकी गार्ड", "etagEviction" to "ETag फ़िल्टर", "downloadOriginGuard" to "डाउनलोड सुरक्षा", "clipboardAutoClear" to "क्लिपबोर्ड ऑटो-क्लीयर", "permissionFirewall" to "परमिशन फ़ायरवॉल", "tlsChangeWarning" to "TLS परिवर्तन चेतावनी", "antiLlmEmotionShield" to "एंटी-LLM/रीप्ले ब्लॉकर", "strictBlindMode" to "स्ट्रिक्ट ब्लाइंड मोड", "pqcHybridVault" to "PQC हाइब्रिड वॉल्ट"),
        "ar" to mapOf("storagePartitioning" to "عزل التخزين", "supercookieGuard" to "حماية السوبر كوكيز", "etagEviction" to "تنظيف ETag", "downloadOriginGuard" to "حارس التنزيلات", "clipboardAutoClear" to "مسح الحافظة تلقائياً", "permissionFirewall" to "جدار الأذونات", "tlsChangeWarning" to "تحذير تغيير TLS", "antiLlmEmotionShield" to "حظر تتبع الجلسات/AI", "strictBlindMode" to "الوضع الأعمى الصارم", "pqcHybridVault" to "خزنة PQC الهجينة"),
        "ur" to mapOf("storagePartitioning" to "اسٹوریج پارٹیشننگ", "supercookieGuard" to "سپر کوکی گارڈ", "etagEviction" to "ETag فلٹر", "downloadOriginGuard" to "ڈاؤن لوڈ گارڈ", "clipboardAutoClear" to "کلپ بورڈ آٹو کلیئر", "permissionFirewall" to "پرمیشن فائر وال", "tlsChangeWarning" to "TLS تبدیلی وارننگ", "antiLlmEmotionShield" to "اینٹی LLM/ری پلے بلاکر", "strictBlindMode" to "اسٹرکٹ بلائنڈ موڈ", "pqcHybridVault" to "PQC ہائبرڈ والٹ"),
        "es" to mapOf("storagePartitioning" to "Partición de almacenamiento", "supercookieGuard" to "Guardia supercookie", "etagEviction" to "Limpieza ETag", "downloadOriginGuard" to "Guardia de descargas", "clipboardAutoClear" to "Auto-limpieza portapapeles", "permissionFirewall" to "Cortafuegos de permisos", "tlsChangeWarning" to "Alerta cambio TLS", "antiLlmEmotionShield" to "Bloqueo Anti-LLM/Replay", "strictBlindMode" to "Modo ciego estricto", "pqcHybridVault" to "Bóveda híbrida PQC"),
        "fr" to mapOf("storagePartitioning" to "Partitionnement stockage", "supercookieGuard" to "Garde supercookie", "etagEviction" to "Suppression ETag", "downloadOriginGuard" to "Garde téléchargements", "clipboardAutoClear" to "Auto-effacement presse-papiers", "permissionFirewall" to "Pare-feu permissions", "tlsChangeWarning" to "Alerte changement TLS", "antiLlmEmotionShield" to "Bloqueur Anti-LLM/Replay", "strictBlindMode" to "Mode aveugle strict", "pqcHybridVault" to "Coffre hybride PQC"),
        "pt" to mapOf("storagePartitioning" to "Partição de armazenamento", "supercookieGuard" to "Proteção supercookie", "etagEviction" to "Limpeza ETag", "downloadOriginGuard" to "Proteção de downloads", "clipboardAutoClear" to "Auto-limpar área transf.", "permissionFirewall" to "Firewall de permissões", "tlsChangeWarning" to "Alerta troca TLS", "antiLlmEmotionShield" to "Bloqueio Anti-LLM/Replay", "strictBlindMode" to "Modo cego estrito", "pqcHybridVault" to "Cofre híbrido PQC"),
        "de" to mapOf("storagePartitioning" to "Speicher-Partitionierung", "supercookieGuard" to "Supercookie-Schutz", "etagEviction" to "ETag-Bereinigung", "downloadOriginGuard" to "Download-Schutz", "clipboardAutoClear" to "Zwischenablage auto-löschen", "permissionFirewall" to "Berechtigungs-Firewall", "tlsChangeWarning" to "TLS-Wechsel-Warnung", "antiLlmEmotionShield" to "Anti-LLM/Replay-Blocker", "strictBlindMode" to "Strikter Blindmodus", "pqcHybridVault" to "PQC-Hybrid-Tresor"),
        "zh" to mapOf("storagePartitioning" to "存储分区隔离", "supercookieGuard" to "超级 Cookie 防护", "etagEviction" to "ETag 追踪清除", "downloadOriginGuard" to "危险下载防护", "clipboardAutoClear" to "剪贴板自动清除", "permissionFirewall" to "站点权限防火墙", "tlsChangeWarning" to "TLS 证书变更警报", "antiLlmEmotionShield" to "反 AI/会话回放拦截", "strictBlindMode" to "严格盲化模式", "pqcHybridVault" to "PQC 混合保险库"),
        "ja" to mapOf("storagePartitioning" to "ストレージ分離", "supercookieGuard" to "スーパークッキー防止", "etagEviction" to "ETag 追跡除去", "downloadOriginGuard" to "危険ダウンロード警告", "clipboardAutoClear" to "クリップボード自動消去", "permissionFirewall" to "権限ファイアウォール", "tlsChangeWarning" to "TLS 証明書変更警告", "antiLlmEmotionShield" to "AI/リプレイ遮断", "strictBlindMode" to "厳格ブラインドモード", "pqcHybridVault" to "PQC ハイブリッド保管庫"),
        "ko" to mapOf("storagePartitioning" to "스토리지 격리", "supercookieGuard" to "슈퍼쿠키 차단", "etagEviction" to "ETag 추적 제거", "downloadOriginGuard" to "위험 다운로드 경고", "clipboardAutoClear" to "클립보드 자동 삭제", "permissionFirewall" to "권한 방화벽", "tlsChangeWarning" to "TLS 인증서 변경 경고", "antiLlmEmotionShield" to "AI/리플레이 차단", "strictBlindMode" to "엄격 블라인드 모드", "pqcHybridVault" to "PQC 하이브리드 금고"),
        "ru" to mapOf("storagePartitioning" to "Изоляция хранилища", "supercookieGuard" to "Защита от суперкуки", "etagEviction" to "Очистка ETag", "downloadOriginGuard" to "Защита загрузок", "clipboardAutoClear" to "Автоочистка буфера", "permissionFirewall" to "Брандмауэр разрешений", "tlsChangeWarning" to "Смена сертификата TLS", "antiLlmEmotionShield" to "Блокировка AI/Replay", "strictBlindMode" to "Строгий слепой режим", "pqcHybridVault" to "Гибридное хранилище PQC"),
        "tr" to mapOf("storagePartitioning" to "Depolama Bölümleme", "supercookieGuard" to "Süper Çerez Kalkanı", "etagEviction" to "ETag Temizliği", "downloadOriginGuard" to "İndirme Koruması", "clipboardAutoClear" to "Pano Otomatik Temizleme", "permissionFirewall" to "İzin Güvenlik Duvarı", "tlsChangeWarning" to "TLS Değişim Uyarısı", "antiLlmEmotionShield" to "Anti-LLM/Replay Engelleyici", "strictBlindMode" to "Sıkı Kör Mod", "pqcHybridVault" to "PQC Hibrit Kasa"),
        "id" to mapOf("storagePartitioning" to "Partisi Penyimpanan", "supercookieGuard" to "Pelindung Supercookie", "etagEviction" to "Hapus ETag", "downloadOriginGuard" to "Pelindung Unduhan", "clipboardAutoClear" to "Bersihkan Clipboard Auto", "permissionFirewall" to "Firewall Izin Situs", "tlsChangeWarning" to "Peringatan Ganti TLS", "antiLlmEmotionShield" to "Blokir AI/Session Replay", "strictBlindMode" to "Mode Buta Ketat", "pqcHybridVault" to "Brankas Hibrida PQC"),
        "it" to mapOf("storagePartitioning" to "Partizione archiviazione", "supercookieGuard" to "Scudo supercookie", "etagEviction" to "Rimozione ETag", "downloadOriginGuard" to "Guardia download", "clipboardAutoClear" to "Auto-pulizia appunti", "permissionFirewall" to "Firewall permessi", "tlsChangeWarning" to "Avviso cambio TLS", "antiLlmEmotionShield" to "Blocco Anti-LLM/Replay", "strictBlindMode" to "Modalità cieca rigorosa", "pqcHybridVault" to "Cassaforte ibrida PQC"),
        "vi" to mapOf("storagePartitioning" to "Phân vùng lưu trữ", "supercookieGuard" to "Chắn Supercookie", "etagEviction" to "Loại bỏ ETag", "downloadOriginGuard" to "Bảo vệ tải xuống", "clipboardAutoClear" to "Tự xóa clipboard", "permissionFirewall" to "Tường lửa quyền", "tlsChangeWarning" to "Cảnh báo đổi TLS", "antiLlmEmotionShield" to "Chặn AI/Session Replay", "strictBlindMode" to "Chế độ ẩn nghiêm ngặt", "pqcHybridVault" to "Két lai PQC"),
        "th" to mapOf("storagePartitioning" to "แยกพื้นที่จัดเก็บ", "supercookieGuard" to "ป้องกันซุปเปอร์คุกกี้", "etagEviction" to "ลบ ETag ติดตาม", "downloadOriginGuard" to "ป้องกันดาวน์โหลดเสี่ยง", "clipboardAutoClear" to "ล้างคลิปบอร์ดอัตโนมัติ", "permissionFirewall" to "ไฟร์วอลล์สิทธิ์เว็บไซต์", "tlsChangeWarning" to "เตือนใบรับรอง TLS เปลี่ยน", "antiLlmEmotionShield" to "บล็อก AI/Replay", "strictBlindMode" to "โหมดปิดบังเข้มงวด", "pqcHybridVault" to "ตู้นิรภัยไฮบริด PQC"),
        "nl" to mapOf("storagePartitioning" to "Opslagpartitionering", "supercookieGuard" to "Supercookie-bescherming", "etagEviction" to "ETag-verwijdering", "downloadOriginGuard" to "Downloadbescherming", "clipboardAutoClear" to "Klembord auto-wissen", "permissionFirewall" to "Toestemmingsfirewall", "tlsChangeWarning" to "TLS-wijzigingsalert", "antiLlmEmotionShield" to "Anti-LLM/Replay-blokker", "strictBlindMode" to "Strikte blindmodus", "pqcHybridVault" to "PQC hybride kluis"),
        "pl" to mapOf("storagePartitioning" to "Partycjonowanie danych", "supercookieGuard" to "Ochrona supercookie", "etagEviction" to "Usuwanie ETag", "downloadOriginGuard" to "Ochrona pobrań", "clipboardAutoClear" to "Auto-czyszczenie schowka", "permissionFirewall" to "Zapora uprawnień", "tlsChangeWarning" to "Alert zmiany TLS", "antiLlmEmotionShield" to "Blokada AI/Replay", "strictBlindMode" to "Ścisły tryb ślepy", "pqcHybridVault" to "Hybrydowy sejf PQC")
    )

    fun title(key: String, locale: ActiveAppLocale, fallbackTitle: String): String {
        if (locale.code == "en" || locale.code == "bn") return fallbackTitle
        return titlesByLang[locale.code]?.get(key) ?: fallbackTitle
    }
}
