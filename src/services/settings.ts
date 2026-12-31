/**
 * Configuración sensible (API keys, URLs de servidores propios). Vive SOLO en localStorage:
 * no entra en IndexedDB, ni en las copias de seguridad, ni en el repositorio.
 */
export type AIProviderId = 'gemini' | 'claude' | 'groq' | 'ollama' | 'local';

export interface AISettings {
  provider: AIProviderId;
  geminiKey: string;
  geminiModel: string;
  claudeKey: string;
  claudeModel: string;
  groqKey: string;
  groqModel: string;
  groqVisionModel: string;
  ollamaUrl: string;
  ollamaModel: string;
  ollamaVisionModel: string;
  pocketbaseUrl: string;
  pocketbaseEmail: string;
}

export const DEFAULT_AI_SETTINGS: AISettings = {
  provider: 'gemini',
  geminiKey: '',
  geminiModel: 'gemini-2.5-flash',
  claudeKey: '',
  claudeModel: 'claude-opus-5-6',
  groqKey: '',
  groqModel: 'openai/gpt-oss-120b',
  groqVisionModel: 'qwen/qwen3.6-27b',
  ollamaUrl: 'http://localhost:11434',
  ollamaModel: 'llama3.2',
  ollamaVisionModel: 'llava',
  pocketbaseUrl: '',
  pocketbaseEmail: '',
};

const KEY = 'fit.aiSettings';

/** Modelos que venían de serie y Groq apagó en el verano de 2026. Quien los tenga guardados pasa a los que Groq recomienda. */
const RETIRED: Record<string, string> = {
  'llama-3.3-70b-versatile': DEFAULT_AI_SETTINGS.groqModel,
  'meta-llama/llama-4-scout-17b-16e-instruct': DEFAULT_AI_SETTINGS.groqVisionModel,
};
const current = (model: string) => RETIRED[model] ?? model;

export function loadAISettings(): AISettings {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return DEFAULT_AI_SETTINGS;
    const s = { ...DEFAULT_AI_SETTINGS, ...(JSON.parse(raw) as Partial<AISettings>) };
    return { ...s, groqModel: current(s.groqModel), groqVisionModel: current(s.groqVisionModel) };
  } catch {
    return DEFAULT_AI_SETTINGS;
  }
}

export function saveAISettings(s: AISettings): void {
  localStorage.setItem(KEY, JSON.stringify(s));
}
