# IronRook

Una app para apuntar tus entrenos (pesas, boxeo, cardio…) y tu comida desde el móvil. Funciona sin conexión,
no necesita cuenta y todo lo que registras se queda en tu propio teléfono.

Empecé a hacerla porque quería algo parecido a Hevy y MyFitnessPal pero en una sola app, sin
suscripción y con mis rutinas bajo mi control. La fui ampliando para que pudiera usarla también
mi familia: cada uno la instala en su móvil, con sus rutinas y sus datos.

## Qué hace

- **Hoy.** La portada: calorías que quedan, la rutina que toca, los días que has entrenado esta semana y tu
  peso, y tres atajos: qué entreno, qué como y preguntar.
- **Entreno.** «¿Qué entreno hoy?» te monta una sesión según el tiempo que tienes, lo que te molesta y lo que no
  te apetece. Hay rutinas típicas para empezar, y creas las que quieras, con uno o varios días de la semana. Las
  duplicas, las ordenas y las compartes con un código que se pega en otro móvil. Cada ejercicio va
  por peso y repeticiones, por asaltos (boxeo, comba), por tiempo (planchas) o es cardio. Los
  asaltos tienen un reloj a pantalla completa que avisa y los marca solo. Mientras entrenas ves lo que
  hiciste la última vez, tienes temporizador de descanso y la app te avisa de récords personales. Las
  series pueden ser de calentamiento (no cuentan para marcas ni volumen), al fallo o dropset. Al acabar hay
  un resumen, y un entreno guardado se puede corregir, repetir o convertir en rutina.
- **Nutrición.** Desayuno, comida, picoteo y cena, con sus calorías. Se añade buscando el alimento por su
  nombre (los comunes van dentro de la app; los de supermercado salen de OpenFoodFacts), con texto libre
  ("120 g de arroz"), código de barras, etiqueta o foto del plato, y se puede corregir después. El objetivo de
  calorías y macros lo calcula la app con tus datos o lo pones tú, y puede subir los días de pierna. «Ideas para
  comer» propone platos típicos con las cantidades ajustadas a lo que te falta, o con lo que tengas en la nevera.
- **Coach.** Un chat que conoce lo que has comido y entrenado ese día. Propone comidas y entrenos que se apuntan
  o se empiezan desde el propio mensaje.
- **Progreso.** Peso con línea de tendencia, cumplimiento de calorías, calendario de entrenos, series por
  músculo, minutos de boxeo y cardio, y 1RM estimado. Cada ejercicio tiene su historial.
- **Engels, si quieres.** Puede avisar a un asistente tuyo cada vez que terminas un entreno. Viene apagado.

Los ejercicios que no estén en el catálogo se crean desde el propio selector.

## Usarla en el móvil

Abre la dirección de la app en Safari (iPhone) o Chrome (Android) y elige **Añadir a pantalla de
inicio**. Una vez instalada funciona sin internet.

Como los datos viven en el navegador del móvil, si lo cambias o borras los datos del sitio los
pierdes. Haz copia de vez en cuando en **Ajustes → Descargar copia**.

### La IA es opcional

Sin configurar nada, la app usa un modo local (el texto libre se interpreta con reglas y el coach
responde con plantillas; para las fotos te deja escribir los valores a mano). Si quieres IA de verdad, crea una clave gratuita de Gemini en
<https://aistudio.google.com/apikey> y pégala en **Ajustes → Inteligencia artificial**. La clave
se guarda solo en tu navegador. También funciona con Claude (de pago, con clave propia), con Groq y con Ollama en local.

### Conectar con Engels

En **Ajustes → Conectar con Engels** pones la dirección y el token de tu asistente y lo enciendes. Al
terminar un entreno recibe solo la fecha, el tipo, las series hechas y los minutos: nunca fotos, comidas,
peso ni nombres. Si no contesta, el envío espera en el móvil y se reintenta solo mientras la app esté
abierta. Lo que Engels tiene que aceptar está en la sección 12 de [`ARQUITECTURA.md`](./ARQUITECTURA.md).

## Desarrollo

Hace falta Node 20 o superior.

```bash
npm install
npm run dev      # http://localhost:5173
npm test
npm run build    # genera dist/
```

El código está dividido en capas que solo se pueden llamar en un sentido:
`features → state → data / services → core`. En `core/` está toda la lógica (cálculos,
formatos, validación) sin nada de React ni de navegador, así se prueba sin más. Si cambias la
forma de los datos guardados, añade una migración nueva en `src/data/db.ts` y no toques las
anteriores.

| Para tocar... | Mira en |
|---|---|
| una pantalla | `src/features/` |
| el catálogo de ejercicios | `src/data/catalog.ts` |
| los valores iniciales | `src/data/defaults.ts` |
| una fórmula | `src/core/` y sus tests en `tests/core/` |
| la base de datos | `src/data/db.ts` y `src/data/repository.ts` |

Hay una explicación más larga, con los diagramas de cómo viajan los datos, en
[`ARQUITECTURA.md`](./ARQUITECTURA.md).

## Publicar

Es una web estática. En Netlify basta con conectar el repositorio (el `netlify.toml` ya trae la
configuración), o arrastrar la carpeta `dist/` a <https://app.netlify.com/drop>.

## Sobre este proyecto

Lo estoy desarrollando mientras aprendo programación, con ayuda de IA (Claude) como asistente
para escribir código, revisarlo y explicarme las partes que no conozco.

## Licencia

MIT. Mira el archivo [`LICENSE`](./LICENSE).
