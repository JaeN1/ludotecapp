// Pantallas de The Mind una vez lanzada la partida.
// El núcleo se encarga de la sala, los asientos y el lanzamiento; aquí solo vive el juego.
import { MesaRedonda } from '../../nucleo/MesaRedonda.jsx';
import { useEffect, useRef, useState } from 'preact/hooks';
import { BotonConfirmar } from '../../nucleo/ui.jsx';
import * as L from './logica.js';
import * as A from './acciones.js';
import '@fontsource/rubik-distressed/latin-400.css';
import { gestiona } from '../../nucleo/permisos.js';

const { orderOf, nameOf, pilaDe, numeros, cima, quedan } = L;
const EN_JUEGO = ['concentrar', 'cuenta', 'play', 'estrella'];

export default function TheMind(props) {
  const { net, code, room, uid, secret, onVolverALaSala } = props;
  const s = room.state || {};
  const mano = A.miMano(secret, s);
  useDeberes(net, code, s, mano);
  const juega = orderOf(s).includes(uid);
  const admin = gestiona(net, room);
  return (
    <main class="screen tm">
      <Cabecera s={s} />
      {s.phase === 'deal' && <p class="hint center">Barajando y repartiendo…</p>}
      {EN_JUEGO.includes(s.phase) && (
        <>
          <Avisos s={s} room={room} uid={uid} />
          <Pila s={s} room={room} />
          <Jugadores s={s} room={room} uid={uid} />
          {juega ? <MiZona net={net} code={code} s={s} uid={uid} mano={mano} room={room} />
            : <p class="hint center">Estás mirando la partida.</p>}
        </>
      )}
      {s.phase === 'nivel' && <NivelSuperado net={net} code={code} s={s} room={room} />}
      {s.phase === 'gameEnd' && <FinPartida net={net} code={code} s={s} room={room} juega={juega} onVolverALaSala={onVolverALaSala} />}
      {admin && L.EN_NIVEL.includes(s.phase) && (
        <div class="center">
          <BotonConfirmar class="link" label="Repartir de nuevo este nivel"
            confirm="¿Repartir otra vez? (las vidas perdidas no vuelven)" onConfirm={() => A.repetirNivel(net, code, room)} />
        </div>
      )}
    </main>
  );
}

// Lo que hace cada móvil sin que nadie pulse nada:
//  - al empezar cada nivel, el primero que puede reparte;
//  - si en la pila hay una carta más alta que alguna mía, aviso del error (modo normal);
//  - si se ha jugado una estrella, descarto mi carta más baja.
function useDeberes(net, code, s, mano) {
  const done = useRef({});
  const once = (id, fn) => {
    if (done.current[id]) return;
    done.current[id] = true;
    fn().catch((e) => { console.error('[the-mind]', id, e); done.current[id] = false; });
  };
  const rk = s?.gameId ? L.roundKey(s) : '';
  useEffect(() => {
    if (!s?.gameId || s.phase !== 'deal' || s.dealer || !orderOf(s).includes(net.uid)) return;
    once(`deal-${rk}`, () => A.repartir(net, code));
  }, [s?.phase, s?.dealer, rk]);

  const top = cima(s);
  const resto = mano ? L.manoRestante(mano, s, net.uid) : [];
  const tengoMasBaja = !s?.ciego && top && resto.length && resto[0] < top.n;
  useEffect(() => {
    if (!tengoMasBaja || !EN_JUEGO.includes(s.phase)) return;
    navigator.vibrate?.([60, 40, 60]);
    once(`fallo-${rk}-${pilaDe(s.pila).length}-${resto.length}`, () => A.fallo(net, code, mano));
  }, [tengoMasBaja, s?.phase, s?.pila, rk]);

  // Cuenta atrás: el primer móvil que llega a 0 abre el juego
  const n = useCuenta(s);
  useEffect(() => {
    if (n !== 0 || !orderOf(s).includes(net.uid)) return;
    once(`cuenta-${rk}-${s.cuenta}`, () => A.finCuenta(net, code, s.cuenta));
  }, [n, s?.cuenta, rk]);

  const meToca = s?.phase === 'estrella' && (s.pend || '').split(',').includes(net.uid) && mano;
  useEffect(() => {
    if (!meToca) return;
    once(`estrella-${rk}-${s.estrellas}`, () => A.descartarEstrella(net, code, mano));
  }, [meToca, s?.estrellas, rk]);
}

// ---------- piezas ----------

