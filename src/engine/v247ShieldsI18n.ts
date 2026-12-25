/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * OMARVIO BROWSER — Compact 20-Language Labels for v2.0.48 (L29–L38 Shields & Personas)
 * Matches all 20 supported languages in AppI18n.kt identically.
 */

export interface V247LocaleLabels {
  sectionTitle: string;
  on: string;
  off: string;
  protects: string;
  whenOff: string;
  recommendedOn: string;
  defaultOff: string;
  personaTitle: string;
  wipeEphemeral: string;
}

const LABELS: Record<string, V247LocaleLabels> = {
  en: { sectionTitle: 'Advanced Shields (L29–L38)', on: 'ON', off: 'OFF', protects: 'Protects', whenOff: 'When to turn OFF', recommendedOn: 'Keep ON', defaultOff: 'Default OFF', personaTitle: 'Container Persona', wipeEphemeral: 'Wipe Ephemeral' },
  bn: { sectionTitle: 'উন্নত প্রাইভেসি শিল্ড (L29–L38)', on: 'চালু', off: 'বন্ধ', protects: 'সুরক্ষা', whenOff: 'কখন/কেন বন্ধ করবেন', recommendedOn: 'চালু রাখুন', defaultOff: 'ডিফল্ট বন্ধ', personaTitle: 'কন্টেইনার পার্সোনা', wipeEphemeral: 'ইফেমেরাল মুছুন' },
  hi: { sectionTitle: 'उन्नत शील्ड (L29–L38)', on: 'चालू', off: 'बंद', protects: 'सुरक्षा', whenOff: 'कब बंद करें', recommendedOn: 'चालू रखें', defaultOff: 'डिफ़ॉल्ट बंद', personaTitle: 'कंटेनर पर्सोना', wipeEphemeral: 'अस्थायी डेटा मिटाएं' },
  ar: { sectionTitle: 'الدروع المتقدمة (L29–L38)', on: 'تشغيل', off: 'إيقاف', protects: 'يحمي', whenOff: 'متى توقفه', recommendedOn: 'مُوصى بالتشغيل', defaultOff: 'مغلق افتراضياً', personaTitle: 'هوية الحاوية', wipeEphemeral: 'مسح المؤقت' },
  ur: { sectionTitle: 'جدید شیلڈز (L29–L38)', on: 'آن', off: 'آف', protects: 'تحفظ', whenOff: 'کب بند کریں', recommendedOn: 'آن رکھیں', defaultOff: 'ڈیفالٹ بند', personaTitle: 'کنٹینر پرسونا', wipeEphemeral: 'عارضی ڈیٹا مٹائیں' },
  es: { sectionTitle: 'Escudos Avanzados (L29–L38)', on: 'ON', off: 'OFF', protects: 'Protege', whenOff: 'Cuándo desactivar', recommendedOn: 'Mantener ON', defaultOff: 'OFF por defecto', personaTitle: 'Perfil de contenedor', wipeEphemeral: 'Borrar efímero' },
  fr: { sectionTitle: 'Boucliers Avancés (L29–L38)', on: 'ON', off: 'OFF', protects: 'Protège', whenOff: 'Quand désactiver', recommendedOn: 'Garder ON', defaultOff: 'OFF par défaut', personaTitle: 'Profil conteneur', wipeEphemeral: 'Effacer éphémère' },
  pt: { sectionTitle: 'Escudos Avançados (L29–L38)', on: 'ON', off: 'OFF', protects: 'Protege', whenOff: 'Quando desativar', recommendedOn: 'Manter ON', defaultOff: 'OFF padrão', personaTitle: 'Perfil contêiner', wipeEphemeral: 'Limpar efêmero' },
  de: { sectionTitle: 'Erweiterte Schilde (L29–L38)', on: 'AN', off: 'AUS', protects: 'Schützt', whenOff: 'Wann deaktivieren', recommendedOn: 'AN lassen', defaultOff: 'Standard AUS', personaTitle: 'Container-Profil', wipeEphemeral: 'Temporär löschen' },
  zh: { sectionTitle: '高级隐私护盾 (L29–L38)', on: '开启', off: '关闭', protects: '保护', whenOff: '何时关闭', recommendedOn: '建议开启', defaultOff: '默认关闭', personaTitle: '容器身份', wipeEphemeral: '清除临时会话' },
  ja: { sectionTitle: '高度シールド (L29–L38)', on: 'ON', off: 'OFF', protects: '保護', whenOff: 'オフにする場面', recommendedOn: 'ON推奨', defaultOff: '初期値OFF', personaTitle: 'コンテナプロファイル', wipeEphemeral: '一時データ消去' },
  ko: { sectionTitle: '고급 보호막 (L29–L38)', on: '켜짐', off: '꺼짐', protects: '보호', whenOff: '꺼야 할 때', recommendedOn: '켜기 권장', defaultOff: '기본 꺼짐', personaTitle: '컨테이너 프로필', wipeEphemeral: '임시 데이터 삭제' },
  ru: { sectionTitle: 'Расширенные щиты (L29–L38)', on: 'ВКЛ', off: 'ВЫКЛ', protects: 'Защита', whenOff: 'Когда выключить', recommendedOn: 'Держать ВКЛ', defaultOff: 'По умолч. ВЫКЛ', personaTitle: 'Профиль контейнера', wipeEphemeral: 'Очистить временный' },
  tr: { sectionTitle: 'Gelişmiş Kalkanlar (L29–L38)', on: 'AÇIK', off: 'KAPALI', protects: 'Korur', whenOff: 'Ne zaman kapatılır', recommendedOn: 'Açık tutun', defaultOff: 'Varsayılan KAPALI', personaTitle: 'Konteyner Profili', wipeEphemeral: 'Geçiciyi Temizle' },
  id: { sectionTitle: 'Perisai Lanjutan (L29–L38)', on: 'AKTIF', off: 'MATI', protects: 'Melindungi', whenOff: 'Kapan dimatikan', recommendedOn: 'Biarkan AKTIF', defaultOff: 'Default MATI', personaTitle: 'Profil Kontainer', wipeEphemeral: 'Hapus Sementara' },
  it: { sectionTitle: 'Scudi Avanzati (L29–L38)', on: 'ON', off: 'OFF', protects: 'Protegge', whenOff: 'Quando disattivare', recommendedOn: 'Tieni ON', defaultOff: 'OFF predefinito', personaTitle: 'Profilo contenitore', wipeEphemeral: 'Cancella effimero' },
  vi: { sectionTitle: 'Lá chắn nâng cao (L29–L38)', on: 'BẬT', off: 'TẮT', protects: 'Bảo vệ', whenOff: 'Khi nên tắt', recommendedOn: 'Nên BẬT', defaultOff: 'Mặc định TẮT', personaTitle: 'Hồ sơ vùng chứa', wipeEphemeral: 'Xóa tạm thời' },
  th: { sectionTitle: 'เกราะขั้นสูง (L29–L38)', on: 'เปิด', off: 'ปิด', protects: 'ปกป้อง', whenOff: 'เมื่อควรปิด', recommendedOn: 'ควรเปิดไว้', defaultOff: 'ค่าเริ่มต้นปิด', personaTitle: 'โปรไฟล์คอนเทนเนอร์', wipeEphemeral: 'ล้างชั่วคราว' },
  nl: { sectionTitle: 'Geavanceerde schilden (L29–L38)', on: 'AAN', off: 'UIT', protects: 'Beschermt', whenOff: 'Wanneer uitschakelen', recommendedOn: 'AAN laten', defaultOff: 'Standaard UIT', personaTitle: 'Containerprofiel', wipeEphemeral: 'Tijdelijk wissen' },
  pl: { sectionTitle: 'Zaawansowane osłony (L29–L38)', on: 'WŁ', off: 'WYŁ', protects: 'Chroni', whenOff: 'Kiedy wyłączyć', recommendedOn: 'Zostaw WŁ', defaultOff: 'Domyślnie WYŁ', personaTitle: 'Profil kontenera', wipeEphemeral: 'Wyczyść tymczasowe' },
};

