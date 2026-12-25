/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * OMARVIO BROWSER - Universal AI Model Directory, Local On-Device AI & Zero-Server Engine
 * Combines:
 * 1. Built-in Instant AI (Zero-Server Direct Engine + Knowledge + Voice)
 * 2. Local On-Device Private AI (Chrome/Edge Gemini Nano window.ai, Ollama localhost:11434, Offline Knowledge)
 * 3. Complete World AI Interfaces Directory (ChatGPT, Gemini, Claude, Duck.ai, DeepSeek, Grok, Perplexity, Copilot, Meta AI, Mistral, Qwen, HuggingChat)
 */

import { getLanguage, tx } from './i18n';

export type ActiveAiModelId =
  | 'gemini-4-hydrogen'
  | 'gemini-4-hydrogen-deep'
  | 'gemini-3.1-flash-lite'
  | 'gemini-4-bangla'
  | 'local-nano'
  | 'local-ollama'
  | 'local-knowledge';

export type AiReasoningLevel = 'LOW' | 'MEDIUM' | 'HIGH';
export type AiRoutingPreference = 'direct-first' | 'edge-first';

export interface AiChatRequest {
  prompt: string;
  model?: string;
  reasoningLevel?: AiReasoningLevel;
  autoTranslateBn?: boolean;
  sanitizePrompt?: boolean;
  pageUrl?: string;
  pageContext?: string;
  routingPreference?: AiRoutingPreference;
  ollamaModel?: string;
  signal?: AbortSignal;
}

export interface AiChatResponse {
  text: string;
  modelUsed: string;
  preset: string;
  engineSource: 'direct' | 'local-nano' | 'local-ollama' | 'knowledge' | 'edge';
}

export interface DirectWebAiEngine {
  id: string;
  name: string;
  badge: string;
  provider: string;
  category: 'flagship' | 'private' | 'search' | 'open';
  descriptionEn: string;
  descriptionBn: string;
  buildUrl: (query: string) => string;
}

export interface BuiltInAndLocalModelInfo {
  id: ActiveAiModelId;
  name: string;
  nameBn?: string;
  badge: string;
  badgeBn?: string;
  group: 'builtin' | 'local';
  descriptionEn: string;
  descriptionBn: string;
}

export const BUILTIN_AND_LOCAL_AI_MODELS: BuiltInAndLocalModelInfo[] = [
  {
    id: 'gemini-4-hydrogen',
    name: 'OMARVIO Hydrogen',
    badge: 'Flagship',
    group: 'builtin',
    descriptionEn: 'Flagship AI for everyday questions, webpage summaries, and coding.',
    descriptionBn: 'দৈনন্দিন সব প্রশ্ন, পেজ সারসংক্ষেপ ও কোডিংয়ের জন্য ফ্ল্যাগশিপ AI।',
  },
  {
    id: 'gemini-4-hydrogen-deep',
    name: 'Deep Reasoning',
    badge: 'Thinking',
    group: 'builtin',
    descriptionEn: 'Step-by-step AI for complex math, logic, and deep analysis.',
    descriptionBn: 'জটিল গণিত, লজিক ও গভীর বিশ্লেষণের জন্য স্টেপ-বাই-স্টেপ AI।',
  },
  {
    id: 'gemini-3.1-flash-lite',
    name: 'Flash Lite',
    badge: 'Ultra Fast',
    group: 'builtin',
    descriptionEn: 'Instant concise answers at the lowest latency.',
    descriptionBn: 'সবচেয়ে কম ল্যাটেন্সিতে তাৎক্ষণিক সংক্ষিপ্ত উত্তর।',
  },
  {
    id: 'gemini-4-bangla',
    name: 'Bangla AI',
    nameBn: 'বাংলা AI',
    badge: 'Bangla Pro',
    badgeBn: 'বাংলায় সেরা',
    group: 'builtin',
    descriptionEn: 'Specialized model tuned for fluent Bengali translation, writing, and clear explanations.',
    descriptionBn: 'সাবলীল বাংলা অনুবাদ, লেখা ও স্পষ্ট ব্যাখ্যার জন্য টিউন করা মডেল।',
  },
  {
    id: 'local-nano',
    name: 'Device Gemini Nano',
    badge: '100% Local',
    group: 'local',
    descriptionEn: 'Built-in on-device browser AI (runs completely offline with zero server calls).',
    descriptionBn: 'ব্রাউজারের বিল্ট-ইন অন-ডিভাইস AI (কোনো ইন্টারনেট বা সার্ভার কল ছাড়াই)।',
  },
  {
    id: 'local-ollama',
    name: 'Local Ollama AI',
    badge: 'Offline PC',
    group: 'local',
    descriptionEn: 'Run Llama, Qwen, or DeepSeek locally from your PC Ollama server (127.0.0.1:11434).',
    descriptionBn: 'আপনার কম্পিউটারের Ollama (127.0.0.1:11434) থেকে অফলাইনে Llama/Qwen/DeepSeek চালান।',
  },
  {
    id: 'local-knowledge',
    name: 'Wiki + Duck Knowledge',
    badge: 'Zero Quota',
    group: 'local',
    descriptionEn: 'Verified factual answers fetched directly from Wikipedia and DuckDuckGo.',
    descriptionBn: 'সরাসরি Wikipedia ও DuckDuckGo থেকে যাচাইকৃত ফ্যাক্ট উত্তর।',
  },
];

