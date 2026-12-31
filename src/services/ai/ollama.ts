import { askModels, LOCAL_LIMITS } from './request';
import { AIError, type AICallOptions, type AIClient, type AIImage, type AIMessage } from './types';

interface OllamaChat {
  message?: { content?: string };
}

/**
 * Ollama local. Para llamarlo desde el navegador hay que permitir el origen de la app:
 *   OLLAMA_ORIGINS="https://<usuario>.github.io,http://localhost:5173" ollama serve
 */
export class OllamaClient implements AIClient {
  readonly label: string;

  constructor(
    private readonly baseUrl: string,
    private readonly model: string,
    private readonly visionModel: string,
  ) {
    this.label = `Ollama · ${model}`;
  }

  private call(model: string, body: Record<string, unknown>, opts?: AICallOptions): Promise<string> {
    return askModels(
      [model],
      () => ({
        service: 'Ollama',
        model,
        url: `${this.baseUrl.replace(/\/$/, '')}/api/chat`,
        headers: {},
        body: { stream: false, model, ...body },
      }),
      (data) => {
        const text = (data as OllamaChat).message?.content ?? '';
        if (!text) throw new AIError('Ollama ha devuelto una respuesta vacía. Vuelve a probar.', 'empty');
        return text;
      },
      LOCAL_LIMITS,
      opts,
    );
  }

  chat(messages: AIMessage[], opts?: AICallOptions): Promise<string> {
    return this.call(this.model, { messages }, opts);
  }

  json(system: string, prompt: string, image?: AIImage, opts?: AICallOptions): Promise<string> {
    return this.call(
      image ? this.visionModel : this.model,
      {
        format: 'json',
        messages: [
          { role: 'system', content: system },
          { role: 'user', content: prompt, ...(image ? { images: [image.base64] } : {}) },
        ],
      },
      opts,
    );
  }
}
