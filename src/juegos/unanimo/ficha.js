// Ficha de Unánimo (Theo y Ora Coster; Cocktail Games / Zacatrus). Reglas del reglamento de Cocktail Games.
// Es ligera a propósito: las pantallas se cargan solo al entrar en una partida.
import { DEFAULT_SETTINGS, MIN_JUGADORES, MAX_JUGADORES, startGame, afterPlayerLeft, clasificacion, orderOf } from './logica.js';

export default {
  id: 'unanimo',
  titulo: 'Unánimo',
  resumen: 'Sale un tema y cada uno escribe 8 palabras en su móvil. Aquí no gana el más original: puntúas cuando los demás han pensado lo mismo que tú.',
  jugadores: '3–12',
  duracion: '20–30 min',
  color: '#e0559a',

  asientos: { tipo: 'individual', min: MIN_JUGADORES, max: MAX_JUGADORES },
  // Quien llega tarde se sienta y entra en la siguiente carta
  entrarConLaPartidaEmpezada: true,

  reglas: [
    'Objetivo: sumar puntos escribiendo las mismas palabras que los demás.',
    '1. Escribir: sale un tema y cada uno escribe en secreto, en su móvil, hasta 8 palabras que le sugiera. Si no llegas a 8, no pasa nada.',
    'No valen las palabras con la misma raíz que el tema, ni los números ni los símbolos. La app avisa, pero decide la mesa.',
    '2. Decir: por turnos, cada uno dice en voz alta una de sus palabras («yo he puesto maleta») y la toca en su móvil.',
    'Quien también la tenga dice «¡yo también!» y la marca. Si tiene una parecida (valija, maletas…), la mesa decide si vale: puede marcarla, y quien ha dicho la palabra puede quitarla.',
    'Al pulsar «Siguiente» se cierra la palabra. Si hay coincidencias, se pinta del mismo color en todas las tarjetas. Si nadie más la tiene, se tacha.',
    'Se sigue hasta que como mucho quede un jugador con palabras: las suyas se tachan, porque nadie más las tiene.',
    '3. Puntos: cada palabra da a cada uno tantos puntos como jugadores la tengan. Si la tenéis 4, 4 puntos para cada uno. Si solo la tienes tú, 0.',
    'Bonus: +5 puntos en la carta a quien llegue a 12 puntos con 3 jugadores, 15 con 4, 18 con 5, 20 con 6 y 22 con 7. De 8 a 12 jugadores, 2 puntos más por cada uno (24, 26, 28, 30 y 32).',
    'Fin: tras 3 cartas gana quien más puntos tenga. Si hay empate en cabeza, se juega otra carta.',
  ],

  opcionesPorDefecto: DEFAULT_SETTINGS,
  opciones: [
    { id: 'palabras', tipo: 'numero', etiqueta: 'Palabras', valores: [6, 8] },
    { id: 'cartas', tipo: 'numero', etiqueta: 'Cartas', valores: [3, 5] },
    { id: 'tiempo', tipo: 'elegir', etiqueta: 'Tiempo para escribir', valores: [{ v: '0', t: 'sin límite' }, { v: '60', t: '60 s' }, { v: '90', t: '90 s' }] },
    { id: 'bonus', tipo: 'si-no', etiqueta: 'Bonus de 5 puntos', ayuda: 'A quien llegue a los puntos de la tabla en una carta' },
  ],

  iniciar: (players, settings) => startGame(players, settings),
  alSalirJugador: (state, players, uid) => afterPlayerLeft(state, players, uid),
  resumenEstado(state) {
    if (!state || state.phase === 'lobby') return null;
    const top = clasificacion(state)[0];
    const r = `Carta ${state.carta || 1} de ${Math.max(state.carta || 1, state.cartas || 3)} · ${state.tema}`;
    return {
      texto: state.phase === 'gameEnd' ? 'Partida terminada' : state.phase === 'escribir' ? `${r} · escribiendo` : r,
      marcador: top?.total && state.phase !== 'decir' ? `${state.names?.[top.uid] || '?'} ${top.total}` : null,
      destacados: state.phase === 'escribir' ? orderOf(state).filter((u) => state.n?.[u] === undefined)
        : state.phase === 'decir' ? [state.turno] : [],
      etiquetaDestacado: state.phase === 'decir' ? 'le toca' : 'escribiendo',
    };
  },
};