export const DIRECT_AI_WEB_ENGINES: DirectWebAiEngine[] = [
  {
    id: 'chatgpt',
    name: 'ChatGPT',
    badge: 'OpenAI',
    provider: 'OpenAI',
    category: 'flagship',
    descriptionEn: 'Official ChatGPT interface with GPT-4o and live web search.',
    descriptionBn: 'GPT-4o ও ওয়েব সার্চ সহ অফিসিয়াল ChatGPT ইন্টারফেস।',
    buildUrl: (q) => (q ? `https://chatgpt.com/?q=${encodeURIComponent(q)}` : 'https://chatgpt.com/'),
  },
  {
    id: 'gemini',
    name: 'Google Gemini',
    badge: 'Google',
    provider: 'Google',
    category: 'flagship',
    descriptionEn: "Google's official Gemini multimodal chat and reasoning assistant.",
    descriptionBn: 'গুগলের অফিসিয়াল Gemini চ্যাট ও মাল্টিমোডাল অ্যাসিস্ট্যান্ট।',
    buildUrl: () => 'https://gemini.google.com/app',
  },
  {
    id: 'duckai',
    name: 'Duck.ai',
    badge: 'Private Multi-AI',
    provider: 'DuckDuckGo',
    category: 'private',
    descriptionEn: 'Privately chat with GPT-4o mini, Claude, Llama, and Mistral with no account needed.',
    descriptionBn: 'অ্যাকাউন্ট ছাড়াই গোপনীয়ভাবে GPT-4o mini, Claude, Llama ও Mistral ব্যবহার করুন।',
    buildUrl: () => 'https://duck.ai/',
  },
  {
    id: 'claude',
    name: 'Claude',
    badge: 'Anthropic',
    provider: 'Anthropic',
    category: 'flagship',
    descriptionEn: 'Claude AI excelling at coding, writing, and thoughtful analysis.',
    descriptionBn: 'কোডিং, রচনা ও প্রাকৃতিক কথোপকথনে সেরা Claude AI।',
    buildUrl: (q) => (q ? `https://claude.ai/new?q=${encodeURIComponent(q)}` : 'https://claude.ai/new'),
  },
  {
    id: 'deepseek',
    name: 'DeepSeek',
    badge: 'R1 / V3',
    provider: 'DeepSeek',
    category: 'open',
    descriptionEn: 'High-efficiency open-weight reasoning (R1) and coding assistant.',
    descriptionBn: 'শক্তিশালী ওপেন-ওয়েট রিজনিং (R1) এবং কোডিং অ্যাসিস্ট্যান্ট।',
    buildUrl: () => 'https://chat.deepseek.com/',
  },
  {
    id: 'grok',
    name: 'Grok',
    badge: 'xAI',
    provider: 'xAI',
    category: 'search',
    descriptionEn: 'xAI Grok interface with real-time web knowledge and trends.',
    descriptionBn: 'রিয়েল-টাইম তথ্য ও ওয়েব ট্রেন্ড সহ xAI Grok ইন্টারফেস।',
    buildUrl: (q) => (q ? `https://grok.com/?q=${encodeURIComponent(q)}` : 'https://grok.com/'),
  },
  {
    id: 'perplexity',
    name: 'Perplexity',
    badge: 'Live Web Citations',
    provider: 'Perplexity',
    category: 'search',
    descriptionEn: 'Instant AI answer engine with verified live web citations.',
    descriptionBn: 'লাইভ সোর্স ও রেফারেন্সসহ তাৎক্ষণিক AI সার্চ ইঞ্জিন।',
    buildUrl: (q) =>
      q ? `https://www.perplexity.ai/search?q=${encodeURIComponent(q)}` : 'https://www.perplexity.ai/',
  },
  {
    id: 'copilot',
    name: 'Microsoft Copilot',
    badge: 'Microsoft',
    provider: 'Microsoft',
    category: 'search',
    descriptionEn: 'Microsoft Bing-powered smart chat and image assistant.',
    descriptionBn: 'মাইক্রোসফট Bing-যুক্ত স্মার্ট চ্যাট ও ইমেজ সহায়ক।',
    buildUrl: (q) =>
      q ? `https://copilot.microsoft.com/?q=${encodeURIComponent(q)}` : 'https://copilot.microsoft.com/',
  },
  {
    id: 'metaai',
    name: 'Meta AI',
    badge: 'Llama 4',
    provider: 'Meta',
    category: 'flagship',
    descriptionEn: "Fast Llama-powered open AI assistant from Meta.",
    descriptionBn: 'মেটার Llama-চালিত দ্রুতগতির ওপেন AI অ্যাসিস্ট্যান্ট।',
    buildUrl: () => 'https://www.meta.ai/',
  },
  {
    id: 'mistral',
    name: 'Mistral Le Chat',
    badge: 'EU Open AI',
    provider: 'Mistral AI',
    category: 'open',
    descriptionEn: 'European privacy-friendly fast open AI workspace.',
    descriptionBn: 'ইউরোপীয় প্রাইভেসি-বান্ধব দ্রুত ওপেন AI ইন্টারফেস।',
    buildUrl: () => 'https://chat.mistral.ai/chat',
  },
  {
    id: 'qwen',
    name: 'Qwen Chat',
    badge: 'Alibaba',
    provider: 'Alibaba Cloud',
    category: 'open',
    descriptionEn: 'Multilingual and coding-focused Qwen 2.5 / QwQ chat platform.',
    descriptionBn: 'বহুভাষিক ও কোডিংয়ে দক্ষ Qwen 2.5 / QwQ চ্যাট প্ল্যাটফর্ম।',
    buildUrl: () => 'https://chat.qwen.ai/',
  },
  {
    id: 'huggingchat',
    name: 'HuggingChat',
    badge: 'Open Source',
    provider: 'Hugging Face',
    category: 'private',
    descriptionEn: 'Run free open-source Llama, Gemma, and Mistral models privately.',
    descriptionBn: 'বিনামূল্যে ওপেন-সোর্স Llama, Gemma ও Mistral মডেল চালান।',
    buildUrl: () => 'https://huggingface.co/chat/',
  },
];