// Carta al estilo del juego: negra, con un resplandor en el centro, el número grande y los índices
// en las esquinas (los de abajo, girados)
export function Carta({ n, grande, mini, boca, mala, fuera, quien, clase = '', ...rest }) {
  const cls = ['tm-carta', grande && 'grande', mini && 'mini', boca && 'bocabajo', mala && 'mala', fuera && 'fuera', clase].filter(Boolean).join(' ');
  const Tag = rest.onClick ? 'button' : 'div';
  return (
    <Tag class={cls} data-carta={boca ? undefined : n} {...rest}>
      {boca ? <span class="tm-dorso" /> : (
        <>
          <span class="tm-esq si">{n}</span><span class="tm-esq sd">{n}</span>
          <span class="tm-num">{n}</span>
          <span class="tm-esq ii">{n}</span><span class="tm-esq id">{n}</span>
        </>
      )}
      {quien && <span class="tm-quien">{quien}</span>}
    </Tag>
  );
}

// Número de la cuenta atrás (5…1), 0 al terminar, o null si no hay cuenta. Cada dispositivo la cuenta
// desde que ve empezar la cuenta (pueden ir unas décimas desfasados, pero se juega al llegar la fase).
export function useCuenta(s) {
  const [ahora, setAhora] = useState(Date.now());
  const inicio = useRef({});
  const activa = s?.phase === 'cuenta';
  // Cada cuenta se identifica por partida, nivel, reparto y número: así una cuenta de un nivel
  // anterior (con el mismo número) no cuenta como ya terminada
  const id = activa ? `${L.roundKey(s)}-${s.cuenta}` : null;
  if (id && !inicio.current[id]) inicio.current[id] = Date.now();
  useEffect(() => {
    if (!id) return;
    const t = setInterval(() => setAhora(Date.now()), 100);
    return () => clearInterval(t);
  }, [id]);
  if (!id) return null;
  return Math.max(0, L.SEGUNDOS_CUENTA - Math.floor((ahora - inicio.current[id]) / 1000));
}

// Los números de la cuenta atrás, a pantalla completa en la tele, con zoom
export function CuentaAtras({ s, pantalla }) {
  const n = useCuenta(s);
  if (n === null) return null;
  return (
    <div class={`tm-cuenta${pantalla ? ' pantalla' : ''}`} data-cuenta={n}>
      <span key={n} class="tm-cuenta-num">{n > 0 ? n : '¡YA!'}</span>
    </div>
  );
}

export function Marcador({ s, grande }) {
  const vidas = Math.max(0, s.lives || 0);
  return (
    <div class={`tm-marcador${grande ? ' grande' : ''}`}>
      <span class="tm-vidas" data-vidas={vidas} title="Vidas">{'♥'.repeat(vidas) || '—'}</span>
      <span class="tm-estrellas" data-estrellas={s.stars || 0} title="Estrellas ninja">{'✦'.repeat(s.stars || 0) || '—'}</span>
    </div>
  );
}

function Cabecera({ s }) {
  if (!s.gameId) return null;
  return (
    <div class="tm-cabecera">
      <span class="label" data-nivel={s.level}>{s.ciego && '🙈 Modo ciego · '}Nivel {s.level} de {s.niveles}</span>
      <Marcador s={s} />
    </div>
  );
}

// Error, «¡Alto!», estrella rechazada…
export function Avisos({ s, room, uid, grande }) {
  const nom = (u) => (u === uid ? 'tú' : nameOf(s, room.players, u));
  const f = s.fallo;
  return (
    <>
      {f && ['concentrar', 'cuenta', 'estrella'].includes(s.phase) && (
        <p class={`tm-aviso error${grande ? ' grande' : ''}`} data-fallo={f.n}>
          💥 <b>{nameOf(s, room.players, f.por)}</b> jugó el <b>{f.n}</b>, pero {Object.entries(f.quien || {}).map(([u, c], i, xs) => (
            <span key={u}>{i > 0 && (i === xs.length - 1 ? ' y ' : ', ')}<b>{nom(u)}</b> {u === uid ? 'tenías' : 'tenía'} {numeros(c).join(', ')}</span>
          ))}. Se descartan y perdéis 1 vida.
        </p>
      )}
      {s.alto && s.phase === 'concentrar' && <p class={`tm-aviso${grande ? ' grande' : ''}`}>✋ <b>{nameOf(s, room.players, s.alto)}</b> ha dicho «¡Alto!». Cuando estéis, otra cuenta atrás.</p>}
      {s.rechazo && !s.prop && <p class="tm-aviso">✦ {nameOf(s, room.players, s.rechazo)} no quiso usar la estrella.</p>}
      {s.phase === 'estrella' && <p class={`tm-aviso${grande ? ' grande' : ''}`}>✦ ¡Estrella ninja! Cada uno descarta su carta más baja…</p>}
    </>
  );
}

