// Pantallas de Schadenfreude una vez lanzada la partida.
// El núcleo se encarga de la sala, los asientos y el lanzamiento; aquí solo vive el juego.
import { MesaRedonda } from '../../nucleo/MesaRedonda.jsx';
import { useEffect, useRef, useState } from 'preact/hooks';
import { BotonConfirmar } from '../../nucleo/ui.jsx';
import * as L from './logica.js';
import * as A from './acciones.js';
import '@fontsource/fraunces/latin-800.css';
import { gestiona } from '../../nucleo/permisos.js';

const { PALOS, LIMITE, esBufon, paloDe, valorDe, nombreCarta, orderOf, bazaDe, ganadorDe, porQue, nameOf, pilaDe, sumaPila, proyeccion } = L;

export default function Schadenfreude(props) {
  const { net, code, room, uid, secret, onVolverALaSala } = props;
  const s = room.state || {};
  useDeberes(net, code, s);
  const juega = orderOf(s).includes(uid);
  const mano = A.miMano(secret, s);
  const admin = gestiona(net, room);
  return (
    <main class="screen sf">
      <Cabecera s={s} />
      {s.phase === 'deal' && <p class="hint center">Barajando y repartiendo… 🃏</p>}
      {s.phase === 'play' && (
        <>
          <Baza s={s} room={room} uid={uid} />
          {juega ? <Mano net={net} code={code} s={s} uid={uid} mano={mano} />
            : <p class="hint center">Estás mirando la partida.</p>}
          <Mesa s={s} room={room} uid={uid} />
        </>
      )}
      {s.phase === 'roundEnd' && <FinRonda net={net} code={code} s={s} room={room} />}
      {s.phase === 'gameEnd' && <FinPartida s={s} room={room} onVolverALaSala={onVolverALaSala} />}
      {admin && L.EN_RONDA.includes(s.phase) && (
        <div class="center">
          <BotonConfirmar class="link" label="Repartir de nuevo esta ronda"
            confirm="¿Repartir otra vez? (las pilas de esta ronda no cuentan)" onConfirm={() => A.repetirRonda(net, code, room)} />
        </div>
      )}
    </main>
  );
}

// Al empezar cada ronda, el primer móvil que puede reparte (sin que nadie pulse nada)
function useDeberes(net, code, s) {
  const done = useRef({});
  useEffect(() => {
    if (!s?.gameId || s.phase !== 'deal' || s.dealer || !orderOf(s).includes(net.uid)) return;
    const id = L.roundKey(s);
    if (done.current[id]) return;
    done.current[id] = true;
    A.repartir(net, code).catch((e) => { console.error('[schadenfreude] reparto', e); done.current[id] = false; });
  }, [s?.phase, s?.dealer, s?.gameId && L.roundKey(s)]);
}

// ---------- piezas ----------

const num = (v) => (v < 0 ? `−${-v}` : String(v));
const conSigno = (v) => (v > 0 ? `+${v}` : v < 0 ? `−${-v}` : '±0');

// Forma de cada palo (además del color, para distinguirlos sin depender de él)
const FORMAS = {
  circulo: <circle cx="12" cy="12" r="8" />,
  rombo: <path d="M12 3 L21 12 L12 21 L3 12 Z" />,
  triangulo: <path d="M12 3.5 L21 19.5 H3 Z" />,
  cuadrado: <rect x="4.5" y="4.5" width="15" height="15" rx="2" />,
};
const Forma = ({ p, class: c }) => <svg class={c} viewBox="0 0 24 24" aria-hidden="true">{FORMAS[PALOS[p].forma]}</svg>;
// Gorro de bufón
const Gorro = ({ class: c }) => (
  <svg class={c} viewBox="0 0 24 24" aria-hidden="true">
    <path d="M4 17 C5 11 3 7 2 5 C6 6 9 9 12 13 C15 9 18 6 22 5 C21 7 19 11 20 17 Z M12 13 C11 9 11 5 12 2 C13 5 13 9 12 13" />
    <path d="M4 17 H20 V20 H4 Z" />
    <circle cx="2" cy="4.5" r="1.6" /><circle cx="22" cy="4.5" r="1.6" /><circle cx="12" cy="1.8" r="1.6" />
  </svg>
);