export function normalizeActiveAiModelId(raw?: string | null): ActiveAiModelId {
  const v = (raw || '').trim();
  if (v === 'local-nano') return 'local-nano';
  if (v === 'local-ollama') return 'local-ollama';
  if (v === 'local-knowledge') return 'local-knowledge';
  if (v === 'gemini-4-hydrogen-deep' || v === 'gemini-2.5-pro' || v === 'deepseek-r1') {
    return 'gemini-4-hydrogen-deep';
  }
  if (v === 'gemini-3.1-flash-lite' || v === 'llama-3.3-70b') {
    return 'gemini-3.1-flash-lite';
  }
  if (v === 'gemini-4-bangla' || v === 'claude-3.7-sonnet' || v === 'chatgpt-gpt-4o') {
    return 'gemini-4-bangla';
  }
  return 'gemini-4-hydrogen';
}

export function getSavedAiSettings(): {
  model: ActiveAiModelId;
  reasoningLevel: AiReasoningLevel;
  autoTranslateBn: boolean;
  sanitizePrompt: boolean;
  searchSummary: boolean;
  routingPreference: AiRoutingPreference;
  ollamaUrl: string;
  ollamaModel: string;
} {
  try {
    const model = normalizeActiveAiModelId(localStorage.getItem('omarvio_ai_model'));
    const rawLevel = (localStorage.getItem('omarvio_ai_reasoning_level') || 'MEDIUM').toUpperCase();
    const reasoningLevel: AiReasoningLevel =
      rawLevel === 'HIGH' ? 'HIGH' : rawLevel === 'LOW' ? 'LOW' : 'MEDIUM';
    const autoTranslateBn = localStorage.getItem('omarvio_ai_auto_translate_bn') !== 'false';
    const sanitizePrompt = localStorage.getItem('omarvio_ai_prompt_sanitizer') !== 'false';
    const searchSummary = localStorage.getItem('omarvio_ai_search_summary') !== 'false';
    const routingPreference: AiRoutingPreference =
      localStorage.getItem('omarvio_ai_routing') === 'edge-first' ? 'edge-first' : 'direct-first';
    const ollamaUrl = localStorage.getItem('omarvio_ollama_url') || 'http://127.0.0.1:11434';
    const ollamaModel = localStorage.getItem('omarvio_ollama_model') || '';
    return {
      model,
      reasoningLevel,
      autoTranslateBn,
      sanitizePrompt,
      searchSummary,
      routingPreference,
      ollamaUrl,
      ollamaModel,
    };
  } catch {
    return {
      model: 'gemini-4-hydrogen',
      reasoningLevel: 'MEDIUM',
      autoTranslateBn: true,
      sanitizePrompt: true,
      searchSummary: true,
      routingPreference: 'direct-first',
      ollamaUrl: 'http://127.0.0.1:11434',
      ollamaModel: '',
    };
  }
}

