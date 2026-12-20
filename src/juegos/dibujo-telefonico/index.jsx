// Pantallas de Dibujo telefónico una vez lanzada la partida.
// El núcleo se encarga de la sala, los asientos y el lanzamiento; aquí solo vive el juego.
import { useEffect, useState } from 'preact/hooks';
import { BotonConfirmar, Lienzo } from '../../nucleo/ui.jsx';
import { gestiona } from '../../nucleo/permisos.js';
import * as L from './logica.js';
import * as A from './acciones.js';
import { PALABRAS } from './palabras.js';
import { Dibujo, Pizarra } from './Pizarra.jsx';
import './dibujo.css';

const { orderOf, nameOf } = L;

// Todas las páginas de la partida (jugadas/{sala}/dt): undefined mientras carga
function useDt(net, code) {
  const [dt, setDt] = useState(undefined);
  useEffect(() => net.subscribe(A.rutaDt(code), (v) => setDt(v || {})), [code]);
  return dt;
}

export default function DibujoTelefonico(props) {
  const { net, code, room, uid, onVolverALaSala } = props;
  const s = room.state || {};
  const dt = useDt(net, code);
  const act = useAccion();
  const ctx = { net, code, room, s, uid, dt, manda: gestiona(net, room), ...act };
  return (
    <main class="screen dt">
      {s.phase === 'jugar' && <Jugar {...ctx} />}
      {s.phase === 'galeria' && <Galeria {...ctx} />}
      {s.phase === 'gameEnd' && <Fin {...ctx} onVolverALaSala={onVolverALaSala} />}
      {act.error && <p class="error" role="alert">{act.error}</p>}
    </main>
  );
}

// Evita las dobles pulsaciones y enseña los fallos de red
function useAccion() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const hacer = (fn) => {
    if (busy) return Promise.resolve();
    setBusy(true);
    return Promise.resolve().then(fn).then(() => setError(''))
      .catch((e) => { console.error('[dibujo]', e); setError('No se ha podido enviar. Comprueba la conexión y vuelve a intentarlo.'); })
      .finally(() => setBusy(false));
  };
  return { busy, hacer, error };
}

const QUE = { palabra: 'Elegid vuestra palabra', dibujo: 'A dibujar', texto: '¿Qué es este dibujo?' };

// ---------- jugar ----------
function Faltan({ s, room, uid }) {
  return (
    <ul class="dt-van">
      {L.activos(s).map((u) => (
        <li key={u} class={`${s.hechos?.[u] ? 'ok' : ''}${L.online(room.players, u) ? '' : ' off'}`} data-van={nameOf(s, room.players, u)}>
          {nameOf(s, room.players, u)}{u === uid && <em> tú</em>} {s.hechos?.[u] ? '✓' : '✏️'}
        </li>
      ))}
    </ul>
  );
}

function Jugar(ctx) {
  const { net, code, room, s, uid, dt, manda, hacer } = ctx;
  const p = L.indiceDe(s, uid);
  const juega = p >= 0 && !s.fuera?.[uid];
  const tipo = L.tipoDe(s.paso);
  const faltan = L.activos(s).filter((u) => !s.hechos?.[u]);
  const dormidos = faltan.length > 0 && faltan.every((u) => !L.online(room.players, u));
  return (
    <>
      <header class="dt-cab">
        <span class="label">{s.paso === 0 ? 'Para empezar' : `Página ${s.paso} de ${s.P}`}</span>
        <h1>{QUE[tipo]}</h1>
      </header>
      {!juega ? <p class="hint center">Estás mirando la partida.</p>
        : s.hechos?.[uid] ? <p class="center dt-espera">¡Entregado! Esperando a {faltan.map((u) => nameOf(s, room.players, u)).join(', ')}…</p>
        : dt === undefined ? <p class="hint center">Cargando cuadernos…</p>
        : <Pagina key={`${s.gameId}-${s.paso}`} {...ctx} libro={L.libroDe(s, p, s.paso)} />}
      <Faltan s={s} room={room} uid={uid} />
      {(manda || dormidos) && Object.keys(s.hechos || {}).length > 0 && (
        <div class="center">
          <BotonConfirmar class="link" label="Seguir sin esperar" confirm="¿Pasar los cuadernos? Lo que falta se queda en blanco"
            onConfirm={() => hacer(() => A.seguirSinEsperar(net, code, s))} />
        </div>
      )}
    </>
  );
}

// La página que me toca en el cuaderno `libro`
function Pagina(ctx) {
  const { s, libro, dt } = ctx;
  const tipo = L.tipoDe(s.paso);
  if (tipo === 'palabra') return <ElegirPalabra {...ctx} />;
  const ant = L.anteriorQueHay(dt, s, libro, s.paso);
  return tipo === 'dibujo' ? <Dibujar {...ctx} ant={ant} /> : <Adivinar {...ctx} ant={ant} />;
}