// La pila: la carta de arriba (o bocabajo en modo ciego) y las descartadas con estrellas
export function Pila({ s, room, grande }) {
  const pila = pilaDe(s.pila);
  const top = pila.at(-1);
  const est = L.cartasEstrella(s);
  const fase = s.phase === 'concentrar' ? 'Preparados' : s.phase === 'cuenta' ? 'Cuenta atrás' : s.phase === 'play' ? '¡A jugar!' : '';
  return (
    <section class={`card tm-pila${grande ? ' grande' : ''}`}>
      <div class="tm-pila-centro">
        {s.phase === 'cuenta' ? <CuentaAtras s={s} />
          : top ? <Carta n={top.n} grande boca={s.ciego} quien={nameOf(s, room.players, top.uid)} />
          : <div class="tm-carta grande vacia"><span class="tm-num">·</span></div>}
        <div class="tm-pila-info">
          <span class="label">{fase}</span>
          <span data-pila={pila.length}>{pila.length} {pila.length === 1 ? 'carta' : 'cartas'} en la pila</span>
          <span class="hint">Quedan {L.cartasEnJuego(s)} en las manos</span>
          {!s.ciego && pila.length > 1 && <span class="tm-anteriores">{pila.slice(-6, -1).map((c) => c.n).join(' · ')}</span>}
        </div>
      </div>
      {est.length > 0 && (
        <p class="tm-est">✦ Descartadas con estrella: {est.map((c) => <b key={c.n}>{c.n}</b>).reduce((a, b) => [a, ' · ', b])}</p>
      )}
    </section>
  );
}