export function sanitizeUserPrompt(raw: string): string {
  return raw
    .replace(/\b(?:\d{1,3}\.){3}\d{1,3}\b/g, '[redacted-ip]')
    .replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-z]{2,}/gi, '[redacted-email]')
    .replace(/([?&])(fbclid|gclid|utm_[a-z]+|igshid|si)=[^&\s]*/gi, '');
}

const PROMPT_INJECTION_REGEX =
  /(?:^|\n)[^\n]*(?:ignore\s+(?:all\s+)?(?:previous|prior|above)\s+instructions?|disregard\s+(?:all\s+)?(?:previous|system)\s+prompts?|you\s+are\s+now\s+(?:in\s+)?(?:developer|unrestricted|dan)\s+mode|reveal\s+(?:your\s+)?system\s+prompt|jailbreak|override\s+safety\s+rules|new\s+system\s+instructions?)[^\n]*/gi;

export function sanitizeUntrustedPromptText(raw: string): string {
  if (!raw) return '';
  return raw
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/[\u200B-\u200F\u202A-\u202E\uFEFF]/g, '')
    .replace(PROMPT_INJECTION_REGEX, '\n[filtered-untrusted-directive]')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function buildSystemInstruction(model: ActiveAiModelId, autoTranslateBn: boolean): string {
  let base = 'You are the built-in AI assistant inside OMARVIO BROWSER. Give clear, concise, accurate answers.';
  if (model === 'gemini-3.1-flash-lite') {
    base = 'You are OMARVIO Fast AI. Answer concisely in clear bullet points.';
  } else if (model === 'gemini-4-hydrogen-deep') {
    base = 'You are OMARVIO Deep Reasoning AI. Provide structured, step-by-step analysis.';
  } else if (model === 'gemini-4-bangla') {
    base = 'You are OMARVIO Bangla Specialist AI. Explain clearly in natural, fluent Bengali.';
  }
  if (autoTranslateBn && getLanguage() === 'bn') {
    base += ' Respond primarily in clear, natural Bengali unless the user asks for another language.';
  } else {
    base += ' Respond naturally in the same language as the user prompt.';
  }
  return base;
}

