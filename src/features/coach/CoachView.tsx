import { useEffect, useMemo, useRef, useState } from 'react';
import {
  buildCoachSystemPrompt,
  localDinnerAdvice,
  localLegAnalysis,
  localShoulderSwap,
  type CoachSnapshot,
} from '../../core/coach';
import { addDays } from '../../core/dates';
import { fmtNum } from '../../core/format';
import { uid } from '../../core/id';
import type { BodyWeight, ChatMessage, Favorite, Workout } from '../../core/types';
import { EXERCISE_MAP, SHOULDER_SAFE_SWAPS, TEMPLATES } from '../../data/catalog';
import type { AIMessage } from '../../services/ai';
import { useAppData, useQuery } from '../../state/AppData';
import { useAISettings } from '../../state/useAISettings';
import { useDaySummary } from '../../state/useDaySummary';
import { useToday } from '../../state/useToday';
import { useConfirm } from '../../ui/Confirm';
import { IconChart, IconChevron, IconFood, IconInfo, IconSend, IconSpark, IconSwap, IconTrash } from '../../ui/icons';
import { Markdown } from '../../ui/Markdown';
import { Sheet } from '../../ui/Sheet';
import { EmptyState } from '../../ui/States';
import './coach.css';

type Intent = { kind: 'dinner' } | { kind: 'legs' } | { kind: 'swap'; exerciseId: string } | { kind: 'free' };

const HISTORY_WINDOW = 12;

