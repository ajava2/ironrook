export interface AIMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface AIImage {
  mimeType: string;
  base64: string;
}

export interface AICallOptions {
  signal?: AbortSignal;
  /** Avisa de que se va a intentar otra vez, para contarlo en pantalla en vez de dejar un «Pensando…» mudo. */
  onRetry?: (message: string) => void;
}

/**
 * Contrato mínimo que cumple cada proveedor. La lógica de dominio (prompts, validación,
 * fallback local) vive fuera, así que añadir un proveedor nuevo es implementar dos métodos.
 */
export interface AIClient {
  readonly label: string;
  chat(messages: AIMessage[], opts?: AICallOptions): Promise<string>;
  /** Respuesta en modo JSON; `image` opcional para visión. Devuelve el texto crudo del modelo. */
  json(system: string, prompt: string, image?: AIImage, opts?: AICallOptions): Promise<string>;
}

/**
 * Qué ha pasado, para decidir si se reintenta:
 * busy = saturado · quota = límite de uso · key = clave · credit = sin saldo · model = modelo retirado ·
 * timeout = no contesta · network = no se llega · blocked = no quiere contestar · empty = respuesta vacía.
 */
export type AIErrorKind = 'busy' | 'quota' | 'key' | 'credit' | 'model' | 'timeout' | 'network' | 'blocked' | 'empty' | 'other';

export class AIError extends Error {
  constructor(
    message: string,
    readonly kind: AIErrorKind = 'other',
    readonly status?: number,
  ) {
    super(message);
    this.name = 'AIError';
  }
}