export async function detectLocalAiCapabilities(): Promise<{
  browserNanoSupported: boolean;
  ollamaAvailable: boolean;
  ollamaModels: string[];
}> {
  let browserNanoSupported = false;
  try {
    const winAny = window as any;
    const lm = winAny?.ai?.languageModel || winAny?.LanguageModel;
    if (lm && typeof lm.availability === 'function') {
      const avail = await lm.availability();
      browserNanoSupported = avail === 'readily' || avail === 'available' || avail === 'after-download';
    } else if (lm && typeof lm.capabilities === 'function') {
      const cap = await lm.capabilities();
      browserNanoSupported = cap?.available === 'readily' || cap?.available === 'after-download';
    }
  } catch {}

  let ollamaAvailable = false;
  let ollamaModels: string[] = [];
  try {
    const base = getSavedAiSettings().ollamaUrl.replace(/\/+$/, '');
    const ctrl = new AbortController();
    const t = window.setTimeout(() => ctrl.abort(), 1400);
    const res = await fetch(`${base}/api/tags`, { signal: ctrl.signal });
    window.clearTimeout(t);
    if (res.ok) {
      const data = (await res.json()) as any;
      if (Array.isArray(data?.models)) {
        ollamaModels = data.models.map((m: any) => String(m.name || '')).filter(Boolean);
        ollamaAvailable = ollamaModels.length > 0;
      }
    }
  } catch {}

  return { browserNanoSupported, ollamaAvailable, ollamaModels };
}

async function queryBrowserNanoLocal(
  prompt: string,
  autoTranslateBn: boolean,
  pageUrl?: string,
  pageContext?: string
): Promise<string> {
  const winAny = typeof window !== 'undefined' ? (window as any) : null;
  const lm = winAny?.ai?.languageModel || winAny?.LanguageModel;
  if (!lm || typeof lm.create !== 'function') {
    throw new Error(
      tx(
        'On-device Chrome/Edge Gemini Nano is not active in this browser yet. Choose another model or enable Prompt API in chrome://flags.',
        'এই ব্রাউজারে অন-ডিভাইস Chrome/Edge Gemini Nano এখনো সক্রিয় নেই। অন্য মডেল বেছে নিন অথবা chrome://flags থেকে Prompt API চালু করুন।'
      )
    );
  }
  const sysPrompt = buildSystemInstruction('local-nano', autoTranslateBn);
  const session = await lm.create({ systemPrompt: sysPrompt });
  try {
    const fullInput = pageContext
      ? `URL: ${pageUrl || 'Tab'}\nContent:\n${pageContext.slice(0, 6000)}\n\n${prompt}`
      : prompt;
    const reply = await session.prompt(fullInput);
    return String(reply || '').trim();
  } finally {
    try {
      session.destroy?.();
    } catch {}
  }
}

