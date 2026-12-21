// Ficha de Lonja, juego propio de LudotecAPP para dos: mercado de pescado con subasta a la baja.
// Es ligera a propósito: las pantallas se cargan solo al entrar en una partida.
import { CAMION, DEFAULT_SETTINGS, HIELO_MAX, JORNADAS, LOTES, PICAR, PIZARRAS_FIN, PREMIO_HIELO, afterPlayerLeft, dineroDe, orderOf, startGame } from './logica.js';

export default {
  id: 'lonja',
  titulo: 'Lonja',
  resumen: 'Dos pescaderos y una cinta que no para. Compra con hielo, llena el camión y vende antes de que bajen los precios.',
  jugadores: '2',
  duracion: '20–30 min',
  color: '#2f9fb8',

  asientos: { tipo: 'individual', min: 2, max: 2 },

  reglas: [
    `Objetivo: ganar ${JORNADAS} jornadas (al mejor de 3). Gana la jornada quien acaba con más euros.`,
    `Cada uno tiene un camión con sitio para ${CAMION} cajas y empieza con 3 cajas y algo de hielo. En la cinta hay siempre 5 cajas de cinco especies: centollo, atún, pulpo, gamba y mejillón.`,
    'En tu turno haces una sola cosa: comprar, cambiar, picar hielo, vender o servir un encargo.',
    'Comprar: te llevas una caja de la cinta, o varias si son de la misma especie. Se paga con hielo según el sitio: la que está a punto de salir es gratis y las recién llegadas son las más caras. Después la cinta avanza y se rellena.',
    'Cambiar: dejas 2 o más cajas del camión y te llevas las mismas de la cinta, sin gastar hielo. No puedes dejar y coger la misma especie.',
    `Picar hielo: coges ${PICAR} de hielo (como mucho puedes tener ${HIELO_MAX}) y la caja más antigua de la cinta se retira.`,
    'Vender: las cajas que quieras de una sola especie. Cobras los precios más altos que queden en su pizarra, y esos precios se borran: quien vende antes, cobra más.',
    `Vender en lote da un extra: ${LOTES[3]} € por 3 cajas, ${LOTES[4]} € por 4 y ${LOTES[5]} € por 5 o más. Si una pizarra se queda sin precios, esa especie ya solo sirve para encargos.`,
    'Encargos: hay 3 a la vista. Si tienes las cajas que piden, los sirves y cobras su precio, sin tocar la pizarra. Llega otro en su lugar.',
    `La jornada acaba cuando se vacían ${PIZARRAS_FIN} pizarras o no quedan cajas para rellenar la cinta. Las cajas sin vender no valen nada. Quien tenga más hielo cobra ${PREMIO_HIELO} € más.`,
    'Si hay empate a euros, gana quien haya servido más encargos; luego, quien haya vendido más cajas. La siguiente jornada la abre quien ha perdido.',
    'Ver lo del rival (opción de sala): los móviles y la tele enseñan también el hielo y los euros del otro. Las cajas de su camión no se ven nunca, solo cuántas lleva.',
  ],

  opcionesPorDefecto: DEFAULT_SETTINGS,
  opciones: [
    { id: 'verRival', tipo: 'si-no', etiqueta: 'Ver lo del rival', ayuda: 'Los móviles y la tele enseñan el hielo y los euros de los dos. Si no, cada uno ve solo lo suyo hasta el final de la jornada.' },
  ],

  iniciar: (players, settings) => startGame(players, settings),
  alSalirJugador: (state, players, uid) => afterPlayerLeft(state, players, uid),
  resumenEstado(state) {
    if (!state || state.phase === 'lobby') return null;
    const g = orderOf(state).map((u) => state.ganadas?.[u] || 0).join('–');
    const euros = state.cfg?.verRival || state.phase !== 'jugar' ? ` · ${orderOf(state).map((u) => `${dineroDe(state, u)} €`).join(' / ')}` : '';
    return {
      texto: state.phase === 'gameEnd' ? 'Partida terminada' : `Jornada ${state.jornada || 1}`,
      marcador: `${g}${euros}`,
      destacados: state.turn ? [state.turn] : [],
      etiquetaDestacado: 'le toca',
    };
  },
};
