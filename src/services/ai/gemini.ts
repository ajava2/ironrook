import { askModels, CLOUD_LIMITS } from './request';
import { AIError, type AICallOptions, type AIClient, type AIImage, type AIMessage } from './types';

interface GeminiResponse {
  candidates?: { content?: { parts?: { text?: string; thought?: boolean }[] }; finishReason?: string }[];
  promptFeedback?: { blockReason?: string };
}

const ENDPOINT = 'https://generativelanguage.googleapis.com/v1beta/models';

/**
 * Si el modelo elegido está saturado (503), sin cuota (429) o retirado (404), se prueba con estos: cada uno tiene su propia
 * capacidad y su propio límite gratuito.
 */
const BACKUP_MODELS = ['gemini-3.5-flash-lite', 'gemini-flash-latest'];

/** Los 2.5 Flash dejan de pensar con un presupuesto de 0. Los siguientes no lo admiten: van por niveles, y `low` vale en todos. */
function thinkingConfig(model: string): Record<string, unknown> | undefined {
  if (/^gemini-2\.5-flash/.test(model)) return { thinkingBudget: 0 };
  return /^gemini-(2|1)/.test(model) ? undefined : { thinkingLevel: 'low' };
}

function read(data: unknown): string {
  const { candidates, promptFeedback } = data as GeminiResponse;
  const text = (candidates?.[0]?.content?.parts ?? [])
    .filter((p) => !p.thought)
    .map((p) => p.text ?? '')
    .join('');
  if (text) return text;
  if (promptFeedback?.blockReason || candidates?.[0]?.finishReason === 'SAFETY') {
    throw new AIError('Gemini no ha querido contestar a eso. Prueba a preguntarlo de otra manera.', 'blocked');
  }
  throw new AIError('Gemini ha devuelto una respuesta vacía. Vuelve a probar.', 'empty');
}

export class GeminiClient implements AIClient {
  readonly label: string;

  constructor(
    private readonly apiKey: string,
    private readonly model = 'gemini-2.5-flash',
  ) {
    this.label = `Gemini · ${model}`;
  }

  private generate(body: Record<string, unknown>, config: Record<string, unknown>, opts?: AICallOptions): Promise<string> {
    return askModels(
      [this.model, ...BACKUP_MODELS],
      (model) => ({
        service: 'Gemini',
        model,
        url: `${ENDPOINT}/${encodeURIComponent(model)}:generateContent`,
        headers: { 'x-goog-api-key': this.apiKey },
        body: { ...body, generationConfig: { ...config, thinkingConfig: thinkingConfig(model) } },
      }),
      read,
      CLOUD_LIMITS,
      opts,
    );
  }

  chat(messages: AIMessage[], opts?: AICallOptions): Promise<string> {
    const system = messages.filter((m) => m.role === 'system').map((m) => m.content).join('\n\n');
    const contents = messages
      .filter((m) => m.role !== 'system')
      .map((m) => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] }));
    return this.generate(
      { systemInstruction: system ? { parts: [{ text: system }] } : undefined, contents },
      // Lo que el modelo piensa también cuenta en este límite.
      { temperature: 0.6, maxOutputTokens: 4000 },
      opts,
    );
  }

  json(system: string, prompt: string, image?: AIImage, opts?: AICallOptions): Promise<string> {
    const parts: Record<string, unknown>[] = [];
    if (image) parts.push({ inlineData: { mimeType: image.mimeType, data: image.base64 } });
    parts.push({ text: prompt });
    return this.generate(
      { systemInstruction: { parts: [{ text: system }] }, contents: [{ role: 'user', parts }] },
      { temperature: 0.2, responseMimeType: 'application/json' },
      opts,
    );
  }
}
