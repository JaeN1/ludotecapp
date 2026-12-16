// Pantallas de Prey Another Day una vez lanzada la partida.
// El núcleo se encarga de la sala, los asientos y el lanzamiento; aquí solo vive el juego.
import { useEffect, useRef, useState } from 'preact/hooks';
import { MesaRedonda } from '../../nucleo/MesaRedonda.jsx';
import { BotonConfirmar } from '../../nucleo/ui.jsx';
import * as L from './logica.js';
import * as A from './acciones.js';
import { gestiona } from '../../nucleo/permisos.js';

const { ANIMALES, orderOf, nameOf, vivos, registroDe, textoPaso, usadasDe } = L;

// Pausa antes de que cada móvil responda a una llamada, para que se pueda seguir en la mesa
const PAUSA_LLAMADA = 900;

export default function PreyAnotherDay(props) {
  const { net, code, room, uid, secret, onVolverALaSala } = props;
  const s = room.state || {};
  const carta = A.miCarta(secret, s);
  useResponder(net, code, s, uid, carta);
  const juega = orderOf(s).includes(uid);
  const comido = juega && s.comidos?.[uid];
  return (
    <main class="screen pad">
      <Cabecera s={s} />
      {L.EN_RONDA.includes(s.phase) && <Mesa s={s} room={room} uid={uid} />}
      {s.phase === 'elegir' && (
        <>
          {s.ultima && <UltimaCaceria s={s} room={room} uid={uid} />}
          {!juega ? <p class="hint center">Estás mirando la partida.</p>
            : comido ? <Comido />
            : <Elegir net={net} code={code} s={s} uid={uid} carta={carta} />}
        </>
      )}
      {(s.phase === 'cantar' || s.phase === 'cazar') && (
        <>
          <Llamada s={s} room={room} uid={uid} />
          {s.phase === 'cazar' && s.cazador === uid && <Cazar net={net} code={code} s={s} />}
          {juega && (comido ? <Comido /> : <MiEscondite s={s} uid={uid} carta={carta} />)}
        </>
      )}
      {s.phase === 'roundEnd' && <FinRonda net={net} code={code} s={s} room={room} uid={uid} />}
      {s.phase === 'gameEnd' && <FinPartida s={s} room={room} uid={uid} onVolverALaSala={onVolverALaSala} />}
      {gestiona(net, room) && L.EN_RONDA.includes(s.phase) && (
        <div class="center">
          <BotonConfirmar class="link" label="Empezar de nuevo esta ronda"
            confirm="¿Empezar otra vez esta ronda? (las fichas de comida se conservan)" onConfirm={() => A.repetirRonda(net, code, room)} />
        </div>
      )}
    </main>
  );
}

// Al cantar un animal, mi móvil responde solo: lo revela si es el mío o dice que no
function useResponder(net, code, s, uid, carta) {
  const hecho = useRef('');
  const [intento, setIntento] = useState(0);
  const debo = s.phase === 'cantar' && carta && L.deben(s).includes(uid) && s.resp?.[uid] === undefined;
  const id = `${s.gameId && L.huntKey(s)}-${s.modo}-${s.llama}`;
  useEffect(() => {
    if (!debo || hecho.current === id) return undefined;
    const t = setTimeout(() => {
      hecho.current = id;
      // Si falla (red, choque con otra respuesta…), se vuelve a intentar al poco
      A.responder(net, code, carta).catch((e) => {
        console.error('[prey] responder', e);
        hecho.current = '';
        setTimeout(() => setIntento((n) => n + 1), 1500);
      });
    }, PAUSA_LLAMADA);
    return () => clearTimeout(t);
  }, [debo, id, carta, intento]);
}

// ---------- piezas ----------

export function Animal({ k, mini, grande, sel, off, onClick, quien, comido, dorso }) {
  const a = ANIMALES[k];
  const cls = ['pad-carta', mini && 'mini', grande && 'grande', sel && 'sel', off && 'off', comido && 'comido', dorso && 'dorso'].filter(Boolean).join(' ');
  const Tag = onClick ? 'button' : 'div';
  if (dorso || !a) {
    return <div class={cls} aria-label="Animal escondido" data-carta="?"><span class="pad-icono">🌲</span>{quien && <span class="pad-quien">{quien}</span>}</div>;
  }
  return (
    <Tag class={cls} style={{ '--c': a.hex }} data-carta={k} onClick={onClick} disabled={onClick ? off : undefined}
      aria-label={`${a.nombre} (${k})`} title={`${a.nombre} (${k})`}>
      <span class="pad-num">{k}</span>
      <span class="pad-icono">{a.icono}</span>
      <span class="pad-nombre">{a.nombre}</span>
      {comido && <span class="pad-marca">💀</span>}
      {quien && <span class="pad-quien">{quien}</span>}
    </Tag>
  );
}

