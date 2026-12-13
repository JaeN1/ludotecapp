// Datos fijos de Dune: La guerra de Arrakis (Nepitello y Maggi / CMON), juego base.
// La app es un compañero de mesa: el tablero, las miniaturas, los dados y las cartas son los de la caja.
// Reglas: las de la edición publicada (resumen de Esoteric Order v2.1 + FAQ 3.1).

// ---------- facciones y subfacciones (partida a 3-4: cada jugador lleva una) ----------
export const FACCIONES = {
  A: { nombre: 'Atreides', subs: ['HA', 'FR'], color: '#3f9a5a' },
  H: { nombre: 'Harkonnen', subs: ['HH', 'CO'], color: '#c43a3a' },
};
export const SUBS = {
  HA: { fac: 'A', nombre: 'Casa Atreides', corto: 'Atreides', icono: '🦅', casa: true },
  FR: { fac: 'A', nombre: 'Aliados Fremen', corto: 'Fremen', icono: '🏜️' },
  HH: { fac: 'H', nombre: 'Casa Harkonnen', corto: 'Harkonnen', icono: '🐂', casa: true },
  CO: { fac: 'H', nombre: 'Aliados Corrino', corto: 'Corrino', icono: '👑' },
};
export const ORDEN_SUBS = ['HA', 'FR', 'HH', 'CO'];
export const otra = (f) => (f === 'A' ? 'H' : 'A');

// ---------- dados de acción ----------
export const CARAS = {
  lid: { nombre: 'Liderazgo', icono: '♛' },
  est: { nombre: 'Estrategia', icono: '✥' },
  des: { nombre: 'Despliegue', icono: '⚑' },
  men: { nombre: 'Mentat', icono: '◈' },
  cas: { nombre: 'Casa', icono: '✪' },
};
export const ORDEN_CARAS = ['lid', 'est', 'des', 'men', 'cas'];
export const DADOS_ATREIDES = 4;
export const DADOS_HARKONNEN = 8;

// Tableros de 3-4 jugadores: qué resultados tiene cada uno y cuántos huecos por resultado
export const TABLERO_SUB = {
  HA: ['lid', 'men', 'cas'],
  FR: ['lid', 'est', 'des'],
  HH: ['lid', 'men', 'cas'],
  CO: ['est', 'des', 'men'],
};
export const HUECOS_SUB = { A: 1, H: 2 };
// Si una facción la lleva un solo jugador, usa el tablero de 2 jugadores (todas las caras)
export const HUECOS_SOLO = { A: 2, H: 3 };

// Qué permite cada resultado (texto corto para el móvil)
export const ACCIONES = {
  A: {
    lid: 'Mover 2 Legiones distintas con Líder · o ataque sorpresa con una Legión con Líder',
    est: 'Mover 2 Legiones distintas · o atacar con una Legión',
    des: 'Desplegar 1 ficha de Despliegue y 1 Líder (Naib o de renombre) en el mismo Sietch',
    men: 'Robar 2 cartas de Planificación',
    cas: 'Úsalo como cualquier otro resultado (si es una acción del tablero Fremen, la hace el jugador Fremen)',
  },
  H: {
    lid: 'Mover 2 Legiones distintas con Líder · o ataque sorpresa con una Legión con Líder',
    est: 'Mover 2 Legiones distintas · o atacar con una Legión',
    des: 'Desplegar 3 unidades Regulares y 1 Líder (Bashar o de renombre) en uno o más Asentamientos',
    men: 'Robar 2 cartas de Planificación',
    cas: 'Cambiar 2 Regulares del tablero por 2 Élite · o colocar 2 Vehículos a tu elección',
  },
};
export const PODER_DESIERTO = 'Colocar 2 Señales de gusano (Desierto sin señal, gusano ni Sietch; 1 por Área) · o mover 2 Gusanos distintos · o atacar con 1 Gusano';

