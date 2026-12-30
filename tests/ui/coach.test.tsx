// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { IDBFactory } from 'fake-indexeddb';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

window.scrollTo = () => {};
Element.prototype.scrollIntoView = () => {};

const KEY = JSON.stringify({ provider: 'gemini', geminiKey: 'clave', geminiModel: 'm' });
const gemini = (text: string) => new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text }] } }] }));

/** Los ajustes de la IA se leen al cargar: cada caso necesita la app recién abierta. */
async function open(hash: string, settings?: string) {
  if (settings) localStorage.setItem('fit.aiSettings', settings);
  window.location.hash = hash;
  vi.resetModules();
  const [{ App }, { AppDataProvider }, { RestTimerProvider }] = await Promise.all([
    import('../../src/App'),
    import('../../src/state/AppData'),
    import('../../src/state/RestTimer'),
  ]);
  render(
    <AppDataProvider>
      <RestTimerProvider>
        <App />
      </RestTimerProvider>
    </AppDataProvider>,
  );
  return userEvent.setup();
}
const say = async (user: ReturnType<typeof userEvent.setup>, text: string) => {
  await user.type(await screen.findByLabelText('Mensaje para el coach'), text);
  await user.click(screen.getByRole('button', { name: 'Enviar' }));
};

beforeEach(() => void (globalThis.indexedDB = new IDBFactory()));
afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.unstubAllGlobals();
});

describe('coach con IA', { timeout: 15_000 }, () => {
  it('si falla, lo explica, no ensucia la conversación y al reintentar contesta', async () => {
    const bodies: { contents: { role: string }[] }[] = [];
    let up = false;
    vi.stubGlobal('fetch', vi.fn(async (_u: string, init: RequestInit) => {
      bodies.push(JSON.parse(init.body as string));
      return up ? gemini('Duerme ocho horas.') : new Response('{}', { status: 429 });
    }));
    const user = await open('coach', KEY);
    await say(user, '¿Cuánto tengo que dormir?');
    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain('límite de uso');
    up = true;
    await user.click(within(alert).getByRole('button', { name: 'Reintentar' }));
    await screen.findByText('Duerme ocho horas.');
    expect(screen.queryByRole('alert')).toBeNull();
    // La pregunta va una sola vez y sin mensajes de error en medio.
    expect(bodies.at(-1)!.contents.map((c) => c.role)).toEqual(['user']);
  });

  it('se puede parar mientras piensa', async () => {
    vi.stubGlobal('fetch', vi.fn((_u: string, init: RequestInit) => new Promise((_ok, no) => init.signal!.addEventListener('abort', () => no(new DOMException('', 'AbortError'))))));
    const user = await open('coach', KEY);
    await say(user, 'Hola');
    await user.click(await screen.findByRole('button', { name: 'Cancelar' }));
    await screen.findByText('Has parado la respuesta.');
    expect(screen.queryByText('Pensando…')).toBeNull();
  });

  it('las comidas del bloque salen como botones y se apuntan', async () => {
    const block = '```comidas\n[{"name":"Arroz con huevo","items":[{"name":"Arroz","grams":200,"kcal":260,"protein":5,"carbs":56,"fat":1}]}]\n```';
    vi.stubGlobal('fetch', vi.fn(async () => gemini(`Yo haría **arroz**.\n\n${block}`)));
    const user = await open('coach', KEY);
    await say(user, '¿Qué como?');
    await user.click(await screen.findByRole('button', { name: /Arroz con huevo.*260 kcal/ }));
    expect(document.body.textContent).not.toContain('"grams"');
    await user.click(screen.getByRole('button', { name: /Añadir a hoy/ }));
    await screen.findByText(/Arroz con huevo · 260 kcal/);
  });
});

describe('coach sin IA', { timeout: 15_000 }, () => {
  it('con lo de la nevera propone platos', async () => {
    const user = await open('coach');
    await say(user, 'Tengo en la nevera huevos, arroz y tomate frito. ¿Qué ceno?');
    await screen.findByText(/Con lo que tienes, yo haría/);
    screen.getByRole('button', { name: /Arroz con huevo y tomate/ });
  });

  it('monta el entreno del día y se empieza desde el chat', async () => {
    const user = await open('coach');
    await say(user, 'Me molesta la rodilla y tengo 40 minutos, ¿qué entreno?');
    await screen.findByText(/cuidando rodilla/);
    await user.click(screen.getByRole('button', { name: 'Empezar' }));
    await waitFor(() => expect(window.location.hash).toBe('#workout'));
    await screen.findByRole('button', { name: 'Terminar' });
  });
});

describe('portada y ajustes', { timeout: 15_000 }, () => {
  it('desde Hoy se puede pedir un entreno y una idea de comida', async () => {
    const user = await open('today');
    await user.click(await screen.findByRole('button', { name: '¿Qué como?' }));
    const ideas = within(await screen.findByRole('dialog', { name: 'Ideas para comer' }));
    await user.click((await ideas.findAllByRole('button', { name: /g de proteína/ }))[0]!);
    const review = within(screen.getByRole('dialog', { name: 'Revisa las cantidades' }));
    await user.type(review.getByLabelText('Añadir un ingrediente'), '30 g de queso');
    await user.click(review.getByRole('button', { name: 'Añadir el ingrediente' }));
    review.getByLabelText(/Gramos exactos de Queso/);
    await user.click(review.getByRole('button', { name: /Añadir a hoy/ }));
    await user.click(await screen.findByRole('button', { name: '¿Qué entreno?' }));
    const plan = within(await screen.findByRole('dialog', { name: '¿Qué entreno hoy?' }));
    await user.type(plan.getByRole('textbox'), 'sin pierna, media hora');
    expect(plan.getByRole('button', { name: 'Pierna' }).getAttribute('aria-pressed')).toBe('true');
    expect(plan.getByRole('button', { name: '30' }).getAttribute('aria-pressed')).toBe('true');
    await user.click(plan.getByRole('button', { name: 'Guardar rutina' }));
    await screen.findByText(/está en tus rutinas/);
  });

  it('el nombre se pone en Ajustes y saluda en la portada', async () => {
    const user = await open('settings');
    await user.type(await screen.findByLabelText('Cómo te llamas (opcional)'), 'Alex');
    await user.click(screen.getAllByRole('button', { name: 'Guardar' })[0]!);
    await screen.findByText('Cambios guardados');
    window.location.hash = 'today';
    await screen.findByText(/^Buen.*, Alex$/);
  });

  it('una rutina típica se añade y se le pueden poner varios días', async () => {
    const user = await open('workout');
    await user.click(await screen.findByRole('button', { name: 'Ver rutinas típicas' }));
    await user.click(screen.getByRole('button', { name: 'Añadir En casa, sin material' }));
    await user.click(await screen.findByRole('button', { name: 'Opciones de En casa' }));
    await user.click(screen.getByRole('button', { name: 'Editar' }));
    await user.click(screen.getByRole('button', { name: 'Lunes' }));
    await user.click(screen.getByRole('button', { name: 'Miércoles' }));
    await user.click(screen.getByRole('button', { name: 'Guardar rutina' }));
    await screen.findByText(/^(Lun y mié|Toca hoy)$/);
  });
});
