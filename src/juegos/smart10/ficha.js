// Ficha de Smart10 (de Arno Steinwender y Christoph Reiser, 2017). Preguntas propias, en preguntas.js.
// Es ligera a propósito: las pantallas y las preguntas se cargan solo al entrar en una partida.
import { DEFAULT_SETTINGS, EQUIPOS, startGame, afterPlayerLeft } from './logica.js';

export default {
  id: 'smart10',
  titulo: 'Smart10',
  resumen: 'Una pregunta, diez respuestas. Ve sumando aciertos, pero plántate a tiempo: un fallo y pierdes lo ganado en esa pregunta.',
  jugadores: '2–8, o por equipos',
  duracion: '20–40 min',
  color: '#ff9326',

  asientos: { tipo: 'individual', min: 2, max: 8 },
  // Cada uno por su cuenta, o de 2 a 4 equipos con uno o varios móviles
  asientosSegun: (o) => (EQUIPOS[o.modo]
    ? { tipo: 'equipos', equipos: EQUIPOS[o.modo], min: 1, max: 6 }
    : { tipo: 'individual', min: 2, max: 8 }),
  entrarConLaPartidaEmpezada: true,

  reglas: [
    'Cada pregunta tiene 10 respuestas tapadas. Se juega por turnos: cuando te toca, respondes a una o pasas.',
    'Si aciertas, te quedas la ficha (1 punto) y el turno pasa al siguiente.',
    'Si fallas, quedas fuera de esta pregunta y pierdes todas las fichas que hayas ganado en ella. Los puntos de preguntas anteriores no se tocan.',
    'Si pasas, guardas tus fichas, pero ya no puedes responder más en esta pregunta.',
    'La pregunta termina cuando se han destapado las 10 respuestas o cuando todos han pasado o fallado. Cada uno suma sus fichas y empieza la siguiente pregunta el jugador que va después del que abrió esta.',
    'Verdadero o falso: elige solo respuestas verdaderas. Nadie sabe cuántas hay; si crees que ya no queda ninguna, pasa.',
    'Número: di en voz alta el número o el año exacto.',
    'Orden: elige una respuesta y di en qué puesto va. No hace falta empezar por el primero.',
    'Siglo o década, y color: elige el que corresponde.',
    'Abierta: di en voz alta la palabra o el nombre.',
    'En las de número y las abiertas no se escribe nada: toca la casilla, di tu respuesta y destápala. Todos la ven, y cualquiera marca si era correcta o incorrecta. Si alguien pulsa el botón que no era, se puede cambiar.',
    'Cuando alguien llega a la meta (30 puntos, o la que elijáis), gana quien más tenga. Si hay empate en cabeza, se juega otra pregunta.',
    'Por equipos: basta un móvil por equipo, pero puede haber varios. Responde cualquiera del equipo, así que poneos de acuerdo antes.',
    'Se puede llegar tarde: por equipos eliges equipo y juegas al momento; en individual entras en la siguiente pregunta, con 0 puntos.',
  ],

  opcionesPorDefecto: DEFAULT_SETTINGS,
  opciones: [
    { id: 'modo', tipo: 'elegir', etiqueta: 'Se juega', valores: [
      { v: 'individual', t: 'Individual' }, { v: 'equipos2', t: '2 equipos' }, { v: 'equipos3', t: '3 equipos' }, { v: 'equipos4', t: '4 equipos' },
    ] },
    { id: 'meta', tipo: 'numero', etiqueta: 'Puntos para ganar', valores: [15, 20, 30] },
  ],

  iniciar: (players, settings) => startGame(players, settings),
  alSalirJugador: (state, players, uid) => afterPlayerLeft(state, players, uid),
  resumenEstado(state) {
    if (!state || state.phase === 'lobby') return null;
    const equipos = EQUIPOS[state.cfg?.modo];
    return {
      texto: state.phase === 'gameEnd' ? 'Partida terminada' : `Pregunta ${state.ronda || 1}`,
      marcador: equipos ? equipos.map((e) => `${e} ${state.puntos?.[e] ?? 0}`).join(' · ') : null,
      destacados: !equipos && state.turno ? [state.turno] : [],
      etiquetaDestacado: 'le toca',
    };
  },
};
