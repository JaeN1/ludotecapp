// Pantallas de Seas of Strife una vez lanzada la partida.
// El núcleo se encarga de la sala, los asientos y el lanzamiento; aquí solo vive el juego.
import { MesaRedonda } from '../../nucleo/MesaRedonda.jsx';
import { useEffect, useRef, useState } from 'preact/hooks';
import { BotonConfirmar } from '../../nucleo/ui.jsx';
import * as L from './logica.js';
import * as A from './acciones.js';
import '@fontsource/fraunces/latin-800.css';
import { gestiona } from '../../nucleo/permisos.js';

const { PALOS, paloDe, esFigura, rangoEnPalo, tamanoPalo, orderOf, bazaDe, ganadorDe, porQue, nameOf } = L;

export default function SeasOfStrife(props) {
  const { net, code, room, uid, secret, onVolverALaSala } = props;
  const s = room.state || {};
  useDeberes(net, code, s);
  const juega = orderOf(s).includes(uid);
  const mano = A.miMano(secret, s);
  const admin = gestiona(net, room);
  return (
    <main class="screen ss">
      <Cabecera s={s} room={room} />
      {s.phase === 'deal' && <p class="hint center">Barajando y repartiendo… 🌊</p>}
      {s.phase === 'play' && (
        <>
          <Mesa s={s} room={room} uid={uid} />
          <Baza s={s} room={room} uid={uid} />
          {juega ? <Mano net={net} code={code} s={s} uid={uid} mano={mano} room={room} />
            : <p class="hint center">Estás mirando la partida.</p>}
        </>
      )}
      {s.phase === 'roundEnd' && <FinRonda net={net} code={code} s={s} room={room} />}
      {s.phase === 'gameEnd' && <FinPartida s={s} room={room} onVolverALaSala={onVolverALaSala} />}
      {admin && L.EN_RONDA.includes(s.phase) && (
        <div class="center">
          <BotonConfirmar class="link" label="Repartir de nuevo esta ronda"
            confirm="¿Repartir otra vez? (las bazas de esta ronda no cuentan)" onConfirm={() => A.repetirRonda(net, code, room)} />
        </div>
      )}
    </main>
  );
}

// Tarea que hace un móvil sin que nadie pulse nada: al empezar cada ronda, el primero que puede reparte.
function useDeberes(net, code, s) {
  const done = useRef({});
  useEffect(() => {
    if (!s?.gameId || s.phase !== 'deal' || s.dealer || !orderOf(s).includes(net.uid)) return;
    const id = L.roundKey(s);
    if (done.current[id]) return;
    done.current[id] = true;
    A.repartir(net, code).catch((e) => { console.error('[seas-of-strife] reparto', e); done.current[id] = false; });
  }, [s?.phase, s?.dealer, s?.gameId && L.roundKey(s)]);
}

// ---------- piezas ----------

// Emblema de cada palo (trazos de 24×24), en el orden de L.PALOS
const TRAZOS = [
  'M4 18 H20 L18 21 H6 Z M12 3 V17 M12 4 L19 15 H12 M11 6 L6 15 H11', // Calma chicha: velero
  'M12 21 V11 M12 15 L8 11 V6 M12 12 L16 8 V4 M8 8 L6 6 M16 6 L18 4.5 M12 11 V8', // Arrecife: coral
  'M3 7 H15 M7 11 H21 M3 15 H17 M8 19 H19', // Niebla
  'M3 13 H21 M7 13 L10 6 L12 8 L14 5 L17 13 M7 13 L5.5 17 L10 21 L16 20 L18.5 13', // Iceberg
  'M3 19 L6 11 L10 7.5 L15 8.5 L19.5 13 L21 19 Z M10 7.5 L11 13 L6 11 M11 13 L19.5 13 M11 13 L13 19', // Rocas
  'M7 14 H16.5 A3.5 3.5 0 0 0 16 7 A5 5 0 0 0 6.6 8 A3 3 0 0 0 7 14 Z M12.5 14 L10.5 18 H13.5 L11.5 22', // Tormenta
  'M12 12 a1.5 1.5 0 0 1 1.5 1.5 a3 3 0 0 1 -3 3 a4.5 4.5 0 0 1 -4.5 -4.5 a6 6 0 0 1 6 -6 a7.5 7.5 0 0 1 7.5 7.5 a9 9 0 0 1 -1.5 5', // Remolino
  'M8 21 C4 15 15.5 15 15.5 8.5 A3.5 3.5 0 0 0 8.5 8.5 A1.8 1.8 0 0 0 12 8.5 M15.5 8.5 C17 13 21 14 19 20 M10.5 18 h.01 M13.5 16.8 h.01' // Kraken: tentáculo
];
const ESTRELLA = 'M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6-4.9-4.6 6.6-.8z';
const Emblema = ({ p, class: c }) => <svg class={c} viewBox="0 0 24 24" aria-hidden="true"><path d={TRAZOS[p]} /></svg>;

