// Textos de ayuda de Dune: listas de comprobación de cada paso, chuleta y preguntas frecuentes.
// Resumen propio de las reglas publicadas (reglamento + FAQ 3.1), pensado para partidas 2 contra 2.
import { MANO_COMPARTIDA, MANO_SOLO } from './datos.js';

// Listas de comprobación. `quien`: subfacción que lo hace (solo informativo).
export function comprobaciones(paso, s) {
  const mano = s?.comp?.A || s?.comp?.H ? `${MANO_COMPARTIDA} cartas por jugador (${MANO_SOLO} si una facción la lleva uno solo)` : `${MANO_SOLO} cartas`;
  const L = {
    prep: [
      ['Tablero montado; 8 Sietch bocabajo al azar; en cada Sietch 1 ficha de Despliegue inicial Atreides y 1 Naib.'],
      ['6 Asentamientos Harkonnen; en cada uno, 1 ficha de Despliegue inicial Harkonnen de cada tipo (se cambian por sus figuras).'],
      ['6 Estaciones de pruebas ecológicas bocabajo al azar.'],
      ['Marcadores de Supremacía y Presciencia a 0; mazo de Presciencia barajado; 16 Señales de gusano bocabajo.'],
      ['Tableros de 3-4 jugadores: Casa Atreides (Paul y Lady Jessica), Fremen (Stilgar), Casa Harkonnen (Barón y Bestia Rabban), Corrino (Capitán Aramsham).'],
      ['La especia debe manar: los 3 marcadores del Imperio en el escalón de arriba.'],
      ['Cada jugador baraja su mazo de Planificación (en compartidas solo robas de tu mazo; la Casa Atreides puede robar del Fremen y pasarle la carta).'],
      ['Los Atreides roban 1 Objetivo secreto (lo apuntan en sus móviles) y tienen 1 token Bene Gesserit; 3 Conos de silencio por equipo.'],
    ],
    inicio: [
      ['Cada jugador roba 1 carta de su mazo de Planificación.'],
      ['Se revelan 3 cartas de Presciencia (máx. 2 reclamadas por ronda).'],
    ],
    vehiculos: [
      ['Se apartan los dados Harkonnen que marca la fila activa (la del marcador del Imperio más bajo).', 'HH'],
      ['Cosechadoras en Desiertos libres (1 por Área); Ornitópteros y Alas de acarreo en Zonas aéreas (1 por Zona).', 'HH'],
    ],
    dados: [
      ['Las dos facciones tiran sus dados de acción y los apuntan aquí; la app los reparte entre los dos tableros.'],
      ['Primero los Harkonnen y luego los Atreides pueden poner 1 token Bene Gesserit como dado temporal.'],
    ],
    peligros: [
      ['Se descartan las Señales de gusano de Áreas con Legión Atreides o Gusano.', 'FR'],
      ['1 Señal bocabajo en cada Desierto con Legión Harkonnen o Cosechadora (sin Señal ni Gusano).', 'FR'],
      ['Se voltean todas: Arena (nada) · Gusano · Gusano excavador (solo en Desierto profundo). Máx. 4 Gusanos (5 con el Hacedor).', 'FR'],
      ['Gusano con Cosechadora: se quita (salvo Ala de acarreo en Zona conectada). Con Legión Harkonnen: se retira; si no puede, ataque del Gusano.', 'FR'],
      ['Tormentas de coriolis: 2 dados de combate por Legión Harkonnen en Meseta, Erg menor o Desierto (salvo las 5 Mesetas centrales). ✸ = 1 impacto; ✦ = 2 en Desierto profundo, 1 en Desierto, 0 en Meseta/Erg.', 'FR'],
    ],
    cosecha: [
      ['Se quitan las Cosechadoras: 1 de especia en Desierto, 2 en Desierto profundo.', 'HH'],
      ['Cada marcador del Imperio: 3 lo sube, 2 lo mantiene, si no baja (y se activa su veto).', 'HH'],
    ],
    final: [
      ['Los Atreides reclaman las cartas de Presciencia «de final de ronda» que puedan (máx. 2 en toda la ronda).'],
      ['Comprobación de victoria Atreides (la app la hace con el Objetivo secreto).'],
      ['Se quitan los Ornitópteros y las Alas de acarreo.'],
      ['Primero los Harkonnen: se pueden cambiar Líderes de renombre del tablero por genéricos.'],
      ['Se refrescan las cartas de Líder gastadas (la app lo hace al empezar la ronda).'],
      [`Descartar hasta ${mano}.`],
      ['Los Atreides retiran las cartas de Presciencia que quieran y barajan el resto.'],
    ],
  };
  return (L[paso] || []).map(([texto, quien], i) => ({ clave: `${paso}-${i}`, texto, quien }));
}

