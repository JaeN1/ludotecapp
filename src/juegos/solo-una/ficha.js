// Ficha de Solo una (Just One, de Ludovic Roudy y Bruno Sautter; Repos Production / Asmodee). Palabras propias.
// Es ligera a propósito: las pantallas y las palabras se cargan solo al entrar en una partida.
import { DEFAULT_SETTINGS, MIN_JUGADORES, MAX_JUGADORES, startGame, afterPlayerLeft, escritores, listo } from './logica.js';
import { PALABRAS } from './palabras.js';

const FASES = { elegir: 'eligiendo carta', pistas: 'escribiendo pistas', revisar: 'revisando pistas', adivinar: 'adivinando', resultado: 'entre cartas' };

export default {
  id: 'solo-una',
  titulo: 'Solo una',
  resumen: 'Cooperativo: ayudad a uno a adivinar la palabra misteriosa con una pista cada uno… pero las pistas repetidas se tachan.',
  jugadores: '3–7',
  duracion: '20 min',
  color: '#f2a93b',

  asientos: { tipo: 'individual', min: MIN_JUGADORES, max: MAX_JUGADORES },
  // Quien llega tarde se sienta y entra en la carta siguiente
  entrarConLaPartidaEmpezada: true,

  reglas: [
    'Cooperativo: jugáis todos juntos para adivinar el máximo de las 13 cartas.',
    'En cada carta adivina uno (por turnos). Elige un número del 1 al 5 sin mirar y la app enseña esa palabra a todos los demás, nunca a él ni en la tele.',
    'Si alguien no conoce la palabra, pulsa «No la conocemos» y sale otra.',
    'Cada uno de los demás escribe en su móvil UNA pista de una sola palabra, sin enseñarla ni hablar. Con 3 jugadores, dos pistas cada uno.',
    'Las pistas iguales se tachan todas (también plurales y variantes como «princesa» y «princesas»). La app tacha las idénticas y las que se parecen a la palabra misteriosa.',
    'Antes de enseñarlas, la mesa revisa y puede tachar a mano las de la misma familia («príncipe» y «princesa»), las inventadas o las que son la palabra en otro idioma. Valen números, siglas y onomatopeyas.',
    'Quien adivina ve las pistas que quedan en su móvil y en la tele, y tiene UN intento: lo escribe y la app corrige. También puede pasar.',
    'Acierto: la carta suma. Paso: la carta se pierde. Fallo: se pierde la carta y también la siguiente del mazo (si era la última, se pierde un acierto). Si la app se equivoca al corregir, la mesa puede «darla por buena».',
    'Al acabar las 13 cartas: 13 perfecto, 12 increíble, 11 genial, 9–10 muy bien, 7–8 no está mal, 4–6 buen comienzo, 0–3 a intentarlo otra vez.',
  ],

  opcionesPorDefecto: DEFAULT_SETTINGS,
  opciones: [],

  iniciar: (players, settings) => startGame(players, settings, PALABRAS.length),
  alSalirJugador: (state, players, uid) => afterPlayerLeft(state, players, uid, PALABRAS.length, PALABRAS),
  resumenEstado(state) {
    if (!state || state.phase === 'lobby' || !state.gameId) return null;
    const faltan = state.phase === 'pistas' ? escritores(state).filter((u) => !listo(state, u)) : [];
    return {
      texto: state.phase === 'gameEnd' ? `Partida terminada · ${state.aciertos} de ${state.cartas}` : `Carta ${state.n} · ${FASES[state.phase] || ''}`,
      marcador: `${state.aciertos || 0} ${state.aciertos === 1 ? 'acierto' : 'aciertos'} · quedan ${state.mazo ?? 0}`,
      destacados: state.phase === 'pistas' ? faltan : state.adivina ? [state.adivina] : [],
      etiquetaDestacado: state.phase === 'pistas' ? 'escribiendo' : 'adivina',
    };
  },
};