const SHIELD_TITLES: Record<string, Record<string, string>> = {
  hi: { storagePartitioning: 'स्टोरेज पार्टिशनिंग', supercookieGuard: 'सुपरकुकी गार्ड', etagEviction: 'ETag फ़िल्टर', downloadOriginGuard: 'डाउनलोड सुरक्षा', clipboardAutoClear: 'क्लिपबोर्ड ऑटो-क्लीयर', permissionFirewall: 'परमिशन फ़ायरवॉल', tlsChangeWarning: 'TLS परिवर्तन चेतावनी', antiLlmEmotionShield: 'एंटी-LLM/रीप्ले ब्लॉकर', strictBlindMode: 'स्ट्रिक्ट ब्लाइंड मोड', pqcHybridVault: 'PQC हाइब्रिड वॉल्ट' },
  ar: { storagePartitioning: 'عزل التخزين', supercookieGuard: 'حماية السوبر كوكيز', etagEviction: 'تنظيف ETag', downloadOriginGuard: 'حارس التنزيلات', clipboardAutoClear: 'مسح الحافظة تلقائياً', permissionFirewall: 'جدار الأذونات', tlsChangeWarning: 'تحذير تغيير TLS', antiLlmEmotionShield: 'حظر تتبع الجلسات/AI', strictBlindMode: 'الوضع الأعمى الصارم', pqcHybridVault: 'خزنة PQC الهجينة' },
  ur: { storagePartitioning: 'اسٹوریج پارٹیشننگ', supercookieGuard: 'سپر کوکی گارڈ', etagEviction: 'ETag فلٹر', downloadOriginGuard: 'ڈاؤن لوڈ گارڈ', clipboardAutoClear: 'کلپ بورڈ آٹو کلیئر', permissionFirewall: 'پرمیشن فائر وال', tlsChangeWarning: 'TLS تبدیلی وارننگ', antiLlmEmotionShield: 'اینٹی LLM/ری پلے بلاکر', strictBlindMode: 'اسٹرکٹ بلائنڈ موڈ', pqcHybridVault: 'PQC ہائبرڈ والٹ' },
  es: { storagePartitioning: 'Partición de almacenamiento', supercookieGuard: 'Guardia supercookie', etagEviction: 'Limpieza ETag', downloadOriginGuard: 'Guardia de descargas', clipboardAutoClear: 'Auto-limpieza portapapeles', permissionFirewall: 'Cortafuegos de permisos', tlsChangeWarning: 'Alerta cambio TLS', antiLlmEmotionShield: 'Bloqueo Anti-LLM/Replay', strictBlindMode: 'Modo ciego estricto', pqcHybridVault: 'Bóveda híbrida PQC' },
  fr: { storagePartitioning: 'Partitionnement stockage', supercookieGuard: 'Garde supercookie', etagEviction: 'Suppression ETag', downloadOriginGuard: 'Garde téléchargements', clipboardAutoClear: 'Auto-effacement presse-papiers', permissionFirewall: 'Pare-feu permissions', tlsChangeWarning: 'Alerte changement TLS', antiLlmEmotionShield: 'Bloqueur Anti-LLM/Replay', strictBlindMode: 'Mode aveugle strict', pqcHybridVault: 'Coffre hybride PQC' },
  pt: { storagePartitioning: 'Partição de armazenamento', supercookieGuard: 'Proteção supercookie', etagEviction: 'Limpeza ETag', downloadOriginGuard: 'Proteção de downloads', clipboardAutoClear: 'Auto-limpar área transf.', permissionFirewall: 'Firewall de permissões', tlsChangeWarning: 'Alerta troca TLS', antiLlmEmotionShield: 'Bloqueio Anti-LLM/Replay', strictBlindMode: 'Modo cego estrito', pqcHybridVault: 'Cofre híbrido PQC' },
  de: { storagePartitioning: 'Speicher-Partitionierung', supercookieGuard: 'Supercookie-Schutz', etagEviction: 'ETag-Bereinigung', downloadOriginGuard: 'Download-Schutz', clipboardAutoClear: 'Zwischenablage auto-löschen', permissionFirewall: 'Berechtigungs-Firewall', tlsChangeWarning: 'TLS-Wechsel-Warnung', antiLlmEmotionShield: 'Anti-LLM/Replay-Blocker', strictBlindMode: 'Strikter Blindmodus', pqcHybridVault: 'PQC-Hybrid-Tresor' },
  zh: { storagePartitioning: '存储分区隔离', supercookieGuard: '超级 Cookie 防护', etagEviction: 'ETag 追踪清除', downloadOriginGuard: '危险下载防护', clipboardAutoClear: '剪贴板自动清除', permissionFirewall: '站点权限防火墙', tlsChangeWarning: 'TLS 证书变更警报', antiLlmEmotionShield: '反 AI/会话回放拦截', strictBlindMode: '严格盲化模式', pqcHybridVault: 'PQC 混合保险库' },
  ja: { storagePartitioning: 'ストレージ分離', supercookieGuard: 'スーパークッキー防止', etagEviction: 'ETag 追跡除去', downloadOriginGuard: '危険ダウンロード警告', clipboardAutoClear: 'クリップボード自動消去', permissionFirewall: '権限ファイアウォール', tlsChangeWarning: 'TLS 証明書変更警告', antiLlmEmotionShield: 'AI/リプレイ遮断', strictBlindMode: '厳格ブラインドモード', pqcHybridVault: 'PQC ハイブリッド保管庫' },
  ko: { storagePartitioning: '스토리지 격리', supercookieGuard: '슈퍼쿠키 차단', etagEviction: 'ETag 추적 제거', downloadOriginGuard: '위험 다운로드 경고', clipboardAutoClear: '클립보드 자동 삭제', permissionFirewall: '권한 방화벽', tlsChangeWarning: 'TLS 인증서 변경 경고', antiLlmEmotionShield: 'AI/리플레이 차단', strictBlindMode: '엄격 블라인드 모드', pqcHybridVault: 'PQC 하이브리드 금고' },
  ru: { storagePartitioning: 'Изоляция хранилища', supercookieGuard: 'Защита от суперкуки', etagEviction: 'Очистка ETag', downloadOriginGuard: 'Защита загрузок', clipboardAutoClear: 'Автоочистка буфера', permissionFirewall: 'Брандмауэр разрешений', tlsChangeWarning: 'Смена сертификата TLS', antiLlmEmotionShield: 'Блокировка AI/Replay', strictBlindMode: 'Строгий слепой режим', pqcHybridVault: 'Гибридное хранилище PQC' },
  tr: { storagePartitioning: 'Depolama Bölümleme', supercookieGuard: 'Süper Çerez Kalkanı', etagEviction: 'ETag Temizliği', downloadOriginGuard: 'İndirme Koruması', clipboardAutoClear: 'Pano Otomatik Temizleme', permissionFirewall: 'İzin Güvenlik Duvarı', tlsChangeWarning: 'TLS Değişim Uyarısı', antiLlmEmotionShield: 'Anti-LLM/Replay Engelleyici', strictBlindMode: 'Sıkı Kör Mod', pqcHybridVault: 'PQC Hibrit Kasa' },
  id: { storagePartitioning: 'Partisi Penyimpanan', supercookieGuard: 'Pelindung Supercookie', etagEviction: 'Hapus ETag', downloadOriginGuard: 'Pelindung Unduhan', clipboardAutoClear: 'Bersihkan Clipboard Auto', permissionFirewall: 'Firewall Izin Situs', tlsChangeWarning: 'Peringatan Ganti TLS', antiLlmEmotionShield: 'Blokir AI/Session Replay', strictBlindMode: 'Mode Buta Ketat', pqcHybridVault: 'Brankas Hibrida PQC' },
  it: { storagePartitioning: 'Partizione archiviazione', supercookieGuard: 'Scudo supercookie', etagEviction: 'Rimozione ETag', downloadOriginGuard: 'Guardia download', clipboardAutoClear: 'Auto-pulizia appunti', permissionFirewall: 'Firewall permessi', tlsChangeWarning: 'Avviso cambio TLS', antiLlmEmotionShield: 'Blocco Anti-LLM/Replay', strictBlindMode: 'Modalità cieca rigorosa', pqcHybridVault: 'Cassaforte ibrida PQC' },
  vi: { storagePartitioning: 'Phân vùng lưu trữ', supercookieGuard: 'Chắn Supercookie', etagEviction: 'Loại bỏ ETag', downloadOriginGuard: 'Bảo vệ tải xuống', clipboardAutoClear: 'Tự xóa clipboard', permissionFirewall: 'Tường lửa quyền', tlsChangeWarning: 'Cảnh báo đổi TLS', antiLlmEmotionShield: 'Chặn AI/Session Replay', strictBlindMode: 'Chế độ ẩn nghiêm ngặt', pqcHybridVault: 'Két lai PQC' },
  th: { storagePartitioning: 'แยกพื้นที่จัดเก็บ', supercookieGuard: 'ป้องกันซุปเปอร์คุกกี้', etagEviction: 'ลบ ETag ติดตาม', downloadOriginGuard: 'ป้องกันดาวน์โหลดเสี่ยง', clipboardAutoClear: 'ล้างคลิปบอร์ดอัตโนมัติ', permissionFirewall: 'ไฟร์วอลล์สิทธิ์เว็บไซต์', tlsChangeWarning: 'เตือนใบรับรอง TLS เปลี่ยน', antiLlmEmotionShield: 'บล็อก AI/Replay', strictBlindMode: 'โหมดปิดบังเข้มงวด', pqcHybridVault: 'ตู้นิรภัยไฮบริด PQC' },
  nl: { storagePartitioning: 'Opslagpartitionering', supercookieGuard: 'Supercookie-bescherming', etagEviction: 'ETag-verwijdering', downloadOriginGuard: 'Downloadbescherming', clipboardAutoClear: 'Klembord auto-wissen', permissionFirewall: 'Toestemmingsfirewall', tlsChangeWarning: 'TLS-wijzigingsalert', antiLlmEmotionShield: 'Anti-LLM/Replay-blokker', strictBlindMode: 'Strikte blindmodus', pqcHybridVault: 'PQC hybride kluis' },
  pl: { storagePartitioning: 'Partycjonowanie danych', supercookieGuard: 'Ochrona supercookie', etagEviction: 'Usuwanie ETag', downloadOriginGuard: 'Ochrona pobrań', clipboardAutoClear: 'Auto-czyszczenie schowka', permissionFirewall: 'Zapora uprawnień', tlsChangeWarning: 'Alert zmiany TLS', antiLlmEmotionShield: 'Blokada AI/Replay', strictBlindMode: 'Ścisły tryb ślepy', pqcHybridVault: 'Hybrydowy sejf PQC' },
};

export function getV247LocaleLabels(langCode?: string): V247LocaleLabels {
  const code = String(langCode || 'en').slice(0, 2).toLowerCase();
  return LABELS[code] || LABELS.en;
}

export function getLocalizedV247ShieldTitle(id: string, langCode: string | undefined, fallbackEn: string, fallbackBn: string): string {
  const code = String(langCode || 'en').slice(0, 2).toLowerCase();
  if (code === 'bn') return fallbackBn;
  if (code === 'en') return fallbackEn;
  return SHIELD_TITLES[code]?.[id] || fallbackEn;
}