// Carta (propuesta de Antonio): número grande en el centro y abajo, número de esquina grande arriba a la izquierda,
// emblema grande arriba a la derecha y, a la izquierda, emblema pequeño y la escala del palo: una barra por carta, la más alta arriba; la tuya resaltada y las más bajas rellenas.
export function Carta({ n, mini, sel, off, ancla, onClick, quien, gana }) {
  const p = paloDe(n);
  const palo = PALOS[p];
  const fig = esFigura(n);
  const cls = ['ss-carta', mini && 'mini', fig && 'figura', sel && 'sel', off && 'off', gana && 'gana'].filter(Boolean).join(' ');
  const Tag = onClick ? 'button' : 'div';
  const escala = [];
  for (let v = palo.max; v >= palo.min; v--) escala.push(<i key={v} class={v === n ? 'yo' : v < n ? 'bajo' : undefined} />);
  return (
    <Tag class={cls} style={{ '--c': palo.hex }} data-carta={n} onClick={onClick} disabled={onClick ? off : undefined}
      aria-label={`${n} ${palo.color}, ${fig ? 'Figura' : `${rangoEnPalo(n)}.ª de ${tamanoPalo(p)} del palo`}`} title={`${palo.nombre} (${palo.color})`}>
      <span class="ss-cara">
        <b class="ss-esquina">{n}</b>
        <Emblema p={p} class="ss-marca" />
        <span class="ss-num">{n}</span>
        {fig && <svg class="ss-estrella" viewBox="0 0 24 24" aria-hidden="true"><path d={ESTRELLA} /></svg>}
        <Emblema p={p} class="ss-palo" />
        <span class="ss-escala" aria-hidden="true">{escala}</span>
      </span>
      {ancla && <span class="ss-ancla" title="Con esta te llevarías la baza">⚓</span>}
      {quien && <span class="ss-quien">{quien}</span>}
    </Tag>
  );
}

function Cabecera({ s, room }) {
  if (!s.gameId) return null;
  return (
    <div class="ss-cabecera">
      <span class="label">Ronda {s.round}{s.phase === 'play' ? ` · baza ${Math.min((s.trickN ?? 0) + 1, s.hand)} de ${s.hand}` : ''}</span>
      <span class="hint">Termina al llegar a {s.limite} puntos · gana quien menos tenga</span>
      {s.phase !== 'gameEnd' && <AvisoDesempate s={s} players={room.players} />}
    </div>
  );
}

// Empate en cabeza al llegar al límite: se juegan rondas hasta que uno solo tenga menos puntos
export function AvisoDesempate({ s, players, grande }) {
  if (!s.desempate) return null;
  const nombres = L.desempatados(s).map((u) => nameOf(s, players, u));
  return (
    <p class={`ss-desempate${grande ? ' grande' : ''}`} data-desempate>
      ⚡ Ronda de desempate{nombres.length > 1 && <> (empataban <b>{nombres.join(' y ')}</b>)</>}: gana quien acabe con menos puntos, sea quien sea.
    </p>
  );
}

