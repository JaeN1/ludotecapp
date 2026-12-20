// Ficha de Musiquilla: ordenar canciones por año. Mecánica inspirada en los juegos de mesa de líneas temporales musicales.
// Es ligera a propósito: las pantallas y las canciones se cargan solo al entrar en una partida.
import { DEFAULT_SETTINGS, EQUIPOS, startGame, afterPlayerLeft, lineaDe, ordenDe } from './logica.js';
import { MAZOS } from './mazos.js';

const DJ = { id: 'DJ', label: '🎧 DJ', min: 1, max: 1 };

export default {
  id: 'musiquilla',
  titulo: 'Musiquilla',
  resumen: 'Suena una canción: ¿va antes o después que las tuyas? Completa tu línea temporal y roba las que otros coloquen mal.',
  jugadores: '3–10, o por equipos',
  duracion: '30–45 min',
  color: '#e8568f',
  soloAdmin: true, // uso privado: solo la ven en el catálogo el owner y los admins

  asientos: { tipo: 'individual', min: 3, max: 10 },
  asientosSegun(o) {
    const eq = EQUIPOS[o.modo];
    if (o.dj !== 'fijo') return eq ? { tipo: 'equipos', equipos: eq, min: 1, max: 5 } : { tipo: 'individual', min: 3, max: 10 };
    return { tipo: 'grupos', grupos: [DJ, ...(eq ? eq.map((id) => ({ id, label: `Equipo ${id}`, min: 1, max: 5 })) : [{ id: 'J', label: 'Jugadores', min: 2, max: 10 }])] };
  },
  entrarConLaPartidaEmpezada: true,

  reglas: [
    'Cada jugador o equipo empieza con una canción en su línea temporal, con el año a la vista, y 2 fichas. Gana quien llegue antes a 10 canciones (o a las que elijáis).',
    'En cada turno hay un DJ, que no juega ese turno: su móvil le enseña qué canción toca y la abre en Spotify con un toque. Que nadie más le vea la pantalla.',
    'Con un móvil o tableta de sobra basta un solo Spotify para todos: conéctalo a la sala como una tele (Pantallas → Conectar tele) y, con la partida en marcha, pulsa en él «Usar este aparato para la música». En cada turno, el DJ abre ahí la canción.',
    'Mejor con un altavoz Bluetooth. No pongáis la música en la tele: Spotify enseñaría el título.',
    'Si te toca, escucha y elige en qué hueco de tu línea va la canción: antes, después o entre las que ya tienes. Si el año coincide con el de otra, vale a los dos lados.',
    'Di también el título y el artista en voz alta: si el DJ lo da por bueno, ganas 1 ficha, aunque coloques mal la canción. Máximo, 5 fichas.',
    'Robar: cuando alguien ha colocado su canción, los demás pueden gastar 1 ficha para ponerla en otro hueco. Cada hueco es de quien llega antes.',
    'El DJ destapa la carta. Si quien jugaba acertó, se la queda. Si falló y alguien puso su ficha en el hueco bueno, se la roba y va a su línea. Si no, se descarta. Las fichas usadas se pierden siempre.',
    'Saltar: en tu turno puedes gastar 1 ficha para que suene otra canción.',
    'Comprar: por 3 fichas te llevas una canción directa a tu línea, sin adivinar. Vale en cualquier momento, menos mientras se decide si robar.',
    'Antes de lanzar, en «Canciones» se elige con qué se juega: todas mezcladas (lo normal), una época (años 80, años 90…) o solo en español. Con una sola década es más difícil y hay menos canciones: mejor a 5 o a 7. Si se acaban, siguen saliendo del resto.',
    'El año es el de la primera publicación de la canción, en single o en disco.',
    'El DJ cambia en cada turno. Si alguien no puede poner música, pulsa «No puedo ponerla» y no le vuelve a tocar mientras haya otro. Con la opción «Siempre el mismo», una persona hace de DJ toda la partida y no compite.',
    'Por equipos basta un móvil por equipo. Si el DJ es del vuestro, no puede daros pistas.',
  ],

  opcionesPorDefecto: DEFAULT_SETTINGS,
  opciones: [
    { id: 'modo', tipo: 'elegir', etiqueta: 'Se juega', valores: [
      { v: 'individual', t: 'Individual' }, { v: 'equipos2', t: '2 equipos' }, { v: 'equipos3', t: '3 equipos' }, { v: 'equipos4', t: '4 equipos' },
    ] },
    { id: 'canciones', tipo: 'elegir', etiqueta: 'Canciones', valores: MAZOS.map((m) => ({ v: m.v, t: `${m.t} (${m.n})` })) },
    { id: 'dj', tipo: 'elegir', etiqueta: 'DJ', valores: [{ v: 'rota', t: 'Cambia en cada turno' }, { v: 'fijo', t: 'Siempre el mismo (no compite)' }] },
    { id: 'meta', tipo: 'numero', etiqueta: 'Canciones para ganar', valores: [5, 7, 10] },
  ],

  iniciar: (players, settings) => startGame(players, settings),
  alSalirJugador: (state, players, uid) => afterPlayerLeft(state, players, uid),
  resumenEstado(state) {
    if (!state || state.phase === 'lobby') return null;
    const equipos = EQUIPOS[state.cfg?.modo];
    return {
      texto: state.phase === 'gameEnd' ? 'Partida terminada' : `Canción ${state.ronda || 1}`,
      marcador: equipos ? ordenDe(state).map((e) => `${e} ${lineaDe(state, e).length}`).join(' · ') : null,
      destacados: !equipos && state.turno ? [state.turno] : [],
      etiquetaDestacado: 'le toca',
    };
  },
};
