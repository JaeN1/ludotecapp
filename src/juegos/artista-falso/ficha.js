// Ficha de Artista falso (basado en «A Fake Artist Goes to New York», de Jun Sasaki / Oink Games).
// Es ligera a propósito: las pantallas y el mazo se cargan solo al entrar en una partida.
import { DEFAULT_SETTINGS, startGame, afterPlayerLeft } from './logica.js';

const FASES = {
  title: 'el Maestro elige', deal: 'repartiendo', draw: 'dibujando', vote: 'votando',
  reveal: 'contando votos', guess: 'el falso adivina', settle: 'contando votos', vote2: 'buscan al cómplice', reveal2: 'contando votos', roundEnd: 'entre rondas', gameEnd: 'terminada',
};

export default {
  id: 'artista-falso',
  titulo: 'Artista falso',
  resumen: 'Dibujad entre todos un cuadro, trazo a trazo. Todos conocen el título… menos uno, que tiene que disimular.',
  jugadores: '4–10',
  duracion: '20–30 min',
  color: '#b48cff',

  asientos: { tipo: 'individual', min: 4, max: 10 },
  // Quien se sienta con la ronda empezada juega desde la siguiente
  entrarConLaPartidaEmpezada: true,

  reglas: [
    'En cada ronda, un jugador es el Maestro: elige una categoría (que oyen todos) y un título (por ejemplo, Animales → León). No dibuja.',
    'Los demás son artistas. Todos reciben el título en su móvil… menos uno al azar, el artista falso, que solo conoce la categoría.',
    'Por turnos, en un orden al azar que cambia en cada ronda, cada artista hace un solo trazo en el cuadro común, sin levantar el dedo. Se dan dos vueltas.',
    'Dibujad lo justo para que los demás artistas vean que sabéis el título, pero sin regalárselo al falso. El falso tiene que disimular.',
    'Después, todos los artistas señalan a quien creen que es el falso (los votos se ven al final).',
    'Si el falso no es el más votado (o hay empate), se escapa: el falso y el Maestro ganan 2 puntos cada uno.',
    'Si le pillan, el falso dice el título en voz alta. Si acierta, el falso y el Maestro ganan 2 puntos; si falla, cada artista gana 1 punto. Valida cualquiera que conozca el título.',
    'En la siguiente ronda, el Maestro es otro, al azar: nadie repite hasta que les ha tocado a todos. Lo mismo con quién dibuja primero. Gana quien llega antes a 5 puntos.',
    'Opción «La app elige el título»: no hay Maestro; la app saca categoría y título de un mazo y todos dibujan.',
    'Opción «Mostrar categoría» (activada por defecto, como en el juego): si se desactiva, nadie ve la categoría y el falso solo cuenta con los trazos. Se desvela al final con el título.',
    'Variante «El cómplice» (opcional, con 4 artistas o más): un artista sabe el título y quién es el falso, y el falso sabe quién es su cómplice. Le ayuda con trazos que den pistas y apartando las sospechas. Si el falso escapa o acierta, el cómplice gana 2 puntos con él. Pero si pillan al falso y acierta el título, todos menos el falso votan otra vez: si descubren al cómplice, pierden los dos y cada artista gana 1 punto.',
    'Si hay una tele como pantalla, el cuadro se ve en grande mientras se dibuja.',
  ],

  opcionesPorDefecto: DEFAULT_SETTINGS,
  opciones: [
    { id: 'autoTitulo', tipo: 'si-no', etiqueta: 'La app elige el título', ayuda: 'Sin Maestro: la app saca categoría y título del mazo y todos dibujan.' },
    { id: 'mostrarCategoria', tipo: 'si-no', etiqueta: 'Mostrar categoría', ayuda: 'Todos ven la categoría, también el falso (como en las reglas oficiales). Desactívala para ponérselo más difícil al falso: solo sabrá lo que vea en el cuadro.' },
    { id: 'complice', tipo: 'si-no', etiqueta: 'Con cómplice', ayuda: 'Un artista sabe quién es el falso y le ayuda. Si el falso acierta el título, se vota otra vez para descubrir al cómplice. Necesita 4 artistas o más.' },
    { id: 'vueltas', tipo: 'numero', etiqueta: 'Vueltas de dibujo', valores: [1, 2, 3] },
    { id: 'target', tipo: 'numero', etiqueta: 'Puntos para ganar', valores: [3, 4, 5, 6, 7] },
  ],

  iniciar: (players, settings) => startGame(players, settings),
  // Si sale alguien que juega la ronda, la ronda se reparte de nuevo
  alSalirJugador: (state, players, uid) => afterPlayerLeft(state, players, uid),
  resumenEstado(state) {
    if (!state || state.phase === 'lobby') return null;
    const score = Object.entries(state.score || {}).sort(([, a], [, b]) => b - a);
    const top = score[0];
    return {
      texto: state.phase === 'gameEnd' ? 'Partida terminada' : `Ronda ${state.round || 1} · ${FASES[state.phase] || ''}`,
      marcador: top && top[1] > 0 ? `${state.names?.[top[0]] || '?'} ${top[1]}` : null,
      destacados: state.qm ? [state.qm] : [],
      etiquetaDestacado: 'Maestro',
    };
  },
};
