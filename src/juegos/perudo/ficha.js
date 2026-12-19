// Ficha de Perudo (Cosmo Fry y Alfredo Fernandini; Zygomatic / Asmodee), el «dudo» tradicional de Perú.
// Reglas del reglamento en castellano. Es ligera a propósito: las pantallas se cargan solo al entrar en una partida.
import { DEFAULT_SETTINGS, MIN_JUGADORES, MAX_JUGADORES, startGame, afterPlayerLeft, totalDados, vivos, ultima, texto } from './logica.js';

export default {
  id: 'perudo',
  titulo: 'Perudo',
  resumen: 'Dados bajo el cubilete y mucho farol: di cuántos hay en toda la mesa… o duda de quien acaba de apostar.',
  jugadores: `${MIN_JUGADORES}–${MAX_JUGADORES}`,
  duracion: '20–30 min',
  color: '#d6408f',

  asientos: { tipo: 'individual', min: MIN_JUGADORES, max: MAX_JUGADORES },

  reglas: [
    'Objetivo: ser el último al que le queden dados. Todos empiezan con 5.',
    'Cada ronda se tiran todos los dados a la vez. Cada uno ve los suyos en secreto en su móvil: toca el cubilete para mirar y vuelve a tocarlo para tapar.',
    'Quien abre (la primera vez, al azar) apuesta cuántos dados de un valor cree que hay, como mínimo, entre TODOS los de la mesa; por ejemplo, «cinco cuatros». Se puede ir de farol.',
    'Por turnos, hacia la izquierda, hay que subir la apuesta o dudar. Subir es decir más dados (de cualquier valor) o los mismos de un valor más alto: tras «cinco cuatros» valen «cinco cincos» o «seis treses». La app solo deja apostar lo que vale.',
    'Los 1 son Pacos (★) y son comodín: al destapar cuentan como el valor de la apuesta.',
    'Apostar a Pacos: basta con la mitad de la cantidad anterior, redondeando hacia arriba (de «siete cuatros» a «4 Pacos»). Para volver a otro valor hace falta el doble más uno (de «4 Pacos» a «nueve cincos»). No se puede abrir una ronda con Pacos.',
    '¡Dudo!: en tu turno, en vez de subir. Se destapan todos los dados y se cuentan. Si hay los que decía la apuesta o más, pierde un dado quien ha dudado; si hay menos, quien hizo la apuesta.',
    'Quien pierde un dado abre la siguiente ronda. Si se queda sin dados, está eliminado y abre el de su izquierda.',
    'Palífico: cuando alguien se queda por primera vez con un solo dado, abre una ronda especial. Los Pacos no son comodín (y sí se puede abrir con ellos) y nadie puede cambiar el valor, solo subir la cantidad; salvo quien ya fue Palífico antes, que sí puede. Con 2 jugadores no se hace.',
    'Calza (opción de sala): cualquiera menos quien ha apostado puede decir que la apuesta es exacta, aunque no sea su turno. Si acierta, recupera un dado (nunca más de 5) y vuelve a abrir el mismo; si falla, lo pierde. No se puede en la ronda Palífico ni cuando quedan 2 jugadores.',
    'Ocultar dados restantes (opción de sala): ni los móviles ni la tele dicen cuántos dados le quedan a cada uno. Hay que acordarse.',
  ],

  opcionesPorDefecto: DEFAULT_SETTINGS,
  opciones: [
    { id: 'calza', tipo: 'si-no', etiqueta: 'Calza', ayuda: 'Cualquiera puede decir que la apuesta es exacta: si acierta recupera un dado; si falla, lo pierde.' },
    { id: 'ocultar', tipo: 'si-no', etiqueta: 'Ocultar dados restantes', ayuda: 'No se ve cuántos dados le quedan a cada uno: hay que acordarse.' },
  ],

  iniciar: (players, settings) => startGame(players, settings),
  // Si se va alguien con dados, se vuelve a tirar la ronda sin él
  alSalirJugador: (state, players, uid) => afterPlayerLeft(state, players, uid),
  resumenEstado(state) {
    if (!state || state.phase === 'lobby') return null;
    const a = state.phase === 'apostar' ? ultima(state) : null;
    return {
      texto: state.phase === 'gameEnd' ? 'Partida terminada' : `Ronda ${state.round || 1}${state.palifico ? ' · Palífico' : ''}${a ? ` · ${texto(a.n, a.v)}` : ''}`,
      marcador: state.phase === 'gameEnd' || state.cfg?.ocultar ? null : `${totalDados(state)} 🎲 · quedan ${vivos(state).length}`,
      destacados: state.turn ? [state.turn] : [],
      etiquetaDestacado: 'le toca',
    };
  },
};
