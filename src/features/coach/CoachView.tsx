import { useEffect, useMemo, useRef, useState } from 'react';
import {
  buildCoachSystemPrompt,
  localDinnerAdvice,
  localProgress,
  localSwap,
  localWorkout,
  slotInText,
  splitReply,
  topicOf,
  workoutBrief,
  type CoachSnapshot,
} from '../../core/coach';
import { addDays, nowTime } from '../../core/dates';
import { planDay, readRequest } from '../../core/dayPlan';
import { fmtNum } from '../../core/format';
import { uid } from '../../core/id';
import { sumMacros } from '../../core/macros';
import { explainMeals, foodsIn, mealTarget, suggestMeals } from '../../core/mealIdeas';
import { slotForTime, slotOf } from '../../core/meals';
import { describeTarget } from '../../core/sets';
import type { BodyWeight, ChatMessage, Favorite, MealIdea, MealSlot, Workout, WorkoutIdea } from '../../core/types';
import { EXERCISE_MAP, exerciseName } from '../../data/catalog';
import { DISHES } from '../../data/dishes';
import { BUILTIN_FOODS } from '../../data/foodDb';
import type { AIMessage } from '../../services/ai';
import { useAppData, useQuery } from '../../state/AppData';
import { useAISettings } from '../../state/useAISettings';
import { useDaySummary } from '../../state/useDaySummary';
import { useToday } from '../../state/useToday';
import { useConfirm } from '../../ui/Confirm';
import { IconAlert, IconInfo, IconSend, IconSpark, IconTrash } from '../../ui/icons';
import { Markdown } from '../../ui/Markdown';
import { Sheet } from '../../ui/Sheet';
import { ReviewSheet } from '../nutrition/ReviewSheet';
import { useAddMeal } from '../nutrition/useAddMeal';
import { ExercisePicker } from '../workout/ExercisePicker';
import { useSaveRoutines } from '../workout/useSaveRoutines';
import { useStartWorkout } from '../workout/useStartWorkout';
import './coach.css';

const HISTORY_WINDOW = 12;
const INPUT_MAX_PX = 120;

/** Lo que se contesta sin IA, y lo que se le da hecho a la IA. */
interface Answer {
  content: string;
  meals?: MealIdea[];
  workout?: WorkoutIdea;
  /** Para añadir a lo que sabe la IA. */
  brief?: string;
  /** Con esto basta aunque la IA no conteste. */
  useful: boolean;
}

/** Pregunta en curso. Vive fuera de la pantalla: si cambias de pestaña mientras piensa, la respuesta se guarda igual. */
let running: { done: Promise<void>; controller: AbortController } | undefined;

/** Las versiones anteriores guardaban el error como si lo hubiera dicho el coach. Mandárselo a la IA solo la confunde. */
const isOldError = (m: ChatMessage) => m.role === 'assistant' && m.content.startsWith('No pude contactar con');

