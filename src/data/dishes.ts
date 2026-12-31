import type { Dish, DishPart } from '../core/mealIdeas';
import type { MealSlot } from '../core/types';

const d = (id: string, emoji: string, name: string, slots: MealSlot[], minutes: number, parts: DishPart[], how: string): Dish => ({ id, emoji, name, slots, minutes, parts, how });
const MAIN: MealSlot[] = ['lunch', 'dinner'];
const LIGHT: MealSlot[] = ['breakfast', 'snack'];

/** Platos de los de siempre, con las cantidades de una ración normal. */
export const DISHES: Dish[] = [
  // Desayunos y picoteo
  d('tostada_tomate', '🍅', 'Tostadas con tomate y jamón', ['breakfast', 'snack', 'dinner'], 5, [['pan', 80, 'c'], ['tomate', 60], ['jamon serrano', 40, 'p'], ['aceite', 8]], 'Tuesta el pan, ralla el tomate encima, un chorrito de aceite y el jamón al final.'),
  d('tostada_pavo', '🥪', 'Tostadas de pavo y queso fresco', LIGHT, 5, [['pan integral', 60, 'c'], ['pavo', 80, 'p'], ['queso fresco', 50], ['tomate', 50]], 'Tuesta el pan y monta encima el queso, el pavo y el tomate en rodajas.'),
  d('tostada_aguacate', '🥑', 'Tostada de aguacate y huevo', ['breakfast', 'dinner'], 8, [['pan integral', 60, 'c'], ['aguacate', 60], ['huevo', 120, 'p']], 'Aplasta el aguacate con sal y limón sobre el pan y corona con los huevos a la plancha o cocidos.'),
  d('avena_yogur', '🥣', 'Avena con yogur proteico y plátano', LIGHT, 5, [['avena', 50, 'c'], ['skyr', 200, 'p'], ['platano', 100], ['nueces', 10]], 'Mezcla la avena con el yogur, deja reposar cinco minutos y añade el plátano y las nueces.'),
  d('porridge', '🥣', 'Gachas de avena con leche', ['breakfast'], 8, [['avena', 60, 'c'], ['leche', 250], ['whey', 25, 'p'], ['arandanos', 80]], 'Cuece la avena en la leche a fuego suave. Fuera del fuego, mezcla la proteína y pon la fruta.'),
  d('cafe_tostada', '☕', 'Café con leche y tostada con aceite', ['breakfast'], 5, [['cafe con leche', 200], ['pan', 80, 'c'], ['aceite', 10], ['jamon york', 50, 'p']], 'Lo de siempre: tostada con aceite y jamón cocido, y el café al lado.'),
  d('revuelto', '🍳', 'Huevos revueltos con pan', ['breakfast', 'dinner'], 8, [['huevo', 120, 'p'], ['pan', 60, 'c'], ['tomate', 80], ['aceite', 5]], 'Bate los huevos y cuájalos a fuego bajo sin dejar de mover. Sírvelos con el pan y el tomate.'),
  d('fruta_yogur', '🍓', 'Yogur griego con fruta y almendras', LIGHT, 3, [['yogur griego', 150, 'p'], ['fresas', 150, 'c'], ['almendras', 15]], 'Trocea la fruta y échala sobre el yogur con las almendras.'),
  d('batido', '🥤', 'Batido de leche, plátano y proteína', LIGHT, 3, [['leche', 300], ['platano', 120, 'c'], ['whey', 30, 'p']], 'Todo a la batidora medio minuto.'),
  d('requeson_miel', '🍯', 'Requesón con fruta y miel', LIGHT, 3, [['requeson', 200, 'p'], ['pera', 150, 'c'], ['miel', 10]], 'Pon la fruta en trozos sobre el requesón y un hilo de miel.'),
  d('bocadillo_lomo', '🥖', 'Bocadillo de lomo', ['snack', 'lunch', 'dinner'], 10, [['pan', 100, 'c'], ['lomo', 110, 'p'], ['tomate', 40], ['aceite', 5]], 'Lomo a la plancha dos minutos por lado y al pan con tomate.'),
  d('sandwich_atun', '🥪', 'Sándwich de atún', ['snack', 'dinner'], 5, [['pan integral', 90, 'c'], ['atun', 80, 'p'], ['mayonesa', 10], ['lechuga', 30], ['tomate', 40]], 'Escurre el atún, mézclalo con la mayonesa y monta con la lechuga y el tomate.'),

  // Comidas y cenas
  d('pollo_arroz', '🍗', 'Pollo con arroz y brócoli', MAIN, 20, [['pollo', 150, 'p'], ['arroz', 200, 'c'], ['brocoli', 150], ['aceite', 10]], 'Pollo a la plancha con sal y limón; el brócoli, seis minutos al vapor. Gramos del arroz ya cocido.'),
  d('pollo_patata', '🍗', 'Pollo asado con patatas', MAIN, 45, [['muslo', 180, 'p'], ['patata', 250, 'c'], ['cebolla', 60], ['pimiento', 80], ['aceite', 10]], 'Todo a la bandeja del horno a 200 °C unos 40 minutos.'),
  d('pavo_ensalada', '🥗', 'Pavo a la plancha con ensalada y pan', MAIN, 12, [['filete de pavo', 160, 'p'], ['ensalada', 120], ['tomate', 100], ['pan', 60, 'c'], ['aceite', 10]], 'Pavo dos o tres minutos por lado. Aliña la ensalada y acompaña con pan.'),
  d('pasta_bolo', '🍝', 'Macarrones con carne y tomate', MAIN, 25, [['pasta', 220, 'c'], ['ternera', 110, 'p'], ['tomate frito', 80], ['cebolla', 50], ['aceite', 5]], 'Sofríe la cebolla y la carne picada magra, añade el tomate y mezcla con la pasta. Gramos de la pasta ya cocida.'),
  d('pasta_atun', '🍝', 'Pasta con atún y tomate', MAIN, 15, [['pasta', 220, 'c'], ['atun', 100, 'p'], ['tomate frito', 80], ['aceite', 5]], 'Cuece la pasta, escúrrela y mézclala con el atún y el tomate caliente.'),
  d('lentejas', '🍲', 'Lentejas con verduras y huevo', MAIN, 20, [['lentejas', 280, 'c'], ['zanahoria', 60], ['pimiento', 50], ['cebolla', 50], ['huevo', 120, 'p'], ['aceite', 8]], 'Con lentejas de bote: sofríe la verdura, añade las lentejas y un vaso de agua, diez minutos, y el huevo cocido.'),
  d('garbanzos_espinacas', '🍲', 'Garbanzos con espinacas y bacalao', MAIN, 20, [['garbanzos', 200, 'c'], ['espinacas', 150], ['merluza', 150, 'p'], ['aceite', 10]], 'Saltea las espinacas, suma los garbanzos y pon el pescado encima, tapado, cinco minutos.'),
  d('salmon_patata', '🐟', 'Salmón con patata y judías verdes', MAIN, 20, [['salmon', 150, 'p'], ['patata', 220, 'c'], ['judias verdes', 150], ['aceite', 5]], 'Salmón tres minutos por lado; la patata y las judías, hervidas o al vapor.'),
  d('merluza_pure', '🐟', 'Merluza con patata y ensalada', MAIN, 20, [['merluza', 200, 'p'], ['patata', 250, 'c'], ['ensalada', 100], ['aceite', 12]], 'Merluza al horno o a la plancha con ajo y perejil; la patata, cocida y con aceite.'),
  d('ternera_arroz', '🥩', 'Filete de ternera con arroz y pimientos', MAIN, 15, [['ternera', 150, 'p'], ['arroz', 200, 'c'], ['pimiento', 120], ['aceite', 8]], 'Saltea los pimientos en tiras, haz el filete a fuego fuerte y sirve con el arroz.'),
  d('tortilla_francesa', '🍳', 'Tortilla francesa con pan y ensalada', ['dinner', 'breakfast'], 8, [['huevo', 180, 'p'], ['pan', 70, 'c'], ['ensalada', 100], ['tomate', 80], ['aceite', 8]], 'Tortilla de tres huevos y ensalada al lado. Para más proteína, cambia un huevo por dos claras.'),
  d('tortilla_patata', '🥔', 'Tortilla de patata con ensalada', MAIN, 35, [['tortilla', 200, 'c'], ['ensalada', 100], ['tomate', 100], ['pavo', 80, 'p'], ['aceite', 5]], 'Un buen trozo de tortilla y ensalada. El pavo sube la proteína, que en este plato va justa.'),
  d('arroz_cubana', '🍚', 'Arroz con huevo y tomate', MAIN, 15, [['arroz', 220, 'c'], ['huevo', 120, 'p'], ['tomate frito', 90], ['aceite', 8]], 'Arroz blanco, tomate caliente y los huevos a la plancha.'),
  d('fajitas', '🌯', 'Fajitas de pollo', MAIN, 20, [['tortilla de trigo', 120, 'c'], ['pollo', 150, 'p'], ['pimiento', 100], ['cebolla', 80], ['aceite', 8]], 'Saltea el pollo y la verdura en tiras a fuego fuerte y rellena las tortillas.'),
  d('hamburguesa', '🍔', 'Hamburguesa casera con patata asada', MAIN, 25, [['ternera', 140, 'p'], ['pan', 70, 'c'], ['patata', 150, 'c'], ['queso', 20], ['tomate', 50], ['lechuga', 30]], 'Forma la hamburguesa con carne picada magra y hazla a la plancha. Las patatas, al horno.'),
  d('ensalada_garbanzos', '🥗', 'Ensalada de garbanzos y atún', MAIN, 8, [['garbanzos', 200, 'c'], ['atun', 100, 'p'], ['tomate', 100], ['pepino', 80], ['cebolla', 30], ['aceite', 10]], 'Enjuaga los garbanzos de bote y mézclalo todo con aceite, vinagre y sal. Sin encender el fuego.'),
  d('ensalada_pasta', '🥗', 'Ensalada de pasta con pollo', MAIN, 15, [['pasta', 200, 'c'], ['pollo', 120, 'p'], ['tomate', 100], ['maiz', 50], ['aceite', 10]], 'Pasta fría con el pollo en tiras, tomate y maíz. Aguanta bien en un táper.'),
  d('tofu_quinoa', '🥦', 'Tofu salteado con quinoa y verduras', MAIN, 18, [['tofu', 200, 'p'], ['quinoa', 180, 'c'], ['brocoli', 120], ['zanahoria', 60], ['aceite', 8]], 'Dora el tofu en dados, saltea la verdura y mézclalo con la quinoa cocida.'),
  d('crema_calabacin', '🥣', 'Crema de calabacín y pollo a la plancha', ['dinner'], 25, [['calabacin', 300], ['cebolla', 60], ['patata', 120, 'c'], ['pollo', 150, 'p'], ['aceite', 10]], 'Cuece la verdura con la patata, tritura con el aceite y acompaña con el pollo.'),
  d('gambas_arroz', '🍤', 'Arroz salteado con gambas y guisantes', MAIN, 15, [['arroz', 220, 'c'], ['gambas', 150, 'p'], ['guisantes', 80], ['huevo', 60], ['aceite', 8]], 'Saltea las gambas y los guisantes, añade el huevo batido y el arroz ya cocido.'),
];
