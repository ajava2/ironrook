import { askModels, CLOUD_LIMITS } from './request';
import { AIError, type AICallOptions, type AIClient, type AIImage, type AIMessage } from './types';

interface ChatCompletion {
  choices?: { message?: { content?: string } }[];
}

/** Cliente para APIs con formato OpenAI /chat/completions (Groq, OpenRouter, LM Studio...). */
export class OpenAICompatClient implements AIClient {
  constructor(
    readonly label: string,
    private readonly baseUrl: string,
    private readonly apiKey: string,
    private readonly model: string,
    private readonly visionModel: string,
  ) {}

  private complete(model: string, body: Record<string, unknown>, opts?: AICallOptions): Promise<string> {
    return askModels(
      [model],
      () => ({
        service: this.label,
        model,
        url: `${this.baseUrl}/chat/completions`,
        headers: { Authorization: `Bearer ${this.apiKey}` },
        body: { model, ...body },
      }),
      (data) => {
        const text = (data as ChatCompletion).choices?.[0]?.message?.content ?? '';
        if (!text) throw new AIError(`${this.label} ha devuelto una respuesta vacía. Vuelve a probar.`, 'empty');
        return text;
      },
      CLOUD_LIMITS,
      opts,
    );
  }

  chat(messages: AIMessage[], opts?: AICallOptions): Promise<string> {
    return this.complete(this.model, { messages, temperature: 0.6, max_tokens: 4000 }, opts);
  }

  json(system: string, prompt: string, image?: AIImage, opts?: AICallOptions): Promise<string> {
    const userContent = image
      ? [
          { type: 'text', text: prompt },
          { type: 'image_url', image_url: { url: `data:${image.mimeType};base64,${image.base64}` } },
        ]
      : prompt;
    return this.complete(
      image ? this.visionModel : this.model,
      {
        messages: [
          { role: 'system', content: system },
          { role: 'user', content: userContent },
        ],
        temperature: 0.2,
        response_format: { type: 'json_object' },
      },
      opts,
    );
  }
}