export function CoachView() {
  const { repo, profile } = useAppData();
  const { client } = useAISettings();
  const confirm = useConfirm();
  const date = useToday();
  const day = useDaySummary(date);
  const favorites = useQuery((r) => r.allFavorites(), [], [] as Favorite[]);
  const recentWorkouts = useQuery((r) => r.workoutsBetween(addDays(date, -60), date), [date], [] as Workout[]);
  const weights = useQuery((r) => r.allWeights(), [], [] as BodyWeight[]);
  const { addMeal, saveFavorite } = useAddMeal();
  const start = useStartWorkout();
  const saveRoutines = useSaveRoutines();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  /** Qué se está haciendo mientras se espera. */
  const [pending, setPending] = useState<string>();
  const [failure, setFailure] = useState<string>();
  const [sheet, setSheet] = useState<'context' | 'swap'>();
  const [review, setReview] = useState<MealIdea>();
  const endRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    let alive = true;
    const load = async () => {
      const list = await repo.chatHistory();
      if (!alive) return;
      setMessages(list);
      setPending(undefined);
      if (list.at(-1)?.role === 'user') setFailure('Esta pregunta se quedó sin respuesta.');
    };
    if (running) {
      setPending('Pensando…');
      void repo.chatHistory().then((list) => alive && setMessages(list));
      void running.done.then(load);
    } else void load();
    return () => {
      alive = false;
    };
  }, [repo]);

  useEffect(() => {
    if (messages.length > 0) endRef.current?.scrollIntoView({ block: 'end' });
  }, [messages, pending, failure]);

  // El campo crece con lo que se escribe, hasta un tope.
  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = 'auto';
    if (input) el.style.height = `${Math.min(el.scrollHeight, INPUT_MAX_PX)}px`;
  }, [input]);

  const slot: MealSlot = slotForTime(nowTime());
  const snapshot: CoachSnapshot = useMemo(
    () => ({ date, profile, day, mealsToday: day.meals, recentWorkouts, weights, favorites, slot }),
    [date, profile, day, recentWorkouts, weights, favorites, slot],
  );
  const systemPrompt = useMemo(() => buildCoachSystemPrompt(snapshot, EXERCISE_MAP), [snapshot]);

  const push = async (m: Omit<ChatMessage, 'id' | 'createdAt'>) => {
    const msg: ChatMessage = { id: uid('c'), createdAt: Date.now(), ...m };
    setMessages((list) => [...list, msg]);
    await repo.saveChatMessage(msg);
    return msg;
  };

  /** Respuesta con las cuentas de la propia app, sin IA. */
  const localAnswer = (question: string, before: readonly ChatMessage[]): Answer => {
    const swap = question.match(/^¿Por qué ejercicio puedo cambiar (.+)\?$/);
    const exercise = swap && [...EXERCISE_MAP.values()].find((e) => e.name === swap[1]);
    if (exercise) return { content: localSwap(exercise.id, EXERCISE_MAP), useful: true };

    // «¿Qué más tienes?» → «tomate y atún»: se suma a lo de antes.
    const asked = before.at(-1)?.content.includes('¿Qué más tienes?');
    const text = asked ? `${[...before].reverse().find((m) => m.role === 'user')?.content ?? ''}, ${question}` : question;
    const have = foodsIn(text, BUILTIN_FOODS);
    const topic = topicOf(text);
    if (topic === 'workout') {
      const request = readRequest(question);
      const plan = planDay(request, recentWorkouts, EXERCISE_MAP, date, before.filter((m) => m.workout).length);
      return {
        content: localWorkout(plan, request),
        ...(plan.exercises.length > 0 && { workout: { name: plan.name, exercises: plan.exercises } }),
        brief: workoutBrief(plan, EXERCISE_MAP),
        useful: true,
      };
    }
    if (topic === 'meal' || asked) {
      const at = slotInText(text) ?? slot;
      const target = mealTarget(day.remaining, at, day.meals.map(slotOf), day.targets);
      const ideas = target.kcal < 120 ? [] : suggestMeals(DISHES, BUILTIN_FOODS, { slot: at, target, have: text, limit: 3 });
      const own = have.length === 0 && favorites.length > 0 && target.kcal >= 120 ? `\n\n${localDinnerAdvice(snapshot)}` : '';
      return { content: explainMeals(at, target, ideas, have) + own, ...(ideas.length > 0 && { meals: ideas.map(({ name, items }) => ({ name, items })) }), useful: true };
    }
    if (topic === 'progress') return { content: localProgress(snapshot, EXERCISE_MAP), useful: true };
    return {
      content: [
        'Sin una IA conectada puedo ayudarte con esto:',
        '',
        '- **Comer**: «tengo huevos, arroz y tomate, ¿qué ceno?»',
        '- **Entrenar**: «me molesta el hombro y tengo 40 minutos, ¿qué entreno?»',
        '- **Progreso**: «¿cómo voy este mes?»',
        '',
        'Para hablar de cualquier cosa, conecta una en **Ajustes → Inteligencia artificial**. La de Google es gratis.',
      ].join('\n'),
      useful: false,
    };
  };

  /** Contesta a la última pregunta de `list`. */
  const answer = async (list: readonly ChatMessage[]) => {
    const question = list.at(-1)!;
    const local = localAnswer(question.content, list.slice(0, -1));
    setFailure(undefined);
    if (!client) {
      await push({ role: 'assistant', content: local.content, meals: local.meals, workout: local.workout });
      return;
    }
    const controller = new AbortController();
    setPending('Pensando…');
    const work = async () => {
      try {
        const recent = list.filter((m) => !isOldError(m)).slice(-HISTORY_WINDOW);
        // Algunas IA exigen que la conversación empiece por una pregunta.
        const history: AIMessage[] = recent.slice(recent.findIndex((m) => m.role === 'user')).map((m) => ({ role: m.role, content: m.content }));
        const system = local.brief ? `${systemPrompt}\n\n${local.brief}` : systemPrompt;
        const reply = splitReply(await client.chat([{ role: 'system', content: system }, ...history], { signal: controller.signal, onRetry: setPending }));
        await push({ role: 'assistant', content: reply.text, meals: reply.meals, workout: local.workout });
      } catch (e) {
        const cancelled = e instanceof DOMException && e.name === 'AbortError';
        setFailure(cancelled ? 'Has parado la respuesta.' : e instanceof Error ? e.message : String(e));
      }
    };
    const done = work();
    running = { done, controller };
    await done;
    running = undefined;
    setPending(undefined);
  };

  const send = async (text: string) => {
    const content = text.trim();
    if (!content || pending) return;
    setInput('');
    const msg = await push({ role: 'user', content });
    await answer([...messages, msg]);
  };

  const answerLocally = async () => {
    setFailure(undefined);
    const local = localAnswer(messages.at(-1)!.content, messages.slice(0, -1));
    await push({ role: 'assistant', content: local.content, meals: local.meals, workout: local.workout });
  };

  const clear = async () => {
    const ok = await confirm({ title: '¿Borrar la conversación?', confirmLabel: 'Borrar', danger: true });
    if (!ok) return;
    running?.controller.abort();
    await running?.done;
    await repo.clearChat();
    setMessages([]);
    setFailure(undefined);
  };

  const prefill = (text: string) => {
    setInput(text);
    inputRef.current?.focus();
  };

  const suggestions: { label: string; run: () => void }[] = [
    { label: '🧊 Tengo en la nevera…', run: () => prefill('En la nevera tengo ') },
    { label: '🍽️ ¿Qué ceno hoy?', run: () => void send('¿Qué ceno con lo que me falta hoy?') },
    { label: '🏋️ ¿Qué entreno hoy?', run: () => void send('¿Qué entreno hoy? Tengo una hora') },
    { label: '🤕 Tengo una molestia', run: () => prefill('Hoy quiero entrenar, pero me molesta ') },
    { label: '📈 ¿Cómo voy este mes?', run: () => void send('¿Cómo voy este mes?') },
    { label: '🔁 Cambiar un ejercicio', run: () => setSheet('swap') },
  ];
  const last = messages.at(-1);
  const waiting = last?.role === 'user' && failure;
  const canHelp = waiting && localAnswer(last.content, messages.slice(0, -1)).useful;

  return (
    <div className="coach">
      <div className="spread coach-status">
        <span className="small muted">{client ? `Conectado a ${client.label}` : 'Sin IA: respuestas de la propia app'}</span>
        <div className="row">
          <button className="icon-btn" aria-label="Qué sabe el coach de ti" onClick={() => setSheet('context')}>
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
        <div className="coach-hello">
          <span className="hero-icon">
            <IconSpark size={24} />
          </span>
          <h2 className="title">¿En qué te ayudo?</h2>
          <p className="small muted num">
            Pregúntame como se lo dirías a un entrenador. Sé lo que has comido y entrenado:{' '}
            {day.remaining.kcal > 0
              ? `hoy te quedan ${fmtNum(day.remaining.kcal, 0)} kcal y ${fmtNum(Math.max(0, day.remaining.protein), 0)} g de proteína.`
              : 'hoy ya has llegado a tus calorías.'}
          </p>
          <div className="coach-starters">
            {suggestions.map((s) => (
              <button key={s.label} className="choice" onClick={s.run}>
                {s.label}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="chat" aria-live="polite">
        {messages.map((m) => (
          <div key={m.id} className={`bubble ${m.role}`}>
            {m.role === 'assistant' ? <Markdown text={m.content} /> : m.content}
            {m.workout && (
              <div className="bubble-extra">
                <ol className="plan-list">
                  {m.workout.exercises.map((e, i) => (
                    <li key={i}>
                      <span>{exerciseName(e.exerciseId)}</span> <span className="faint num">{describeTarget(e)}</span>
                    </li>
                  ))}
                </ol>
                <div className="grid-2">
                  <button className="btn btn-sm" onClick={() => void saveRoutines([m.workout!])}>
                    Guardar rutina
                  </button>
                  <button className="btn btn-sm btn-primary" onClick={() => void start(m.workout)}>
                    Empezar
                  </button>
                </div>
              </div>
            )}
            {m.meals && (
              <div className="bubble-extra">
                {m.meals.map((idea, i) => (
                  <button key={i} className="btn btn-sm idea-btn" onClick={() => setReview(idea)}>
                    <span className="grow">{idea.name}</span>
                    <span className="num accent">{fmtNum(sumMacros(idea.items).kcal, 0)} kcal · Apuntar</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        ))}
        {pending && (
          <div className="bubble assistant pending" role="status">
            <div className="spinner" />
            <span className="grow">{pending}</span>
            <button className="btn btn-ghost btn-sm" onClick={() => running?.controller.abort()}>
              Cancelar
            </button>
          </div>
        )}
        {waiting && !pending && (
          <div className="chat-error col" role="alert">
            <div className="row">
              <IconAlert size={20} />
              <span className="grow small">{failure}</span>
            </div>
            <div className={canHelp && client ? 'grid-2' : 'col'}>
              {canHelp && client && (
                <button className="btn btn-sm" onClick={() => void answerLocally()}>
                  Responder sin IA
                </button>
              )}
              <button className="btn btn-sm btn-primary" onClick={() => void answer(messages)}>
                Reintentar
              </button>
            </div>
          </div>
        )}
        <div ref={endRef} style={{ scrollMarginBottom: 200 }} />
      </div>

      <div className="chat-input">
        {messages.length > 0 && (
          <div className="choice-strip" aria-label="Sugerencias">
            {suggestions.map((s) => (
              <button key={s.label} type="button" className="choice" disabled={Boolean(pending)} onClick={s.run}>
                {s.label}
              </button>
            ))}
          </div>
        )}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void send(input);
          }}
        >
          <textarea
            ref={inputRef}
            rows={1}
            aria-label="Mensaje para el coach"
            placeholder="Escribe tu pregunta"
            maxLength={2000}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                void send(input);
              }
            }}
          />
          <button className="btn send" style={{ padding: 0 }} type="submit" disabled={!input.trim() || Boolean(pending)} aria-label="Enviar">
            <IconSend size={20} />
          </button>
        </form>
      </div>

      {sheet === 'context' && (
        <Sheet title="Qué sabe el coach de ti" onClose={() => setSheet(undefined)}>
          <div className="col">
            <p className="small muted">
              {client
                ? `Con cada pregunta se envían a ${client.label} este resumen y los últimos mensajes de la conversación. Nada más.`
                : 'Este es el resumen que se enviaría con cada pregunta si conectas una IA. Ahora no sale nada de tu móvil.'}
            </p>
            <div className="card inset context-box">{systemPrompt}</div>
          </div>
        </Sheet>
      )}

      {sheet === 'swap' && (
        <ExercisePicker
          title="¿Cuál quieres cambiar?"
          onClose={() => setSheet(undefined)}
          onPick={(id) => {
            setSheet(undefined);
            void send(`¿Por qué ejercicio puedo cambiar ${exerciseName(id)}?`);
          }}
        />
      )}

      {review && (
        <ReviewSheet
          title="Revisa las cantidades"
          draft={{ name: review.name, items: review.items }}
          slot={slot}
          confirmLabel="Añadir a hoy"
          onClose={() => setReview(undefined)}
          onConfirm={async (name, items, at, fav) => {
            setReview(undefined);
            await addMeal(name, items, 'quick', at);
            if (fav) await saveFavorite(name, items);
          }}
        />
      )}
    </div>
  );
}
