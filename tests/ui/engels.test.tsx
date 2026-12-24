// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent, { type UserEvent } from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../../src/App';
import { AppDataProvider } from '../../src/state/AppData';
import { RestTimerProvider } from '../../src/state/RestTimer';

window.scrollTo = () => {};

const fetchMock = vi.fn<(url: string, init: RequestInit) => Promise<Response>>();

beforeEach(() => {
  fetchMock.mockReset().mockImplementation(async () => new Response(null, { status: 204 }));
  vi.stubGlobal('fetch', fetchMock);
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  window.location.hash = '';
});

const go = (hash: string) => act(() => void (window.location.hash = hash));

async function train(user: UserEvent) {
  await user.click(await screen.findByRole('button', { name: /Entrenar sin rutina/ }));
  await user.click(await screen.findByRole('button', { name: /Añadir ejercicio/ }));
  await user.click(screen.getByRole('button', { name: /^Correr/ }));
  await user.click(await screen.findByRole('button', { name: 'Hecho' }));
  await user.click(screen.getByRole('button', { name: 'Terminar' }));
  await screen.findByText(/Entreno guardado/);
}

// Un solo recorrido: los pasos comparten la base y la configuración, como en el móvil.
describe('conectar con Engels', () => {
  it('apagado no envía; encendido envía; si falla, espera y lo reintenta; y solo los de la primera persona', { timeout: 20_000 }, async () => {
    const user = userEvent.setup();
    render(
      <AppDataProvider>
        <RestTimerProvider>
          <App />
        </RestTimerProvider>
      </AppDataProvider>,
    );

    go('workout');
    await train(user);
    expect(fetchMock).not.toHaveBeenCalled();

    go('settings');
    const toggle = (await screen.findByLabelText('Enviar el resumen a Engels')) as HTMLInputElement;
    expect(toggle.checked).toBe(false);
    await user.click(toggle);
    await user.click(screen.getByRole('button', { name: 'Guardar conexión' }));
    await screen.findByText('Falta la dirección de Engels');
    expect(localStorage.getItem('fit.engels')).toBeNull();
    await user.type(screen.getByLabelText(/Dirección de Engels/), 'https://engels.example/entrenos');
    await user.type(screen.getByLabelText('Token de Engels'), 'token-de-prueba');
    await user.click(screen.getByRole('button', { name: 'Guardar conexión' }));
    await screen.findByText('Engels encendido');
    // Lo anterior a encenderlo no se envía.
    expect(fetchMock).not.toHaveBeenCalled();

    fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    go('workout');
    await train(user);
    await screen.findByText(/Se reintentará solo/);
    go('settings');
    await screen.findByText('Encendido · 1 entreno por enviar');

    act(() => void window.dispatchEvent(new Event('online')));
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
    await screen.findByText('Encendido');
    expect(Object.keys(JSON.parse(fetchMock.mock.calls[1]![1].body as string) as object)).toEqual(['fecha', 'tipo', 'series', 'duracionMin']);

    await user.click(screen.getByRole('button', { name: /Cambiar de persona/ }));
    await user.click(screen.getByRole('button', { name: /Añadir a alguien/ }));
    await user.type(screen.getByLabelText('Nombre'), 'Marta');
    await user.click(screen.getByRole('button', { name: 'Añadir' }));
    await screen.findByText('Objetivos de Marta');
    expect(screen.queryByText('Conectar con Engels')).toBeNull();
    go('workout');
    await train(user);
    // Margen para que un envío indebido llegue a salir.
    await act(() => new Promise((r) => setTimeout(r, 100)));
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