// ---------- La especia debe manar ----------
// Fila 0 = escalón de arriba. La fila activa es la del marcador más bajo:
// los dados apartados son los huecos de la fila activa y las de encima (= número de fila).
// ⚠ Valores copiados del tablero de la caja: compruébalos con el vuestro.
export const FILAS_ESPECIA = [
  { dados: 0, cosechadoras: 3, ornitopteros: 2, alas: 0 },
  { dados: 1, cosechadoras: 4, ornitopteros: 2, alas: 1 },
  { dados: 2, cosechadoras: 5, ornitopteros: 2, alas: 1 },
  { dados: 3, cosechadoras: 5, ornitopteros: 2, alas: 2 },
  { dados: 4, cosechadoras: 6, ornitopteros: 2, alas: 2 },
];
export const FILA_FONDO = FILAS_ESPECIA.length - 1;
export const IMPERIO = {
  choam: { nombre: 'CHOAM', corto: 'CHOAM', veto: 'El límite de apilamiento de las Legiones Harkonnen baja a 5 unidades (las que sobren se retiran al momento).', vetoTele: 'Legiones Harkonnen de 5 unidades como máximo' },
  guild: { nombre: 'Cofradía Espacial', corto: 'Cofradía', veto: 'Los Harkonnen no pueden hacer Exploración con Ornitópteros.', vetoTele: 'Harkonnen sin Exploración con Ornitópteros' },
  land: { nombre: 'Landsraad', corto: 'Landsraad', veto: 'Los Harkonnen no pueden descartar cartas de Planificación para añadir dados de combate.', vetoTele: 'Harkonnen sin descartar Planificación por dados de combate' },
};
export const ORDEN_IMPERIO = ['choam', 'guild', 'land'];

// ---------- marcadores ----------
export const MAX_SUPREMACIA = 10;
export const MAX_PRESCIENCIA = 10;
export const PRESCIENCIA = {
  k: { nombre: 'Kwisatz Haderach', corto: 'KH', color: '#3fb46a' },
  s: { nombre: 'Moradores de la arena', corto: 'Arena', color: '#e3922e' },
  j: { nombre: 'Yihad', corto: 'Yihad', color: '#d8433e' },
};
export const ORDEN_PRESCIENCIA = ['k', 's', 'j'];

// Hitos del track de Supremacía (iconos del tablero). ⚠ Thufir y Feyd: comprobad el dorso de su carta de Líder.
export const HITOS_SUPREMACIA = {
  1: 'Entra Thufir Hawat',
  4: '+1 token Bene Gesserit para los Atreides',
  6: 'Entra Feyd-Rautha (sale Bestia Rabban)',
  7: '+1 token Bene Gesserit para los Atreides',
  10: 'Victoria Harkonnen',
};
export const HITOS_PRESCIENCIA = {
  3: 'Yihad → Chani · KH → Paul-Muad’Dib · Arena → Reverenda Madre Jessica',
  6: 'Cualquiera → Alia',
  8: 'Cualquiera → se pueden detonar las Atómicas',
};

export const ASENTAMIENTOS = {
  arrakeen: { nombre: 'Arrakeen', rango: 3 },
  carthag: { nombre: 'Carthag', rango: 2 },
  arsunt: { nombre: 'Arsunt', rango: 1 },
  hagga: { nombre: 'Cuenca de Hagga', rango: 1 },
  imperial: { nombre: 'Cuenca Imperial', rango: 1 },
  polo: { nombre: 'Polo Norte', rango: 1 },
};
export const ORDEN_ASENTAMIENTOS = ['arrakeen', 'carthag', 'arsunt', 'hagga', 'imperial', 'polo'];
export const SIETCHS = 8;