function Anterior({ ant, room, s }) {
  if (!ant) return <p class="hint center">Esta página llegó en blanco: ¡inventa!</p>;
  const de = ant.salto ? <p class="hint center">(La página de antes se quedó en blanco: te enseñamos la anterior)</p> : null;
  if (ant.tipo === 'dibujo') return <>{de}<Dibujo valor={ant.v} label="Dibujo que te ha llegado" /></>;
  return <>{de}<div class="dt-texto" data-te-llega>{ant.tipo === 'palabra' ? PALABRAS[Number(ant.v)] ?? ant.v : ant.v}</div></>;
}

function ElegirPalabra({ net, code, s, uid, busy, hacer }) {
  const [tanda, setTanda] = useState(0);
  const [sel, setSel] = useState(null);
  const ops = L.opciones(s, L.indiceDe(s, uid), PALABRAS.length, tanda);
  return (
    <section class="card dt-elegir">
      <p class="hint">Elige una en secreto. {orderOf(s).length % 2 === 0 ? 'Después la dibujarás tú.' : 'La dibujará el siguiente.'}</p>
      <div class="dt-opciones">
        {ops.map((i) => (
          <button key={i} type="button" class={`dt-opcion${sel === i ? ' on' : ''}`} data-opcion={PALABRAS[i]} onClick={() => setSel(i)}>{PALABRAS[i]}</button>
        ))}
      </div>
      <button type="button" class="link" data-act="otras" onClick={() => { setTanda(tanda + 1); setSel(null); }}>Otras tres</button>
      <button class="btn btn-primary btn-big" data-act="listo" disabled={busy || sel === null}
        onClick={() => hacer(() => A.entregar(net, code, s, 0, String(sel)))}>
        {sel === null ? 'Elige una' : `Elegir «${PALABRAS[sel]}»`}
      </button>
    </section>
  );
}

function Dibujar({ net, code, room, s, ant, busy, hacer }) {
  const [v, setV] = useState(() => A.leerBorrador(s));
  const cambiar = (x) => { setV(x); A.guardarBorrador(s, x); };
  const entregar = () => hacer(() => A.entregar(net, code, s, s.paso, v));
  return (
    <section class="card dt-paso">
      <div class="dt-consigna"><span class="label">Dibuja</span><Anterior ant={ant} room={room} s={s} /></div>
      <Pizarra valor={v} onChange={cambiar} />
      <p class="hint center">Sin letras ni números. Sin prisa.</p>
      {v ? <button class="btn btn-primary btn-big" data-act="listo" disabled={busy} onClick={entregar}>¡Listo!</button>
        : <BotonConfirmar class="btn btn-big" label="Entregar en blanco" confirm="¿Seguro? No has dibujado nada" onConfirm={entregar} />}
    </section>
  );
}

function Adivinar({ net, code, room, s, ant, busy, hacer }) {
  const [t, setT] = useState(() => A.leerBorrador(s));
  const ok = L.limpiarTexto(t);
  return (
    <form class="card dt-paso" onSubmit={(e) => { e.preventDefault(); if (ok) hacer(() => A.entregar(net, code, s, s.paso, ok)); }}>
      <Anterior ant={ant} room={room} s={s} />
      <label class="dt-respuesta">
        <span>¿Qué es?</span>
        <input name="respuesta" maxLength={L.MAX_TEXTO} autocomplete="off" placeholder="Escribe lo que ves" value={t}
          onInput={(e) => { setT(e.currentTarget.value); A.guardarBorrador(s, e.currentTarget.value); }} />
      </label>
      <button class="btn btn-primary btn-big" data-act="listo" disabled={busy || !ok}>¡Listo!</button>
    </form>
  );
}

// ---------- galería ----------
// Una página ya hecha, para la galería
function Hoja({ dt, s, room, b, j, actual, tele }) {
  const v = L.leerPagina(dt, s, b, j);
  const tipo = L.tipoDe(j);
  const quien = nameOf(s, room.players, L.autor(s, b, j));
  return (
    <figure class={`dt-hoja t-${tipo}${actual ? ' actual' : ''}${tele ? ' tele' : ''}`} data-hoja={j}>
      <div class="dt-hoja-cont">
        {v === null || v === '' ? <div class="dt-blanco">en blanco</div>
          : tipo === 'dibujo' ? <Dibujo valor={v} label={`Dibujo de ${quien}`} />
          : <div class="dt-texto">{tipo === 'palabra' ? PALABRAS[Number(v)] ?? v : v}</div>}
      </div>
      <figcaption>{j === 0 ? `Palabra de ${quien}` : `${tipo === 'dibujo' ? '✏️' : '💬'} ${quien}`}</figcaption>
    </figure>
  );
}

