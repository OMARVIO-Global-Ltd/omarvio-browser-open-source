/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * OMARVIO BROWSER - Module M1 Search Gateway Adapter Types
 */

export type SearchResultCategory =
  | 'all'
  | 'news'
  | 'wiki'
  | 'tech'
  | 'video'
  | 'image'
  | 'doc';

export interface SearchResultItem {
  title: string;
  url: string;
  displayUrl: string;
  snippet: string;
  category?: SearchResultCategory;
  thumbnail?: string;
  mimeType?: string;
  source?: string;
  sources?: string[];
  score?: number;
  publishedAt?: string;
}

export interface SearchKnowledgeSummary {
  title: string;
  summary: string;
  url: string;
  source: string;
  thumbnail?: string;
}

export interface SearchResponse {
  engine: string;
  query: string;
  results: SearchResultItem[];
  knowledge?: SearchKnowledgeSummary | null;
  meta: {
    page: number;
    tookMs: number;
    fallbackUsed?: boolean;
    cached?: boolean;
    sourcesQueried?: string[];
    sourcesResponded?: string[];
    sourceCounts?: Record<string, number>;
    totalBeforeDedup?: number;
  };
}

export interface SearchEngineAdapter {
  id: string;
  name: string;
  search(query: string, page?: number, lang?: string): Promise<SearchResultItem[]>;
}