export const ATOMICAS = {
  roca: { nombre: 'Roca Astillada', efecto: 'Pasa a ser Desierto. Las Legiones Harkonnen de la Cuenca de Hagga quedan expuestas a Tormentas de coriolis y Gusanos.' },
  agujero: { nombre: 'Agujero en la Roca', efecto: 'Pasa a ser Desierto. Las Legiones Harkonnen de la Cuenca Imperial quedan expuestas a Tormentas de coriolis y Gusanos.' },
  muralla: { nombre: 'Muralla Oeste', efecto: 'Pasa a ser Desierto. Las Legiones Harkonnen de la Cuenca Imperial y de Arrakeen quedan expuestas a Tormentas de coriolis y Gusanos.' },
};

// ---------- Bene Gesserit, conos, mano ----------
export const BG_INICIO = { A: 1, H: 0 };
export const BG_TOTAL = 5;
export const CONOS = 3;
export const CONO_MS = 3 * 60 * 1000;
export const MANO_COMPARTIDA = 4;
export const MANO_SOLO = 6;
export const MAX_PRESCIENCIA_RONDA = 2;

// ---------- Líderes de renombre ----------
// `inicio`: en juego desde el principio. `entra`: cómo entra (texto). `sustituye`: a quién reemplaza
// (hereda su estado: tanque y carta gastada). `sinTanque`: no va al Tanque de regeneración.
export const LIDERES = {
  paul: { nombre: 'Paul Atreides', sub: 'HA', inicio: true },
  jessica: { nombre: 'Lady Jessica', sub: 'HA', inicio: true },
  rmjessica: { nombre: 'Reverenda Madre Jessica', sub: 'HA', entra: 'Moradores de la arena en 3', sustituye: 'jessica' },
  gurney: { nombre: 'Gurney Halleck', sub: 'HA', entra: 'Carta de Planificación (sin acción especial)' },
  alia: { nombre: 'Alia', sub: 'HA', entra: 'Cualquier Presciencia en 6' },
  stilgar: { nombre: 'Stilgar', sub: 'FR', inicio: true },
  muaddib: { nombre: 'Paul-Muad’Dib', sub: 'FR', entra: 'Kwisatz Haderach en 3', sustituye: 'paul' },
  chani: { nombre: 'Chani', sub: 'FR', entra: 'Yihad en 3' },
  hacedor: { nombre: 'Hacedor Salvaje', sub: 'FR', entra: 'Carta Shai-Hulud de los Fremen', sinTanque: true },
  baron: { nombre: 'Barón Harkonnen', sub: 'HH', inicio: true },
  rabban: { nombre: 'Bestia Rabban', sub: 'HH', inicio: true },
  feyd: { nombre: 'Feyd-Rautha', sub: 'HH', entra: 'Supremacía en 6', sustituye: 'rabban' },
  thufir: { nombre: 'Thufir Hawat', sub: 'HH', entra: 'Supremacía en 1' },
  aramsham: { nombre: 'Capitán Aramsham', sub: 'CO', inicio: true },
  shaddam: { nombre: 'Emperador Shaddam IV', sub: 'CO', entra: 'Carta de Planificación Corrino' },
  mohiam: { nombre: 'Gaius Helen Mohiam', sub: 'CO', entra: 'Al retirar a Thufir Hawat (+1 token Bene Gesserit)' },
};
export const ORDEN_LIDERES = Object.keys(LIDERES);

// ---------- pasos de la ronda ----------
export const PASOS = ['inicio', 'vehiculos', 'dados', 'acciones', 'peligros', 'cosecha', 'final'];
export const NOMBRE_PASO = {
  prep: 'Preparación',
  inicio: 'Inicio de la ronda',
  vehiculos: '1. Colocación de vehículos',
  dados: '2. Tirada de dados',
  acciones: '2. Resolución de acciones',
  peligros: '3. Peligros del desierto',
  cosecha: '4. Cosecha de especia',
  final: 'Final de la ronda',
};
// Quién decide en cada paso (en partidas compartidas)
export const DECIDE = { vehiculos: 'HH', peligros: 'FR', cosecha: 'HH' };