function Cabecera({ s }) {
  if (!s.gameId) return null;
  return (
    <div class="pad-cabecera">
      <span class="label">Ronda {s.round}{L.EN_RONDA.includes(s.phase) ? ` · cacería ${s.hunt} de 3` : ''}</span>
      <span class="hint">Gana el primero en llegar a 5 🍖</span>
    </div>
  );
}

// Estado de cada jugador en esta cacería
function estado(s, u) {
  if (s.comidos?.[u]) return { txt: '💀 comido', cls: 'comido' };
  if (s.phase === 'elegir') return s.listos?.[u] ? { txt: '✅ escondido', cls: '' } : { txt: '… eligiendo', cls: 'pensando' };
  if (s.jugada?.[u] !== undefined) return { txt: `${ANIMALES[s.jugada[u]].icono} ${ANIMALES[s.jugada[u]].nombre}`, cls: s.cazador === u ? 'caza' : '' };
  return { txt: '🌲 escondido', cls: '' };
}

// Jugadores con sus fichas, los animales que ya tienen en la mesa y cómo están en esta cacería
export function Mesa({ s, room, uid }) {
  return (
    <ol class="pad-mesa">
      {orderOf(s).map((u) => {
        const off = room.players?.[u]?.online === false;
        const e = estado(s, u);
        return (
          <li key={u} class={`${e.cls}${off ? ' off' : ''}`} data-jugador={nameOf(s, room.players, u)}>
            <span class="pad-nombre-j">{nameOf(s, room.players, u)}{u === uid && <em> tú</em>}</span>
            <span class="pad-usadas" title="Animales jugados en cacerías anteriores">
              {usadasDe(s, u).map((k) => <span key={k}>{ANIMALES[k].icono}</span>)}
            </span>
            <span class="pad-estado">{e.txt}</span>
            <span class="pad-fichas" title="Fichas de comida">🍖 {s.score?.[u] || 0}</span>
          </li>
        );
      })}
    </ol>
  );
}

function Comido() {
  return (
    <section class="card pad-comido">
      <p>💀 Te han comido en esta ronda.</p>
      <p class="hint">Vuelves a la caza en la siguiente ronda con tus 5 animales.</p>
    </section>
  );
}

function Elegir({ net, code, s, uid, carta }) {
  const [sel, setSel] = useState(carta);
  const [busy, setBusy] = useState(false);
  useEffect(() => { setSel(carta); }, [carta, s.hunt]);
  const mano = L.manoDe(s, uid);
  const elegido = s.listos?.[uid] && carta;
  const faltan = vivos(s).filter((u) => !s.listos?.[u]).length;
  return (
    <section class="card pad-elegir activa">
      <h2>{elegido ? 'Escondido' : 'Elige tu animal'}</h2>
      <div class="pad-cartas mano">
        {L.TODOS.map((k) => (
          <Animal key={k} k={k} sel={sel === k} off={!mano.includes(k)} onClick={mano.includes(k) ? () => setSel(k) : undefined} />
        ))}
      </div>
      {elegido && sel === carta ? (
        <p class="hint">Has escondido {L.elAnimal(carta)}. Puedes cambiarlo hasta que elija el último ({faltan === 1 ? 'falta 1' : `faltan ${faltan}`}).</p>
      ) : (
        <button class="btn btn-primary btn-big" data-act="elegir" disabled={!sel || busy}
          onClick={() => { setBusy(true); A.elegir(net, code, s, sel).finally(() => setBusy(false)); }}>
          {sel ? `${elegido ? 'Cambiar a' : 'Esconder'} ${L.elAnimal(sel)}` : 'Elige un animal'}
        </button>
      )}
      {s.hunt > 1 && <p class="hint">Los animales en gris ya los jugaste en esta ronda: se quedan en la mesa.</p>}
    </section>
  );
}

function MiEscondite({ s, uid, carta }) {
  if (!carta) return null;
  const revelado = s.jugada?.[uid] !== undefined;
  return (
    <section class="card pad-mio">
      <Animal k={carta} mini />
      <p>{revelado ? 'Tu animal ya está a la vista.' : <>Escondido: <b>{L.elAnimal(carta)}</b>. Solo lo ves tú.</>}</p>
    </section>
  );
}