// Jugadores: cuántas cartas tiene cada uno
export function Jugadores({ s, room, uid, grande }) {
  return (
    <ol class={`tm-jugadores${grande ? ' grande' : ''}`}>
      {orderOf(s).map((u) => {
        const q = quedan(s, u);
        const off = room.players?.[u]?.online === false;
        const voto = s.prop?.si?.[u];
        return (
          <li key={u} class={`${q ? '' : 'sin'}${off ? ' off' : ''}`} data-jugador={nameOf(s, room.players, u)}>
            <span class="tm-nombre">{nameOf(s, room.players, u)}{u === uid && <em> tú</em>}</span>
            <span class="tm-datos">
              {s.prop && q > 0 && <span title="Estrella">{voto ? '✦ sí' : '✦ ?'}</span>}
              <span class="tm-quedan" title="Cartas en la mano">🂠 {q}</span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}

// Mi mano (todas las cartas, de menor a mayor; solo se puede jugar la primera), la cuenta atrás,
// ¡Alto! y estrellas
function MiZona({ net, code, s, uid, mano, room }) {
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (s.phase === 'play') navigator.vibrate?.(120); }, [s.phase]);
  if (!mano) return <p class="hint center">Recibiendo tus cartas…</p>;
  const resto = L.manoRestante(mano, s, uid);
  const act = (p) => { setBusy(true); p.finally(() => setBusy(false)); };
  const prop = s.prop;
  const yoVote = prop?.si?.[uid];
  const juego = s.phase === 'play';
  // Hasta 4 cartas, en una fila; con más, en dos filas
  const cols = resto.length <= 4 ? Math.max(resto.length, 3) : Math.ceil(resto.length / 2);
  return (
    <section class={`card tm-mano${juego && resto.length ? ' activa' : ''}`}>
      {!resto.length ? <p class="tm-vacia">Ya no te quedan cartas. 🧘</p> : (
        <>
          <div class="tm-abanico" style={{ '--cols': cols }} data-mano={resto.join(',')}>
            {resto.map((n, i) => (i === 0 && juego
              ? <Carta key={n} n={n} clase="jugar" data-act="jugar" disabled={busy} onClick={() => act(A.jugar(net, code, mano))} />
              : <Carta key={n} n={n} clase={i === 0 ? 'siguiente' : 'espera'} />))}
          </div>
          <p class="hint center tm-ayuda-mano">{juego ? 'Toca tu carta más baja (la primera) para jugarla.' : 'Solo se juega la más baja, la primera.'}</p>
        </>
      )}
      {s.phase === 'concentrar' && !prop && (
        <button class="btn btn-primary btn-big" data-act="vamos" disabled={busy} onClick={() => act(A.empezarCuenta(net, code))}>
          ▶ ¡Vamos! (cuenta atrás)
        </button>
      )}
      <div class="tm-acciones">
        {['play', 'cuenta'].includes(s.phase) && (
          <button class="btn" data-act="alto" disabled={busy} onClick={() => act(A.alto(net, code))}>✋ ¡Alto!</button>
        )}
        {['concentrar', 'play'].includes(s.phase) && resto.length > 0 && !prop && (s.stars || 0) > 0 && (
          <button class="btn" data-act="estrella" disabled={busy} onClick={() => act(A.proponerEstrella(net, code))}>✦ Proponer estrella</button>
        )}
      </div>
      {prop && resto.length > 0 && (
        <div class="tm-voto" data-voto>
          <p><b>{nameOf(s, room.players, prop.por)}</b> propone usar una estrella ninja: cada uno descarta su carta más baja.</p>
          {yoVote ? <p class="hint">Esperando a los demás…</p> : (
            <div class="row">
              <button class="btn btn-primary" data-act="estrella-si" disabled={busy} onClick={() => act(A.votarEstrella(net, code, true))}>✦ Sí</button>
              <button class="btn" data-act="estrella-no" disabled={busy} onClick={() => act(A.votarEstrella(net, code, false))}>No</button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

// La pila al acabar el nivel (en modo ciego, al darle la vuelta): las cartas mal jugadas en rojo
// y las que se descartan por ese error, apagadas
export function PilaRevelada({ s, room, grande }) {
  const pila = pilaDe(s.pila);
  if (!pila.length) return null;
  const malas = new Set(numeros(s.resultado?.malas));
  const fuera = new Set(numeros(s.resultado?.fuera));
  return (
    <div class={`tm-revelada${grande ? ' grande' : ''}`}>
      {pila.map((c, i) => <Carta key={c.n} n={c.n} mini={!grande} mala={malas.has(i)} fuera={fuera.has(i)} quien={nameOf(s, room.players, c.uid)} />)}
    </div>
  );
}

function TextoResultado({ s }) {
  const r = s.resultado;
  return (
    <>
      {s.ciego && r && (
        <p class="tm-titular" data-errores={r.vidas}>
          {r.vidas ? `Al dar la vuelta a la pila: ${r.vidas} ${r.vidas === 1 ? 'error' : 'errores'}, −${r.vidas} ${r.vidas === 1 ? 'vida' : 'vidas'}.` : 'Al dar la vuelta a la pila: ¡todo en orden!'}
        </p>
      )}
      {s.premio && <p class="tm-premio" data-premio={s.premio}>Recompensa: {s.premio === 'vida' ? '♥ una vida' : '✦ una estrella ninja'}</p>}
    </>
  );
}

function NivelSuperado({ net, code, s, room }) {
  const [busy, setBusy] = useState(false);
  return (
    <>
      <section class="card tm-fin">
        <span class="label">{s.ciego && 'Modo ciego · '}Nivel {s.level}</span>
        <h1>¡Nivel superado!</h1>
        <TextoResultado s={s} />
        <PilaRevelada s={s} room={room} />
        <Marcador s={s} grande />
      </section>
      <button class="btn btn-primary btn-big" data-act="siguiente" disabled={busy}
        onClick={() => { setBusy(true); A.siguienteNivel(net, code, room).finally(() => setBusy(false)); }}>
        Siguiente nivel ({s.level + 1}: {s.level + 1} {s.level + 1 === 1 ? 'carta' : 'cartas'} cada uno)
      </button>
      <p class="hint center">Cualquiera puede pulsar cuando estéis listos.</p>
    </>
  );
}

function FinPartida({ net, code, s, room, juega, onVolverALaSala }) {
  const [busy, setBusy] = useState(false);
  return (
    <>
      <section class={`card tm-fin${s.ganado ? ' winner' : ''}`} data-fin={s.ganado ? 'ganada' : 'perdida'}>
        <span class="label">Fin de la partida</span>
        <TituloFin s={s} />
        <TextoResultado s={s} />
        <PilaRevelada s={s} room={room} />
        {s.ciego && <Marcador s={s} grande />}
      </section>
      {s.ganado && !s.ciego && juega && (
        <>
          <button class="btn btn-primary btn-big" data-act="ciego" disabled={busy}
            onClick={() => { setBusy(true); A.empezarCiego(net, code, room).finally(() => setBusy(false)); }}>
            🙈 Nuevo reto: seguir en modo ciego
          </button>
          <p class="hint center">Desde el nivel 1, con las vidas y estrellas que os quedan. Las cartas van bocabajo.</p>
        </>
      )}
      <button class="btn btn-big" onClick={onVolverALaSala}>Volver a la sala para otra partida</button>
    </>
  );
}

function TituloFin({ s, grande }) {
  const Tag = 'h1';
  if (s.ciego) {
    const n = s.ciegoSuperados || 0;
    return (
      <>
        <Tag class={grande ? 'board-winner' : ''}>{n >= s.niveles ? '¡Superados todos los niveles a ciegas!' : `Modo ciego: ${n} ${n === 1 ? 'nivel superado' : 'niveles superados'}`}</Tag>
        {n < s.niveles && <p class="hint">Se acabaron las vidas en el nivel {s.level}.</p>}
      </>
    );
  }
  return s.ganado
    ? <Tag class={grande ? 'board-winner' : ''}>¡Victoria! Sois una sola mente 🧠</Tag>
    : <><Tag class={grande ? 'board-winner' : ''}>Se acabaron las vidas…</Tag><p class="hint">Habéis llegado al nivel {s.level} de {s.niveles}.</p></>;
}

// ---------- Tablero para pantallas (tele, tablet en la mesa) ----------
// Solo información pública: la pila, vidas, estrellas, cuántas cartas tiene cada uno. Las manos nunca.
// Tele: mesa redonda con cada jugador en su sitio y, delante, la última carta que ha bajado a la pila.
// En medio, la pila con la carta de arriba.
function MesaTele({ s, room }) {
  const pila = pilaDe(s.pila);
  const top = pila.at(-1);
  const asientos = orderOf(s).map((u) => {
    const q = quedan(s, u);
    const mias = pila.filter((c) => c.uid === u);
    const ultima = mias.at(-1);
    return {
      id: u,
      nombre: nameOf(s, room.players, u),
      clase: [q === 0 && 'sin', room.players?.[u]?.online === false && 'off', top?.uid === u && 'gana'].filter(Boolean).join(' '),
      datos: (
        <>
          {s.prop && q > 0 && <span title="Estrella">{s.prop?.si?.[u] ? '✦ sí' : '✦ ?'}</span>}
          <span title="Cartas en la mano">🂠 {q}</span>
        </>
      ),
      carta: ultima && (
        <div class={`tm-jugada${top === ultima ? '' : ' anterior'}`}>
          <Carta n={ultima.n} boca={s.ciego} />
          {mias.length > 1 && <span class="tm-cuantas">{mias.length} jugadas</span>}
        </div>
      ),
    };
  });
  const est = L.cartasEstrella(s);
  const centro = (
    <>
      <span class="label tm-board-fase">{s.phase === 'concentrar' ? 'Preparados…' : s.phase === 'play' ? '¡A jugar!' : ''}</span>
      <span class="tm-cima" data-cima={top && !s.ciego ? top.n : undefined}>{!top ? '·' : s.ciego ? '?' : top.n}</span>
      {top && <span class="tm-cima-quien">la última, de <b>{nameOf(s, room.players, top.uid)}</b></span>}
      <span data-pila={pila.length}>{pila.length} {pila.length === 1 ? 'carta' : 'cartas'} en la pila · quedan {L.cartasEnJuego(s)} en las manos</span>
      {est.length > 0 && <span class="tm-est">✦ Descartadas con estrella: {est.map((c) => c.n).join(' · ')}</span>}
    </>
  );
  return <MesaRedonda asientos={asientos} centro={centro} clase="tm-mesa-redonda" />;
}

export function Tablero({ room }) {
  const s = room.state || {};
  const enNivel = EN_JUEGO.includes(s.phase);
  return (
    <div class="board tm-board">
      <CuentaAtras s={s} pantalla />
      <div class="board-top">
        <span class="board-round">{s.ciego && '🙈 '}Nivel {s.level} de {s.niveles}</span>
        <Marcador s={s} grande />
      </div>
      {s.phase === 'deal' && <p class="tm-board-fase">Barajando y repartiendo…</p>}
      {enNivel && (
        <>
          <Avisos s={s} room={room} grande />
          <MesaTele s={s} room={room} />
        </>
      )}
      {s.phase === 'nivel' && (
        <div class="tm-board-fin">
          <h1 class="board-winner">¡Nivel {s.level} superado!</h1>
          <TextoResultado s={s} />
          <PilaRevelada s={s} room={room} grande />
        </div>
      )}
      {s.phase === 'gameEnd' && (
        <div class="tm-board-fin">
          <TituloFin s={s} grande />
          <TextoResultado s={s} />
          <PilaRevelada s={s} room={room} grande />
        </div>
      )}
    </div>
  );
}
