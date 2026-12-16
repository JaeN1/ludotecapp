// Pantallas de Artista falso una vez lanzada la partida.
// El núcleo se encarga de la sala, los asientos y el lanzamiento; aquí solo vive el juego.
import { useEffect, useRef } from 'preact/hooks';
import { EN_RONDA, orderOf, roundKey, nameOf, lap } from './logica.js';
import { autoDeal, myCard, resolveVotes, revealTitle, rolesOf, settleAccomplice } from './acciones.js';
import { Categoria, Cuadro, Jugador, Marcador, Resultado, Turnos, Votos } from './componentes.jsx';
import { Adivina, Dibujo, Espectador, Espera, FinPartida, FinRonda, Galeria, Recuento, Titulo, Votacion } from './pantallas.jsx';
import { gestiona } from '../../nucleo/permisos.js';

export default function ArtistaFalso(props) {
  const { net, code, room, uid, secret } = props;
  const s = room.state || {};
  useDeberes(net, code, s, myCard(secret, s));
  const juega = orderOf(s).includes(uid) || s.qm === uid;
  if (EN_RONDA.includes(s.phase) && !juega) return <Espectador {...props} />;
  const p = { ...props, admin: gestiona(net, room) };
  switch (s.phase) {
    case 'title': return <Titulo {...p} />;
    case 'deal': return <Espera room={room} uid={uid} texto="Repartiendo las cartas…" />;
    case 'draw': return <Dibujo {...p} />;
    case 'vote': case 'vote2': return <Votacion {...p} />;
    case 'reveal': case 'reveal2': case 'settle': return <Recuento {...p} />;
    case 'guess': return <Adivina {...p} />;
    case 'roundEnd': return <FinRonda {...p} />;
    case 'gameEnd': return <FinPartida {...p} />;
    default: return null;
  }
}

// Tareas que hace un móvil concreto sin que nadie pulse nada. Es lo que mantiene el secreto sin servidor:
//  - sin Maestro, el primer móvil que puede reparte las cartas;
//  - al cerrar una votación, un móvil que conoce los papeles (falso, cómplice o Maestro) los desvela;
//  - si el falso se escapa, un móvil que conoce el título lo muestra a todos.
function useDeberes(net, code, s, card) {
  const done = useRef({});
  const once = (id, fn) => {
    if (done.current[id]) return;
    done.current[id] = true;
    fn().catch((e) => { console.error('[artista-falso]', id, e); done.current[id] = false; });
  };
  useEffect(() => {
    if (!s?.gameId) return;
    const rk = roundKey(s);
    if (s.phase === 'deal' && !s.dealer) once(`reparto-${rk}`, () => autoDeal(net, code, s));
    const sabe = rolesOf(card, net.uid);
    if (s.phase === 'reveal' && sabe) once(`desvelar-${rk}`, () => resolveVotes(net, code, card));
    if ((s.phase === 'settle' || s.phase === 'reveal2') && sabe?.accomplice) once(`${s.phase}-${rk}`, () => settleAccomplice(net, code, card));
    if ((s.phase === 'roundEnd' || s.phase === 'gameEnd') && s.result && !s.result.title && card?.title && s.result.rk === card.key) {
      once(`titulo-${rk}`, () => revealTitle(net, code, card));
    }
  }, [s?.phase, s?.dealer, s?.result?.title, card?.key, card?.role]);
}

// ---------- Tablero para pantallas (tele, tablet en la mesa) ----------
// Solo información pública: categoría, cuadro, turnos, votos y marcador. El título, al final de la ronda.
const FASE = {
  title: (s, pl) => `${nameOf(s, pl, s.qm)} (Maestro) está eligiendo el título…`,
  deal: () => 'Repartiendo las cartas…',
  vote: () => '¿Quién es el artista falso? ¡A votar!',
  reveal: () => 'Contando votos…',
  settle: () => 'Contando puntos…',
  vote2: (s, pl) => `${nameOf(s, pl, s.fake)} ha acertado el título. ¿Quién es su cómplice? ¡A votar!`,
  reveal2: () => 'Contando votos…',
};

export function Tablero({ net, code, room }) {
  const s = room.state || {};
  const pl = room.players;
  const fin = s.phase === 'roundEnd' || s.phase === 'gameEnd';
  const winners = (s.winners || '').split(',').filter(Boolean);
  return (
    <div class="board af-board">
      <div class="board-top">
        <span class="board-round">Ronda {s.round}</span>
        <Categoria s={s} />
        {s.qm && <span>Maestro: <b>{nameOf(s, pl, s.qm)}</b></span>}
      </div>
      {s.phase === 'gameEnd' && <h1 class="board-winner">¡{winners.length > 1 ? 'Ganan' : 'Gana'} {winners.map((u) => nameOf(s, pl, u)).join(' y ')}!</h1>}
      <div class="af-board-main">
        <div class="af-board-lienzo">
          {net && s.gameId && s.phase !== 'title' && s.phase !== 'deal' ? <Cuadro net={net} code={code} s={s} /> : <div class="af-board-vacio" />}
        </div>
        <aside class="af-board-lado">
          {s.complice && !fin && <p class="hint">En esta ronda hay un cómplice 🤝</p>}
          {s.phase === 'draw' && (
            <div class="af-board-turno">
              <span class="label">Vuelta {lap(s)} de {s.cfg?.vueltas || 2} · dibuja</span>
              <b><Jugador s={s} players={pl} uid={s.turn} /></b>
            </div>
          )}
          {FASE[s.phase] && <p class="af-board-fase">{FASE[s.phase](s, pl)}</p>}
          {s.phase === 'guess' && (
            <div class="af-board-fase">
              <h2>¡Pillado!</h2>
              <p><Jugador s={s} players={pl} uid={s.fake} /> era el artista falso. Ahora tiene que decir el título…</p>
            </div>
          )}
          {(s.phase === 'reveal' || s.phase === 'guess' || fin) && <Votos s={s} players={pl} />}
          {(s.phase === 'reveal2' || (fin && s.result?.tally2)) && <Votos s={s} players={pl} clave="votes2" titulo="Votos para cómplice" />}
          {fin && <Resultado s={s} players={pl} />}
          {!fin && <Turnos s={s} players={pl} />}
          <div class="af-board-marcador"><h2>Marcador</h2><Marcador s={s} players={pl} target={s.cfg?.target} /></div>
        </aside>
      </div>
      {s.phase === 'gameEnd' && net && <Galeria net={net} code={code} s={s} players={pl} />}
    </div>
  );
}