// Lo que se ha cantado en esta cacería y la llamada en curso
export function Llamada({ s, room, uid, grande }) {
  const nom = (u) => (u === uid ? 'Tú' : nameOf(s, room.players, u));
  const a = ANIMALES[s.llama];
  const registro = registroDe(s);
  return (
    <section class={`card pad-llamada${grande ? ' grande' : ''}`}>
      {s.phase === 'cazar' ? (
        <p class="pad-titular" data-cazador={nameOf(s, room.players, s.cazador)}>
          {ANIMALES[s.llama].icono} {s.cazador === uid ? '¡Sales a cazar!' : <><b>{nom(s.cazador)}</b> sale a cazar…</>}
        </p>
      ) : a && (
        <p class="pad-titular" data-llama={s.llama} data-modo={s.modo}>
          {s.modo === 'presa'
            ? <>{nom(s.cazador)} caza {L.elAnimal(s.llama)} {a.icono}</>
            : <>Se canta {L.elAnimal(s.llama)} {a.icono}</>}
        </p>
      )}
      {registro.length > 0 && (
        <ol class="pad-registro">
          {registro.map((e, i) => <li key={i} class={e.t === 'p' && e.q ? 'caza' : ''}>{textoPaso(e, nom)}</li>)}
        </ol>
      )}
    </section>
  );
}

function Cazar({ net, code, s }) {
  const [busy, setBusy] = useState(false);
  useEffect(() => { navigator.vibrate?.(120); }, []);
  return (
    <section class="card pad-cazar activa">
      <h2>¿Qué animal cazas?</h2>
      <p class="hint">Eres el único {ANIMALES[s.llama].nombre.toLowerCase()}. Elige una presa con número más alto: todos los que la hayan jugado quedan comidos.</p>
      <div class="pad-cartas presas">
        {L.presasDe(s.llama).map((k) => (
          <Animal key={k} k={k} onClick={busy ? undefined : () => { setBusy(true); A.cazar(net, code, k).finally(() => setBusy(false)); }} />
        ))}
      </div>
    </section>
  );
}

// Resumen de la cacería anterior (se ve mientras se elige la siguiente)
function UltimaCaceria({ s, room, uid, grande }) {
  const u = s.ultima;
  const nom = (x) => (x === uid ? 'Tú' : nameOf(s, room.players, x));
  const comidos = u.comidos ? u.comidos.split(',') : [];
  return (
    <section class={`card pad-ultima${grande ? ' grande' : ''}`}>
      <span class="label">Cacería {u.hunt}</span>
      <div class="pad-cartas">
        {orderOf(s).filter((x) => u.jugada?.[x] !== undefined).map((x) => (
          <Animal key={x} k={u.jugada[x]} mini={!grande} comido={comidos.includes(x)} quien={nom(x)} />
        ))}
      </div>
      <p>{comidos.length ? <>Comidos: <b>{comidos.map(nom).join(', ')}</b></> : 'Nadie ha sido comido.'}</p>
    </section>
  );
}