export function Carta({ c, mini, sel, off, delta, onClick, quien, gana }) {
  const bufon = esBufon(c);
  const p = paloDe(c);
  const v = valorDe(c);
  const cls = ['sf-carta', mini && 'mini', bufon && 'bufon', v < 0 && 'neg', sel && 'sel', off && 'off', gana && 'gana'].filter(Boolean).join(' ');
  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag class={cls} style={{ '--c': bufon ? '#2b2540' : PALOS[p].hex }} data-carta={c} onClick={onClick} disabled={onClick ? off : undefined}
      aria-label={nombreCarta(c)} title={nombreCarta(c)}>
      <span class="sf-cara">
        <b class="sf-esquina">{num(v)}</b>
        {bufon ? <Gorro class="sf-marca" /> : <Forma p={p} class="sf-marca" />}
        <span class="sf-num">{num(v)}</span>
        {bufon && <span class="sf-bufon">Bufón</span>}
      </span>
      {delta !== undefined && <span class={`sf-delta${delta > 0 ? ' sube' : delta < 0 ? ' baja' : ''}`} title="Cómo cambiaría tu pila si te llevas la baza con esta carta">{conSigno(delta)}</span>}
      {quien && <span class="sf-quien">{quien}</span>}
    </Tag>
  );
}

// Carta pequeña de la pila de puntuación
export const Ficha = ({ c, tachada }) => (
  <span class={`sf-ficha${esBufon(c) ? ' bufon' : ''}${tachada ? ' tachada' : ''}`} style={{ '--c': esBufon(c) ? '#2b2540' : PALOS[paloDe(c)].hex }}
    title={nombreCarta(c)} data-ficha={c}>{num(valorDe(c))}</span>
);

function Cabecera({ s }) {
  if (!s.gameId) return null;
  return (
    <div class="sf-cabecera">
      <span class="label">Ronda {s.round}{s.phase === 'play' ? ` · baza ${Math.min((s.trickN ?? 0) + 1, s.hand)} de ${s.hand}` : ''}</span>
      <span class="hint">Gana la segunda carta más alta · quien pase de {LIMITE} pierde</span>
    </div>
  );
}