export const CHULETA = [
  { titulo: 'Cómo se gana', puntos: [
    'Harkonnen: llegar a 10 de Supremacía (al momento).',
    'Atreides: al final de una ronda, tener los 3 marcadores de Presciencia en lo que pide su Objetivo secreto. Si destruyen Arrakeen y ya lo cumplen, ganan al momento.',
  ] },
  { titulo: 'Turnos de acción', puntos: [
    'Empiezan los Atreides y se alterna: gastar 1 dado para su acción, o cualquier dado para jugar 1 carta de Planificación.',
    'En compartidas: cualquiera de los dos puede actuar en el turno de su facción; cada uno usa los dados de su tablero.',
    'Poder del desierto (Atreides, sin dado): solo si tienen menos dados sin usar que los Harkonnen.',
    'La fase acaba cuando los Harkonnen gastan su último dado: los Atreides pierden los que les queden.',
    'Acciones especiales de Líder: alternativa a la acción normal del mismo resultado; la carta queda gastada hasta la siguiente ronda.',
    'Acciones libres: Entrenamiento de guerrilla (Atreides revelan fichas de Despliegue) y Exploración (Harkonnen quitan un Ornitóptero y revelan un Sietch y las fichas de un Área de un Sector conectado).',
  ] },
  { titulo: 'Movimiento', puntos: [
    'A un Área adyacente libre (sin Asentamientos ni unidades enemigas ni Gusanos). Los bordes rojos y blancos no se cruzan.',
    'Se puede dividir la Legión; los Líderes nunca se quedan solos. Todos los movimientos de una acción son simultáneos.',
    'Máximo 6 unidades por Área (una ficha de Despliegue cuenta como 1). Con el veto de CHOAM, 5 para los Harkonnen.',
    'Cabalgar gusanos (Atreides): desde un Área con Señal o Gusano o junto a ella, cruzar cualquier número de Áreas con Señales o Gusanos seguidas.',
    'Transporte de tropas (Harkonnen): quitar un Ornitóptero de una Zona conectada al Sector de salida para mover o atacar hasta 2 Áreas, ignorando obstáculos (1 por Legión y turno).',
    'Si una Legión Harkonnen entra en un Área con Señal de gusano, se revela.',
  ] },
  { titulo: 'Batallas', puntos: [
    'Se revelan el Sietch y las fichas de Despliegue implicadas.',
    'Empezando por el atacante, se pueden descartar cartas de Planificación: +1 dado cada una.',
    'Dados = unidades (no Líderes) + cartas descartadas; el defensor suma el rango de su Asentamiento. Máximo 6.',
    'Ataque sorpresa (Liderazgo): +1 ✸ en la primera ronda.',
    '✸ = 1 impacto · ⛨ = anula 1 ✸ · ✦ = habilidad de un Líder (genérico: ✸; de renombre: lo que diga su carta). Cada Sardaukar o Fedaykin anula 1 ⛨ rival.',
    'Bajas: por cada impacto, quitar 1 Regular, cambiar 1 Élite por Regular o quitar 1 Líder (los de renombre al Tanque).',
    'Contra un Asentamiento, para seguir el atacante encaja 1 impacto; si no, se acaba. Luego el defensor puede retirarse.',
    'Si gana el atacante, puede avanzar (no está obligado). Avanzar a un Asentamiento lo destruye; un Asentamiento vacío se toma atacando sin tirar.',
  ] },
  { titulo: 'Gusanos y Poder del desierto', puntos: [
    'Mover un Gusano: hasta 2 Áreas de Desierto; el destino, sin figuras ni fichas.',
    'Atacar con un Gusano: se quita y ataca un Área a 1 o 2 (si es a 2, la primera es Desierto). 4 dados (6 el Hacedor Salvaje); ✸ = 1, ✦ según el terreno. Nunca en Montaña.',
    'Si solo hay una Cosechadora, se quitan ella y el Gusano sin tirar.',
    'Nadie puede entrar ni atacar un Área con Gusano (sí cruzarla cabalgando o en Ornitóptero).',
  ] },
  { titulo: 'Tanque de regeneración', puntos: [
    'El Líder de renombre eliminado va a la primera casilla del Tanque de su tablero.',
    'Cada vez que su facción gasta un dado (o un token BG), avanza una casilla; al salir de la última, vuelve desde el turno siguiente.',
    'El Poder del desierto no hace avanzar el Tanque.',
  ] },
  { titulo: 'Presciencia y Atómicas', puntos: [
    'Suben con: cartas de Presciencia (máx. 2 por ronda), Estaciones ecológicas (+1 al símbolo) y Asentamientos destruidos (todas: Arrakeen +3, Carthag +2, Poblado +1).',
    'Paso 3: Chani (Yihad), Paul-Muad’Dib (KH), Reverenda Madre Jessica (Arena). Paso 6: Alia.',
    'Paso 8: las Atómicas (acción libre, una vez): una Montaña pasa a ser Desierto y las Legiones de esa Área se mueven a una adyacente libre que elige el rival.',
  ] },
  { titulo: 'Bene Gesserit y Conos de silencio', puntos: [
    'Token BG: tras tirar, como dado temporal en el resultado de tu tablero con menos dados (1 por facción y ronda).',
    'Atreides: 1 al empezar y +1 cuando la Supremacía llega a 4 y a 7. Harkonnen: al entrar Gaius Helen Mohiam y con la carta Programa de cría.',
    'Los compañeros hablan siempre en alto y no se enseñan las cartas. Un Cono de silencio (3 por equipo) da 3 minutos para hablar en secreto.',
  ] },
];

