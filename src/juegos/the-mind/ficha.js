// Ficha de The Mind (Wolfgang Warsch). Cooperativo: todo el equipo contra el mazo.
// Es ligera a propósito: las pantallas se cargan solo al entrar en una partida.
import { DEFAULT_SETTINGS, MIN_JUGADORES, startGame, afterPlayerLeft, maxJugadores } from './logica.js';

export default {
  id: 'the-mind',
  titulo: 'The Mind',
  resumen: 'Cooperativo y sin hablar: jugad todas vuestras cartas del 1 al 100 en orden… sin decir nada de lo que tenéis.',
  jugadores: '2–4 (hasta 6 con la extensión)',
  duracion: '15–20 min',
  color: '#7b5cff',

  asientos: { tipo: 'individual', min: MIN_JUGADORES, max: 4 },
  // Con la extensión casera (opción de sala) caben 5 y 6
  asientosSegun: (settings) => ({ tipo: 'individual', min: MIN_JUGADORES, max: maxJugadores(settings) }),

  reglas: [
    'Sois un solo equipo. Hay 100 cartas numeradas del 1 al 100.',
    'En el nivel 1 cada uno recibe 1 carta, en el nivel 2, 2 cartas, y así sucesivamente.',
    'Entre todos tenéis que jugar todas las cartas en una pila en orden ascendente. No hay turnos: quien crea que tiene la carta más baja, la juega. Siempre se juega la más baja de tu mano, de una en una.',
    'No se puede decir ni enseñar nada de vuestras cartas: ni números, ni pistas, ni señales. El secreto es el tiempo: cuanto más baja es tu carta, antes deberías jugarla.',
    'Cuenta atrás: al empezar cada nivel (y tras un error, un «¡Alto!» o una estrella) cualquiera pulsa «¡Vamos!» y sale una cuenta atrás 5, 4, 3, 2, 1 en la tele y en los móviles. Al llegar a 0 se puede jugar. En cualquier momento alguien puede pulsar «¡Alto!» para pararlo todo.',
    'Error: si se juega una carta y alguien tenía una más baja, el equipo pierde 1 vida y se descartan todas las cartas más bajas que esa. La app lo detecta sola. Después, otra cuenta atrás y se sigue el mismo nivel.',
    'Estrella ninja: cualquiera puede proponer usar una. Si todos los que tienen cartas están de acuerdo, cada uno descarta bocarriba su carta más baja.',
    'Al empezar: 2 jugadores, niveles 1–12 y 2 vidas; 3 jugadores, niveles 1–10 y 3 vidas; 4 jugadores, niveles 1–8 y 4 vidas. Siempre 1 estrella ninja.',
    'Extensión casera (opción de sala): 5 jugadores, niveles 1–7 y 4 vidas; 6 jugadores, niveles 1–6 y 4 vidas.',
    'Recompensas al superar los niveles 2 (estrella), 3 (vida), 5 (estrella), 6 (vida), 8 (estrella) y 9 (vida). Como mucho, 5 vidas y 3 estrellas.',
    'Ganáis al superar todos los niveles y perdéis si se acaban las vidas.',
    'Nuevo reto: si ganáis, podéis seguir en modo ciego desde el nivel 1 con las vidas y estrellas que os queden. Las cartas se juegan bocabajo y los errores se cuentan al dar la vuelta a la pila al final del nivel. ¿Cuántos niveles superáis?',
  ],

  opcionesPorDefecto: DEFAULT_SETTINGS,
  opciones: [
    { id: 'extension', tipo: 'si-no', etiqueta: 'Extensión 5–6 jugadores', ayuda: 'Regla casera: hasta 6 jugadores. A 5, niveles 1–7 y 4 vidas; a 6, niveles 1–6 y 4 vidas.' },
  ],

  iniciar: (players, settings) => startGame(players, settings),
  // Si sale alguien en pleno nivel, el nivel se reparte de nuevo sin él
  alSalirJugador: (state, players, uid) => afterPlayerLeft(state, players, uid),
  resumenEstado(state) {
    if (!state || state.phase === 'lobby') return null;
    const vidas = `♥ ${state.lives ?? 0} · ✦ ${state.stars ?? 0}`;
    return {
      texto: state.phase === 'gameEnd'
        ? (state.ciego ? `Modo ciego: ${state.ciegoSuperados || 0} niveles` : state.ganado ? '¡Ganada!' : 'Perdida')
        : `${state.ciego ? 'Ciego · ' : ''}Nivel ${state.level} de ${state.niveles}`,
      marcador: vidas,
    };
  },
};
