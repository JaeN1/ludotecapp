// Ficha de Triangulación: lo que el núcleo necesita saber para mostrar el juego y montar su sala.
// Es ligera a propósito: las pantallas y las palabras se cargan solo al entrar en una partida.
import { DEFAULT_SETTINGS, startGame, afterPlayerLeft } from './logica.js';

export default {
  id: 'triangulacion',
  titulo: 'Triangulación',
  resumen: 'Pistas por equipos: haz que tu equipo adivine el mensaje antes de que lo intercepten los rivales.',
  jugadores: '2–10 móviles',
  duracion: '30–45 min',
  color: '#ff7a5c',

  // Cómo se sienta la gente (ver nucleo/asientos.js)
  asientos: { tipo: 'equipos', equipos: ['A', 'B'], min: 1, max: 5 },
  // Se puede ocupar un asiento libre aunque la partida haya empezado
  entrarConLaPartidaEmpezada: true,

  reglas: [
    'Dos equipos. En cada ronda, cada equipo tiene un Insider que recibe una carta con 6 mensajes, uno de cada categoría (personaje, película, persona, lugar, marca y cualquier cosa), y elige uno en secreto.',
    'El Insider escribe 3 pistas (A, B y C). Ninguna puede contener una palabra del mensaje (salvo «el», «de», «y»…).',
    'El Insider que termina antes va primero. Sus rivales destapan una pista e intentan adivinar. Si fallan, destapan otra y vuelven a intentarlo.',
    'Si los rivales fallan dos veces, el equipo del Insider destapa la última pista y responde con las tres a la vista.',
    'Si los rivales aciertan, interceptan el mensaje y se llevan el punto. Si acierta el equipo, el punto es suyo. Si el equipo falla, el punto es para los rivales.',
    'Luego se juega el mensaje del otro Insider. Gana el primer equipo que llega a los puntos acordados (4 por defecto).',
    'Las respuestas no tienen que ser exactas: decide el Insider.',
    'Modo «A viva voz» (opcional): nadie escribe la respuesta; se dice en voz alta y el Insider pulsa Correcta o Incorrecta.',
    'Para ir más rápido, cualquiera puede pulsar «Pedir tarjeta» (abajo en su móvil) antes de que le toque ser Insider: ve su carta en secreto, elige el mensaje y va pensando las 3 pistas. Cuando le toque, empieza con esa carta y lo que haya escrito.',
    'Quien llegue tarde puede unirse en cualquier momento escaneando el QR de la tele o con el código de la sala, y sentarse en un equipo.',
    'Basta un móvil por equipo (por ejemplo, 2 móviles en total): cada equipo se pasa su móvil y en cada ronda lo coge quien vaya a ser el Insider; antes de enseñar la carta sale una pantalla de paso («Soy el Insider: ver la carta»). Tras enviar las pistas, el mensaje queda oculto para que el equipo use el móvil al interceptar. Cuando le toque responder a su propio equipo, lo hará en voz alta y el Insider marcará si han acertado.',
  ],

  opcionesPorDefecto: DEFAULT_SETTINGS,
  opciones: [
    { id: 'casual', tipo: 'si-no', etiqueta: 'Modo casual', ayuda: 'Todos ven la categoría del mensaje (personaje, película, persona, lugar, marca o cualquier cosa).' },
    { id: 'lastChance', tipo: 'si-no', etiqueta: 'Última oportunidad', ayuda: 'Si el equipo falla, los rivales tienen un intento final.' },
    { id: 'vivaVoz', tipo: 'si-no', etiqueta: 'A viva voz', ayuda: 'No se escribe la respuesta: se dice en voz alta y el Insider marca si es correcta.' },
    { id: 'target', tipo: 'numero', etiqueta: 'Puntos para ganar', valores: [2, 3, 4, 5, 6] },
  ],

  // Estado inicial al pulsar «Lanzar partida»
  iniciar: (players, settings) => startGame(players, settings),
  // Al expulsar a alguien: si era Insider en plena ronda, la ronda vuelve a empezar
  alSalirJugador: (state, players, uid) => afterPlayerLeft(state, players, uid),
  // Para el panel de salas
  resumenEstado(state) {
    if (!state || state.phase === 'lobby') return null;
    const fase = { write: 'escribiendo pistas', guess: 'adivinando', turnEnd: 'entre turnos', gameEnd: 'terminada' }[state.phase] || '';
    return { texto: state.phase === 'gameEnd' ? 'Partida terminada' : `Ronda ${state.round || 1} · ${fase}`,
      marcador: state.score ? `A ${state.score.A ?? 0} · ${state.score.B ?? 0} B` : null,
      destacados: Object.values(state.insiders || {}), etiquetaDestacado: 'Insider' };
  },
};
