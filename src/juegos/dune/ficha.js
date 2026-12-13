// Ficha de Dune: La guerra de Arrakis (Francesco Nepitello y Marco Maggi / CMON).
// Compañero de mesa: se juega con la caja y la app lleva la cuenta. Las pantallas se cargan al entrar.
import { DEFAULT_SETTINGS, startGame, faltanFacciones } from './logica.js';
import { NOMBRE_PASO, FACCIONES } from './datos.js';
import { REGLAS_FICHA } from './textos.js';

export default {
  id: 'dune',
  titulo: 'Dune: La guerra de Arrakis',
  resumen: 'Compañero de mesa para la guerra del desierto: ronda, dados, Tanque, marcadores, especia y vetos, sin olvidar nada.',
  jugadores: '2–4 móviles (2 contra 2)',
  duracion: '2–3 h',
  color: '#d9902f',

  asientos: {
    tipo: 'grupos',
    grupos: [
      { id: 'HA', label: '🦅 Casa Atreides', min: 0, max: 1 },
      { id: 'FR', label: '🏜️ Aliados Fremen', min: 0, max: 1 },
      { id: 'HH', label: '🐂 Casa Harkonnen', min: 0, max: 1 },
      { id: 'CO', label: '👑 Aliados Corrino', min: 0, max: 1 },
    ],
    comprobar: faltanFacciones,
  },
  // Se puede entrar con la partida empezada (p. ej. si un móvil se queda sin batería y entra otro)
  entrarConLaPartidaEmpezada: true,

  reglas: REGLAS_FICHA,
  opcionesPorDefecto: DEFAULT_SETTINGS,
  opciones: [],

  iniciar: (players, settings) => startGame(players, settings),
  // Si alguien se va, su compañero pasa a llevar las dos subfacciones: no hay que rehacer nada
  alSalirJugador: () => null,
  resumenEstado(state) {
    if (!state || state.phase === 'lobby') return null;
    if (state.phase === 'gameEnd') return { texto: `Victoria ${FACCIONES[state.fin?.f]?.nombre || ''}`, marcador: null, destacados: [] };
    const pres = state.pres ? `${state.pres.k ?? 0}/${state.pres.s ?? 0}/${state.pres.j ?? 0}` : '0/0/0';
    return {
      texto: state.paso === 'prep' ? 'Preparación' : `Ronda ${state.ronda} · ${NOMBRE_PASO[state.paso] || ''}`,
      marcador: `Supremacía ${state.sup ?? 0} · Presciencia ${pres}`,
      destacados: [],
    };
  },
};
