// Ficha de Dune: La guerra de Arrakis (Francesco Nepitello y Marco Maggi / CMON).
// Compañero de mesa: se juega con la caja y la app lleva la cuenta. Las pantallas se cargan al entrar.
import { DEFAULT_SETTINGS, startGame, faltanFacciones } from './logica.js';
import { NOMBRE_PASO, FACCIONES } from './datos.js';
import { REGLAS_FICHA } from './textos.js';

export default {
  id: 'dune',
  titulo: 'Dune: La guerra de Arrakis',
  resumen: 'Compañero de mesa para la guerra del desierto: ronda, dados, Tanque, marcadores, especia y vetos, sin olvidar nada.',
  jugadores: '2–4 personas · de 1 a 8 móviles',
  duracion: '2–3 h',
  color: '#d9902f',

  // Los asientos son de móviles: cualquier móvil de un bando lleva todo el bando (si uno se queda
  // sin batería, sigue otro). Cuántas personas juegan en cada bando va en las opciones de la sala.
  asientos: {
    tipo: 'grupos',
    grupos: [
      { id: 'A', label: '🦅 Móviles Atreides', min: 0, max: 4 },
      { id: 'H', label: '🐂 Móviles Harkonnen', min: 0, max: 4 },
      { id: 'M', label: '🎲 Un móvil para todos', min: 0, max: 1 },
    ],
    comprobar: faltanFacciones,
  },
  // Se puede entrar con la partida empezada (p. ej. un móvil nuevo si otro se queda sin batería)
  entrarConLaPartidaEmpezada: true,

  reglas: REGLAS_FICHA,
  opcionesPorDefecto: DEFAULT_SETTINGS,
  opciones: [
    { id: 'modo', tipo: 'elegir', etiqueta: 'Modo', valores: [{ v: 'partida', t: 'Partida' }, { v: 'tutorial', t: 'Tutorial del reglamento' }] },
    { id: 'jugA', tipo: 'numero', etiqueta: 'Personas en el bando Atreides', valores: [2, 1] },
    { id: 'jugH', tipo: 'numero', etiqueta: 'Personas en el bando Harkonnen', valores: [2, 1] },
  ],

  iniciar: (players, settings) => startGame(players, settings),
  textoLanzar: (settings) => (settings?.modo === 'tutorial' ? 'Lanzar el tutorial' : 'Lanzar partida'),
  // Si un móvil se va, el resto de su bando sigue: no hay que rehacer nada
  alSalirJugador: () => null,
  resumenEstado(state) {
    if (!state || state.phase === 'lobby') return null;
    if (state.phase === 'tutorial') return { texto: `Tutorial · paso ${(state.tut || 0) + 1}`, marcador: null, destacados: [] };
    if (state.phase === 'gameEnd') return { texto: `Victoria ${FACCIONES[state.fin?.f]?.nombre || ''}`, marcador: null, destacados: [] };
    const pres = state.pres ? `${state.pres.k ?? 0}/${state.pres.s ?? 0}/${state.pres.j ?? 0}` : '0/0/0';
    return {
      texto: state.paso === 'prep' ? 'Preparación' : `Ronda ${state.ronda} · ${NOMBRE_PASO[state.paso] || ''}`,
      marcador: `Supremacía ${state.sup ?? 0} · Presciencia ${pres}`,
      destacados: [],
    };
  },
};