export const FAQ = [
  ['¿Se pueden mover las fichas de Despliegue Atreides?', 'Sí, como unidades. Para separar sus unidades hay que revelarlas antes.'],
  ['¿Pueden actuar los Atreides cuando los Harkonnen ya gastaron su último dado?', 'No: la fase de acciones termina y pierden lo que les quede.'],
  ['¿Qué pasa con los tokens Bene Gesserit usados?', 'Salen de la partida.'],
  ['Si los dos tienen que cambiar dados sobrantes, ¿quién empieza?', 'De uno en uno y por turnos, empezando por los Harkonnen.'],
  ['«Mover o atacar con una Legión», ¿vale una del rival?', 'No, solo las tuyas.'],
  ['¿Puede una Legión dejar a un Líder solo?', 'No, los Líderes siempre van con al menos 1 unidad.'],
  ['¿Puedo colocar un Ornitóptero, explorar con él y poner otro vehículo en la misma Zona?', 'Sí: las acciones libres pueden interrumpir una acción.'],
  ['¿El Acopio exige mantener los marcadores del Imperio?', 'No, pero esa especia ya no se puede gastar en otra cosa.'],
  ['¿Los ⛨ que salen de un ✦ (habilidad de Líder) los anulan los Sardaukar y Fedaykin?', 'Sí.'],
  ['Veto de CHOAM con Legiones de 6', 'El límite pasa a 5: se retiran las que sobren al momento.'],
  ['Transporte de tropas: ¿el destino tiene que estar conectado al Ornitóptero?', 'No, solo el Área de salida. Una sola vez por Legión y turno.'],
  ['Hay que cambiar una Élite por Regular y no quedan Regulares', 'Se quita la Élite.'],
  ['¿Cuándo avanza el Tanque de regeneración?', 'Al final del turno de acción.'],
  ['¿El ⛨ que sobra evita el impacto para seguir atacando un Asentamiento?', 'No.'],
  ['Familias huyen a los palmerales del sur: ¿cuándo se reclama?', 'Como acción libre en el turno Atreides.'],
  ['¿Qué pasa con las cartas de Presciencia reclamadas?', 'Salen de la partida.'],
  ['Dos Legiones Harkonnen entran a la vez en un Área con Señal de gusano', 'Se revela cuando ya están las dos (movimiento simultáneo).'],
  ['Acción especial de Bestia Rabban', 'Rabban tiene que ir en cada movimiento.'],
  ['¿El Hacedor Salvaje permite 5 Gusanos? ¿Puede salir en los Peligros del desierto?', 'Sí a las dos.'],
  ['¿Un ataque especial (p. ej. Artillería explosiva) contra un Sietch lo revela?', 'No.'],
  ['FAQ 3.1: vetos', 'Se activan TODOS los vetos de los marcadores que bajan (no solo uno).'],
  ['FAQ 3.1: tomar Arrakeen', 'Si con ello cumplen el Objetivo, los Atreides ganan al momento.'],
  ['FAQ 3.1: avanzar tras ganar', 'La Legión atacante puede avanzar o quedarse donde estaba.'],
  ['FAQ 3.1: cartas Fremen', 'La Casa Atreides puede robar del mazo Fremen; mira la carta y se la pasa al Fremen sin gastar Cono.'],
  ['Todos los Líderes genéricos ya están en el tablero', 'Al final de la ronda se puede quitar un Líder de renombre aunque no se ponga genérico.'],
];

