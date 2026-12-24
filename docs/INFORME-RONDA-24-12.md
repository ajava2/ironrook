# Informe de la ronda · 24 de diciembre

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
| Trabajo del procesador con un entreno abierto y quieto¹ | 85 ms/s | 9 ms/s |
| Entrar en Entreno con 2 años de datos¹ | 411 ms | 338 ms |
| Entrar en Progreso con 2 años de datos¹ | 338 ms | 299 ms |

¹ Con el procesador frenado 4 veces, para parecerse a un móvil modesto.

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