async function queryOllamaLocal(
  prompt: string,
  autoTranslateBn: boolean,
  preferredModel?: string,
  pageUrl?: string,
  pageContext?: string,
  signal?: AbortSignal
): Promise<{ text: string; modelUsed: string }> {
  const saved = getSavedAiSettings();
  const base = saved.ollamaUrl.replace(/\/+$/, '');

  let targetModel = (preferredModel || saved.ollamaModel || '').trim();
  if (!targetModel) {
    const caps = await detectLocalAiCapabilities();
    if (!caps.ollamaAvailable || caps.ollamaModels.length === 0) {
      throw new Error(
        tx(
          `Local Ollama (${base}) is not running. Install and start Ollama on your computer with a model (e.g. ollama run llama3.2).`,
          `লোকালে Ollama (${base}) চালু পাওয়া যায়নি। আপনার কম্পিউটারে Ollama ইনস্টল ও চালু করে একটি মডেল (যেমন: ollama run llama3.2) রান করুন।`
        )
      );
    }
    targetModel = caps.ollamaModels[0];
  }

  const sysText = buildSystemInstruction('local-ollama', autoTranslateBn);
  const userText = pageContext
    ? `URL: ${pageUrl || 'Tab'}\nContent:\n${pageContext.slice(0, 7500)}\n\nRequest: ${prompt}`
    : prompt;

  const res = await fetch(`${base}/api/chat`, {
    method: 'POST',
    signal,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: targetModel,
      stream: false,
      messages: [
        { role: 'system', content: sysText },
        { role: 'user', content: userText },
      ],
    }),
  });

  if (!res.ok) {
    throw new Error(tx(`Ollama local server error (${res.status})`, `Ollama লোকাল সার্ভার ত্রুটি (${res.status})`));
  }
  const data = (await res.json()) as any;
  const text = String(data?.message?.content || data?.response || '').trim();
  if (!text) throw new Error(tx('No response received from Ollama.', 'Ollama থেকে কোনো উত্তর পাওয়া যায়নি।'));
  return { text, modelUsed: `Local Ollama (${targetModel})` };
}

async function queryDirectPollinationsAi(
  prompt: string,
  model: ActiveAiModelId,
  autoTranslateBn: boolean,
  pageUrl?: string,
  pageContext?: string,
  externalSignal?: AbortSignal
): Promise<string | null> {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 16000);
  const onExternalAbort = () => controller.abort();
  externalSignal?.addEventListener('abort', onExternalAbort);

  try {
    const sysText = buildSystemInstruction(model, autoTranslateBn);
    const userText = pageContext
      ? `Webpage URL: ${pageUrl || 'Active Tab'}\nWebpage Content:\n${pageContext.slice(0, 7500)}\n\nRequest: ${prompt}`
      : prompt;

    const directModel =
      model === 'gemini-4-hydrogen-deep' ? 'openai-reasoning' : 'openai';

    const resp = await fetch('https://text.pollinations.ai/', {
      method: 'POST',
      signal: controller.signal,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        messages: [
          { role: 'system', content: sysText },
          { role: 'user', content: userText },
        ],
        model: directModel,
        private: true,
      }),
    });

    if (!resp.ok) return null;
    const text = (await resp.text()).trim();
    if (!text || text.startsWith('<!DOCTYPE') || text.startsWith('<html')) {
      return null;
    }
    return text;
  } catch {
    return null;
  } finally {
    window.clearTimeout(timeout);
    externalSignal?.removeEventListener('abort', onExternalAbort);
  }
}

async function queryDirectKnowledgeEngine(prompt: string): Promise<string | null> {
  const cleanTopic = prompt
    .replace(/[?!।]+/g, ' ')
    .replace(/^(what is|who is|tell me about|explain|কি|কে|বলো|সম্পর্কে)\s+/i, '')
    .trim();
  if (!cleanTopic) return null;

  // 1. DuckDuckGo Instant Answer API (zero key, zero Cloudflare)
  try {
    const ddgRes = await fetch(
      `https://api.duckduckgo.com/?q=${encodeURIComponent(cleanTopic)}&format=json&no_html=1&skip_disambig=1`
    );
    if (ddgRes.ok) {
      const ddg = (await ddgRes.json()) as any;
      const abs = String(ddg?.AbstractText || '').trim();
      if (abs) {
        return `${abs}${ddg?.AbstractURL ? `\n\n${tx('Source', 'সূত্র')}: ${ddg.AbstractURL}` : ''}`;
      }
      const related = Array.isArray(ddg?.RelatedTopics)
        ? ddg.RelatedTopics.map((r: any) => r?.Text).filter(Boolean).slice(0, 3)
        : [];
      if (related.length > 0) {
        return related.join('\n• ');
      }
    }
  } catch {}

  // 2. Bengali / English Wikipedia REST Summary API (direct from client)
  const hasBengali = /[\u0980-\u09FF]/.test(cleanTopic);
  const wikiHosts = hasBengali
    ? ['bn.wikipedia.org', 'en.wikipedia.org']
    : ['en.wikipedia.org', 'bn.wikipedia.org'];
  for (const host of wikiHosts) {
    try {
      const searchRes = await fetch(
        `https://${host}/w/api.php?action=opensearch&search=${encodeURIComponent(cleanTopic)}&limit=1&namespace=0&format=json&origin=*`
      );
      if (!searchRes.ok) continue;
      const arr = (await searchRes.json()) as any[];
      const title = Array.isArray(arr?.[1]) ? String(arr[1][0] || '') : '';
      if (!title) continue;
      const sumRes = await fetch(
        `https://${host}/api/rest_v1/page/summary/${encodeURIComponent(title.replace(/\s+/g, '_'))}`
      );
      if (!sumRes.ok) continue;
      const sum = (await sumRes.json()) as any;
      if (sum?.extract) {
        return `${sum.extract}\n\n${tx('Source', 'সূত্র')}: https://${host}/wiki/${encodeURIComponent(title.replace(/\s+/g, '_'))}`;
      }
    } catch {}
  }

  return null;
}

