// Pantallas de Skull King una vez lanzada la partida.
// El núcleo se encarga de la sala, los asientos y el lanzamiento; aquí solo vive el juego.
import { useEffect, useRef, useState } from 'preact/hooks';
import { MesaRedonda } from '../../nucleo/MesaRedonda.jsx';
import { BotonConfirmar } from '../../nucleo/ui.jsx';
import * as L from './logica.js';
import * as A from './acciones.js';
import { gestiona } from '../../nucleo/permisos.js';

const { PALOS, PIRATAS, ESPECIALES, esPalo, paloDe, numDe, tipoDe, orderOf, bazaDe, ganadorDe, porQue, nameOf, nombreCarta } = L;

const PUNTUACION = { calavera: 'Puntuación Rey Calavera', bribon: 'Puntuación Bribón', canon: 'Bribón con cañón' };

export default function SkullKing(props) {
  const { net, code, room, uid, secret, onVolverALaSala } = props;
  const s = room.state || {};
  useDeberes(net, code, s);
  const juega = orderOf(s).includes(uid);
  const mano = A.miMano(secret, s);
  return (
    <main class="screen sk">
      <Cabecera s={s} />
      {s.phase === 'deal' && <p class="hint center">Barajando y repartiendo… 🏴‍☠️</p>}
      {s.phase === 'bid' && (
        <>
          <Mesa s={s} room={room} uid={uid} />
          {juega ? <Apostar net={net} code={code} s={s} uid={uid} mano={mano} /> : <p class="hint center">Están apostando…</p>}
        </>
      )}
      {s.phase === 'canon' && (
        <>
          <Mesa s={s} room={room} uid={uid} />
          {juega && <Canon net={net} code={code} s={s} uid={uid} mano={mano} />}
        </>
      )}
      {s.phase === 'play' && (
        <>
          <Mesa s={s} room={room} uid={uid} />
          <Baza s={s} room={room} uid={uid} />
          {s.hab && <Habilidad net={net} code={code} s={s} uid={uid} room={room} secret={secret} />}
          {juega ? <Mano net={net} code={code} s={s} uid={uid} mano={mano} />
            : <p class="hint center">Estás mirando la partida.</p>}
        </>
      )}
      {s.phase === 'roundEnd' && <FinRonda net={net} code={code} s={s} room={room} />}
      {s.phase === 'gameEnd' && <FinPartida s={s} room={room} onVolverALaSala={onVolverALaSala} />}
      {gestiona(net, room) && L.EN_RONDA.includes(s.phase) && (
        <div class="center">
          <BotonConfirmar class="link" label="Repartir de nuevo esta ronda"
            confirm="¿Repartir otra vez? (esta ronda empieza de cero)" onConfirm={() => A.repetirRonda(net, code, room)} />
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
    A.repartir(net, code).catch((e) => { console.error('[skull-king] reparto', e); done.current[id] = false; });
  }, [s?.phase, s?.dealer, s?.gameId && L.roundKey(s)]);
}

// ---------- piezas ----------

export function Carta({ c, mini, sel, off, onClick, quien, gana, grande }) {
  const t = tipoDe(c);
  const palo = esPalo(c) ? PALOS[paloDe(c)] : null;
  const esp = !palo ? ESPECIALES[t] : null;
  const cls = ['sk-carta', palo ? `palo-${paloDe(c)}` : 'especial', mini && 'mini', grande && 'grande', sel && 'sel', off && 'off', gana && 'gana'].filter(Boolean).join(' ');
  const Tag = onClick ? 'button' : 'div';
  const etiqueta = palo ? null : t === 'P' ? PIRATAS[c]?.nombre.split(' ')[0].replace('Bribón', 'Roatán') : c === 'Tp' ? 'Pirata' : c === 'Th' ? 'Huida' : esp?.nombre;
  return (
    <Tag class={cls} style={{ '--c': palo ? palo.hex : esp?.hex }} data-carta={c} onClick={onClick} disabled={onClick ? off : undefined}
      aria-label={nombreCarta(c)} title={nombreCarta(c)}>
      <span class="sk-icono">{palo ? palo.icono : esp?.icono}</span>
      {palo ? <span class="sk-num">{numDe(c)}</span> : <span class="sk-nombre">{etiqueta}</span>}
      {!palo && t === 'T' && <span class="sk-sub">Tigresa</span>}
      {!palo && t === 'P' && <span class="sk-sub">Pirata</span>}
      {quien && <span class="sk-quien">{quien}</span>}
    </Tag>
  );
}

function Cabecera({ s }) {
  if (!s.gameId) return null;
  return (
    <div class="sk-cabecera">
      <span class="label">Ronda {s.round} de {s.rondas} · {s.hand} {s.hand === 1 ? 'carta' : 'cartas'}
        {s.phase === 'play' ? ` · baza ${Math.min((s.trickN ?? 0) + 1, s.hand)}` : ''}</span>
      <span class="hint">{PUNTUACION[s.cfg?.puntuacion] || PUNTUACION.calavera}</span>
    </div>
  );
}

const apuestasVisibles = (s) => s.phase === 'canon' || s.phase === 'play' || s.phase === 'roundEnd' || s.phase === 'gameEnd';

// Jugadores en el orden de la mesa: apuesta, bazas de esta ronda y puntos
export function Mesa({ s, room, uid, grande }) {
  const ver = apuestasVisibles(s);
  return (
    <ol class={`sk-mesa${grande ? ' grande' : ''}`}>
      {orderOf(s).map((u) => {
        const off = room.players?.[u]?.online === false;
        const puja = s.pujas?.[u];
        return (
          <li key={u} class={`${s.turn === u ? 'turno' : ''}${off ? ' off' : ''}`} data-jugador={nameOf(s, room.players, u)}>
            <span class="sk-nombre-j">{nameOf(s, room.players, u)}{u === uid && <em> tú</em>}</span>
            <span class="sk-datos">
              {ver ? <span title="Apuesta" data-puja={puja}>🎯 {puja}{s.harry?.[u] ? '*' : ''}</span>
                : s.phase === 'bid' ? <span>{puja !== undefined ? '✅ apostó' : '… pensando'}</span> : null}
              {s.phase === 'canon' && <span>{s.canon?.[u] ? '✅' : '…'}</span>}
              {s.phase === 'play' && <span title="Bazas ganadas">⚑ {s.tricks?.[u] || 0}</span>}
              <span title="Puntos">{s.score?.[u] || 0} pt</span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}

function Apostar({ net, code, s, uid, mano }) {
  const [busy, setBusy] = useState(false);
  const mia = s.pujas?.[uid];
  const faltan = orderOf(s).filter((u) => s.pujas?.[u] === undefined).length;
  return (
    <>
      <section class="card sk-apuesta">
        <h2>¿Cuántas bazas vas a ganar?</h2>
        <div class="sk-botones-puja">
          {Array.from({ length: s.hand + 1 }, (_, n) => (
            <button key={n} class={`btn${mia === n ? ' btn-primary' : ''}`} data-puja-btn={n} disabled={busy}
              onClick={() => { setBusy(true); A.pujar(net, code, n).finally(() => setBusy(false)); }}>{n}</button>
          ))}
        </div>
        <p class="hint">{mia === undefined ? 'Nadie verá tu apuesta hasta que apostéis todos.'
          : `Has apostado ${mia}. Puedes cambiarla hasta que apueste el último (${faltan === 1 ? 'falta 1' : `faltan ${faltan}`}).`}</p>
      </section>
      <ManoVista s={s} uid={uid} mano={mano} />
    </>
  );
}

function Canon({ net, code, s, uid, mano }) {
  const mia = s.canon?.[uid];
  const n = s.hand;
  return (
    <>
      <section class="card sk-apuesta">
        <h2>Tu apuesta: {s.pujas?.[uid]}. ¿Metralla o Bola de Cañón?</h2>
        <div class="sk-botones-canon">
          <button class={`btn${mia === 'm' ? ' btn-primary' : ''}`} data-canon="m" onClick={() => A.elegirCanon(net, code, 'm')}>
            🖐️ Metralla<small>aciertas {10 * n} · por 1: {5 * n}</small>
          </button>
          <button class={`btn${mia === 'c' ? ' btn-primary' : ''}`} data-canon="c" onClick={() => A.elegirCanon(net, code, 'c')}>
            ✊ Bola de Cañón<small>aciertas {15 * n} · si fallas: 0</small>
          </button>
        </div>
        <p class="hint">Se revela cuando elijáis todos.</p>
      </section>
      <ManoVista s={s} uid={uid} mano={mano} />
    </>
  );
}

function ManoVista({ s, uid, mano }) {
  if (!mano) return <p class="hint center">Recibiendo tus cartas…</p>;
  return (
    <section class="card sk-mano">
      <h2>Tu mano</h2>
      <div class="sk-cartas mano">{L.manoRestante(mano, s, uid).map((c) => <Carta key={c} c={c} />)}</div>
    </section>
  );
}

// La baza en la mesa (o, si aún no ha empezado, la anterior con quién se la llevó y por qué)
export function Baza({ s, room, uid, grande }) {
  const baza = bazaDe(s.trick);
  const last = s.last;
  const nom = (u) => nameOf(s, room.players, u);
  const abre = s.turn || s.hab?.sig;
  if (!baza.length) {
    if (!last && s.phase !== 'play') return null;
    return (
      <section class={`card sk-baza${grande ? ' grande' : ''}`}>
        {last ? (
          <>
            <ResultadoBaza s={s} last={last} nom={nom} uid={uid} />
            <div class="sk-cartas">{bazaDe(last.trick).map((x) => <Carta key={x.c} c={x.c} mini={!grande} grande={grande} gana={x.uid === last.winner && x.c === last.c} quien={nom(x.uid)} />)}</div>
            {s.phase === 'play' && abre && <p class="sk-turno">{abre === uid ? '¡Abres tú la siguiente baza!' : <>Abre <b>{nom(abre)}</b></>}</p>}
          </>
        ) : s.phase === 'play' && (
          <p class="sk-turno">{s.turn === uid ? '¡Abres tú la ronda!' : <><b>{nom(s.turn)}</b> abre la ronda</>}</p>
        )}
      </section>
    );
  }
  const g = s.cfg?.ayuda ? ganadorDe(baza) : null;
  const palo = L.paloSalida(baza);
  return (
    <section class={`card sk-baza${grande ? ' grande' : ''}`}>
      <div class="sk-cartas">{baza.map((x) => <Carta key={x.c} c={x.c} mini={!grande} grande={grande} gana={g?.uid === x.uid} quien={nom(x.uid)} />)}</div>
      <p class="hint">{palo ? <>Palo de salida: {PALOS[palo].icono} {PALOS[palo].color}</> : 'Sin palo que seguir'}</p>
      {g && <p class="sk-ayuda">{g.uid ? (g.uid === uid ? <>Ahora <b>te la llevarías tú</b>.</> : <>Ahora se la llevaría <b>{nom(g.uid)}</b>.</>) : 'Ahora nadie se la llevaría.'} {porQue(g)}</p>}
      <p class="sk-turno">{s.turn === uid ? '¡Te toca!' : <>Le toca a <b>{nom(s.turn)}</b></>}</p>
    </section>
  );
}

function ResultadoBaza({ last, nom, uid }) {
  return (
    <>
      <p class="sk-titular" data-ganador={last.winner ? nom(last.winner) : '-'}>
        {last.winner
          ? <>{last.winner === uid ? 'Te llevas' : <><b>{nom(last.winner)}</b> se lleva</>} la baza {last.num} con {nombreCarta(last.c).replace(/^(\d+)/, 'el $1')}</>
          : <>Nadie se lleva la baza {last.num}</>}
      </p>
      <p class="hint">{last.why}{last.habria && <> (se la habría llevado {nom(last.habria)})</>}</p>
      {last.motivo && <p class="sk-bonus">⭐ {last.motivo}</p>}
      {last.hab && <p class="hint">{textoHabilidad(last, nom)}</p>}
    </>
  );
}

function textoHabilidad(last, nom) {
  const d = last.habDato;
  switch (last.hab) {
    case 'P1': return `Rosie: ${nom(d)} abre la siguiente baza.`;
    case 'P2': return 'Bendt ha robado y descartado.';
    case 'P3': return `Bribón de Roatán: apuesta ${d} puntos extra.`;
    case 'P4': return 'Juanita Jade ha mirado las cartas no repartidas.';
    case 'P5': return d ? `Harry el Gigante: cambia su apuesta en ${d > 0 ? '+1' : '−1'}.` : 'Harry el Gigante: deja su apuesta igual.';
    default: return '';
  }
}

// Habilidad del pirata que acaba de ganar la baza
function Habilidad({ net, code, s, uid, room, secret }) {
  const { p, uid: quien } = s.hab;
  const nom = (u) => nameOf(s, room.players, u);
  const [busy, setBusy] = useState(false);
  const run = (f) => { setBusy(true); Promise.resolve(f()).finally(() => setBusy(false)); };
  if (quien !== uid) {
    return <section class="card sk-hab"><p>⚔️ <b>{nom(quien)}</b> usa la habilidad de <b>{PIRATAS[p].nombre}</b>…</p><p class="hint">{PIRATAS[p].habilidad}</p></section>;
  }
  const puja = s.pujas?.[uid] ?? 0;
  return (
    <section class="card sk-hab activa" data-hab={p}>
      <h2>Habilidad de {PIRATAS[p].nombre}</h2>
      <p class="hint">{PIRATAS[p].habilidad}</p>
      {p === 'P1' && (
        <div class="sk-botones-hab">
          {orderOf(s).map((u) => <button key={u} class="btn" disabled={busy} data-hab-dato={u} onClick={() => run(() => A.habilidad(net, code, u))}>{u === uid ? 'Yo' : nom(u)}</button>)}
        </div>
      )}
      {p === 'P3' && (
        <div class="sk-botones-hab">
          {[0, 10, 20].map((n) => <button key={n} class="btn" disabled={busy} data-hab-dato={n} onClick={() => run(() => A.habilidad(net, code, n))}>{n} puntos</button>)}
        </div>
      )}
      {p === 'P5' && (
        <div class="sk-botones-hab">
          {[-1, 0, 1].map((d) => (
            <button key={d} class="btn" data-hab-dato={d} disabled={busy || puja + d < 0 || puja + d > s.hand}
              onClick={() => run(() => A.habilidad(net, code, d))}>{d === 0 ? `Dejar en ${puja}` : `${d > 0 ? '+1' : '−1'} → ${puja + d}`}</button>
          ))}
        </div>
      )}
      {p === 'P4' && <Juanita s={s} secret={secret} busy={busy} onVisto={() => run(() => A.habilidad(net, code, null))} />}
      {p === 'P2' && <Bendt net={net} code={code} s={s} uid={uid} secret={secret} />}
    </section>
  );
}

function Juanita({ s, secret, busy, onVisto }) {
  const resto = L.ordenar(A.miResto(secret, s));
  return (
    <>
      {resto.length ? <div class="sk-cartas">{resto.map((c) => <Carta key={c} c={c} mini />)}</div>
        : <p>No ha quedado ninguna carta sin repartir.</p>}
      <p class="hint">Solo lo ves tú. {resto.length} {resto.length === 1 ? 'carta' : 'cartas'} fuera de juego.</p>
      <button class="btn btn-primary" data-act="visto" disabled={busy} onClick={onVisto}>Visto</button>
    </>
  );
}

function Bendt({ net, code, s, uid, secret }) {
  const mano = A.miMano(secret, s);
  const robadas = A.miResto(secret, s).slice(0, 2);
  const [desc, setDesc] = useState([]);
  const [busy, setBusy] = useState(false);
  if (!mano) return null;
  const todas = L.ordenar([...L.manoRestante(mano, s, uid), ...robadas]);
  const hace = Math.min(2, todas.length);
  const tocar = (c) => setDesc(desc.includes(c) ? desc.filter((x) => x !== c) : desc.length < hace ? [...desc, c] : desc);
  return (
    <>
      <p>{robadas.length ? <>Robas: {robadas.map(nombreCarta).join(' y ')}.</> : 'No quedan cartas para robar.'} Elige {hace} para descartar:</p>
      <div class="sk-cartas mano">
        {todas.map((c) => <Carta key={c} c={c} sel={desc.includes(c)} onClick={() => tocar(c)} />)}
      </div>
      <button class="btn btn-primary" data-act="descartar" disabled={busy || desc.length !== hace}
        onClick={() => { setBusy(true); A.bendt(net, code, s, secret, robadas, desc).finally(() => setBusy(false)); }}>
        Descartar {desc.map(nombreCarta).join(' y ') || '…'}
      </button>
    </>
  );
}

function Mano({ net, code, s, uid, mano }) {
  const [sel, setSel] = useState(null);
  const [busy, setBusy] = useState(false);
  const miTurno = s.turn === uid && !s.hab;
  useEffect(() => { setSel(null); }, [s.trick, s.trickN, s.turn]);
  useEffect(() => { if (miTurno) navigator.vibrate?.(80); }, [miTurno, s.trickN]);
  if (!mano) return <p class="hint center">Recibiendo tus cartas…</p>;
  const resto = L.manoRestante(mano, s, uid);
  const ok = miTurno ? L.jugables(s, resto) : [];
  const jugar = (c) => { setBusy(true); A.jugar(net, code, c, mano).finally(() => setBusy(false)); };
  const obligado = miTurno && ok.length < resto.length;
  return (
    <section class={`card sk-mano${miTurno ? ' activa' : ''}`}>
      <h2>Tu mano {miTurno && <span class="sk-tetoca">· te toca</span>} <small class="hint">apuesta {s.pujas?.[uid]} · llevas {s.tricks?.[uid] || 0}</small></h2>
      <div class="sk-cartas mano">
        {resto.map((c) => (
          <Carta key={c} c={c} sel={sel === c}
            off={!miTurno || !ok.includes(c)} onClick={miTurno && ok.includes(c) ? () => setSel(c) : undefined} />
        ))}
      </div>
      {miTurno && (
        <>
          {obligado && <p class="hint">Tienes que seguir el palo de salida (o jugar una especial).</p>}
          {sel === 'T' ? (
            <div class="sk-botones-tigresa">
              <button class="btn btn-primary" data-act="tigresa-pirata" disabled={busy} onClick={() => jugar('Tp')}>🐯 Como Pirata</button>
              <button class="btn btn-primary" data-act="tigresa-huida" disabled={busy} onClick={() => jugar('Th')}>🐯 Como Huida</button>
            </div>
          ) : (
            <button class="btn btn-primary btn-big" data-act="jugar" disabled={sel === null || busy} onClick={() => jugar(sel)}>
              {sel === null ? 'Elige una carta' : `Jugar ${nombreCarta(sel)}`}
            </button>
          )}
        </>
      )}
    </section>
  );
}

// Puntos de la última ronda y total
export function Puntos({ s, room, grande }) {
  const res = s.result?.res || {};
  const motivo = (u) => L.cartas(s.motivos?.[u]).join(' · ');
  return (
    <table class={`sk-puntos${grande ? ' grande' : ''}`}>
      <thead><tr><th /><th>Apuesta</th><th>Bazas</th><th>Ronda</th><th>Total</th></tr></thead>
      <tbody>
        {L.clasificacion(s).map(({ uid: u, puntos }) => {
          const r = res[u];
          return (
            <tr key={u} class={`${L.winnersOf(s).includes(u) ? 'gana' : ''}${r && r.puja === r.bazas ? ' acierta' : ''}`}>
              <td>{nameOf(s, room.players, u)}</td>
              <td>{r ? <>{r.puja}{r.canon === 'c' ? ' ✊' : r.canon === 'm' ? ' 🖐️' : ''}</> : '–'}</td>
              <td>{r ? r.bazas : '–'}</td>
              <td title={motivo(u)}>{r ? <>{r.total > 0 ? '+' : ''}{r.total}{r.bonus ? <small> (⭐{r.bonus})</small> : ''}{r.extra ? <small> (🎲{r.extra > 0 ? '+' : ''}{r.extra})</small> : ''}</> : '–'}</td>
              <td><b>{puntos}</b></td>
            </tr>
          );
        })}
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
        <Puntos s={s} room={room} />
      </section>
      <button class="btn btn-primary btn-big" data-act="siguiente" disabled={busy}
        onClick={() => { setBusy(true); A.siguienteRonda(net, code, room).finally(() => setBusy(false)); }}>
        Siguiente ronda ({s.round + 1} de {s.rondas})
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
        <p class="hint">Capitán de los Siete Mares 🏴‍☠️</p>
        <Puntos s={s} room={room} />
      </section>
      <button class="btn btn-primary btn-big" onClick={onVolverALaSala}>Volver a la sala para otra partida</button>
    </>
  );
}

// ---------- Tablero para pantallas (tele, tablet en la mesa) ----------
// Solo información pública: baza, apuestas (cuando ya se han revelado), bazas y puntos. Las manos nunca.
function MesaTele({ s, room }) {
  const baza = bazaDe(s.trick);
  const last = !baza.length ? s.last : null;
  const cs = last ? bazaDe(last.trick) : baza;
  const g = baza.length && s.cfg?.ayuda ? ganadorDe(baza) : null;
  const gana = last ? last.winner : g?.uid;
  const nom = (u) => nameOf(s, room.players, u);
  const ver = apuestasVisibles(s);
  const asientos = orderOf(s).map((u) => {
    const k = cs.findIndex((x) => x.uid === u);
    return {
      id: u,
      nombre: nom(u),
      clase: [s.turn === u && 'turno', room.players?.[u]?.online === false && 'off', gana === u && 'gana'].filter(Boolean).join(' '),
      datos: (
        <>
          {ver ? <span title="Apuesta">🎯 {s.pujas?.[u]}</span> : <span>{s.pujas?.[u] !== undefined ? '✅' : '…'}</span>}
          {s.phase === 'play' && <span title="Bazas">⚑ {s.tricks?.[u] || 0}</span>}
          <span title="Puntos">{s.score?.[u] || 0} pt</span>
        </>
      ),
      carta: k >= 0 && (
        <div class={`sk-jugada${last ? ' anterior' : ''}`}>
          <Carta c={cs[k].c} gana={gana === u} />
          <span class="sk-orden">{k + 1}.ª</span>
        </div>
      ),
    };
  });
  const centro = s.phase === 'bid' ? <p class="sk-turno">Apostando… 🎯</p>
    : s.phase === 'canon' ? <p class="sk-turno">¿Metralla o Bola de Cañón?</p>
    : last ? (
      <>
        <ResultadoBaza s={s} last={last} nom={nom} />
        {s.hab ? <p class="sk-turno">⚔️ {nom(s.hab.uid)} usa la habilidad de {PIRATAS[s.hab.p].nombre}</p>
          : <p class="sk-turno">Abre <b>{nom(s.turn)}</b></p>}
      </>
    ) : baza.length ? (
      <>
        {g && <p class="sk-ayuda">{g.uid ? <>Ahora se la llevaría <b>{nom(g.uid)}</b>.</> : 'Ahora nadie se la llevaría.'} {porQue(g)}</p>}
        <p class="sk-turno">Le toca a <b>{nom(s.turn)}</b></p>
      </>
    ) : <p class="sk-turno"><b>{nom(s.turn)}</b> abre la ronda</p>;
  return <MesaRedonda asientos={asientos} centro={centro} clase="sk-mesa-redonda" />;
}

export function Tablero({ room }) {
  const s = room.state || {};
  const w = L.winnersOf(s).map((u) => nameOf(s, room.players, u));
  return (
    <div class="board sk-board">
      <div class="board-top">
        <span class="board-round">Ronda {s.round} de {s.rondas}</span>
        <span class="sk-board-baza">{s.hand} {s.hand === 1 ? 'carta' : 'cartas'}{s.phase === 'play' ? ` · baza ${Math.min((s.trickN ?? 0) + 1, s.hand)}` : ''}</span>
        <span class="hint">{PUNTUACION[s.cfg?.puntuacion] || PUNTUACION.calavera}</span>
      </div>
      {s.phase === 'gameEnd' && <h1 class="board-winner">¡{w.length > 1 ? 'Ganan' : 'Gana'} {w.join(' y ')}!</h1>}
      {s.phase === 'deal' && <p class="sk-board-fase">Barajando y repartiendo…</p>}
      {['bid', 'canon', 'play'].includes(s.phase) && <MesaTele s={s} room={room} />}
      {(s.phase === 'roundEnd' || s.phase === 'gameEnd') && (
        <div class="sk-board-main">
          <div><Baza s={s} room={room} grande /></div>
          <aside><Puntos s={s} room={room} grande /></aside>
        </div>
      )}
    </div>
  );
}
