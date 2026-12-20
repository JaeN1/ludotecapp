// Ficha de Dibujo telefónico (Telestrations, de USAopoly / The Op). Palabras propias.
// Es ligera a propósito: las pantallas y las palabras se cargan solo al entrar en una partida.
import { DEFAULT_SETTINGS, MIN_JUGADORES, MAX_JUGADORES, startGame, afterPlayerLeft, activos } from './logica.js';

export default {
  id: 'dibujo-telefonico',
  titulo: 'Dibujo telefónico',
  resumen: 'El teléfono escacharrado, pero dibujando: cada cuaderno pasa de mano en mano, de palabra a dibujo y de dibujo a palabra… y al final se ve en qué ha acabado.',
  jugadores: '4–12',
  duracion: '20–30 min',
  color: '#7cc46b',

  asientos: { tipo: 'individual', min: MIN_JUGADORES, max: MAX_JUGADORES },
  entrarConLaPartidaEmpezada: false,

  reglas: [
    'Cada jugador tiene un cuaderno en su móvil. Para empezar, elige en secreto una palabra de las tres que le salen.',
    'Los cuadernos van pasando al siguiente. Si te llega una palabra, la dibujas. Si te llega un dibujo, escribes qué crees que es (sin ver la palabra de antes).',
    'Todos trabajan a la vez, cada uno en un cuaderno distinto. Cuando todos han entregado, los cuadernos pasan.',
    'Con número par de jugadores, cada uno dibuja primero su propia palabra. Con número impar, el cuaderno pasa sin dibujar y dibuja el siguiente. Así la última página siempre es una palabra.',
    'Dibuja con el dedo: lápiz fino o grueso, goma y deshacer. Nada de letras ni números en los dibujos. No hay tiempo límite: cuando acabes, pulsa «¡Listo!».',
    'Cuando cada cuaderno vuelve a su dueño, se acaba. En la galería se ven, cuaderno a cuaderno y página a página, en la tele y en los móviles: cualquiera pasa la página.',
    'No hay puntos: se juega para reírse de cómo ha cambiado la palabra por el camino.',
  ],

  opcionesPorDefecto: DEFAULT_SETTINGS,
  opciones: [],

  iniciar: (players, settings) => startGame(players, settings),
  alSalirJugador: (state, players, uid) => afterPlayerLeft(state, players, uid),
  resumenEstado(state) {
    if (!state || state.phase === 'lobby' || !state.gameId) return null;
    const faltan = state.phase === 'jugar' ? activos(state).filter((u) => !state.hechos?.[u]) : [];
    return {
      texto: state.phase === 'jugar' ? `Página ${state.paso} de ${state.P}` : state.phase === 'galeria' ? 'Viendo la galería' : 'Partida terminada',
      marcador: null,
      destacados: faltan,
      etiquetaDestacado: 'con el lápiz',
    };
  },
};
