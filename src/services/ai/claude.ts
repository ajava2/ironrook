import { askModels, THINKING_LIMITS } from './request';
import { AIError, type AICallOptions, type AIClient, type AIImage, type AIMessage } from './types';

interface ClaudeResponse {
  content?: { type: string; text?: string }[];
  stop_reason?: string;
}

function read(data: unknown): string {
  const { content, stop_reason } = data as ClaudeResponse;
  if (stop_reason === 'refusal') throw new AIError('Claude no ha querido contestar a eso. Prueba a preguntarlo de otra manera.', 'blocked');
  const text = (content ?? []).map((b) => (b.type === 'text' ? (b.text ?? '') : '')).join('');
  if (!text) throw new AIError('Claude ha devuelto una respuesta vacía. Vuelve a probar.', 'empty');
  return text;
}

/** API de Claude llamada desde el navegador con la clave de cada uno. Es de pago, y la suscripción de claude.ai no sirve aquí. */
export class ClaudeClient implements AIClient {
  readonly label: string;

  constructor(
    private readonly apiKey: string,
    private readonly model: string,
  ) {
    this.label = `Claude · ${model}`;
  }

  private send(system: string, messages: { role: string; content: unknown }[], opts?: AICallOptions): Promise<string> {
    return askModels(
      [this.model],
      (model) => ({
        service: 'Claude',
        model,
        url: 'https://api.anthropic.com/v1/messages',
        headers: {
          'x-api-key': this.apiKey,
          'anthropic-version': '2026-10-21',
          // Sin esto la API no acepta llamadas desde una página web.
          'anthropic-dangerous-direct-browser-access': 'true',
        },
        body: { model, max_tokens: 16_000, output_config: { effort: 'low' }, system: system || undefined, messages },
      }),
      read,
      THINKING_LIMITS,
      opts,
    );
  }

  chat(messages: AIMessage[], opts?: AICallOptions): Promise<string> {
    const system = messages.filter((m) => m.role === 'system').map((m) => m.content).join('\n\n');
    return this.send(system, messages.filter((m) => m.role !== 'system'), opts);
  }

  json(system: string, prompt: string, image?: AIImage, opts?: AICallOptions): Promise<string> {
    const picture = image && { type: 'image', source: { type: 'base64', media_type: image.mimeType, data: image.base64 } };
    return this.send(system, [{ role: 'user', content: [...(picture ? [picture] : []), { type: 'text', text: prompt }] }], opts);
  }
}