// Jugadores en el orden de la mesa: cartas en la mano, bazas de esta ronda y puntos
export function Mesa({ s, room, uid, grande }) {
  return (
    <ol class={`ss-mesa${grande ? ' grande' : ''}`}>
      {orderOf(s).map((u) => {
        const quedan = (s.hand || 0) - L.numeros(s.usadas?.[u]).length;
        const off = room.players?.[u]?.online === false;
        return (
          <li key={u} class={`${s.turn === u ? 'turno' : ''}${off ? ' off' : ''}`} data-jugador={nameOf(s, room.players, u)}>
            <span class="ss-nombre">{nameOf(s, room.players, u)}{u === uid && <em> tú</em>}</span>
            <span class="ss-datos">
              <span title="Cartas en la mano">🂠 {quedan}</span>
              <span title="Bazas en esta ronda">⚑ {s.tricks?.[u] || 0}</span>
              <span title="Puntos de penalización">{s.score?.[u] || 0} pt</span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}

// La baza en la mesa (o, si aún no ha empezado, la anterior con quién se la llevó y por qué)
export function Baza({ s, room, uid, grande }) {
  const baza = bazaDe(s.trick);
  const ayuda = !!s.cfg?.ayuda;
  const last = s.last;
  const nom = (u) => nameOf(s, room.players, u);
  if (!baza.length) {
    if (!last && s.phase !== 'play') return null;
    return (
      <section class={`card ss-baza${grande ? ' grande' : ''}`}>
        {last ? (
          <>
            <p class="ss-titular" data-ganador={nom(last.winner)}>
              {last.winner === uid ? 'Te llevas' : <><b>{nom(last.winner)}</b> se lleva</>} la baza {last.num} con el {last.n}
            </p>
            <div class="ss-cartas">{bazaDe(last.trick).map((c) => <Carta key={c.n} n={c.n} mini={!grande} gana={c.uid === last.winner} quien={nom(c.uid)} />)}</div>
            <p class="hint">{last.why}</p>
            {s.phase === 'play' && <p class="ss-turno">{s.turn === uid ? '¡Abres tú la siguiente baza!' : <>Abre <b>{nom(s.turn)}</b></>}</p>}
          </>
        ) : s.phase === 'play' && (
          <p class="ss-turno">{s.turn === uid ? `¡Abres tú la ronda con el ${s.primera}!` : <><b>{nom(s.turn)}</b> abre la ronda con el {s.primera}</>}</p>
        )}
      </section>
    );
  }
  const g = ayuda ? ganadorDe(baza) : null;
  return (
    <section class={`card ss-baza${grande ? ' grande' : ''}`}>
      <div class="ss-cartas">{baza.map((c) => <Carta key={c.n} n={c.n} mini={!grande} gana={g?.uid === c.uid} quien={nom(c.uid)} />)}</div>
      {g && <p class="ss-ayuda">{g.uid === uid ? <>Ahora <b>te la llevarías tú</b>.</> : <>Ahora se la llevaría <b>{nom(g.uid)}</b>.</>} {porQue(g)}</p>}
      <p class="ss-turno">{s.turn === uid ? '¡Te toca!' : <>Le toca a <b>{nom(s.turn)}</b></>}</p>
      {last && <p class="hint ss-anterior">Baza anterior: {nom(last.winner)} con el {last.n}</p>}
    </section>
  );
}

function Mano({ net, code, s, uid, mano, room }) {
  const [sel, setSel] = useState(null);
  const [busy, setBusy] = useState(false);
  const miTurno = s.turn === uid;
  useEffect(() => { setSel(null); }, [s.trick, s.trickN, s.turn]);
  useEffect(() => { if (miTurno) navigator.vibrate?.(80); }, [miTurno, s.trickN]);
  if (!mano) return <p class="hint center">Recibiendo tus cartas…</p>;
  const resto = L.manoRestante(mano, s, uid);
  const ok = miTurno ? L.jugables(s, resto) : [];
  const baza = bazaDe(s.trick);
  const ayuda = !!s.cfg?.ayuda && miTurno && baza.length > 0;
  const ultimo = baza.length === orderOf(s).length - 1;
  const anclas = ayuda ? ok.filter((n) => ganadorDe([...baza, { uid, n }]).uid === uid) : [];
  const jugar = async () => {
    setBusy(true);
    await A.jugar(net, code, sel, mano).finally(() => setBusy(false));
  };
  const obligado = miTurno && ok.length < resto.length;
  return (
    <section class={`card ss-mano${miTurno ? ' activa' : ''}`}>
      <h2>Tu mano {miTurno && <span class="ss-tetoca">· te toca</span>}</h2>
      <div class="ss-cartas mano">
        {resto.map((n) => (
          <Carta key={n} n={n} sel={sel === n} ancla={anclas.includes(n)}
            off={miTurno && !ok.includes(n)} onClick={miTurno && ok.includes(n) ? () => setSel(n) : undefined} />
        ))}
      </div>
      {miTurno && (
        <>
          {obligado && <p class="hint">{baza.length ? 'Tienes que jugar un palo que ya esté en la baza.' : `Abres la ronda con el ${s.primera}.`}</p>}
          {anclas.length > 0 && <p class="hint">⚓ {ultimo ? 'Con esa carta te llevas la baza.' : 'Con esa carta, por ahora, te la llevarías.'}</p>}
          <button class="btn btn-primary btn-big" data-act="jugar" disabled={sel === null || busy} onClick={jugar}>
            {sel === null ? 'Elige una carta' : `Jugar el ${sel}`}
          </button>
        </>
      )}
    </section>
  );
}

// Puntos: bazas de la última ronda y total (menos es mejor)
export function Puntos({ s, room, grande }) {
  const ronda = s.result?.tricks || {};
  return (
    <table class={`ss-puntos${grande ? ' grande' : ''}`}>
      <thead><tr><th /><th>Esta ronda</th><th>Total</th></tr></thead>
      <tbody>
        {L.clasificacion(s).map(({ uid: u, puntos }) => (
          <tr key={u} class={L.winnersOf(s).includes(u) ? 'gana' : ''}>
            <td>{nameOf(s, room.players, u)}</td><td>+{ronda[u] || 0}</td><td><b>{puntos}</b></td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function FinRonda({ net, code, s, room }) {
  const [busy, setBusy] = useState(false);
  return (
    <>
      <Baza s={s} room={room} />
      <section class="card">
        <h1>Fin de la ronda {s.round}</h1>
        {s.desempate && (
          <p class="ss-titular"><b>¡Empate en cabeza a {Math.min(...orderOf(s).map((u) => s.score?.[u] || 0))} puntos!</b></p>
        )}
        <Puntos s={s} room={room} />
      </section>
      <button class="btn btn-primary btn-big" data-act="siguiente" disabled={busy}
        onClick={() => { setBusy(true); A.siguienteRonda(net, code, room).finally(() => setBusy(false)); }}>
        {s.desempate ? 'Jugar la ronda de desempate' : 'Siguiente ronda'}
      </button>
      <p class="hint center">Cualquiera puede pulsar cuando estéis listos.</p>
    </>
  );
}

function FinPartida({ s, room, onVolverALaSala }) {
  const w = L.winnersOf(s).map((u) => nameOf(s, room.players, u));
  return (
    <>
      <section class="card winner">
        <span class="label">Fin de la partida</span>
        <h1>¡{w.length > 1 ? 'Ganan' : 'Gana'} {w.join(' y ')}!</h1>
        {s.desempate && <p class="hint">tras el desempate</p>}
        <Puntos s={s} room={room} />
      </section>
      <button class="btn btn-primary btn-big" onClick={onVolverALaSala}>Volver a la sala para otra partida</button>
    </>
  );
}

// ---------- Tablero para pantallas (tele, tablet en la mesa) ----------
// Solo información pública: la baza en la mesa, quién va, bazas y puntos. Las manos nunca.
// Tele: mesa redonda con cada jugador en su sitio y la carta que ha bajado delante de él.
// Si la baza aún no ha empezado, se ve la anterior (más apagada) con quién se la llevó.
function MesaTele({ s, room }) {
  const baza = bazaDe(s.trick);
  const last = !baza.length ? s.last : null;
  const cartas = last ? bazaDe(last.trick) : baza;
  const g = baza.length && s.cfg?.ayuda ? ganadorDe(baza) : null;
  const gana = last ? last.winner : g?.uid;
  const nom = (u) => nameOf(s, room.players, u);
  const asientos = orderOf(s).map((u) => {
    const k = cartas.findIndex((c) => c.uid === u);
    const quedan = (s.hand || 0) - L.numeros(s.usadas?.[u]).length;
    return {
      id: u,
      nombre: nom(u),
      clase: [s.turn === u && 'turno', room.players?.[u]?.online === false && 'off', gana === u && 'gana'].filter(Boolean).join(' '),
      datos: <><span title="Cartas en la mano">🂠 {quedan}</span><span title="Bazas en esta ronda">⚑ {s.tricks?.[u] || 0}</span><span title="Puntos">{s.score?.[u] || 0} pt</span></>,
      carta: k >= 0 && (
        <div class={`ss-jugada${last ? ' anterior' : ''}`}>
          <Carta n={cartas[k].n} gana={gana === u} />
          <span class="ss-orden">{k + 1}.ª</span>
        </div>
      ),
    };
  });
  const centro = last ? (
    <>
      <p class="ss-titular" data-ganador={nom(last.winner)}><b>{nom(last.winner)}</b> se lleva la baza {last.num} con el {last.n}</p>
      <p class="hint">{last.why}</p>
      <p class="ss-turno">Abre <b>{nom(s.turn)}</b></p>
    </>
  ) : baza.length ? (
    <>
      {g && <p class="ss-ayuda">Ahora se la llevaría <b>{nom(g.uid)}</b>. {porQue(g)}</p>}
      <p class="ss-turno">Le toca a <b>{nom(s.turn)}</b></p>
    </>
  ) : (
    <p class="ss-turno"><b>{nom(s.turn)}</b> abre la ronda con el {s.primera}</p>
  );
  return <MesaRedonda asientos={asientos} centro={centro} clase="ss-mesa-redonda" />;
}

export function Tablero({ room }) {
  const s = room.state || {};
  const w = L.winnersOf(s).map((u) => nameOf(s, room.players, u));
  return (
    <div class="board ss-board">
      <div class="board-top">
        <span class="board-round">Ronda {s.round}</span>
        {s.phase === 'play' && <span class="ss-board-baza">Baza {Math.min((s.trickN ?? 0) + 1, s.hand)} de {s.hand}</span>}
        <span class="hint">a {s.limite} puntos · gana quien menos tenga</span>
      </div>
      {s.phase === 'gameEnd' && <h1 class="board-winner">¡{w.length > 1 ? 'Ganan' : 'Gana'} {w.join(' y ')}!</h1>}
      {s.phase !== 'gameEnd' && <AvisoDesempate s={s} players={room.players} grande />}
      {s.phase === 'deal' && <p class="ss-board-fase">Barajando y repartiendo…</p>}
      {s.phase === 'play' && <MesaTele s={s} room={room} />}
      {(s.phase === 'roundEnd' || s.phase === 'gameEnd') && (
        <div class="ss-board-main">
          <div><Baza s={s} room={room} grande /></div>
          <aside><Puntos s={s} room={room} grande /></aside>
        </div>
      )}
    </div>
  );
}