export const REGLAS_FICHA = [
  'Compañero de mesa para Dune: La guerra de Arrakis: el tablero, las miniaturas, los dados y las cartas son los de la caja. La app lleva la ronda, los dados, los marcadores, la especia, los vetos, el Tanque y los Líderes, para que no se olvide nada.',
  'Pensada para 2 contra 2: Casa Atreides + Aliados Fremen contra Casa Harkonnen + Aliados Corrino. En las opciones de la sala se dice cuántas personas hay en cada bando (1 o 2): de eso dependen las reglas (tableros, Tanque, mano).',
  'Los asientos son de móviles, no de personas: cada móvil se sienta en su bando y lleva todo el bando, así que vale un móvil por persona, uno por equipo o cualquier mezcla. Si uno se queda sin batería, sigue otro de su bando, o entra un móvil nuevo y se sienta en ese bando.',
  'También vale un solo móvil para todos («Un móvil para todos»): apunta las dos tiradas, sigue el turno y guarda el Objetivo oculto.',
  'Cada ronda: Inicio → Vehículos → Dados → Acciones → Peligros del desierto → Cosecha → Final. Cada paso tiene su lista de comprobación y se pasa al siguiente con un botón.',
  'Dados: cada facción tira los suyos y los apunta; la app los reparte entre los dos compañeros como dice el reglamento (y se pueden corregir). En las acciones, quien gasta un dado lo toca en su móvil; la app lleva el turno, el Tanque y el Poder del desierto.',
  'Marcadores: Supremacía, Presciencia y La especia debe manar, con sus hitos (Líderes que entran, tokens Bene Gesserit, Atómicas) y los vetos activos.',
  'Objetivo secreto: lo apuntan los Atreides y solo lo guardan sus móviles (nunca la tele ni los Harkonnen). Si entra un móvil Atreides nuevo, otro que lo tenga se lo pasa solo; si no queda ninguno, se vuelve a apuntar con la carta. La app comprueba la victoria al final de cada ronda y al tomar Arrakeen.',
  'Modo «Tutorial del reglamento» (opción de la sala): el admin lo lanza aunque no haya nadie sentado y pasa los pasos (unos 45, con dibujos y la página del reglamento oficial) desde su móvil o desde la sala; la tele y los móviles le siguen y cada móvil puede mirar pasos anteriores.',
  'Si alguien se equivoca, «Deshacer» vuelve atrás lo último (hasta 6 pasos). En la tele se ve todo lo público y la cuenta atrás de los Conos de silencio.',
];