export function CoachView() {
  const { repo, profile, toast } = useAppData();
  const { client } = useAISettings();
  const confirm = useConfirm();
  const date = useToday();
  const day = useDaySummary(date);
  const favorites = useQuery((r) => r.allFavorites(), [], [] as Favorite[]);
  const recentWorkouts = useQuery((r) => r.workoutsBetween(addDays(date, -35), date), [date], [] as Workout[]);
  const weights = useQuery((r) => r.allWeights(), [], [] as BodyWeight[]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [pending, setPending] = useState(false);
  const [showContext, setShowContext] = useState(false);
  const [swapPicker, setSwapPicker] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController>(null);

  useEffect(() => {
    repo.chatHistory().then(setMessages);
  }, [repo]);

  useEffect(() => {
    if (messages.length > 0) endRef.current?.scrollIntoView({ block: 'end' });
  }, [messages, pending]);

  const snapshot: CoachSnapshot = useMemo(
    () => ({ date, profile, day, mealsToday: day.meals, recentWorkouts, weights, favorites }),
    [date, profile, day, recentWorkouts, weights, favorites],
  );
  const systemPrompt = useMemo(() => buildCoachSystemPrompt(snapshot, EXERCISE_MAP), [snapshot]);

  const push = async (m: ChatMessage) => {
    setMessages((list) => [...list, m]);
    await repo.saveChatMessage(m);
  };

  const localAnswer = (intent: Intent): string => {
    switch (intent.kind) {
      case 'dinner':
        return localDinnerAdvice(snapshot);
      case 'legs':
        return localLegAnalysis(snapshot, EXERCISE_MAP);
      case 'swap':
        return localShoulderSwap(intent.exerciseId, EXERCISE_MAP, SHOULDER_SAFE_SWAPS);
      case 'free':
        return [
          'Sin IA conectada solo sé responder a las preguntas rápidas de arriba.',
          '',
          'Para preguntarme lo que quieras, conecta una clave gratuita de Google en **Ajustes → Inteligencia artificial**.',
        ].join('\n');
    }
  };

  const send = async (text: string, intent: Intent = { kind: 'free' }) => {
    const content = text.trim();
    if (!content || pending) return;
    setInput('');
    const userMsg: ChatMessage = { id: uid('c'), role: 'user', content, createdAt: Date.now() };
    await push(userMsg);

    if (!client) {
      await push({ id: uid('c'), role: 'assistant', content: localAnswer(intent), createdAt: Date.now() + 1 });
      return;
    }

    setPending(true);
    abortRef.current = new AbortController();
    try {
      const history: AIMessage[] = [...messages, userMsg]
        .slice(-HISTORY_WINDOW)
        .map((m) => ({ role: m.role, content: m.content }));
      const reply = await client.chat([{ role: 'system', content: systemPrompt }, ...history], abortRef.current.signal);
      await push({ id: uid('c'), role: 'assistant', content: reply.trim(), createdAt: Date.now() });
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return;
      const msg = e instanceof Error ? e.message : String(e);
      toast(msg, 'error');
      await push({
        id: uid('c'),
        role: 'assistant',
        content: `No pude contactar con ${client.label} (${msg}). Esto es lo que puedo decirte sin ella:\n\n${localAnswer(intent)}`,
        createdAt: Date.now(),
      });
    } finally {
      setPending(false);
    }
  };

  const swapCandidates = TEMPLATES.flatMap((t) => t.exercises.map((e) => e.exerciseId)).filter(
    (id, i, arr) => arr.indexOf(id) === i && id in SHOULDER_SAFE_SWAPS,
  );

  const clear = async () => {
    const ok = await confirm({ title: '¿Borrar la conversación?', confirmLabel: 'Borrar', danger: true });
    if (!ok) return;
    abortRef.current?.abort();
    await repo.clearChat();
    setMessages([]);
  };

  return (
    <div className="coach">
      <div className="spread">
        <span className="small muted">{client ? `Conectado a ${client.label}` : 'Sin IA: respuestas básicas'}</span>
        <div className="row">
          <button className="icon-btn" aria-label="Qué sabe el coach de ti" onClick={() => setShowContext(true)}>
            <IconInfo />
          </button>
          {messages.length > 0 && (
            <button className="icon-btn" aria-label="Borrar conversación" onClick={() => void clear()}>
              <IconTrash size={20} />
            </button>
          )}
        </div>
      </div>

      {messages.length === 0 && (
        <EmptyState
          icon={IconSpark}
          title="¿En qué te ayudo?"
          text="Tengo delante lo que has comido y entrenado, así que puedo ir al grano."
        />
      )}

      <div className="list">
        <button className="list-row" onClick={() => void send('¿Qué ceno con lo que me falta hoy?', { kind: 'dinner' })}>
          <IconFood size={20} />
          <span className="grow">
            <span className="title">¿Qué ceno hoy?</span>
            <br />
            <span className="small faint num">
              Te quedan {fmtNum(day.remaining.kcal, 0)} kcal y {fmtNum(day.remaining.protein, 0)} g de proteína
            </span>
          </span>
          <span className="chevron">
            <IconChevron size={20} />
          </span>
        </button>
        <button className="list-row" onClick={() => void send('Analiza mi progresión de pierna de este mes', { kind: 'legs' })}>
          <IconChart size={20} />
          <span className="title grow">Mi progresión de pierna este mes</span>
          <span className="chevron">
            <IconChevron size={20} />
          </span>
        </button>
        <button className="list-row" onClick={() => setSwapPicker(true)}>
          <IconSwap size={20} />
          <span className="title grow">Cambiar un ejercicio que me molesta en el hombro</span>
          <span className="chevron">
            <IconChevron size={20} />
          </span>
        </button>
      </div>

      <div className="chat" aria-live="polite">
        {messages.map((m) => (
          <div key={m.id} className={`bubble ${m.role}`}>
            {m.role === 'assistant' ? <Markdown text={m.content} /> : m.content}
          </div>
        ))}
        {pending && (
          <div className="bubble assistant row">
            <div className="spinner" /> Pensando…
          </div>
        )}
        <div ref={endRef} style={{ scrollMarginBottom: 160 }} />
      </div>

      <form
        className="chat-input"
        onSubmit={(e) => {
          e.preventDefault();
          void send(input);
        }}
      >
        <textarea
          rows={1}
          aria-label="Mensaje para el coach"
          placeholder="Escribe tu pregunta"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              void send(input);
            }
          }}
        />
        <button className="btn send" style={{ padding: 0 }} type="submit" disabled={!input.trim() || pending} aria-label="Enviar">
          <IconSend size={20} />
        </button>
      </form>

      {showContext && (
        <Sheet title="Qué sabe el coach de ti" onClose={() => setShowContext(false)}>
          <div className="col">
            <p className="small muted">
              {client
                ? `Con cada pregunta se envía este resumen a ${client.label}. Nada más sale de tu móvil.`
                : 'Este es el resumen que se enviaría con cada pregunta si conectas una IA. Ahora no sale nada de tu móvil.'}
            </p>
            <div className="card inset context-box">{systemPrompt}</div>
          </div>
        </Sheet>
      )}

      {swapPicker && (
        <Sheet title="¿Qué ejercicio te molesta?" onClose={() => setSwapPicker(false)}>
          <div className="list">
            {swapCandidates.map((id) => {
              const e = EXERCISE_MAP.get(id)!;
              return (
                <button
                  key={id}
                  className="list-row"
                  onClick={() => {
                    setSwapPicker(false);
                    void send(`Sustituye ${e.name} por un ejercicio que no cargue el hombro`, { kind: 'swap', exerciseId: id });
                  }}
                >
                  <span className="title">{e.name}</span>
                </button>
              );
            })}
          </div>
        </Sheet>
      )}
    </div>
  );
}
