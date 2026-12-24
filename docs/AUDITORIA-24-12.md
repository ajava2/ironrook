# Auditoría de IronRook · 24 de diciembre

Recorrido pantalla a pantalla en un Chromium sin ventana (390 × 844, español), una vez con la app recién
instalada y otra con tres semanas de datos. Lo marcado como **medido** se ha comprobado en el navegador,
no solo leyendo el código. Capturas en [`capturas/antes/`](./capturas/antes/).

**Resumen.** La base es buena: lógica separada y probada, funciona sin conexión y los datos son del usuario.
Lo que la hace parecer barata es la capa de encima: letra de terminal en los números, emojis como iconos,
textos de programador y cajas idénticas para todo. Además hay fallos que hacen perder confianza; el peor,
que escribir «22,5» kg guarda 225.

Prioridad: **A** se arregla en esta ronda · **B** se arregla si cabe · **C** queda apuntado.

## 1. Qué la hace parecer barata

| # | Qué pasa | Dónde | Pr. |
|---|---|---|---|
| V1 | Los números van en letra monoespaciada con el cero tachado. Parece una consola, no una app de salud. | Todas | A |
| V2 | La letra Inter se pide pero no se incluye: cada móvil enseña la suya. | `global.css` | A |
| V3 | 14 tamaños de letra y 9 grosores distintos, sin escala (**medido**). | Todos los CSS | A |
| V4 | 68 estilos sueltos dentro de los componentes; espacios de 5, 6, 8, 10, 12 y 14 px sin criterio. | Pantallas | A |
| V5 | Emojis como iconos (⚡ 📷 🦵 🛡 🏆 ⚙): cada sistema los dibuja distinto. | Nutrición, Coach, avisos | A |
| V6 | Todo es la misma caja con borde. Nada destaca, tampoco lo importante (empezar a entrenar, calorías que quedan). | Todas | A |
| V7 | «Empezar» es verde o naranja según el tipo de rutina, sin que se explique. El naranja también es aviso y también carbohidratos. | Entreno | A |
| V8 | Cada rutina ocupa media pantalla y repite cuatro botones; las flechas ↑ ↓ pesan como «Empezar». | Entreno | A |
| V9 | Texto secundario con contraste 2,7:1; el mínimo recomendado es 4,5:1 (**medido**). | Todas | A |
| V10 | Botones de 20 × 18, 31 × 42 y 38 × 34 px (**medido**). Con guantes o sudando no se aciertan. | Entreno activo | A |

**Textos.** «Añadir en 1 clic», «GEMINI_API_KEY», «localStorage», «IndexedDB», «last-write-wins», «prompt de
sistema», «1RM estimado (Epley): w · (1 + reps/30)», «caché local», «base de datos local (sin IA)». Son
notas del programador, no de la persona que entrena. **A**

**Estados vacíos.** «Aún no hay entrenos», «Sin datos en este rango» repetido cinco veces en Progreso, «0 %»
de cumplimiento y «+0 kg/sem» cuando no hay ningún dato. No dicen qué hacer. **A**

**Estados de carga.** Al entrar en Entreno se dibuja un instante «Empieza creando tu primera rutina» aunque ya
tengas rutinas (**medido**), porque la app no distingue «cargando» de «vacío». Pasa igual en Nutrición. **A**

**Animaciones.** Sin transición entre estados y sin respetar «reducir movimiento» del móvil. **B**

## 2. Fallos

| # | Fallo | Pr. |
|---|---|---|
| F1 | **El peso se guarda mal.** Borrar deja un 0 fijo; teclear «22,5» da **0225 → 225 kg** (**medido**). | A |
| F2 | **Importar una copia no aplica el perfil** hasta recargar: con objetivo 3100 sigue poniendo 2400 (**medido**). Igual al borrar los datos. | A |
| F3 | Los ejercicios propios importados salen con su código interno (`custom_x1`) hasta recargar (**medido**). | A |
| F4 | **Se pierde la rutina que estás creando** al tocar fuera de la hoja, sin aviso (**medido**). | A |
| F5 | Escape cierra todas las hojas a la vez, no solo la de arriba (**medido**). | A |
| F6 | El buscador exige tildes: «jalon» y «gluteo» dan 0 resultados (**medido**). | A |
| F7 | Las gráficas se quedan en 320 px aunque haya 498 (**medido**). | A |
| F8 | El valor más alto se dibuja fuera de la gráfica (se ve en el peso y en el tonelaje). | A |
| F9 | Los favoritos aparecen desplazados al final (894 px): se ve «Nuevo favorito» y no los tuyos (**medido**). | A |
| F10 | Si la app queda abierta de noche, por la mañana «Hoy» sigue siendo ayer y la comida se apunta en ayer. | A |
| F11 | Con el mismo ejercicio dos veces en una rutina, al moverlo los números de la pantalla no siguen al ejercicio. | A |
| F12 | «PR 30 d» cuenta como récord la primera vez de cada ejercicio, en contra de la regla de la propia app. | A |
| F13 | El cumplimiento de 7 días incluye el día en curso, a medias, y baja la media. | B |
| F14 | Borrar una comida o un favorito es inmediato, sin deshacer. | A |
| F15 | Los botones ±2,5 kg ignoran el salto propio de cada ejercicio. | A |
| F16 | Si te pasas de calorías pone «restan 0» en rojo, sin decir cuánto te has pasado. | B |
| F17 | Ajustes ofrece «Limpiar datos de demo» aunque nunca haya habido demo. | A |
| F18 | **Comida inventada.** Sin IA, «Foto plato» propone un plato según la hora del día, no según la foto, y «Etiqueta» un producto de mentira de 120 kcal. Avisa, pero con un toque queda en tu diario. | A |
| F19 | Sin IA y con un código que no está en la base pública no hay salida: no se pueden escribir los valores. | A |