// Reparto de comida de la ronda y fichas totales
export function Comida({ s, room, uid, grande }) {
  const r = s.result || {};
  const fichas = r.fichas || {};
  const w = L.winnersOf(s);
  return (
    <table class={`pad-comida${grande ? ' grande' : ''}`}>
      <thead><tr><th /><th>Jugados</th><th>Puntos</th><th>Ronda</th><th>🍖</th></tr></thead>
      <tbody>
        {L.clasificacion(s).map(({ uid: u, fichas: total }) => {
          const comido = s.comidos?.[u];
          return (
            <tr key={u} class={`${w.includes(u) ? 'gana' : ''}${comido ? ' comido' : ''}`} data-fila={nameOf(s, room.players, u)}>
              <td>{nameOf(s, room.players, u)}{u === uid && <em> tú</em>}</td>
              <td>{usadasDe(s, u).map((k) => ANIMALES[k].icono).join('')}{comido ? ' 💀' : ''}</td>
              <td>{r.puntos?.[u] ?? '–'}</td>
              <td data-ronda={fichas[u] || 0}>{fichas[u] ? `+${fichas[u]}` : '–'}</td>
              <td><b>{total}</b></td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

function TextoReparto({ s, room }) {
  const r = s.result || {};
  if (r.solo) return <p><b>{nameOf(s, room.players, r.solo)}</b> es el único superviviente: se lleva 2 fichas.</p>;
  return <p class="hint">Los supervivientes suman sus 3 animales: el que más, 2 fichas (empate: 2 cada uno); el resto, 1.</p>;
}

function FinRonda({ net, code, s, room, uid }) {
  const [busy, setBusy] = useState(false);
  return (
    <>
      <section class="card">
        <h1>Fin de la ronda {s.round}</h1>
        <TextoReparto s={s} room={room} />
        <Comida s={s} room={room} uid={uid} />
        {s.result?.empate && <p class="pad-aviso">⚡ Empate en cabeza con 5 o más: se sigue jugando hasta que gane uno.</p>}
      </section>
      <button class="btn btn-primary btn-big" data-act="siguiente" disabled={busy}
        onClick={() => { setBusy(true); A.siguienteRonda(net, code, room).finally(() => setBusy(false)); }}>
        Siguiente ronda
      </button>
      <p class="hint center">Cualquiera puede pulsar cuando estéis listos. Los comidos vuelven a la caza.</p>
    </>
  );
}

function FinPartida({ s, room, uid, onVolverALaSala }) {
  const w = L.winnersOf(s).map((u) => nameOf(s, room.players, u));
  return (
    <>
      <section class="card winner">
        <span class="label">Fin de la partida</span>
        <h1>¡Gana {w.join(' y ')}!</h1>
        <p class="hint">Ha sobrevivido al bosque con la tripa llena 🍖</p>
        <TextoReparto s={s} room={room} />
        <Comida s={s} room={room} uid={uid} />
      </section>
      <button class="btn btn-primary btn-big" onClick={onVolverALaSala}>Volver a la sala para otra partida</button>
    </>
  );
}

// ---------- Tablero para pantallas (tele, tablet en la mesa) ----------
// Solo información pública: lo revelado, quién está comido, los animales en la mesa y las fichas.
function MesaTele({ s, room }) {
  const nom = (u) => nameOf(s, room.players, u);
  const asientos = orderOf(s).map((u) => {
    const comido = s.comidos?.[u];
    const k = s.jugada?.[u];
    const escondido = !comido && k === undefined && (s.phase !== 'elegir' || s.listos?.[u]);
    const e = estado(s, u);
    return {
      id: u,
      nombre: nom(u),
      clase: [e.cls, room.players?.[u]?.online === false && 'off'].filter(Boolean).join(' '),
      datos: (
        <>
          <span class="pad-usadas">{usadasDe(s, u).map((x) => <span key={x}>{ANIMALES[x].icono}</span>)}</span>
          <span title="Fichas de comida">🍖 {s.score?.[u] || 0}</span>
        </>
      ),
      carta: (k !== undefined || escondido) && (
        <div class="pad-jugada"><Animal k={k} dorso={k === undefined} comido={comido} /></div>
      ),
    };
  });
  const centro = s.phase === 'elegir'
    ? (s.ultima ? <UltimaCaceria s={s} room={room} /> : <p class="pad-titular">Escondeos… 🌲</p>)
    : <Llamada s={s} room={room} />;
  return <MesaRedonda asientos={asientos} centro={centro} clase="pad-mesa-redonda" />;
}

export function Tablero({ room }) {
  const s = room.state || {};
  const w = L.winnersOf(s).map((u) => nameOf(s, room.players, u));
  return (
    <div class="board pad-board">
      <div class="board-top">
        <span class="board-round">Ronda {s.round}</span>
        {L.EN_RONDA.includes(s.phase) && <span class="pad-board-caza">Cacería {s.hunt} de 3</span>}
        <span class="hint">Gana el primero en llegar a 5 🍖</span>
      </div>
      {s.phase === 'gameEnd' && <h1 class="board-winner">¡Gana {w.join(' y ')}!</h1>}
      {L.EN_RONDA.includes(s.phase) && <MesaTele s={s} room={room} />}
      {(s.phase === 'roundEnd' || s.phase === 'gameEnd') && (
        <section class="card pad-board-fin">
          {s.phase === 'roundEnd' && <h1>Fin de la ronda {s.round}</h1>}
          <TextoReparto s={s} room={room} />
          <Comida s={s} room={room} grande />
          {s.result?.empate && <p class="pad-aviso">⚡ Empate en cabeza: se sigue jugando.</p>}
        </section>
      )}
    </div>
  );
}