// Jugadores en el orden de la mesa: su pila (a la vista), lo que suma y cómo quedaría su puntuación
export function Mesa({ s, room, uid }) {
  return (
    <section class="card sf-mesa-card">
      <h2>Pilas de puntuación</h2>
      <ol class="sf-mesa">
        {orderOf(s).map((u) => {
          const pila = pilaDe(s, u);
          const quedan = (s.hand || 0) - L.lista(s.usadas?.[u]).length;
          const off = room.players?.[u]?.online === false;
          const proy = proyeccion(s, u);
          return (
            <li key={u} class={`${s.turn === u ? 'turno' : ''}${off ? ' off' : ''}`} data-jugador={nameOf(s, room.players, u)}>
              <div class="sf-fila">
                <span class="sf-nombre">{nameOf(s, room.players, u)}{u === uid && <em> tú</em>}</span>
                <span class="sf-datos">
                  <span title="Cartas en la mano">🂠 {quedan}</span>
                  <span title="Puntuación al empezar la ronda → si la ronda acabara ya" class={proy > LIMITE ? 'peligro' : ''} data-proy={proy}>
                    {s.score?.[u] || 0} → <b>{proy}</b>
                  </span>
                </span>
              </div>
              <div class="sf-pila">
                {pila.length ? pila.map((c) => <Ficha key={c} c={c} />) : <span class="hint">sin cartas</span>}
                {pila.length > 0 && <span class="sf-suma">= {conSigno(sumaPila(pila))}</span>}
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

// Qué pasó en la última baza: quién se la llevó, qué recogió y qué se anuló
function Recogida({ s, room, uid }) {
  const last = s.last;
  if (!last) return null;
  const nom = nameOf(s, room.players, last.winner);
  const anuladas = L.lista(last.anuladas);
  return (
    <>
      <p class="sf-titular" data-ganador={nom}>
        {last.winner === uid ? 'Te llevas' : <><b>{nom}</b> se lleva</>} la baza {last.num} con el {nombreCarta(last.c)}
      </p>
      <p class="sf-recoge">Recoge {L.lista(last.recoge).map((c) => <Ficha key={c} c={c} />)}</p>
      {anuladas.length > 0 && <p class="sf-recoge">Duplicados descartados {anuladas.map((c) => <Ficha key={c} c={c} tachada />)}</p>}
      <p class="hint">{last.why}</p>
    </>
  );
}

// La baza en la mesa (o, si aún no ha empezado, la anterior con quién se la llevó)
export function Baza({ s, room, uid, grande }) {
  const baza = bazaDe(s.trick);
  const nom = (u) => nameOf(s, room.players, u);
  const last = s.last;
  if (!baza.length) {
    return (
      <section class={`card sf-baza${grande ? ' grande' : ''}`}>
        {last && (
          <>
            <div class="sf-cartas">{bazaDe(last.trick).map((x) => <Carta key={x.c} c={x.c} mini={!grande} gana={x.uid === last.winner} quien={nom(x.uid)} />)}</div>
            <Recogida s={s} room={room} uid={uid} />
          </>
        )}
        {s.phase === 'play' && (
          <p class="sf-turno">{s.turn === uid ? (last ? '¡Abres tú la siguiente baza!' : '¡Abres tú la ronda!') : <>Abre <b>{nom(s.turn)}</b></>}</p>
        )}
      </section>
    );
  }
  const g = s.cfg?.ayuda ? ganadorDe(baza) : null;
  const palo = L.paloSalida(baza);
  return (
    <section class={`card sf-baza${grande ? ' grande' : ''}`}>
      <p class="hint sf-palo">{palo ? <>Palo de salida: <b style={{ color: PALOS[palo].hex }}>{PALOS[palo].nombre}</b></> : 'Abre un Bufón: la primera carta normal fija el palo'}</p>
      <div class="sf-cartas">{baza.map((x) => <Carta key={x.c} c={x.c} mini={!grande} gana={g?.uid === x.uid} quien={nom(x.uid)} />)}</div>
      {g && (
        <p class="sf-ayuda">
          {g.uid === uid ? <>Ahora <b>te la llevarías tú</b></> : <>Ahora se la llevaría <b>{nom(g.uid)}</b></>}{' '}
          con {g.recoge.map((c) => <Ficha key={c} c={c} />)}. {porQue(g)}
        </p>
      )}
      <p class="sf-turno">{s.turn === uid ? '¡Te toca!' : <>Le toca a <b>{nom(s.turn)}</b></>}</p>
      {last && <p class="hint sf-anterior">Baza anterior: {nom(last.winner)} con el {nombreCarta(last.c)}</p>}
    </section>
  );
}

function Mano({ net, code, s, uid, mano }) {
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
  // Con la ayuda: si con esa carta ahora te llevarías la baza, cuánto cambiaría tu pila
  const miPila = pilaDe(s, uid);
  const deltas = {};
  if (ayuda) {
    for (const c of ok) {
      const g = ganadorDe([...baza, { uid, c }]);
      if (g.uid === uid) deltas[c] = sumaPila(L.anadirAPila(miPila, g.recoge).pila) - sumaPila(miPila);
    }
  }
  const jugar = async () => {
    setBusy(true);
    await A.jugar(net, code, sel, mano).finally(() => setBusy(false));
  };
  const palo = L.paloSalida(baza);
  const obligado = miTurno && ok.length < resto.length;
  return (
    <section class={`card sf-mano${miTurno ? ' activa' : ''}`}>
      <h2>Tu mano {miTurno && <span class="sf-tetoca">· te toca</span>}</h2>
      <div class="sf-cartas mano">
        {resto.map((c) => (
          <Carta key={c} c={c} sel={sel === c} delta={deltas[c]}
            off={miTurno && !ok.includes(c)} onClick={miTurno && ok.includes(c) ? () => setSel(c) : undefined} />
        ))}
      </div>
      {miTurno && (
        <>
          {obligado && <p class="hint">Tienes que seguir el {PALOS[palo].nombre} (o jugar un Bufón).</p>}
          {Object.keys(deltas).length > 0 && (
            <p class="hint">La cifra sobre una carta es cuánto cambiaría tu pila si te llevas la baza con ella{ultimo ? '' : ' (si nadie más cambia nada)'}.</p>
          )}
          <button class="btn btn-primary btn-big" data-act="jugar" disabled={sel === null || busy} onClick={jugar}>
            {sel === null ? 'Elige una carta' : `Jugar el ${nombreCarta(sel)}`}
          </button>
        </>
      )}
    </section>
  );
}

// Puntos: lo de esta ronda y el total (de más a menos, los que pasan de 40 al final)
export function Puntos({ s, room, grande }) {
  const ronda = s.result?.ronda || {};
  const w = L.winnersOf(s);
  return (
    <table class={`sf-puntos${grande ? ' grande' : ''}`}>
      <thead><tr><th /><th>Esta ronda</th><th>Total</th></tr></thead>
      <tbody>
        {L.clasificacion(s).map(({ uid: u, puntos }) => (
          <tr key={u} class={`${w.includes(u) ? 'gana' : ''}${puntos > LIMITE ? ' fuera' : ''}`}>
            <td>{nameOf(s, room.players, u)}{puntos > LIMITE && ' 💀'}</td><td>{conSigno(ronda[u] || 0)}</td><td><b>{puntos}</b></td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function FinRonda({ net, code, s, room }) {
  const [busy, setBusy] = useState(false);
  const abre = L.abreSegun(orderOf(s), s.score);
  return (
    <>
      <Baza s={s} room={room} />
      <section class="card">
        <h1>Fin de la ronda {s.round}</h1>
        <Puntos s={s} room={room} />
        <p class="hint">{!abre ? 'Todos empatados: la siguiente ronda la abre alguien al azar.'
          : (s.score?.[abre] || 0) === Math.min(...orderOf(s).map((u) => s.score?.[u] || 0))
            ? <>La siguiente ronda la abre <b>{nameOf(s, room.players, abre)}</b> (menos puntos).</>
            : <>La siguiente ronda la abre <b>{nameOf(s, room.players, abre)}</b>: los de menos puntos están empatados, así que se saltan.</>}</p>
      </section>
      <button class="btn btn-primary btn-big" data-act="siguiente" disabled={busy}
        onClick={() => { setBusy(true); A.siguienteRonda(net, code, room).finally(() => setBusy(false)); }}>
        Siguiente ronda
      </button>
      <p class="hint center">Cualquiera puede pulsar cuando estéis listos.</p>
    </>
  );
}

function Ganador({ s, room }) {
  const w = L.winnersOf(s).map((u) => nameOf(s, room.players, u));
  const caidos = orderOf(s).filter((u) => (s.score?.[u] || 0) > LIMITE).map((u) => nameOf(s, room.players, u));
  return (
    <>
      <h1 class="sf-gana">{w.length ? `¡Gana ${w.join(' y ')}!` : '¡No gana nadie!'}</h1>
      {!w.length && <p class="hint">Los empatados en cabeza quedan eliminados… y no quedaba nadie más.</p>}
      {caidos.length > 0 && <p class="hint">Caen en desgracia (más de {LIMITE}): {caidos.join(', ')} 😈</p>}
    </>
  );
}

function FinPartida({ s, room, onVolverALaSala }) {
  return (
    <>
      <section class="card winner">
        <span class="label">Fin de la partida</span>
        <Ganador s={s} room={room} />
        <Puntos s={s} room={room} />
      </section>
      <button class="btn btn-primary btn-big" onClick={onVolverALaSala}>Volver a la sala para otra partida</button>
    </>
  );
}

// ---------- Tablero para pantallas (tele, tablet en la mesa) ----------
// Solo información pública: la baza, las pilas y los puntos. Las manos nunca.
function MesaTele({ s, room }) {
  const baza = bazaDe(s.trick);
  const last = !baza.length ? s.last : null;
  const cartas = last ? bazaDe(last.trick) : baza;
  const g = baza.length && s.cfg?.ayuda ? ganadorDe(baza) : null;
  const gana = last ? last.winner : g?.uid;
  const nom = (u) => nameOf(s, room.players, u);
  const palo = L.paloSalida(baza);
  const asientos = orderOf(s).map((u) => {
    const k = cartas.findIndex((x) => x.uid === u);
    const pila = pilaDe(s, u);
    const proy = proyeccion(s, u);
    return {
      id: u,
      nombre: nom(u),
      clase: [s.turn === u && 'turno', room.players?.[u]?.online === false && 'off', gana === u && 'gana'].filter(Boolean).join(' '),
      datos: (
        <span class="sf-tele-datos">
          <span class="sf-pila">{pila.map((c) => <Ficha key={c} c={c} />)}</span>
          <span class={proy > LIMITE ? 'peligro' : ''}>{s.score?.[u] || 0} → <b>{proy}</b></span>
        </span>
      ),
      carta: k >= 0 && (
        <div class={`sf-jugada${last ? ' anterior' : ''}`}>
          <Carta c={cartas[k].c} gana={gana === u} />
          <span class="sf-orden">{k + 1}.ª</span>
        </div>
      ),
    };
  });
  const centro = last ? (
    <Recogida s={s} room={room} />
  ) : baza.length ? (
    <>
      <p class="hint">{palo ? <>Palo: <b style={{ color: PALOS[palo].hex }}>{PALOS[palo].nombre}</b></> : 'Abre un Bufón'}</p>
      {g && <p class="sf-ayuda">Ahora se la llevaría <b>{nom(g.uid)}</b> con {g.recoge.map((c) => <Ficha key={c} c={c} />)}</p>}
      <p class="sf-turno">Le toca a <b>{nom(s.turn)}</b></p>
    </>
  ) : (
    <p class="sf-turno"><b>{nom(s.turn)}</b> abre la ronda</p>
  );
  return <MesaRedonda asientos={asientos} centro={<>{centro}{last && <p class="sf-turno">Abre <b>{nom(s.turn)}</b></p>}</>} clase="sf-mesa-redonda" />;
}

export function Tablero({ room }) {
  const s = room.state || {};
  return (
    <div class="board sf-board">
      <div class="board-top">
        <span class="board-round">Ronda {s.round}</span>
        {s.phase === 'play' && <span class="sf-board-baza">Baza {Math.min((s.trickN ?? 0) + 1, s.hand)} de {s.hand}</span>}
        <span class="hint">gana la segunda más alta · quien pase de {LIMITE} pierde</span>
      </div>
      {s.phase === 'gameEnd' && <div class="board-winner"><Ganador s={s} room={room} /></div>}
      {s.phase === 'deal' && <p class="sf-board-fase">Barajando y repartiendo…</p>}
      {s.phase === 'play' && <MesaTele s={s} room={room} />}
      {(s.phase === 'roundEnd' || s.phase === 'gameEnd') && (
        <div class="sf-board-main">
          <div>{s.last && <Baza s={s} room={room} grande />}</div>
          <aside><Puntos s={s} room={room} grande /></aside>
        </div>
      )}
    </div>
  );
}
