import OpenAI from 'openai';

export const OPENROUTER_BASE_URL = 'https://openrouter.ai/api/v1';
export const SITE_URL = 'https://www.midjourney-prompt-generator.eu';

export type LLM = {
  client: OpenAI;
  /** Map a bare model id (e.g. "gpt-5-nano") to the id the provider expects. */
  model: (id: string) => string;
  provider: 'openrouter' | 'openai';
  /** Output-token cap in the parameter name the provider documents. */
  maxTokens: (n: number) => { max_tokens: number } | { max_completion_tokens: number };
};

/**
 * OpenAI-compatible chat client. All text/vision calls go through OpenRouter
 * (same key as the Grok features). If OPENROUTER_API_KEY is missing it falls
 * back to OpenAI directly, so a missing env var never takes the site down.
 */
export function getLLM(): LLM | null {
  const openrouterKey = import.meta.env.OPENROUTER_API_KEY || process.env.OPENROUTER_API_KEY;
  if (openrouterKey) {
    return {
      client: new OpenAI({
        apiKey: openrouterKey,
        baseURL: OPENROUTER_BASE_URL,
        defaultHeaders: { 'HTTP-Referer': SITE_URL, 'X-Title': 'Midjourney Prompt Generator' },
      }),
      model: (id) => (id.includes('/') ? id : `openai/${id}`),
      provider: 'openrouter',
      maxTokens: (n) => ({ max_tokens: n }),
    };
  }
  const openaiKey = import.meta.env.OPENAI_API_KEY || process.env.OPENAI_API_KEY;
  if (openaiKey) {
    return {
      client: new OpenAI({ apiKey: openaiKey }),
      model: (id) => id,
      provider: 'openai',
      maxTokens: (n) => ({ max_completion_tokens: n }),
    };
  }
  return null;
}
