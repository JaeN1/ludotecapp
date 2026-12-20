// Ficha de Código Secreto (Codenames, de Vlaada Chvátil; Czech Games Edition / Devir). Palabras propias.
// Es ligera a propósito: las pantallas y las palabras se cargan solo al entrar en una partida.
import { DEFAULT_SETTINGS, startGame, afterPlayerLeft, quedan } from './logica.js';
import { PALABRAS } from './palabras.js';

const FASES = { clave: 'repartiendo', pista: 'el jefe piensa', adivinar: 'adivinando', rondaEnd: 'entre rondas' };

export default {
  id: 'codigo-secreto',
  titulo: 'Código Secreto',
  resumen: 'Dos equipos y 25 palabras. Solo los jefes de espías saben cuáles son de su equipo: con una pista de una palabra tienen que llevaros hasta ellas.',
  jugadores: '2–16 móviles',
  duracion: '15–20 min por ronda',
  color: '#e8604c',

  asientos: { tipo: 'equipos', equipos: ['A', 'B'], min: 1, max: 8 },
  entrarConLaPartidaEmpezada: true,

  reglas: [
    'Dos equipos. En cada ronda, uno de cada equipo es el jefe de espías (rota en cada ronda). Los demás son agentes.',
    'En la tele y en todos los móviles hay 25 palabras. Solo los dos jefes ven en su móvil la clave: qué palabras son de su equipo, cuáles del rival, cuáles son civiles y cuál es el asesino.',
    'Empieza el equipo que tiene 9 palabras; el otro tiene 8. Hay 7 civiles y 1 asesino.',
    'Pista: el jefe del equipo en turno da UNA palabra y un número, por ejemplo «Mar 2»: dos palabras de su equipo tienen que ver con «mar». Puede dar 0 o ∞.',
    'La pista no puede ser ninguna palabra de la mesa (ni parte de ella), ni deletrear, ni dar pistas con gestos. Después, el jefe no puede decir nada ni poner caras.',
    'Su equipo discute y toca una palabra en un móvil. Si es suya, puede seguir tocando: hasta el número de la pista más una. Si es civil, se acaba el turno. Si es del rival, se acaba el turno y se la regalan.',
    'Si tocan el asesino, ese equipo pierde la ronda al momento.',
    'Después de acertar al menos una, el equipo puede «Pasar» y dejarlo ahí. Con 0 o ∞, puede tocar las que quiera.',
    'Gana la ronda el primer equipo con todas sus palabras destapadas (aunque se las destape el rival). Al acabar, todos ven la clave completa.',
    'Opción «Pista escrita»: el jefe la escribe y sale en todos los móviles y en la tele. Si no, la dice en voz alta y en la app solo pone el número.',
    'Basta un móvil por equipo: si el jefe es el único móvil de su equipo, sus compañeros le dicen qué palabra tocar y la toca él.',
  ],

  opcionesPorDefecto: DEFAULT_SETTINGS,
  opciones: [
    { id: 'pistaEscrita', tipo: 'si-no', etiqueta: 'Pista escrita', ayuda: 'El jefe escribe la pista y sale en todos los móviles y en la tele. Si no, la dice en voz alta.' },
  ],

  iniciar: (players, settings) => startGame(players, settings, PALABRAS.length),
  // Si sale un jefe, la ronda empieza de nuevo
  alSalirJugador: (state, players, uid) => afterPlayerLeft(state, players, uid, PALABRAS.length),
  resumenEstado(state) {
    if (!state || state.phase === 'lobby' || !state.jefes) return null;
    const enRonda = state.phase !== 'rondaEnd';
    return {
      texto: `Ronda ${state.ronda || 1} · ${FASES[state.phase] || ''}${enRonda ? ` · quedan A ${quedan(state, 'A')} · B ${quedan(state, 'B')}` : ''}`,
      marcador: state.score ? `A ${state.score.A ?? 0} · ${state.score.B ?? 0} B` : null,
      destacados: Object.values(state.jefes),
      etiquetaDestacado: 'jefe',
    };
  },
};