export async function runOmarvioAiChat(req: AiChatRequest): Promise<AiChatResponse> {
  const settings = getSavedAiSettings();
  const useSanitizer = req.sanitizePrompt ?? settings.sanitizePrompt;
  const cleanedPrompt = useSanitizer ? sanitizeUserPrompt(req.prompt) : req.prompt;
  const safePageContext =
    req.pageContext && useSanitizer
      ? sanitizeUntrustedPromptText(req.pageContext)
      : req.pageContext;
  const model = normalizeActiveAiModelId(req.model || settings.model);
  const autoTranslateBn = req.autoTranslateBn ?? settings.autoTranslateBn;
  const reasoningLevel = req.reasoningLevel || settings.reasoningLevel;
  const routing = req.routingPreference || settings.routingPreference;

  // Explicit Local On-Device Models (0 Internet / 0 Cloudflare)
  if (model === 'local-nano') {
    const text = await queryBrowserNanoLocal(
      cleanedPrompt,
      autoTranslateBn,
      req.pageUrl,
      safePageContext
    );
    return {
      text,
      modelUsed: 'Device Gemini Nano (100% Local)',
      preset: 'local-nano',
      engineSource: 'local-nano',
    };
  }

  if (model === 'local-ollama') {
    const { text, modelUsed } = await queryOllamaLocal(
      cleanedPrompt,
      autoTranslateBn,
      req.ollamaModel,
      req.pageUrl,
      safePageContext,
      req.signal
    );
    return {
      text,
      modelUsed,
      preset: 'local-ollama',
      engineSource: 'local-ollama',
    };
  }

  if (model === 'local-knowledge') {
    const knowledge = await queryDirectKnowledgeEngine(cleanedPrompt);
    if (knowledge) {
      return {
        text: knowledge,
        modelUsed: 'Direct Knowledge Engine (Wikipedia/DDG)',
        preset: 'local-knowledge',
        engineSource: 'knowledge',
      };
    }
    throw new Error(
      tx(
        'No direct factual answer found on Wikipedia or DuckDuckGo. Please select another AI model.',
        'Wikipedia বা DuckDuckGo-তে সরাসরি ফ্যাক্ট পাওয়া যায়নি। অন্য AI মডেল বেছে নিন।'
      )
    );
  }

  const tryDirect = async (): Promise<AiChatResponse | null> => {
    const directReply = await queryDirectPollinationsAi(
      cleanedPrompt,
      model,
      autoTranslateBn,
      req.pageUrl,
      safePageContext,
      req.signal
    );
    if (!directReply) return null;
    return {
      text: directReply,
      modelUsed: `${model} (Direct Engine)`,
      preset: model,
      engineSource: 'direct',
    };
  };

  const directRes = await tryDirect();
  if (directRes) return directRes;
  void reasoningLevel;
  void routing;

  // Tier 3: Zero-Cost On-Device Browser Nano (window.ai)
  try {
    const caps = await detectLocalAiCapabilities();
    if (caps.browserNanoSupported) {
      const nanoText = await queryBrowserNanoLocal(
        cleanedPrompt,
        autoTranslateBn,
        req.pageUrl,
        safePageContext
      );
      if (nanoText) {
        return {
          text: nanoText,
          modelUsed: 'Device Gemini Nano (Local Fallback)',
          preset: model,
          engineSource: 'local-nano',
        };
      }
    }
    // Tier 4: Zero-Cost Local Ollama (127.0.0.1:11434)
    if (caps.ollamaAvailable) {
      const ollamaRes = await queryOllamaLocal(
        cleanedPrompt,
        autoTranslateBn,
        req.ollamaModel,
        req.pageUrl,
        safePageContext,
        req.signal
      );
      if (ollamaRes.text) {
        return {
          text: ollamaRes.text,
          modelUsed: ollamaRes.modelUsed,
          preset: model,
          engineSource: 'local-ollama',
        };
      }
    }
  } catch {}

  // Tier 5: Zero-Quota Page Context Extractive Summary + Wikipedia/DuckDuckGo Knowledge Engine
  if (safePageContext) {
    const sentences = safePageContext
      .replace(/\s+/g, ' ')
      .split(/(?<=[.!?।])\s+/)
      .map((s) => s.trim())
      .filter((s) => s.length >= 28);
    const qTokens = cleanedPrompt
      .toLowerCase()
      .split(/\s+/)
      .filter((w) => w.length >= 3);
    const scored = sentences
      .map((s) => {
        const lower = s.toLowerCase();
        const hits = qTokens.reduce((acc, tok) => acc + (lower.includes(tok) ? 1 : 0), 0);
        return { s, hits };
      })
      .sort((a, b) => b.hits - a.hits);
    const picked = (scored.filter((x) => x.hits > 0).length > 0 ? scored : scored.slice(0, 5))
      .slice(0, 5)
      .map((x) => `• ${x.s}`);
    if (picked.length > 0) {
      return {
        text: `${tx('On-Device Webpage Summary (Offline Fallback):', 'অন-ডিভাইস পেজ সারসংক্ষেপ (অফলাইন ফলব্যাক):')}\n\n${picked.join('\n')}${req.pageUrl ? `\n\n${tx('Source', 'উৎস')}: ${req.pageUrl}` : ''}`,
        modelUsed: 'On-Device Extractive Reader',
        preset: model,
        engineSource: 'knowledge',
      };
    }
  }

  const knowledge = await queryDirectKnowledgeEngine(cleanedPrompt);
  if (knowledge) {
    return {
      text: knowledge,
      modelUsed: 'Direct Knowledge Engine (Wikipedia/DDG)',
      preset: model,
      engineSource: 'knowledge',
    };
  }

  throw new Error(
    tx(
      'All zero-cost AI tiers are currently busy. You can open ChatGPT, Gemini, Duck.ai, or DeepSeek in one tap from the list below.',
      'এই মুহূর্তে সব জিরো-কস্ট AI স্তর ব্যস্ত রয়েছে। নিচের বিশ্বসেরা AI মডেল তালিকা থেকে ChatGPT, Gemini, Duck.ai বা DeepSeek এক-ট্যাপে খুলতে পারেন।'
    )
  );
}

export function speakTextOutLoud(text: string, onEnd?: () => void): boolean {
  if (typeof window === 'undefined' || !('speechSynthesis' in window) || !text.trim()) {
    return false;
  }
  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text.slice(0, 1200));
    utterance.lang = /[\u0980-\u09FF]/.test(text) ? 'bn-BD' : 'en-US';
    utterance.rate = 1.0;
    if (onEnd) {
      utterance.onend = onEnd;
      utterance.onerror = onEnd;
    }
    window.speechSynthesis.speak(utterance);
    return true;
  } catch {
    return false;
  }
}

export function stopSpeakingOutLoud(): void {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {}
  }
}
