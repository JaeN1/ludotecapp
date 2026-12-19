// Pantallas de Perudo una vez lanzada la partida.
// El núcleo se encarga de la sala, los asientos y el lanzamiento; aquí solo vive el juego.
import { useEffect, useRef, useState } from 'preact/hooks';
import { BotonConfirmar, Lienzo } from '../../nucleo/ui.jsx';
import { gestiona } from '../../nucleo/permisos.js';
import * as L from './logica.js';
import * as A from './acciones.js';
import { Apuesta, COLORES, Cubilete, Dado } from './piezas.jsx';
import './perudo.css';

const { PACO, orderOf, dadosDe, ultima, nombreValor, texto } = L;
const colorDe = (s, u) => COLORES[s.asiento?.[u] ?? 0];
const unir = (xs) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} y ${xs.at(-1)}` : xs[0]);

// En la ronda Palífico, quién puede cambiar el valor
function quienCambia(s, nom) {
  const quienes = L.vivos(s).filter((u) => L.cambiaValor(s, u)).map(nom);
  return quienes.length ? `Solo ${unir(quienes)} ${quienes.length > 1 ? 'pueden' : 'puede'} cambiar el valor` : 'Nadie puede cambiar el valor';
}

export default function Perudo(props) {
  const { net, code, room, uid, secret, onVolverALaSala } = props;
  const s = room.state || {};
  const dados = A.misDados(secret, s);
  const parte = A.miParte(secret, s);
  useDeberes(net, code, s, parte);
  const nom = (u) => L.nameOf(s, room.players, u);
  const apostando = s.phase === 'tirar' || s.phase === 'apostar';
  return (
    <main class="screen pe">
      {apostando && (
        <>
          <Cabecera s={s} nom={nom} />
          <Mesa s={s} room={room} uid={uid} nom={nom} />
          <ApuestaActual s={s} uid={uid} nom={nom} />
          {dadosDe(s, uid) > 0
            ? <MisDados key={L.roundKey(s)} s={s} dados={dados} color={colorDe(s, uid)} />
            : <p class="pe-fuera">Te has quedado sin dados. Puedes seguir la partida desde aquí.</p>}
          {s.phase === 'apostar' && <Turno net={net} code={code} s={s} uid={uid} parte={parte} />}
        </>
      )}
      {(s.phase === 'destapar' || s.phase === 'resultado' || s.phase === 'gameEnd') && (
        <Resultado net={net} code={code} s={s} uid={uid} nom={nom} onVolverALaSala={onVolverALaSala} />
      )}
      {gestiona(net, room) && L.EN_RONDA.includes(s.phase) && (
        <div class="center">
          <BotonConfirmar class="link" label="Volver a tirar esta ronda"
            confirm="¿Volver a tirar? (nadie pierde dados)" onConfirm={() => A.repetir(net, code, L.roundKey(s))} />
        </div>
      )}
    </main>
  );
}

// Lo que hace cada móvil sin que nadie pulse nada
function useDeberes(net, code, s, parte) {
  const hecho = useRef({});
  const key = s.gameId && L.roundKey(s);
  const juego = orderOf(s).includes(net.uid);
  const unaVez = (id, fn) => {
    if (hecho.current[id]) return;
    hecho.current[id] = true;
    fn().catch((e) => { console.error('[perudo]', id, e); hecho.current[id] = false; });
  };
  // Al empezar la ronda, el primero que puede tira por todos
  useEffect(() => {
    if (juego && s.phase === 'tirar' && !s.dealer) unaVez(`tirar-${key}`, () => A.tirar(net, code));
  }, [juego, s.phase, s.dealer, key]);
  // Si el móvil que iba a tirar se ha quedado colgado, se empieza otra vez con cualquier otro
  useEffect(() => {
    if (!juego || s.phase !== 'tirar' || !s.dealer || s.dealer === net.uid) return undefined;
    const t = setTimeout(() => A.repetir(net, code, key).catch((e) => console.error('[perudo] relevo', e)), 8000);
    return () => clearTimeout(t);
  }, [juego, s.phase, s.dealer, key]);
  // Al destapar, cada móvil ofrece su parte: con la primera que llegue basta
  useEffect(() => {
    if (juego && s.phase === 'destapar' && parte && !s.partes?.[net.uid]) unaVez(`parte-${key}`, () => A.destapar(net, code, parte));
  }, [juego, s.phase, key, parte]);
}

// ---------- destape: grito, recuento y veredicto ----------

const GRITO = 1300; // «¡Dudo!» en grande antes de enseñar los dados
const ASOMAN = 500; // los dados, a la vista, antes de empezar a contar
const sinAnimar = () => !!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

// Cada pantalla lleva su propio recuento desde que ve el resultado:
// { grito } → { van: 0, 1, 2… } → { van: todos, fin }
function useRecuento(s) {
  const r = s.result;
  const id = r ? L.roundKey(s) : null;
  const hay = r?.hay || 0;
  const [paso, setPaso] = useState({ id: null, n: -1 });
  useEffect(() => {
    if (!id) return undefined;
    if (sinAnimar()) { setPaso({ id, n: hay + 1 }); return undefined; }
    const cada = Math.min(480, 4800 / Math.max(1, hay));
    const relojes = Array.from({ length: hay + 1 }, (_, n) => setTimeout(() => setPaso({ id, n }), GRITO + (n && ASOMAN + (n - 1) * cada)));
    relojes.push(setTimeout(() => setPaso({ id, n: hay + 1 }), GRITO + ASOMAN + hay * cada + 350));
    return () => relojes.forEach(clearTimeout);
  }, [id]);
  const n = paso.id === id ? paso.n : -1;
  return { grito: n < 0, van: Math.max(0, Math.min(n, hay)), fin: n > hay };
}

// Los dados de cada uno en el orden en que se cuentan. `k` = qué número hace ese dado (0 si no cuenta)
function destapados(s) {
  const r = s.result;
  let k = 0;
  return L.ordenDestape(s).map((uid) => {
    const ds = L.numeros(r.mesa[uid]);
    const si = ds.filter((v) => L.cuenta(s, r.bid.v, v)).sort((a, b) => (a === PACO) - (b === PACO));
    const no = ds.filter((v) => !L.cuenta(s, r.bid.v, v)).sort((a, b) => a - b);
    return { uid, dados: [...si.map((v) => ({ v, k: ++k })), ...no.map((v) => ({ v, k: 0 }))] };
  });
}

// Todos se ven igual hasta que les llega el recuento; al terminar se apagan los que no contaban
const DadosDestapados = ({ dados, c, color }) => dados.map((d, i) => (
  <Dado key={i} v={d.v} c={color} clase={`sale ${d.k && d.k <= c.van ? 'vale' : c.fin ? 'nada' : ''}`} style={{ '--i': i }} />
));

function Recuento({ r, c, nom }) {
  return (
    <div class="pe-cuenta">
      <span class="pe-col"><small>Apuesta de {nom(r.bid.uid)}</small><Apuesta n={r.bid.n} v={r.bid.v} clase="grande" /></span>
      <span class="pe-col pe-van"><small>{c.fin ? 'Hay' : 'Van'}</small><b data-van={c.van}>{c.van}</b></span>
    </div>
  );
}

function Grito({ s, nom }) {
  const calza = s.duda?.tipo === 'calza';
  const a = ultima(s);
  const [tarda, setTarda] = useState(false);
  useEffect(() => {
    navigator.vibrate?.(150);
    const t = setTimeout(() => setTarda(true), 5000);
    return () => clearTimeout(t);
  }, []);
  return (
    <section class="pe-grito" data-grito={s.duda?.tipo}>
      <h1>{calza ? '¡Calza!' : '¡Dudo!'}</h1>
      <p><b>{nom(s.duda?.uid)}</b> {calza ? 'dice que es exacto:' : 'no se cree'} «{texto(a.n, a.v)}» de <b>{nom(a.uid)}</b></p>
      {tarda && s.phase === 'destapar' && <p class="hint">Para destapar hace falta otro móvil de la mesa con esta pantalla abierta.</p>}
    </section>
  );
}

function Veredicto({ s, nom }) {
  const r = s.result;
  const abre = s.phase === 'resultado' && (r.palifico
    ? `¡Palífico! A ${nom(r.abre)} le queda un solo dado: abre una ronda sin comodines.`
    : `Abre ${nom(r.abre)}`);
  return (
    <div class={`pe-veredicto ${r.pierde ? 'mal' : 'bien'}`} data-pierde={r.pierde ? nom(r.pierde) : ''} data-hay={r.hay}>
      <p class="pe-frase">{L.textoVeredicto(r, nom)}</p>
      <p>{L.textoHay(r)} {!r.palifico && abre}</p>
      {r.palifico && <p class="pe-aviso-pal">{abre}</p>}
    </div>
  );
}

// ---------- móvil ----------

function Cabecera({ s, nom }) {
  if (!s.gameId) return null;
  return (
    <header class="pe-cab">
      <span><b>Ronda {s.round}</b>{!s.cfg?.ocultar && <> · {L.totalDados(s)} dados</>}</span>
      {s.palifico && <span class="pe-pal" data-palifico={nom(s.palifico)}>Palífico: ★ no es comodín</span>}
    </header>
  );
}

const Cuantos = ({ n }) => <span class="pe-cuantos" title={`${n} dados`}>{Array.from({ length: n }, (_, i) => <i key={i} />)}</span>;

// Los jugadores en el orden de la mesa: dados que les quedan y su última apuesta
function Mesa({ s, room, uid, nom }) {
  return (
    <ol class="pe-mesa" style={{ '--cols': orderOf(s).length % 2 || orderOf(s).length === 6 ? 3 : 2 }}>
      {orderOf(s).map((u) => {
        const n = dadosDe(s, u);
        const a = L.apuestaDe(s, u);
        const cls = [s.turn === u && 'turno', !n && 'sin', room.players?.[u]?.online === false && 'off'].filter(Boolean).join(' ');
        return (
          <li key={u} class={cls} style={{ '--d': colorDe(s, u) }} data-jugador={nom(u)} data-dados={s.cfg?.ocultar ? '?' : n}>
            <span class="pe-nombre">{u === uid ? <b>Tú</b> : nom(u)}</span>
            <span class="pe-linea">
              {!n ? <small>eliminado</small> : !s.cfg?.ocultar && <Cuantos n={n} />}
              {a && <Apuesta n={a.n} v={a.v} clase="mini" />}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

function ApuestaActual({ s, uid, nom }) {
  const a = ultima(s);
  const mia = s.turn === uid;
  if (s.phase === 'tirar') return <section class="card pe-actual"><p class="pe-toca">Agitando los cubiletes…</p></section>;
  return (
    <section class={`card pe-actual${mia ? ' activa' : ''}`}>
      {a && <Apuesta n={a.n} v={a.v} clase="grande" />}
      <div>
        {a && <p class="hint pe-de">{a.uid === uid ? 'Tu apuesta' : <>Apuesta de {nom(a.uid)}</>}</p>}
        <p class="pe-toca">{mia ? (a ? '¡Te toca!' : '¡Abres tú!') : <>{a ? 'Le toca a' : 'Abre'} <b>{nom(s.turn)}</b></>}</p>
        {mia && !a && !s.palifico && <p class="hint">No se puede abrir con Pacos (★)</p>}
        {s.palifico && <p class="hint">{quienCambia(s, (u) => (u === uid ? 'tú' : nom(u)))}</p>}
      </div>
    </section>
  );
}

// Mis dados, bajo el cubilete hasta que lo toco (cada ronda empieza tapado)
function MisDados({ s, dados, color }) {
  const [ver, setVer] = useState(null); // null: aún sin tocar (recién agitado)
  const a = ultima(s);
  if (!dados) return <div class="pe-mios"><Cubilete clase="agita sin-fin" /></div>;
  return (
    <button class={`pe-mios${ver ? ' abierto' : ''}`} data-act="cubilete" aria-pressed={!!ver} onClick={() => setVer(!ver)}>
      {ver
        ? <span class="pe-dados">{dados.map((v, i) => <Dado key={i} v={v} c={color} clase={a && L.cuenta(s, a.v, v) ? 'cuenta' : ''} />)}</span>
        : <Cubilete clase={ver === null ? 'agita' : ''} />}
      <small>{ver ? 'Toca para tapar' : `Toca para mirar ${dados.length === 1 ? 'tu dado' : `tus ${dados.length} dados`}`}</small>
    </button>
  );
}

function Turno({ net, code, s, uid, parte }) {
  const [busy, setBusy] = useState(false);
  const run = (p) => { setBusy(true); p.catch((e) => console.error('[perudo]', e)).finally(() => setBusy(false)); };
  const mio = s.turn === uid;
  const a = ultima(s);
  const cuantas = L.apuestasDe(s).length;
  useEffect(() => { if (mio) navigator.vibrate?.(80); }, [mio]);
  const calza = L.puedeCalzar(s, uid) && (
    <BotonConfirmar key={`c${cuantas}`} class="btn pe-calza" disabled={busy || !parte}
      label={`¡Calza! Hay justo ${texto(a.n, a.v)}`} confirm="¿Seguro que es exacto?" onConfirm={() => run(A.calzar(net, code, parte, cuantas))} />
  );
  if (!mio) return calza || null;
  return (
    <>
      <Selector key={cuantas} s={s} uid={uid} busy={busy} onApostar={(n, v) => run(A.apostar(net, code, n, v))}
        dudo={a && (
          <BotonConfirmar class="btn btn-bad btn-big pe-dudo" disabled={busy || !parte} label="¡Dudo!" confirm="¿Seguro?"
            onConfirm={() => run(A.dudar(net, code, parte, cuantas))} />
        )} />
      {calza}
    </>
  );
}

// Elegir la apuesta: primero el valor (cada uno dice desde cuántos dados vale) y luego cuántos
function Selector({ s, uid, busy, onApostar, dudo }) {
  const a = ultima(s);
  const ops = L.opciones(s, uid);
  const max = L.maximo(s);
  const desde = (v) => ops.find((o) => o.v === v)?.min ?? null;
  // De entrada, uno más de lo mismo
  const [v, setV] = useState(a && desde(a.v) ? a.v : null);
  const [n, setN] = useState(v && desde(v));
  const tira = useRef(null);
  useEffect(() => { tira.current?.querySelector('.sel')?.scrollIntoView({ inline: 'center', block: 'nearest' }); }, [v]);
  const elegir = (x) => {
    // Si ya había subido la cantidad, se mantiene; al pasar a Pacos o volver de ellos, no (es otra escala)
    const misma = v && n > desde(v) && (x === PACO) === (v === PACO);
    setV(x);
    setN(misma ? Math.max(n, desde(x)) : desde(x));
  };
  const puede = ops.some((o) => o.min);
  return (
    <section class="card pe-selector activa">
      {!puede ? <p class="pe-toca">Ya no se puede subir más: solo queda dudar.</p> : (
        <>
          <div class="pe-valores" role="group" aria-label="Valor">
            {ops.map((o) => (
              <button key={o.v} class={o.v === v ? 'sel' : ''} data-v={o.v} disabled={!o.min} aria-pressed={o.v === v}
                aria-label={`${nombreValor(o.v, 2)}${o.min ? `, desde ${o.min}` : ', ahora no se puede'}`} onClick={() => elegir(o.v)}>
                <Dado v={o.v} /><small>{o.min ? `${o.min}+` : '–'}</small>
              </button>
            ))}
          </div>
          {v && (
            <div class="pe-cantidades" key={v} ref={tira} role="group" aria-label="Cantidad">
              {Array.from({ length: max - desde(v) + 1 }, (_, i) => desde(v) + i).map((x) => (
                <button key={x} class={x === n ? 'sel' : ''} data-n={x} aria-pressed={x === n} onClick={() => setN(x)}>{x}</button>
              ))}
            </div>
          )}
        </>
      )}
      <div class="pe-botones">
        {puede && (
          <button class="btn btn-primary btn-big" data-act="apostar" disabled={busy || !v || !n} onClick={() => onApostar(n, v)}>
            {v ? `Apostar ${texto(n, v)}` : 'Elige un valor'}
          </button>
        )}
        {dudo}
      </div>
    </section>
  );
}

function Resultado({ net, code, s, uid, nom, onVolverALaSala }) {
  const c = useRecuento(s);
  const [busy, setBusy] = useState(false);
  const r = s.result;
  const fin = s.phase === 'gameEnd';
  const pierdo = c.fin && r?.pierde === uid;
  useEffect(() => { if (pierdo) navigator.vibrate?.([120, 80, 240]); }, [pierdo]);
  if (s.phase === 'destapar' || (r && c.grito)) return <Grito s={s} nom={nom} />;
  return (
    <>
      {fin && (c.fin || !r) && <Ganador s={s} uid={uid} nom={nom} />}
      {r && (
        <section class="card pe-destape">
          <Recuento r={r} c={c} nom={nom} />
          <ol class="pe-filas">
            {destapados(s).map(({ uid: u, dados }) => (
              <li key={u} class={c.fin && r.pierde === u ? 'pierde' : c.fin && r.gana && r.uid === u ? 'gana' : ''} data-fila={nom(u)}>
                <span class="pe-nombre">{u === uid ? <b>Tú</b> : nom(u)}</span>
                <span class="pe-dados"><DadosDestapados dados={dados} c={c} color={colorDe(s, u)} /></span>
                {c.fin && r.pierde === u && <b class="pe-cambio">−1</b>}
                {c.fin && r.gana && r.uid === u && <b class="pe-cambio">+1</b>}
              </li>
            ))}
          </ol>
          {c.fin && <Veredicto s={s} nom={nom} />}
        </section>
      )}
      {c.fin && !fin && (
        <>
          <button class="btn btn-primary btn-big" data-act="siguiente" disabled={busy}
            onClick={() => { setBusy(true); A.siguiente(net, code, s.round).catch((e) => console.error('[perudo]', e)).finally(() => setBusy(false)); }}>Siguiente ronda</button>
          <p class="hint center">Cualquiera puede pulsar cuando estéis listos.</p>
        </>
      )}
      {fin && (c.fin || !r) && <button class="btn btn-primary btn-big" data-act="volver" onClick={onVolverALaSala}>Volver a la sala para otra partida</button>}
    </>
  );
}

function Ganador({ s, uid, nom }) {
  const w = L.winnersOf(s)[0];
  return (
    <section class="card winner">
      <span class="label">Fin de la partida</span>
      <h1>{w === uid ? '¡Has ganado!' : `¡Gana ${nom(w)}!`}</h1>
      <ol class="pe-clasif">
        {L.clasificacion(s).map((x) => <li key={x.uid}>{nom(x.uid)}{x.uid === uid && <em> tú</em>}</li>)}
      </ol>
    </section>
  );
}

// ---------- Tablero para pantallas (tele, tablet en la mesa) ----------
// Solo información pública. Todo en un lienzo de 1920×1080 que se escala a la tele: nunca hay scroll.
// Los jugadores, a los dos lados de la mesa, en el sentido de las agujas del reloj; en medio, la apuesta.
export function Tablero({ room }) {
  const s = room.state || {};
  const c = useRecuento(s);
  const nom = (u) => L.nameOf(s, room.players, u);
  const o = orderOf(s);
  const mitad = Math.ceil(o.length / 2);
  const mesa = s.result && !c.grito ? Object.fromEntries(destapados(s).map((x) => [x.uid, x.dados])) : null;
  const puesto = (u) => <Puesto key={u} s={s} u={u} nom={nom} c={c} dados={mesa?.[u]} off={room.players?.[u]?.online === false} />;
  return (
    <Lienzo class="pe pe-tele">
      <header class="pe-tele-top">
        <span class="pe-tele-ronda">Ronda {s.round}</span>
        {s.palifico
          ? <span class="pe-pal">Palífico de {nom(s.palifico)}: ★ no es comodín</span>
          : <span>★ vale por cualquier número</span>}
        <span>{s.cfg?.ocultar ? '' : `${s.result ? Object.values(s.result.mesa).flatMap(L.numeros).length : L.totalDados(s)} dados en la mesa`}</span>
      </header>
      <div class="pe-lado">{o.slice(0, mitad).map(puesto)}</div>
      <div class="pe-tapete"><Centro s={s} c={c} nom={nom} /></div>
      <div class="pe-lado">{o.slice(mitad).reverse().map(puesto)}</div>
    </Lienzo>
  );
}

function Puesto({ s, u, nom, c, dados, off }) {
  const r = s.result;
  const a = L.apuestaDe(s, u);
  // Con el resultado ya calculado, hasta que se cuenta se siguen viendo los dados de antes
  const n = r ? L.numeros(r.mesa[u]).length : dadosDe(s, u);
  const pierde = c.fin && r?.pierde === u;
  const gana = c.fin && r?.gana && r.uid === u;
  const campeon = s.phase === 'gameEnd' && (c.fin || !r) && L.winnersOf(s).includes(u);
  const cls = [campeon && 'campeon', s.turn === u && 'turno', !n && 'sin', off && 'off', pierde && 'pierde', gana && 'gana', r && r.bid.uid === u && 'aposto'].filter(Boolean).join(' ');
  return (
    <section class={`pe-puesto ${cls}`} style={{ '--d': colorDe(s, u) }} data-puesto={nom(u)} data-dados={s.cfg?.ocultar ? '?' : n}>
      <h2>
        <span>{nom(u)}</span>
        {(pierde || gana) && <b class="pe-cambio">{pierde ? '−1' : '+1'}</b>}
        {a && <Apuesta n={a.n} v={a.v} clase="mini" />}
      </h2>
      <div class="pe-dados">
        {!n ? <p>Eliminado</p>
          : dados ? <DadosDestapados dados={dados} c={c} color={colorDe(s, u)} />
          : s.cfg?.ocultar ? <Cubilete clase={s.phase === 'tirar' ? 'agita sin-fin' : ''} />
          : Array.from({ length: n }, (_, i) => <Dado key={i} c={colorDe(s, u)} clase={s.phase === 'tirar' ? 'agita' : ''} style={{ '--i': i }} />)}
      </div>
    </section>
  );
}

function Centro({ s, c, nom }) {
  const a = ultima(s);
  const r = s.result;
  if (s.phase === 'gameEnd' && (c.fin || !r)) {
    return (
      <div class="pe-centro pe-tele-fin">
        <h1 class="board-winner">¡Gana {nom(L.winnersOf(s)[0])}!</h1>
        {r && <p>{L.textoHay(r)} {L.textoVeredicto(r, nom)}.</p>}
      </div>
    );
  }
  if (s.phase === 'destapar' || (r && c.grito)) return <Grito s={s} nom={nom} />;
  if (r) {
    return (
      <div class="pe-centro">
        <Recuento r={r} c={c} nom={nom} />
        {c.fin && <Veredicto s={s} nom={nom} />}
      </div>
    );
  }
  if (s.phase === 'tirar') return <div class="pe-centro"><Cubilete clase="agita sin-fin" /><p>Agitando los cubiletes…</p></div>;
  return (
    <div class="pe-centro">
      {a ? <Apuesta n={a.n} v={a.v} clase="grande" /> : <Cubilete />}
      <p>{a && <>Apuesta de <b>{nom(a.uid)}</b> · </>}<span class="pe-toca">{a ? 'le toca a' : 'Abre'} <b>{nom(s.turn)}</b></span></p>
      {s.palifico && <p class="pe-nota">{quienCambia(s, nom)}</p>}
    </div>
  );
}