function Galeria({ net, code, room, s, dt, busy, hacer }) {
  const { l, p } = s.ver || { l: 0, p: 0 };
  const n = orderOf(s).length;
  if (dt === undefined) return <p class="hint center">Cargando cuadernos…</p>;
  const ultima = l === n - 1 && p === s.P;
  return (
    <>
      <header class="dt-cab">
        <span class="label">Cuaderno {l + 1} de {n}</span>
        <h1>El cuaderno de {nameOf(s, room.players, orderOf(s)[l])}</h1>
      </header>
      <Hoja dt={dt} s={s} room={room} b={l} j={p} actual />
      <p class="hint center">Página {p} de {s.P}</p>
      <div class="dt-nav">
        <button class="btn" data-act="anterior" disabled={busy || (l === 0 && p === 0)} onClick={() => hacer(() => A.paginaAnterior(net, code, s))}>◀ Anterior</button>
        <button class="btn btn-primary" data-act="siguiente" disabled={busy} onClick={() => hacer(() => A.siguientePagina(net, code, s))}>
          {ultima ? 'Terminar' : p === s.P ? 'Siguiente cuaderno ▶' : 'Siguiente ▶'}
        </button>
      </div>
      <details class="card">
        <summary>Este cuaderno hasta aquí</summary>
        <div class="dt-tira">{Array.from({ length: p + 1 }, (_, j) => <Hoja key={j} dt={dt} s={s} room={room} b={l} j={j} />)}</div>
      </details>
    </>
  );
}

function Fin({ net, code, room, s, dt, manda, busy, hacer, onVolverALaSala }) {
  return (
    <>
      <header class="dt-cab"><span class="label">Fin de la partida</span><h1>¿Qué ha pasado por el camino?</h1></header>
      <Resumen dt={dt} s={s} room={room} />
      <button class="btn btn-primary btn-big" data-act="otra" disabled={busy} onClick={() => hacer(() => A.otraPartida(net, code, s, room))}>Otra partida</button>
      <button class="btn" data-act="volver-galeria" disabled={busy} onClick={() => hacer(() => A.irA(net, code, s, 0))}>Ver la galería otra vez</button>
      {manda && <button class="btn" onClick={onVolverALaSala}>Volver a la sala</button>}
    </>
  );
}

// De la palabra a la última página de cada cuaderno
function Resumen({ dt, s, room, tele }) {
  const ult = (b) => {
    for (let j = s.P; j > 0; j--) { const v = L.leerPagina(dt, s, b, j); if (v && L.tipoDe(j) === 'texto') return v; }
    return '…';
  };
  return (
    <ul class={`dt-resumen${tele ? ' tele' : ''}`}>
      {orderOf(s).map((u, b) => (
        <li key={u}><small>{nameOf(s, room.players, u)}</small><b>{PALABRAS[Number(L.leerPagina(dt, s, b, 0))] ?? '…'}</b><span>→</span><b>{ult(b)}</b></li>
      ))}
    </ul>
  );
}

// ---------- Tablero para pantallas (tele) ----------
export function Tablero({ room, code, net }) {
  const s = room.state || {};
  const dt = useDt(net, code);
  const n = orderOf(s).length;
  const { l, p } = s.ver || { l: 0, p: 0 };
  return (
    <Lienzo class="dt-tele">
      <div class="dt-tele-cab">
        <div>
          <span class="label" data-fase={s.phase === 'jugar' ? `p${s.paso}` : s.phase}>{s.phase === 'jugar' ? (s.paso === 0 ? 'Para empezar' : `Página ${s.paso} de ${s.P}`) : s.phase === 'galeria' ? `Cuaderno ${l + 1} de ${n}` : 'Fin de la partida'}</span>
          <h1>{s.phase === 'jugar' ? QUE[L.tipoDe(s.paso)] : s.phase === 'galeria' ? `El cuaderno de ${nameOf(s, room.players, orderOf(s)[l])}` : '¿Qué ha pasado por el camino?'}</h1>
        </div>
        <div class="dt-tele-sala"><span class="label">Sala</span><b>{code}</b></div>
      </div>
      {s.phase === 'jugar' && <div class="dt-tele-centro"><Faltan s={s} room={room} /></div>}
      {s.phase === 'galeria' && dt && (
        <div class="dt-tele-tira" style={{ '--n': Math.min(s.P + 1, s.P + 1 > 8 ? 7 : 5) }}>
          {Array.from({ length: p + 1 }, (_, j) => <Hoja key={j} dt={dt} s={s} room={room} b={l} j={j} actual={j === p} tele />)}
        </div>
      )}
      {s.phase === 'gameEnd' && dt && <Resumen dt={dt} s={s} room={room} tele />}
    </Lienzo>
  );
}