## 3. Cosas lentas

Medido en la versión compilada, con dos años de datos y el procesador frenado 4 veces, para imitar un móvil
modesto. (Una primera medición, hecha con el servidor de desarrollo, daba cifras más altas y era incorrecta.)

- Con el entreno abierto y quieto gasta **19 ms de procesador por segundo**: el reloj redibuja todas las
  tarjetas y reordena el historial entero por cada ejercicio, una vez por segundo. Gasta batería. **A**
- Progreso tarda 160 ms en quedarse quieta, Entreno 85 ms, Nutrición 31 ms y Coach 17 ms. Va rápida: aquí no
  hay nada que arreglar.
- Descarga: 139 KB comprimidos más 117 KB del lector de códigos, que solo se carga al usarlo. Correcto.

## 4. No es general

Está hecha a medida de una persona, y la van a usar varias. Se resuelve en la Fase 3.

- Las rutinas obligan a elegir «Tren superior» o «Pierna».
- Progreso solo enseña **volumen de pierna** y el 1RM de tres sentadillas concretas.
- El coach dice a la IA que eres «un estudiante de ingeniería» con «hombro delicado» y que comes bocadillos,
  sea quien sea. Una de sus tres preguntas es sobre el hombro.
- El selector pone «hombro OK» o «precaución» en cada ejercicio.
- Faltan básicos: no hay press de banca, sentadilla ni peso muerto con barra, dominadas, fondos ni plancha
  (**medido**: 0 resultados). Nada de boxeo ni cardio.
- Todo el mundo comparte los mismos datos en el mismo dispositivo.

## 5. Frente a Hevy y MyFitnessPal

La comparación sale de lo que se conoce de esas apps; no las he abierto en esta ronda.

| Lo que tienen | IronRook hoy | Pr. |
|---|---|---|
| Ver un entreno pasado con todas sus series | Solo una línea de resumen | A |
| Ver y corregir la comida de otros días | Solo hoy | A |
| Duplicar rutinas | No | A (Fase 3) |
| Cardio y ejercicios por tiempo | No | A (Fase 3) |
| Buscador de alimentos por nombre | Texto libre con una base pequeña | C |
| Editar una comida ya apuntada | Borrar y repetir | C |
| Desayuno / comida / cena por separado | Lista única | C |
| Tipos de serie (calentamiento, al fallo), superseries | No | C |
| Editar un entreno ya guardado | No | C |
| Dibujos o vídeos de los ejercicios | No | C |
| Cuentas y copia automática en la nube | Copia manual, o servidor propio | C |

## 6. Pantallas

| Entreno | Nutrición | Coach | Progreso |
|---|---|---|---|
| ![](./capturas/antes/vacio-entreno.png) | ![](./capturas/antes/vacio-nutricion.png) | ![](./capturas/antes/vacio-coach.png) | ![](./capturas/antes/vacio-progreso.png) |
| ![](./capturas/antes/datos-entreno.png) | ![](./capturas/antes/datos-nutricion.png) | ![](./capturas/antes/datos-coach.png) | ![](./capturas/antes/datos-progreso.png) |

| Entreno activo | Editor de rutina | Selector | Revisar comida |
|---|---|---|---|
| ![](./capturas/antes/entreno-activo-descanso.png) | ![](./capturas/antes/editor-rutina.png) | ![](./capturas/antes/selector-ejercicio.png) | ![](./capturas/antes/comida-revision.png) |

Completas: [Progreso](./capturas/antes/datos-progreso-completa.png) · [Ajustes](./capturas/antes/datos-ajustes-completa.png)
