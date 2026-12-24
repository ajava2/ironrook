# Informe de la ronda · 24 de diciembre

**En corto.** Las cuatro fases están hechas, con un commit por fase y 198 tests en verde (al empezar, 150). La app
tiene un aspecto coherente, rutinas sin divisiones fijas, boxeo con reloj de asaltos, cardio y varias personas.
Lo único sin hacer es revisar la rama `engels`: no está en GitHub. **Nada se ha subido ni fusionado.**

- [Qué tienes que probar tú](#qué-tienes-que-probar-tú)
- [Lo que no está hecho](#lo-que-no-está-hecho)
- [Decisiones que puedes querer cambiar](#decisiones-que-puedes-querer-cambiar)

## Fase 0 · Puesta al día

- **Estado.** `main` está en `e2a32b6` (19 de noviembre), sin cambios pendientes. No hay fichero de
  estado aparte: lo que hace de estado es `ARQUITECTURA.md` (sección 11, «Limitaciones conocidas»).
- **Tests y build al empezar.** 150 de 150 en verde (22 ficheros) y `npm run build` sin errores.
- **Rama `engels`: no la he podido revisar.** No está en GitHub: el remoto solo tiene `main`, no hay
  pull requests ni forks, y ningún fichero ni commit la menciona. Lo más probable es que exista solo en
  tu ordenador. No propongo fusionarla ni descartarla porque no la he visto.
  - Para ver qué trae, en tu ordenador: `git log --oneline main..engels` y `git diff main...engels --stat`.
  - Ojo: esta ronda toca casi todas las pantallas, así que es probable que `engels` choque con ella.
    Conviene revisarla **antes** de fusionar esta ronda en `main`.

## Fase 1 · Auditoría

Está en [`AUDITORIA-24-12.md`](AUDITORIA-24-12.md), con 18 capturas en [`capturas/antes`](capturas/antes).
Los fallos marcados allí como «medido» están comprobados en un navegador sin ventana, no deducidos del código.

## Fase 2 · Mejoras

### Aspecto

- **Un solo sistema visual.** Los tamaños de letra, espacios, radios y colores salen de una lista corta en
  `src/styles/global.css`. Antes había 14 tamaños de letra, 9 grosores y 68 estilos sueltos.
- **Letra propia (Inter)**, incluida en la app: se ve igual en todos los móviles y funciona sin conexión.
- **Un solo juego de iconos** en vez de mezclar emojis, y botones de 40 px o más en casi todo.
- **Anillo de calorías** y barras de macros que dicen cuánto te queda o cuánto te has pasado.
- **Estados vacíos** con una frase y un botón, **carga** con siluetas en vez de un parpadeo, y
  **confirmaciones** propias en vez de las del navegador.
- **Colores de las gráficas** comprobados para daltonismo y contraste.

### Fallos corregidos

Los 19 de la auditoría (F1–F19). Los que más se notan, medidos antes y después:

| | Antes | Ahora |
|---|---|---|
| Teclear «22,5» kg | se guardaba 225 | 22,5 |
| Importar una copia con objetivo 3.100 | seguía en 2.400 hasta recargar | 3.100 al momento |
| Buscar «jalon» o «gluteo» sin tilde | 0 resultados | los encuentra |
| Tocar fuera con una rutina a medias | se perdía | pregunta antes |
| Gráficas en un hueco de 498 px | 320 px | todo el ancho |
| Favoritos al abrir Nutrición | desplazados 894 px | desde el primero |
| Trabajo del procesador con un entreno abierto y quieto¹ | 19 ms/s | 11 ms/s |

¹ Versión compilada, dos años de datos y el procesador frenado 4 veces, para parecerse a un móvil modesto.

**Las pantallas no abren más rápido que antes, ni más lento**: la diferencia entre versiones es menor que la que
hay entre una pasada y otra (Entreno 85 → 93 ms, Progreso 160 → 173 ms, Nutrición 31 → 34 ms, Coach 17 → 14 ms).

Además: se puede deshacer al borrar comidas, favoritos y entrenos; se puede tocar un entreno pasado para ver
sus series; y sin IA la app ya no se inventa la comida de una foto: ofrece escribir los valores.

### Antes y después

| Antes | Después |
|---|---|
| ![](capturas/antes/datos-entreno.png) | ![](capturas/despues/datos-entreno.png) |
| ![](capturas/antes/entreno-activo.png) | ![](capturas/despues/entreno-activo.png) |
| ![](capturas/antes/datos-nutricion.png) | ![](capturas/despues/datos-nutricion.png) |
| ![](capturas/antes/datos-progreso.png) | ![](capturas/despues/datos-progreso.png) |

El resto está en [`capturas/despues`](capturas/despues).

## Fase 3 · Diseño (escrito antes de programar)

**Rutinas libres.** Ya se podían crear varias, pero cada una tenía que ser «Tren superior» o «Pierna». Ese
campo desaparece de la pantalla y pasa a ser opcional en los datos, para que las rutinas antiguas sigan valiendo.
Se añade «Duplicar». El código para compartir una rutina lleva también los ejercicios propios: antes se perdían.
Progreso y Coach dejan de hablar solo de pierna y de hombro.

**Entrenos que no son de pesas.** Cada ejercicio es de una de estas cuatro clases:

| Clase | Qué se apunta | Ejemplos |
|---|---|---|
| Pesas (la de siempre) | peso y repeticiones | sentadilla, dominadas |
| Asaltos | asaltos × duración, con descanso | saco, sombra, comba, manoplas |
| Tiempo | series × duración, con descanso | plancha, estiramientos |
| Cardio | duración y, si quieres, distancia | correr, bici, natación |

Todo cabe en la misma rutina (comba + saco + plancha + dominadas). Las series con tiempo guardan 0
repeticiones, así que no alteran los récords ni el volumen de pesas. Un ejercicio sin clase es de pesas:
no hay que convertir los datos antiguos.

**Reloj de asaltos.** Guarda la hora a la que empezó, no una cuenta atrás: aguanta recargas y pantallas
bloqueadas. Va de preparación a asalto y descanso, sin descanso tras el último; avisa con sonido y vibración,
marca cada asalto al acabar y mantiene la pantalla encendida.

**Varias personas.** La app no tiene cuentas propias. Lo único parecido es el inicio de sesión en un servidor
PocketBase tuyo, que es opcional y guarda los registros sin decir de quién son: usarlo para separar hermanos
mezclaría los datos. Por eso cada persona tiene **su propia base de datos** en el dispositivo:

- La base actual se queda como está y pasa a ser la de la primera persona. No se migra ni se copia nada.
- Se cambia de persona desde la cabecera. Copias, rutinas, entreno a medias y descanso son de cada una.
- La clave de IA se comparte, porque es del dispositivo. La sincronización queda solo para la primera persona.
- No hay contraseña: quien tenga el móvil puede cambiar de persona. Sirve para no mezclarse, no para esconder.

## Fase 3 · Lo implementado

Todo el diseño de arriba está hecho y probado en un navegador sin ventana, de punta a punta:

- **Rutina mezclada** (comba, saco, plancha, correr y dominadas): crearla, duplicarla, entrenarla y verla en
  Historial y Progreso.
- **Reloj**: recarga a mitad del primer asalto (sigue en 2:28), saltar el descanso, cortar un asalto a 1:00 (se
  apunta 1:00, no 3:00) y llegar al final, donde se marcan los seis asaltos y se para solo.
- **Dos personas**: la nueva empieza vacía, la primera conserva sus rutinas, y al quitar a la segunda desaparece
  su base y ninguna más.
- **Datos de la versión anterior**: se abren sin conversión.
- 36 ejercicios nuevos en el catálogo: básicos con barra y peso corporal, boxeo, por tiempo y cardio.

| Rutina de boxeo | Durante el entreno | Asalto | Descanso |
|---|---|---|---|
| ![](capturas/despues/editor-boxeo.png) | ![](capturas/despues/boxeo-entreno.png) | ![](capturas/despues/reloj-asalto.png) | ![](capturas/despues/reloj-descanso.png) |

| Personas | Cardio | Detalle | Buscar «boxeo» |
|---|---|---|---|
| ![](capturas/despues/personas.png) | ![](capturas/despues/cardio.png) | ![](capturas/despues/boxeo-detalle.png) | ![](capturas/despues/selector-boxeo.png) |

## Qué tienes que probar tú

Yo no puedo comprobar esto sin un móvil de verdad:

1. **El sonido y la vibración del reloj.** Entreno → crea una rutina con «Saco de boxeo» → Poner el reloj. Suena al
   empezar, a 10 segundos del final y al acabar. En iPhone no hay vibración, y con el interruptor de silencio
   puede que tampoco suene.
2. **Que la pantalla no se apague** durante un asalto de 3 minutos.
3. **Que se lea desde donde entrenas**, con el móvil apoyado.
4. **Actualizar encima de tus datos.** Descarga antes una copia en Ajustes. Después, tus rutinas y entrenos tienen que
   seguir ahí. La versión nueva suele salir a la segunda vez que abres la app; en Ajustes pone «IronRook 1.2».
5. **Añadir a un hermano** con el botón redondo de arriba y ver que no se mezcla nada. Si cada uno tiene su móvil, no
   hace falta: basta con instalar la app en cada uno.
6. **Una foto de comida con tu clave de IA**, si la usas. Aquí no había clave: no he probado ninguna IA real.

## Lo que no está hecho

- **Revisar `engels`** (ver Fase 0). Falta que la subas o que me la pases.
- **El reloj no suena con la pantalla bloqueada ni en otra pestaña** de la app: el navegador no lo permite. Al
  volver, se pone al día.
- **Funciones grandes que tienen Hevy o MyFitnessPal** y dejé fuera por ser grandes: buscador de alimentos, editar
  comidas y entrenos ya guardados, tipos de serie (calentamiento, dropset), vídeos de ejercicios y tema claro.
- **Editar o borrar un ejercicio propio** después de crearlo.
- **Cuentas en la nube.** Las personas viven en el dispositivo. Para pasar a alguien a otro móvil: su copia de Ajustes.
- **Sincronizar** rutinas y borrados con PocketBase, y sincronizar a más de una persona.
- **El botón «atrás» de Android** sale de la pantalla en vez de cerrar la hoja abierta.

## Decisiones que puedes querer cambiar

- **El extra de calorías tras pierna viene apagado** en instalaciones y personas nuevas. Quien ya lo tenía lo conserva.
- **El coach ya no supone** que eres estudiante, que tienes el hombro delicado ni que prefieres bocadillos. Si alguien
  tiene una lesión, se escribe en Ajustes → «Qué buscas».
- **«Cambiar un ejercicio»** propone otros del mismo músculo. Sustituye a la lista cerrada de cambios por el hombro;
  los que son suaves para el hombro llevan un aviso. El código anterior sigue en el historial de git.
- **Una dependencia nueva**: `@fontsource-variable/inter`, solo para la letra. No pide nada a internet.
- **Dos tests del coach cambiados** porque comprobaban justo lo que se ha generalizado (solo pierna, solo hombro).
  Los demás tests que había siguen igual y pasan.

## Archivos

**Movidos: ninguno. Borrados: ninguno.** No ha hecho falta `_Revisar/`.

**Creados**

- `docs/`: `AUDITORIA-24-12.md`, `INFORME-RONDA-24-12.md`, `capturas/antes/` (18) y `capturas/despues/` (33).
- `src/core/`: `format.ts`, `intervals.ts`, `sets.ts`.
- `src/data/people.ts` · `src/state/useToday.ts`.
- `src/features/`: `people/PeopleSheet.tsx`, `people/people.css`, `nutrition/KcalRing.tsx`, y en `workout/`
  `WorkoutDetailSheet.tsx`, `TimedCard.tsx`, `RoundTimer.tsx`, `timer.css`, `useIntervalClock.ts`, `useNow.ts`.
- `src/ui/`: `ActionSheet.tsx`, `Confirm.tsx`, `DecimalInput.tsx`, `DurationInput.tsx`, `States.tsx`, `useWakeLock.ts`.
- `tests/`: `core/format`, `core/intervals`, `core/timedSets`, `data/people`, `ui/components`, `ui/phase3`.

**Editados**

- `README.md`, `ARQUITECTURA.md`, `package.json`, `package-lock.json`.
- `src/App.tsx` y `src/styles/global.css`.
- `src/core/`: `coach`, `dates`, `exportCsv`, `oneRepMax`, `schemas`, `session`, `templates`, `types`, `volume`.
- `src/data/`: `catalog`, `defaults`, `repository`.
- `src/state/`: `AppData`, `RestTimer`, `useDaySummary`.
- `src/features/`: `coach/` (2), `nutrition/` (5), `progress/ProgressView`, `settings/SettingsView` y, en `workout/`,
  `CreateExerciseSheet`, `ExerciseCard`, `ExercisePicker`, `RestTimerDock`, `TemplateEditor`, `TemplatesSection`,
  `WorkoutView` y `workout.css`.
- `src/ui/`: `MacroBar`, `Sheet`, `charts.tsx`, `charts.css`, `feedback`, `icons`.
- `tests/core/coach.test.ts`.

**No tocados**

- `LICENSE`, `netlify.toml`, `index.html`, `vite.config.ts`, la configuración de TypeScript y `public/`.
- Todo `src/services/` (IA, códigos de barras, PocketBase, claves) y `src/main.tsx`.
- `src/data/db.ts` (la forma de la base de datos), `demo.ts` y `foodDb.ts`.
- En `src/core/`: `csv`, `foodText`, `id`, `macros`, `merge`, `openFoodFacts`, `pbId`, `progress`, `suggest`, `targets`, `trend`.
- Los otros 21 ficheros de tests. Ningún `.env` ni clave.

## Antes de publicar

Según `ARQUITECTURA.md`, si Netlify está conectado al repositorio, cada subida a `main` **publica la web**. Por eso
conviene mirar primero `engels`, probar esta rama y fusionar después. El trabajo está en la rama
`claude/zealous-curie-h89aui`, en cuatro commits.
