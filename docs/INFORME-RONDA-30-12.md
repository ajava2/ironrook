# Informe de la ronda · 30 de diciembre

291 tests en verde (al empezar, 247), `npm run build` sin errores y recorrido en Chromium a tamaño de iPhone.

## Fallos y causas

| Fallo | Causa | Arreglo |
|---|---|---|
| La IA se queda cargando | Las peticiones no tenían tiempo máximo en ningún servicio | 25 s por intento y 60 s en total (Claude, 90 s; Ollama, 120 s), y botón «Cancelar» |
| Gemini, error 503 | Es el servidor de Google, saturado: la petición llega y contesta. La app se rendía a la primera | Reintenta, prueba otros dos modelos y, si no, lo explica y ofrece contestar sin IA |
| Claude no contesta | La app no tenía ninguna opción «Claude» | Añadida. Es de pago y necesita clave de `platform.claude.com` |
| Groq no iba a funcionar | Los dos modelos que venían puestos los retiró Groq en verano | Cambiados, también para quien ya los tenía guardados |
| Hueco bajo la barra | Se sumaba entera la zona segura del iPhone (34 px) más el margen propio | De 42 a 26 px en un iPhone con raya; el resto evita la raya de inicio |
| Cosas que se amplían solas | Zoom del doble toque | Quitado. Instalada, tampoco con dos dedos |

Comprobado con peticiones reales desde aquí con una clave falsa: Google contesta 400 «API key not valid» en menos de 0,3 s y Claude 401,
así que los dos están accesibles. El 503 y la espera infinita están reproducidos con respuestas simuladas en el navegador.

![Antes y después de la barra](capturas/ronda-30-12/barra-antes-despues.png)

## Decisiones

- **Calorías**: Mifflin-St Jeor por un factor según los días de entreno (0: 1,2 · 1-3: 1,375 · 4-5: 1,55 · 6-7: 1,725). Ganar músculo +10 %,
  perder grasa −18 %. Se ha mejorado la calculadora que ya había. A un menor de 18 no se le propone comer menos de lo que gasta.
- **Una persona por móvil**: fuera el botón de cambiar de persona. El nombre se pone en Ajustes. Si ya había dos, siguen accesibles
  desde Ajustes y no se borra nada.
- **Entrenos del día sin IA**: los monta la app, para que una molestia se respete siempre. La IA solo los explica.
- **Comidas**: 32 platos típicos ajustados a lo que falta. Ninguna comida pasa del 40 % del día aunque no se haya apuntado nada antes.
- **«Los entrenamientos yo me diría todo»** se ha entendido como tener también rutinas típicas ya hechas: hay cinco.
- **Claude** usa por defecto `claude-opus-5-6`. En Ajustes se puede cambiar por uno más barato.

## Sin comprobar

- Una respuesta real de Gemini, Claude o Groq: hace falta una clave.
- Un iPhone de verdad: el tamaño y las zonas seguras están simulados.
- El borrón del título que se ve en la captura: lo pone iOS y aquí no se reproduce.
