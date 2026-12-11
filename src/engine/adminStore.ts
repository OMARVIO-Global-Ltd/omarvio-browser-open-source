/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * OMARVIO BROWSER — Public Open-Audit Client Customization Stub
 * Proprietary internal administration, campaign presets, and backend sync modules
 * are excluded from the public audit repository.
 */

export type AdminRole = 'super_admin' | 'admin' | 'half_admin' | 'support';

export interface AdminUser {
  id: string;
  name: string;
  role: AdminRole;
  roleLabel: string;
  specialSecurityNumber: string;
  password: string;
  permissions: string[];
  status: 'Online' | 'Offline';
  lastLogin: string;
  avatar?: string;
}

export interface Advertisement {
  id: string;
  title: string;
  subtitle: string;
  imageUrl: string;
  targetUrl: string;
  position: 'bottom_banner' | 'home_card' | 'bottom_fold';
  active: boolean;
  date: string;
  clicks: number;
  views: number;
}

export interface AppCustomization {
  appName: string;
  slogan: string;
  urgentMessage: string;
  urgentMessageActive: boolean;
  urgentMessageType: 'info' | 'warning' | 'alert';
  adDisplayPosition: 'bottom_banner' | 'home_card' | 'disabled';
  isAdFolded: boolean;
}

export interface PrivacyAnalytics {
  totalVisitorsToday: number;
  visitorsGrowth: number;
  homeScreenOpens: number;
  homeGrowth: number;
  appDownloadsToday: number;
  downloadsGrowth: number;
  manualChecked: number;
  manualGrowth: number;
  malwareBlocked: number;
  suspiciousTrafficFiltered: number;
  searchEnginesUsage: { engine: string; percentage: number }[];
  platformDistribution: { platform: string; percentage: number; color: string }[];
  cloudflareStatus: {
    pages: number;
    workers: number;
    d1: number;
    kv: number;
    r2: number;
  };
}

const AUDIT_CUSTOMIZATION: AppCustomization = {
  appName: 'OMARVIO BROWSER',
  slogan: 'My Phone, My Data – Why Surrender It To Others!',
  urgentMessage: '',
  urgentMessageActive: false,
  urgentMessageType: 'info',
  adDisplayPosition: 'disabled',
  isAdFolded: false,
};

const AUDIT_ANALYTICS: PrivacyAnalytics = {
  totalVisitorsToday: 0,
  visitorsGrowth: 0,
  homeScreenOpens: 0,
  homeGrowth: 0,
  appDownloadsToday: 0,
  downloadsGrowth: 0,
  manualChecked: 0,
  manualGrowth: 0,
  malwareBlocked: 0,
  suspiciousTrafficFiltered: 0,
  searchEnginesUsage: [],
  platformDistribution: [],
  cloudflareStatus: { pages: 100, workers: 100, d1: 100, kv: 100, r2: 100 },
};

export function subscribeAdminStore(_cb: () => void): () => void {
  return () => {};
}

export function getAdminUsers(): AdminUser[] {
  return [];
}

export function saveAdminUsers(_users: AdminUser[]): void {}

export function authenticateAdmin(
  _securityNumber: string,
  _pass: string
): { success: boolean; user?: AdminUser; error?: string } {
  return { success: false, error: 'Not available in public open-audit build.' };
}

export function getActiveAdminSession(): null {
  return null;
}

export function logoutAdmin(): void {}

export function addAdminUser(newAdmin: Omit<AdminUser, 'id' | 'status' | 'lastLogin'>): AdminUser {
  return { ...newAdmin, id: 'audit-stub', status: 'Offline', lastLogin: '' };
}

export function deleteAdminUser(_id: string): void {}

export function updateAdminUser(_id: string, _updates: Partial<AdminUser>): void {}

export function getAdvertisements(): Advertisement[] {
  return [];
}

export function saveAdvertisements(_ads: Advertisement[]): void {}

export function addAdvertisement(newAd: Omit<Advertisement, 'id' | 'clicks' | 'views'>): Advertisement {
  return { ...newAd, id: 'audit-ad-stub', clicks: 0, views: 0 };
}

export function updateAdvertisement(_id: string, _updates: Partial<Advertisement>): void {}

export function toggleAdStatus(_id: string): void {}

export function deleteAdvertisement(_id: string): void {}

export function incrementAdClick(_id: string): void {}

export function incrementAdView(_id: string): void {}

export function getAppCustomization(): AppCustomization {
  return AUDIT_CUSTOMIZATION;
}

export function saveAppCustomization(_custom: AppCustomization): void {}

export function updateAppCustomization(_updates: Partial<AppCustomization>): void {}

export async function syncToCloudflareKV(_payload: {
  ads?: Advertisement[];
  customization?: AppCustomization;
}): Promise<boolean> {
  return false;
}

export async function pullFromCloudflareKV(): Promise<boolean> {
  return false;
}

export function getPrivacyAnalytics(): PrivacyAnalytics {
  return AUDIT_ANALYTICS;
}
