// Pantallas de Dune: La guerra de Arrakis (compañero de mesa).
// Móviles: la ronda paso a paso, dados, marcadores, Líderes, ayuda de batalla y chuleta. Tele: todo lo público.
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { BotonConfirmar, Lienzo } from '../../nucleo/ui.jsx';
import * as L from './logica.js';
import * as A from './acciones.js';
import {
  FACCIONES, SUBS, CARAS, ORDEN_CARAS, ACCIONES, PODER_DESIERTO, FILAS_ESPECIA, FILA_FONDO, IMPERIO, ORDEN_IMPERIO,
  MAX_SUPREMACIA, MAX_PRESCIENCIA, PRESCIENCIA, ORDEN_PRESCIENCIA, HITOS_SUPREMACIA, HITOS_PRESCIENCIA, ASENTAMIENTOS,
  ORDEN_ASENTAMIENTOS, ATOMICAS, LIDERES, ORDEN_LIDERES, NOMBRE_PASO, PASOS, DECIDE, MAX_PRESCIENCIA_RONDA, otra,
} from './datos.js';
import { comprobaciones, CHULETA, FAQ } from './textos.js';
import { TutorialMovil, TutorialTele } from './Tutorial.jsx';
import './dune.css';

export { PanelSala } from './Tutorial.jsx';

// Móviles sentados en un bando (y el de la mesa), con si están conectados
const movilesDe = (room, f) => Object.values(room.players || {}).filter((p) => p.team === f || p.team === L.MESA)
  .map((p) => `${p.name}${p.online === false ? ' (sin conexión)' : ''}`);

// Reloj que avanza cada segundo (solo si hace falta)
function useAhora(activo) {
  const [t, setT] = useState(Date.now());
  useEffect(() => {
    if (!activo) return undefined;
    setT(Date.now()); // al empezar (p. ej. un Cono) la hora tiene que ser la de ahora, no la de cuando se abrió la pantalla
    const i = setInterval(() => setT(Date.now()), 1000);
    return () => clearInterval(i);
  }, [activo]);
  return t;
}
const mmss = (ms) => { const x = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(x / 60)}:${String(x % 60).padStart(2, '0')}`; };

// En modo tutorial, el guion del reglamento; si no, la partida
export default function Dune(props) {
  return props.room.state?.phase === 'tutorial' ? <TutorialMovil {...props} /> : <Partida {...props} />;
}

function Partida(props) {
  const { net, code, room, uid, secret, onVolverALaSala } = props;
  const s = useMemo(() => L.norm(room.state || {}), [room.state]);
  // Bandos que lleva este móvil: uno, o los dos si es el móvil de la mesa
  const facs = L.bandosDe(room.players, uid);
  const mesa = facs.length === 2;
  const obj = facs.includes('A') ? A.miObjetivo(secret, s) : null;
  const [tab, setTab] = useState('ronda');
  const [error, setError] = useState('');
  const run = (fn, ...args) => A.hacer(net, code, fn, ...args).then((ok) => { setError(ok ? '' : 'No se ha podido: puede que ya no toque o que otro móvil se haya adelantado.'); return ok; });
  const ahora = useAhora(!!s.cono);
  useDeberes({ net, code, room, s, facs, obj, secret, ahora });
  const p = { ...props, s, facs, mesa, obj, run, ahora };

  return (
    <main class={`screen dn dn-fac-${facs.join('') || 'x'}`}>
      <Cabecera {...p} />
      {s.phase === 'gameEnd' && <Fin {...p} onVolverALaSala={onVolverALaSala} />}
      <nav class="dn-tabs" role="tablist">
        {[['ronda', 'Ronda'], ['marcadores', 'Marcadores'], ['lideres', 'Líderes'], ['batalla', 'Batalla'], ['reglas', 'Reglas']].map(([id, t]) => (
          <button key={id} role="tab" aria-selected={tab === id} class={tab === id ? 'on' : ''} data-tab={id} onClick={() => setTab(id)}>{t}</button>
        ))}
      </nav>
      {error && <p class="dn-error" onClick={() => setError('')}>{error}</p>}
      {tab === 'ronda' && s.phase === 'juego' && <Ronda {...p} />}
      {tab === 'ronda' && s.phase !== 'juego' && <Registro s={s} />}
      {tab === 'marcadores' && <Marcadores {...p} />}
      {tab === 'lideres' && <Lideres {...p} />}
      {tab === 'batalla' && <Batalla />}
      {tab === 'reglas' && <Reglas />}
      <Pie {...p} />
    </main>
  );
}

// Tareas automáticas del móvil: victoria Atreides, pasar el Objetivo a los móviles Atreides nuevos,
// borrarlo si este móvil deja de ser Atreides, revelarlo al acabar y terminar el Cono de silencio
function useDeberes({ net, code, room, s, facs, obj, secret, ahora }) {
  const hecho = useRef({});
  const una = (id, fn) => {
    if (hecho.current[id]) return;
    hecho.current[id] = true;
    Promise.resolve(fn()).catch((e) => { console.error('[dune]', id, e); hecho.current[id] = false; });
  };
  const atreides = facs.includes('A');
  const cumple = L.cumpleObjetivo(obj, s.pres);
  useEffect(() => {
    if (!atreides || !obj || s.phase !== 'juego' || !cumple) return;
    if (s.arrakeen) una(`arrakeen-${s.gameId}-${s.ronda}`, () => A.hacer(net, code, L.declararVictoria, 'A', 'Objetivo secreto cumplido al tomar Arrakeen'));
    else if (s.paso === 'final') una(`final-${s.gameId}-${s.ronda}-${s.hist.length}`, () => A.hacer(net, code, (x) => (L.norm(x).paso === 'final' ? L.declararVictoria(x, 'A', 'Objetivo secreto cumplido al final de la ronda') : undefined)));
  }, [atreides, !!obj, s.phase, cumple, s.arrakeen, s.paso, s.ronda]);
  useEffect(() => {
    if (atreides && obj && s.phase === 'gameEnd' && !s.objRevelado) una(`rev-${s.gameId}`, () => A.hacer(net, code, L.revelarObjetivo, obj));
  }, [atreides, !!obj, s.phase, !!s.objRevelado]);
  // Los móviles Atreides que aún no lo tienen (los que han entrado después) lo reciben de uno que lo tiene
  const pendientes = obj && s.phase === 'juego' ? L.movilesConObjetivo(room.players).filter((u) => !s.conocen[u]) : [];
  useEffect(() => {
    if (pendientes.length) una(`dar-${pendientes.join(',')}`, () => A.compartirObjetivo(net, code, room, obj, pendientes));
  }, [pendientes.join(',')]);
  useEffect(() => {
    if (!atreides && secret?.obj) una(`olvidar-${secret.key}`, () => A.olvidarObjetivo(net, code));
  }, [atreides, !!secret?.obj]);
  useEffect(() => {
    if (s.cono && ahora > s.cono.hasta + 1500) una(`cono-${s.cono.hasta}`, () => A.hacer(net, code, L.acabarCono));
  }, [s.cono?.hasta, ahora > (s.cono?.hasta || 0) + 1500]);
}

// ---------- piezas ----------

function ChipSub({ sub }) {
  if (!sub) return null;
  return <span class={`dn-chip dn-chip-${SUBS[sub].fac}`}>{SUBS[sub].icono} {SUBS[sub].nombre}</span>;
}

function ChipFac({ f }) {
  return <span class={`dn-chip dn-chip-${f}`}>{f === 'A' ? '🦅' : '🐂'} {FACCIONES[f].nombre}</span>;
}

function Dado({ d, f, grande, onClick, activo }) {
  const C = CARAS[d.c];
  return (
    <button class={`dn-dado dn-dado-${f}${d.u ? ' usado' : ''}${d.bg ? ' bg' : ''}${grande ? ' grande' : ''}${activo ? ' activo' : ''}`}
      data-dado={d.k} data-cara={d.c} disabled={!onClick} onClick={onClick} title={C.nombre}>
      <span class="dn-dado-ico">{d.bg ? '✶' : C.icono}</span>
      <span class="dn-dado-txt">{C.nombre}</span>
      {d.cambio && !d.u && <small>era {CARAS[d.cambio].nombre}</small>}
      {d.u && <small>{d.m === 'carta' ? 'carta' : d.m === 'presciencia' ? 'presciencia' : 'usado'}</small>}
    </button>
  );
}

function Cabecera({ s, facs, mesa, ahora }) {
  const vetos = ORDEN_IMPERIO.filter((m) => s.vetos[m]);
  return (
    <header class="dn-cab">
      <div class="dn-cab-fila">
        <h1>{s.paso === 'prep' ? 'Preparación' : `Ronda ${s.ronda}`}</h1>
        {s.paso !== 'prep' && s.phase === 'juego' && <span class="dn-paso">{NOMBRE_PASO[s.paso]}</span>}
      </div>
      <div class="dn-cab-fila">
        {mesa ? <span class="dn-chip">🎲 Móvil de la mesa</span> : facs.map((x) => <ChipFac key={x} f={x} />)}
        {s.paso === 'acciones' && s.phase === 'juego' && (
          <span class={`dn-turno dn-turno-${s.turno}${facs.includes(s.turno) ? ' tuyo' : ''}`} data-turno={s.turno}>
            Turno: {FACCIONES[s.turno].nombre}{facs.includes(s.turno) && !mesa ? ' (vosotros)' : ''}
          </span>
        )}
      </div>
      {s.cono && ahora < s.cono.hasta && (
        <p class={`dn-cono dn-cono-${s.cono.f}`}>🤫 Cono de silencio {FACCIONES[s.cono.f].nombre}: {mmss(s.cono.hasta - ahora)}</p>
      )}
      {vetos.length > 0 && (
        <div class="dn-vetos">{vetos.map((m) => <span key={m} class="dn-veto" title={IMPERIO[m].veto}>⛔ Veto {IMPERIO[m].nombre}</span>)}</div>
      )}
    </header>
  );
}

function Pie({ s, run, facs, ahora }) {
  const ultimo = s.log[s.log.length - 1];
  const conoActivo = s.cono && ahora < s.cono.hasta;
  return (
    <footer class="dn-pie">
      {ultimo && <p class="hint dn-ultimo">{ultimo}</p>}
      <div class="dn-pie-botones">
        <BotonConfirmar class="btn btn-small" label="↶ Deshacer" confirm="¿Deshacer lo último?" disabled={!s.hist.length}
          onConfirm={() => run(L.deshacer)} />
        {s.phase === 'juego' && facs.map((f) => (
          <BotonConfirmar key={f} class="btn btn-small" label={`🤫 Cono${facs.length > 1 ? ` ${FACCIONES[f].nombre}` : ' de silencio'} (${s.conos[f]})`} confirm="¿Gastar un Cono (3 min)?"
            disabled={!s.conos[f] || conoActivo} onConfirm={() => run(L.usarCono, f, Date.now())} />
        ))}
      </div>
    </footer>
  );
}

function Comprobaciones({ s, run, paso }) {
  const items = comprobaciones(paso, s);
  if (!items.length) return null;
  return (
    <ul class="dn-check">
      {items.map((it) => (
        <li key={it.clave}>
          <label class={s.hechos[it.clave] ? 'hecho' : ''}>
            <input type="checkbox" checked={!!s.hechos[it.clave]} onChange={() => run(L.marcar, it.clave)} />
            <span>{it.texto}{it.quien && <em class="dn-quien"> · {SUBS[it.quien].corto}</em>}</span>
          </label>
        </li>
      ))}
    </ul>
  );
}

function Registro({ s }) {
  return (
    <section class="card dn-log">
      <h3>Registro</h3>
      <ol>{[...s.log].reverse().map((t, i) => <li key={i}>{t}</li>)}</ol>
    </section>
  );
}

// ---------- la ronda, paso a paso ----------

function Ronda(p) {
  const { s, run } = p;
  const decide = DECIDE[s.paso];
  return (
    <>
      <section class="card dn-ronda">
        <h2>{NOMBRE_PASO[s.paso]}</h2>
        {decide && <p class="hint">Decide: <ChipSub sub={decide} /></p>}
        {s.paso === 'vehiculos' && <Vehiculos s={s} />}
        <Comprobaciones s={s} run={run} paso={s.paso} />
        {s.paso === 'prep' && <Preparacion {...p} />}
        {s.paso === 'dados' && <Tiradas {...p} />}
        {s.paso === 'acciones' && <Acciones {...p} />}
        {s.paso === 'cosecha' && <Cosecha {...p} />}
        {s.paso === 'final' && <Final {...p} />}
        <Avanzar {...p} />
      </section>
      {s.paso === 'peligros' && <RefPeligros />}
      <Registro s={s} />
    </>
  );
}

function Avanzar({ s, run }) {
  if (s.paso === 'prep' || s.paso === 'final') {
    return <button class="btn btn-primary btn-big" data-act="ronda" onClick={() => run(L.empezarRonda)}>Empezar la ronda {s.ronda + 1}</button>;
  }
  if (s.paso === 'acciones' || s.paso === 'cosecha') return null;
  const listo = s.paso !== 'dados' || (L.dadosPuestos(s, 'A') && L.dadosPuestos(s, 'H'));
  const siguiente = PASOS[PASOS.indexOf(s.paso) + 1];
  return (
    <button class="btn btn-primary btn-big" data-act="siguiente" disabled={!listo} onClick={() => run(L.siguientePaso)}>
      {listo ? `Siguiente: ${NOMBRE_PASO[siguiente]}` : 'Faltan dados por apuntar'}
    </button>
  );
}

function Preparacion(p) {
  const { s, facs } = p;
  if (!facs.includes('A')) return <p class="hint">{s.objetivo ? '✓ Los Atreides ya han apuntado su Objetivo secreto.' : 'Los Atreides están apuntando su Objetivo secreto…'}</p>;
  return <MiObjetivo {...p} />;
}

// El objetivo en un móvil Atreides: verlo, apuntarlo o recuperarlo
function MiObjetivo({ s, facs, mesa, obj, room, net, code, secret }) {
  if (!facs.includes('A') || secret === undefined) return null;
  if (obj) return <Objetivo obj={obj} pres={s.pres} oculto={mesa} />;
  if (!s.objetivo) return <FormObjetivo net={net} code={code} room={room} mesa={mesa} />;
  // Ya se apuntó, pero este móvil no lo tiene (ha entrado después o es otro móvil)
  const otro = Object.keys(s.conocen).some((u) => u !== net.uid && room.players?.[u] && room.players[u].online !== false);
  return (
    <div class="dn-objetivo">
      <h3>🔒 Objetivo secreto</h3>
      <p class="hint">{otro ? 'Otro móvil Atreides os lo está pasando…' : 'Ningún móvil Atreides conectado lo tiene. Volved a apuntarlo con la carta:'}</p>
      {otro ? <details><summary class="hint">Apuntarlo otra vez con la carta</summary><FormObjetivo net={net} code={code} room={room} mesa={mesa} /></details>
        : <FormObjetivo net={net} code={code} room={room} mesa={mesa} />}
    </div>
  );
}

function FormObjetivo({ net, code, room, mesa }) {
  const [o, setO] = useState({ k: 0, s: 0, j: 0 });
  const [busy, setBusy] = useState(false);
  return (
    <div class="dn-objetivo-form">
      <h3>🔒 Objetivo secreto</h3>
      <p class="hint">Apuntad los 3 números de vuestra carta. Solo los guardan los móviles Atreides{mesa ? ' (en el móvil de la mesa: que no miren los Harkonnen; luego queda oculto)' : ''}; la app comprobará la victoria.</p>
      {ORDEN_PRESCIENCIA.map((m) => (
        <Stepper key={m} etiqueta={PRESCIENCIA[m].nombre} valor={o[m]} min={0} max={MAX_PRESCIENCIA} color={PRESCIENCIA[m].color}
          onChange={(v) => setO({ ...o, [m]: v })} nombre={`obj-${m}`} />
      ))}
      <button class="btn btn-primary" data-act="objetivo" disabled={busy || !ORDEN_PRESCIENCIA.some((m) => o[m])}
        onClick={() => { setBusy(true); A.apuntarObjetivo(net, code, room, o).finally(() => setBusy(false)); }}>Guardar el objetivo</button>
    </div>
  );
}

function Objetivo({ obj, pres, oculto }) {
  const [ver, setVer] = useState(!oculto);
  const cumple = L.cumpleObjetivo(obj, pres);
  if (!ver) {
    return (
      <div class="dn-objetivo" data-objetivo>
        <h3>🔒 Objetivo secreto guardado</h3>
        <p class="hint">La app comprueba la victoria sola. Para verlo, que no miren los Harkonnen.</p>
        <BotonConfirmar class="btn btn-small" label="👁 Ver el objetivo" confirm="¿No miran los Harkonnen?" onConfirm={() => setVer(true)} />
      </div>
    );
  }
  return (
    <div class={`dn-objetivo${cumple ? ' cumple' : ''}`} data-objetivo>
      <h3>🔒 Vuestro objetivo {cumple && '— ¡cumplido!'}</h3>
      <div class="dn-objetivo-marcas">
        {ORDEN_PRESCIENCIA.map((m) => (
          <span key={m} style={{ '--c': PRESCIENCIA[m].color }} class={pres[m] >= obj[m] ? 'ok' : ''}>
            {PRESCIENCIA[m].corto} <b>{pres[m]}/{obj[m]}</b>
          </span>
        ))}
      </div>
      {!cumple && <p class="hint">Se comprueba al final de cada ronda y al tomar Arrakeen.</p>}
      {oculto && <button class="btn btn-small" onClick={() => setVer(false)}>Ocultar</button>}
    </div>
  );
}

function Vehiculos({ s }) {
  const fila = L.filaActiva(s);
  const e = FILAS_ESPECIA[fila];
  return (
    <div class="dn-info">
      <p>Fila activa de La especia debe manar: <b>{fila}</b> (marcador más bajo).</p>
      <ul class="dn-numeros">
        <li><b>{e.dados}</b> dado{e.dados === 1 ? '' : 's'} Harkonnen apartado{e.dados === 1 ? '' : 's'} → tiran <b>{L.dadosHarkonnen(s)}</b></li>
        <li><b>{e.cosechadoras}</b> Cosechadoras</li>
        <li><b>{e.ornitopteros}</b> Ornitópteros</li>
        <li><b>{e.alas}</b> Alas de acarreo</li>
      </ul>
    </div>
  );
}

// ---------- dados ----------

function Tiradas(p) {
  const { s, facs } = p;
  return (
    <div class="dn-tiradas">
      {['A', 'H'].map((x) => (
        <div key={x} class={`dn-tirada dn-tirada-${x}`}>
          <h3>{FACCIONES[x].nombre} · {L.dadosDe(s, x)} dados</h3>
          {L.dadosPuestos(s, x)
            ? <Reparto {...p} fac={x} />
            : facs.includes(x) ? <FormTirada s={s} f={x} run={p.run} /> : <p class="hint">Esperando a que apunten su tirada…</p>}
        </div>
      ))}
    </div>
  );
}

function FormTirada({ s, f, run }) {
  const [n, setN] = useState({});
  const total = ORDEN_CARAS.reduce((a, c) => a + (n[c] || 0), 0);
  const max = L.dadosDe(s, f);
  return (
    <div class="dn-form-tirada">
      <p class="hint">Tirad los dados y tocad cada resultado:</p>
      <div class="dn-caras">
        {ORDEN_CARAS.map((c) => (
          <div key={c} class="dn-cara">
            <button class={`dn-dado dn-dado-${f}`} data-sumar={c} disabled={total >= max} onClick={() => setN({ ...n, [c]: (n[c] || 0) + 1 })}>
              <span class="dn-dado-ico">{CARAS[c].icono}</span><span class="dn-dado-txt">{CARAS[c].nombre}</span>
            </button>
            <div class="dn-cara-n">
              <b>{n[c] || 0}</b>
              <button class="link" data-restar={c} disabled={!n[c]} onClick={() => setN({ ...n, [c]: n[c] - 1 })}>−</button>
            </div>
          </div>
        ))}
      </div>
      <button class="btn btn-primary" data-act="tirada" disabled={total !== max} onClick={() => run(L.ponerTirada, f, n)}>
        {total === max ? 'Repartir los dados' : `Llevas ${total} de ${max}`}
      </button>
    </div>
  );
}

function Reparto({ s, facs, fac, run }) {
  const [corrigiendo, setCorrigiendo] = useState(null);
  const dados = L.listaDados(s, fac);
  const misma = facs.includes(fac);
  const subsFac = FACCIONES[fac].subs.filter((x) => s.comp[fac] || x === FACCIONES[fac].subs[0]);
  return (
    <div class="dn-reparto">
      {subsFac.map((sub) => (
        <div key={sub} class="dn-tablero">
          <ChipSub sub={s.comp[fac] ? sub : null} />
          {!s.comp[fac] && <span class="dn-chip">Tablero de {FACCIONES[fac].nombre}</span>}
          <div class="dn-dados">
            {dados.filter((d) => !s.comp[fac] || d.p === sub).map((d) => (
              <Dado key={d.k} d={d} f={fac} activo={corrigiendo === d.k} onClick={misma ? () => setCorrigiendo(corrigiendo === d.k ? null : d.k) : null} />
            ))}
          </div>
        </div>
      ))}
      {misma && corrigiendo && <CorregirDado s={s} fac={fac} k={corrigiendo} run={run} cerrar={() => setCorrigiendo(null)} />}
      {misma && <BotonBG s={s} fac={fac} run={run} />}
      {misma && (
        <BotonConfirmar class="link" label="Volver a apuntar la tirada" confirm="¿Borrar y apuntar otra vez?" onConfirm={() => run(L.borrarTirada, fac)} />
      )}
    </div>
  );
}

function CorregirDado({ s, fac, k, run, cerrar }) {
  const d = s.dados[fac][k];
  if (!d) return null;
  return (
    <div class="dn-corregir">
      <p class="hint">Corregir este dado:</p>
      <div class="dn-botonera">
        {(s.comp[fac] ? FACCIONES[fac].subs : [FACCIONES[fac].subs[0]]).flatMap((sub) => L.carasDe(s, sub).map((c) => (
          <button key={sub + c} class={`btn btn-small${d.c === c && d.p === sub ? ' btn-primary' : ''}`}
            onClick={() => run(L.corregirDado, fac, k, { c, p: sub }).then(cerrar)}>
            {CARAS[c].icono} {CARAS[c].nombre}{s.comp[fac] ? ` · ${SUBS[sub].corto}` : ''}
          </button>
        )))}
      </div>
    </div>
  );
}

function BotonBG({ s, fac: f, run }) {
  const subs = s.comp[f] ? FACCIONES[f].subs : [FACCIONES[f].subs[0]];
  const [sub, setSub] = useState(null);
  if (!f || s.bg[f] < 1 || s.bgUsado[f]) return null;
  if (s.paso === 'acciones' && s.turno !== f) return null;
  if (!sub) {
    return (
      <div class="dn-botonera">
        {subs.map((x) => (
          <button key={x} class="btn btn-small" data-act="bg" onClick={() => setSub(x)}>✶ Token Bene Gesserit ({s.bg[f]}) · {s.comp[f] ? SUBS[x].corto : FACCIONES[f].nombre}</button>
        ))}
      </div>
    );
  }
  return (
    <div class="dn-corregir">
      <p class="hint">El token va al resultado de tu tablero con menos dados:</p>
      <div class="dn-botonera">
        {L.carasBG(s, sub).map((c) => (
          <button key={c} class="btn btn-small btn-primary" data-bg={c} onClick={() => run(L.usarBG, sub, c).then(() => setSub(null))}>{CARAS[c].icono} {CARAS[c].nombre}</button>
        ))}
        <button class="btn btn-small btn-ghost" onClick={() => setSub(null)}>Cancelar</button>
      </div>
    </div>
  );
}

// ---------- acciones ----------

function Acciones(p) {
  const { s, facs, run } = p;
  const [elegido, setElegido] = useState(null);
  // El bando que se ve: el del turno si este móvil lo lleva (el de la mesa sigue al turno)
  const fa = facs.includes(s.turno) ? s.turno : facs[0];
  const miTurno = !!fa && s.turno === fa;
  const dados = fa ? L.listaDados(s, fa) : [];
  const libres = (x) => L.sinUsar(s, x);
  useEffect(() => { setElegido(null); }, [s.turno, s.hist.length]);
  return (
    <div class="dn-acciones">
      <div class="dn-cuenta">
        {['A', 'H'].map((x) => (
          <span key={x} class={`dn-cuenta-${x}${s.turno === x ? ' turno' : ''}`}>{FACCIONES[x].nombre}: <b>{libres(x)}</b> dado{libres(x) === 1 ? '' : 's'} sin usar</span>
        ))}
      </div>
      {!fa ? null : (
        <>
          <p class={`dn-aviso${miTurno ? ' tuyo' : ''}`}>
            {miTurno ? `¡${facs.length > 1 ? `Turno ${FACCIONES[fa].nombre}` : 'Os toca'}! Tocad el dado que gastáis.` : `Turno de los ${FACCIONES[s.turno].nombre}.`}
          </p>
          {(s.comp[fa] ? FACCIONES[fa].subs : [FACCIONES[fa].subs[0]]).map((sub) => (
            <div key={sub} class="dn-tablero mio">
              {s.comp[fa] ? <ChipSub sub={sub} /> : <span class="dn-chip">Tablero {FACCIONES[fa].nombre}</span>}
              <div class="dn-dados">
                {dados.filter((d) => !s.comp[fa] || d.p === sub).map((d) => (
                  <Dado key={d.k} d={d} f={fa} grande activo={elegido === d.k}
                    onClick={miTurno && !d.u ? () => setElegido(elegido === d.k ? null : d.k) : null} />
                ))}
              </div>
            </div>
          ))}
          {elegido && s.dados[fa][elegido] && <UsarDado s={s} f={fa} k={elegido} run={run} cerrar={() => setElegido(null)} />}
          <BotonBG s={s} fac={fa} run={run} />
          {fa === 'A' && miTurno && (
            <div class="dn-poder">
              <button class="btn" data-act="poder" disabled={!L.puedePoderDesierto(s)} onClick={() => run(L.poderDesierto)}>
                🪱 Poder del desierto {L.puedePoderDesierto(s) ? '(sin gastar dado)' : '(solo con menos dados sin usar)'}
              </button>
              <p class="hint">{PODER_DESIERTO}</p>
              {libres('A') === 0 && <button class="btn btn-ghost" data-act="pasar" onClick={() => run(L.pasar)}>Pasar</button>}
            </div>
          )}
        </>
      )}
      <details class="dn-correccion">
        <summary>Correcciones</summary>
        <BotonConfirmar class="btn btn-small" label="Terminar ya las acciones" confirm="¿Seguro? Se pasa a Peligros del desierto" onConfirm={() => run(L.terminarAcciones)} />
      </details>
    </div>
  );
}

function UsarDado({ s, f, k, run, cerrar }) {
  const d = s.dados[f][k];
  const lideres = ORDEN_LIDERES.filter((id) => {
    const def = LIDERES[id]; const Ld = s.lideres[id];
    if (SUBS[def.sub].fac !== f || Ld.e !== 'activo' || Ld.g || def.sinTanque || id === 'gurney') return false;
    return !s.comp[f] || d.c === 'cas' || def.sub === d.p;
  });
  const hacer = (opc) => run(L.gastar, f, k, opc).then(cerrar);
  return (
    <div class="dn-usar" data-usar={k}>
      <h3>{CARAS[d.c].icono} {CARAS[d.c].nombre}</h3>
      <p class="hint">{ACCIONES[f][d.c]}</p>
      <div class="dn-botonera vertical">
        <button class="btn btn-primary" data-gastar="accion" onClick={() => hacer({})}>Hacer la acción</button>
        {lideres.map((id) => (
          <button key={id} class="btn" data-gastar={`lider-${id}`} onClick={() => hacer({ lider: id })}>Acción especial de {LIDERES[id].nombre}</button>
        ))}
        <button class="btn" data-gastar="carta" onClick={() => hacer({ motivo: 'carta' })}>Jugar una carta de Planificación</button>
        {f === 'A' && <button class="btn" data-gastar="presciencia" onClick={() => hacer({ motivo: 'presciencia' })}>Gastarlo para una carta de Presciencia</button>}
        <button class="btn btn-ghost" onClick={cerrar}>Cancelar</button>
      </div>
      <p class="hint">Al gastarlo, el turno pasa a los {FACCIONES[otra(f)].nombre} y vuestro Tanque de regeneración avanza.</p>
    </div>
  );
}

// ---------- cosecha ----------

function Cosecha({ s, facs, run }) {
  const [d, setD] = useState({ desierto: 0, profundo: 0, dec: { choam: 'b', guild: 'b', land: 'b' }, acopio: false, guardar: false });
  if (!facs.includes('H')) {
    return <p class="hint">Los Harkonnen están cosechando la especia. Al terminar veréis aquí y en la tele cómo queda La especia debe manar.</p>;
  }
  const c = L.calcularCosecha(s, d);
  const set = (k, v) => setD({ ...d, [k]: v });
  return (
    <div class="dn-cosecha">
      <Stepper etiqueta="Cosechadoras en Desierto (1)" valor={d.desierto} min={0} max={12} onChange={(v) => set('desierto', v)} nombre="desierto" />
      <Stepper etiqueta="Cosechadoras en Desierto profundo (2)" valor={d.profundo} min={0} max={12} onChange={(v) => set('profundo', v)} nombre="profundo" />
      <p class="dn-total">Especia: <b>{c.total}</b>{s.reserva ? ' (incluye 1 de la Reserva)' : ''} · gastas <b>{c.coste}</b> · sobra <b>{Math.max(0, c.sobra)}</b></p>
      {ORDEN_IMPERIO.map((m) => (
        <div key={m} class="dn-imperio-dec">
          <span>{IMPERIO[m].nombre} <small>(escalón {s.imp[m]} → {c.filas[m]})</small></span>
          <div class="dn-seg">
            {[['b', 'Baja (0)'], ['m', 'Mantener (2)'], ['s', 'Subir (3)']].map(([v, t]) => (
              <button key={v} class={d.dec[m] === v ? 'on' : ''} data-dec={`${m}-${v}`} disabled={v === 's' && s.imp[m] === 0}
                onClick={() => setD({ ...d, dec: { ...d.dec, [m]: v } })}>{t}</button>
            ))}
          </div>
        </div>
      ))}
      <label class="dn-casilla"><input type="checkbox" checked={d.acopio} disabled={s.sup > 5} onChange={(e) => set('acopio', e.currentTarget.checked)} /> Acopio: 3 de especia → +1 Supremacía {s.sup > 5 ? '(solo con 5 o menos)' : ''}</label>
      <label class="dn-casilla"><input type="checkbox" checked={d.guardar} onChange={(e) => set('guardar', e.currentTarget.checked)} /> Guardar 1 en la Reserva de especia</label>
      {ORDEN_IMPERIO.some((m) => c.vetos[m]) && (
        <p class="dn-vetos-prev">Vetos la próxima ronda: {ORDEN_IMPERIO.filter((m) => c.vetos[m]).map((m) => IMPERIO[m].nombre).join(', ')}</p>
      )}
      {c.errores.map((e) => <p key={e} class="dn-error">{e}</p>)}
      {!c.errores.length && c.perdida > 0 && <p class="hint">Se pierde{c.perdida > 1 ? 'n' : ''} {c.perdida} de especia sin gastar.</p>}
      <BotonConfirmar class="btn btn-primary btn-big" label="Aplicar la cosecha" confirm="¿Aplicar? (se puede deshacer)" disabled={c.errores.length > 0}
        onConfirm={() => run(L.cosechar, { ...d })} />
    </div>
  );
}

function Final(p) {
  const { s } = p;
  return (
    <div class="dn-final">
      <MiObjetivo {...p} />
      <p class="hint">Cartas de Presciencia reclamadas esta ronda: <b>{s.reclamadas}/{MAX_PRESCIENCIA_RONDA}</b> (se reclaman en «Marcadores»).</p>
    </div>
  );
}

function RefPeligros() {
  return (
    <section class="card dn-ref">
      <h3>Terreno: impactos por ✦</h3>
      <table>
        <tbody>
          <tr><td>Desierto profundo</td><td>2</td></tr>
          <tr><td>Desierto</td><td>1</td></tr>
          <tr><td>Meseta / Erg menor</td><td>0</td></tr>
        </tbody>
      </table>
      <p class="hint">Cada ✸ es 1 impacto. Coriolis: 2 dados · Gusano: 4 dados · Hacedor Salvaje: 6 dados.</p>
    </section>
  );
}

// ---------- marcadores ----------

function Stepper({ etiqueta, valor, min, max, onChange, color, nombre: nm }) {
  return (
    <div class="dn-stepper" style={color ? { '--c': color } : null} data-stepper={nm}>
      <span>{etiqueta}</span>
      <div>
        <button class="btn btn-small" data-menos={nm} disabled={valor <= min} onClick={() => onChange(valor - 1)}>−</button>
        <b>{valor}</b>
        <button class="btn btn-small" data-mas={nm} disabled={valor >= max} onClick={() => onChange(valor + 1)}>+</button>
      </div>
    </div>
  );
}

function Marcadores(p) {
  const { s, facs, run } = p;
  return (
    <>
      <section class="card">
        <h2>Supremacía Harkonnen: {s.sup}</h2>
        <Pista valor={s.sup} max={MAX_SUPREMACIA} hitos={HITOS_SUPREMACIA} color={FACCIONES.H.color} />
        {facs.includes('H') && s.phase === 'juego' && (
          <div class="dn-botonera">
            <span class="hint">Sietch destruido:</span>
            {[1, 2, 3].map((r) => (
              <BotonConfirmar key={r} class="btn btn-small" label={`Rango ${r}`} confirm={`¿Sietch ${r}? +${r}`} onConfirm={() => run(L.sietchDestruido, r)} />
            ))}
          </div>
        )}
        <p class="hint">Sietch destruidos: {s.sietchs}/8</p>
      </section>

      <section class="card">
        <h2>Presciencia Atreides</h2>
        {ORDEN_PRESCIENCIA.map((m) => (
          <div key={m} class="dn-pres-fila">
            <span style={{ color: PRESCIENCIA[m].color }}>{PRESCIENCIA[m].nombre}: <b>{s.pres[m]}</b></span>
            <Pista valor={s.pres[m]} max={MAX_PRESCIENCIA} hitos={HITOS_PRESCIENCIA} color={PRESCIENCIA[m].color} objetivo={p.mesa ? null : p.obj?.[m]} />
          </div>
        ))}
        <MiObjetivo {...p} />
        {facs.includes('A') && s.phase === 'juego' && <EventosAtreides {...p} />}
      </section>

      <section class="card">
        <h2>La especia debe manar</h2>
        <Especia s={s} />
        <p class="hint">Reserva de especia: {s.reserva ? '1' : '—'} · Tokens Bene Gesserit: Atreides {s.bg.A} · Harkonnen {s.bg.H} (reserva {s.bgRes})</p>
        {s.atomicas && <p>☢ Atómicas: <b>{ATOMICAS[s.atomicas].nombre}</b> — {ATOMICAS[s.atomicas].efecto}</p>}
        <p class="hint">Conos de silencio: Atreides {s.conos.A} · Harkonnen {s.conos.H}</p>
      </section>

      {s.phase === 'juego' && facs.length > 0 && (
        <details class="card dn-correccion">
          <summary>Correcciones (si algo no cuadra con la mesa)</summary>
          <div class="dn-botonera">
            <button class="btn btn-small" onClick={() => run(L.sumarSup, -1, 'corrección')}>Supremacía −1</button>
            <button class="btn btn-small" onClick={() => run(L.sumarSup, 1, 'corrección')}>Supremacía +1</button>
          </div>
          {ORDEN_PRESCIENCIA.map((m) => (
            <div key={m} class="dn-botonera">
              <button class="btn btn-small" onClick={() => run(L.sumarPres, { [m]: -1 }, 'Corrección')}>{PRESCIENCIA[m].corto} −1</button>
              <button class="btn btn-small" onClick={() => run(L.sumarPres, { [m]: 1 }, 'Corrección')}>{PRESCIENCIA[m].corto} +1</button>
            </div>
          ))}
          {ORDEN_IMPERIO.map((m) => (
            <div key={m} class="dn-botonera">
              <button class="btn btn-small" onClick={() => run(L.moverImperio, m, -1)}>{IMPERIO[m].nombre} ↑</button>
              <button class="btn btn-small" onClick={() => run(L.moverImperio, m, 1)}>{IMPERIO[m].nombre} ↓</button>
              <button class="btn btn-small" onClick={() => run(L.alternarVeto, m)}>Veto {s.vetos[m] ? 'quitar' : 'poner'}</button>
            </div>
          ))}
          <div class="dn-botonera">
            <button class="btn btn-small" onClick={() => run(L.alternarReserva)}>Reserva de especia {s.reserva ? '→ 0' : '→ 1'}</button>
            {['A', 'H'].map((x) => (
              <span key={x}>
                <button class="btn btn-small" onClick={() => run(L.ajustarBG, x, -1)}>BG {FACCIONES[x].nombre} −1</button>
                <button class="btn btn-small" onClick={() => run(L.ajustarBG, x, 1)}>BG {FACCIONES[x].nombre} +1</button>
              </span>
            ))}
          </div>
          <p class="hint">Ir a un paso de la ronda:</p>
          <div class="dn-botonera">
            {PASOS.map((x) => <button key={x} class="btn btn-small" disabled={s.paso === 'prep'} onClick={() => run(L.irAPaso, x)}>{NOMBRE_PASO[x]}</button>)}
          </div>
          {facs.map((f) => (
            <BotonConfirmar key={f} class="btn btn-small btn-bad" label={`Declarar victoria ${FACCIONES[f].nombre}`} confirm="¿Seguro que habéis ganado?"
              onConfirm={() => run(L.declararVictoria, f, 'declarada en la mesa')} />
          ))}
        </details>
      )}
    </>
  );
}

function EventosAtreides({ s, run }) {
  const [av, setAv] = useState({ k: 0, s: 0, j: 0 });
  const [atom, setAtom] = useState(false);
  const lleno = s.reclamadas >= MAX_PRESCIENCIA_RONDA;
  return (
    <div class="dn-eventos">
      <h3>Reclamar una carta de Presciencia <small>({s.reclamadas}/{MAX_PRESCIENCIA_RONDA} esta ronda)</small></h3>
      {ORDEN_PRESCIENCIA.map((m) => (
        <Stepper key={m} etiqueta={PRESCIENCIA[m].nombre} valor={av[m]} min={0} max={6} color={PRESCIENCIA[m].color} nombre={`rec-${m}`}
          onChange={(v) => setAv({ ...av, [m]: v })} />
      ))}
      <button class="btn btn-primary" data-act="reclamar" disabled={lleno || !ORDEN_PRESCIENCIA.some((m) => av[m])}
        onClick={() => run(L.reclamar, av).then((ok) => ok && setAv({ k: 0, s: 0, j: 0 }))}>
        {lleno ? 'Ya habéis reclamado 2 esta ronda' : 'Reclamar la carta'}
      </button>

      <h3>Estación de pruebas ecológicas</h3>
      <div class="dn-botonera">
        {ORDEN_PRESCIENCIA.map((m) => (
          <BotonConfirmar key={m} class="btn btn-small" label={`+1 ${PRESCIENCIA[m].corto}`} confirm={`¿Estación ${PRESCIENCIA[m].corto}?`} onConfirm={() => run(L.estacion, m)} />
        ))}
      </div>

      <h3>Asentamiento Harkonnen destruido</h3>
      <div class="dn-botonera">
        {ORDEN_ASENTAMIENTOS.map((id) => (
          <BotonConfirmar key={id} class="btn btn-small" disabled={!s.asent[id]} label={`${ASENTAMIENTOS[id].nombre} (+${ASENTAMIENTOS[id].rango})`}
            confirm={`¿${ASENTAMIENTOS[id].nombre} destruido?`} onConfirm={() => run(L.asentamientoDestruido, id)} />
        ))}
      </div>

      {L.puedeAtomicas(s) && (
        <>
          <h3>☢ Atómicas de la familia</h3>
          {!atom ? <button class="btn" data-act="atomicas" onClick={() => setAtom(true)}>Detonar las Atómicas…</button> : (
            <div class="dn-botonera vertical">
              {Object.entries(ATOMICAS).map(([id, a]) => (
                <BotonConfirmar key={id} class="btn" label={`${a.nombre}`} confirm={`¿Detonar en ${a.nombre}?`} onConfirm={() => run(L.detonarAtomicas, id)} />
              ))}
              <button class="btn btn-ghost" onClick={() => setAtom(false)}>Cancelar</button>
            </div>
          )}
        </>
      )}
    </div>
  );
}

function Pista({ valor, max, hitos, color, objetivo }) {
  return (
    <div class="dn-pista" style={{ '--c': color }}>
      {Array.from({ length: max + 1 }, (_, i) => (
        <span key={i} class={`${i <= valor ? 'lleno' : ''}${i === valor ? ' aqui' : ''}${hitos[i] ? ' hito' : ''}${objetivo === i ? ' obj' : ''}`} title={hitos[i] || ''}>
          {i}
        </span>
      ))}
    </div>
  );
}

function Especia({ s, grande }) {
  const fila = L.filaActiva(s);
  return (
    <table class={`dn-especia${grande ? ' grande' : ''}`}>
      <thead>
        <tr><th>Dados</th><th>Cosech.</th><th>Ornit.</th><th>Alas</th>{ORDEN_IMPERIO.map((m) => <th key={m} class={s.vetos[m] ? 'veto' : ''}>{IMPERIO[m].corto}</th>)}</tr>
      </thead>
      <tbody>
        {FILAS_ESPECIA.map((e, i) => (
          <tr key={i} class={`${i === fila ? 'activa' : ''}${i === FILA_FONDO ? ' fondo' : ''}`}>
            <td>{e.dados}</td><td>{e.cosechadoras}</td><td>{e.ornitopteros}</td><td>{e.alas}</td>
            {ORDEN_IMPERIO.map((m) => <td key={m} class="dn-marca">{s.imp[m] === i ? '◆' : ''}</td>)}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

// ---------- Líderes ----------

function Lideres({ s, facs, run }) {
  return (
    <>
      {(facs[0] === 'H' ? ['H', 'A'] : ['A', 'H']).flatMap((x) => FACCIONES[x].subs).map((sub) => {
        const fac = SUBS[sub].fac;
        const mios = facs.includes(fac) && s.phase === 'juego';
        const ids = ORDEN_LIDERES.filter((id) => LIDERES[id].sub === sub && s.lideres[id].e !== 'fuera');
        return (
          <section key={sub} class={`card dn-lideres dn-lideres-${fac}`}>
            <ChipSub sub={sub} />
            <ul>
              {ids.map((id) => {
                const Ld = s.lideres[id]; const def = LIDERES[id];
                return (
                  <li key={id} data-lider={id} class={`dn-lider e-${Ld.e}${Ld.g ? ' gastada' : ''}`}>
                    <div>
                      <b>{def.nombre}</b>
                      <small>
                        {Ld.e === 'reserva' ? ` · entra: ${def.entra || '—'}` : Ld.e === 'tanque' ? ` · Tanque: faltan ${Ld.t} acción${Ld.t === 1 ? '' : 'es'}` : Ld.g ? ' · carta gastada' : ' · carta boca arriba'}
                      </small>
                    </div>
                    {mios && (
                      <div class="dn-botonera">
                        {Ld.e === 'activo' && !def.sinTanque && id !== 'gurney' && (
                          <button class="btn btn-small" onClick={() => run(L.liderGastada, id, !Ld.g)}>{Ld.g ? 'Boca arriba' : 'Gastar carta'}</button>
                        )}
                        {Ld.e === 'activo' && !def.sinTanque && (
                          <BotonConfirmar class="btn btn-small" label="Al Tanque" confirm="¿Eliminado?" onConfirm={() => run(L.alTanque, id)} />
                        )}
                        {Ld.e === 'reserva' && (
                          <BotonConfirmar class="btn btn-small" label="Entra en juego" confirm="¿Entra ya?" onConfirm={() => run(L.liderEntra, id)} />
                        )}
                        {id === 'thufir' && (Ld.e === 'activo' || Ld.e === 'tanque') && (
                          <BotonConfirmar class="btn btn-small" label="Retirar (Planes de Hawat)" confirm="¿Descartáis 2-3 Planes de Hawat?" onConfirm={() => run(L.retirarThufir)} />
                        )}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
      <p class="hint center">Líderes genéricos (Naib y Bashar) no van al Tanque: vuelven a la reserva.</p>
    </>
  );
}

// ---------- ayuda de batalla ----------

function Batalla() {
  const [b, setB] = useState({ atU: 3, atC: 0, sorpresa: false, deU: 3, deC: 0, rango: 0 });
  const set = (k, v) => setB({ ...b, [k]: v });
  const dAt = Math.min(6, b.atU + b.atC);
  const dDe = Math.min(6, b.deU + b.deC + b.rango);
  return (
    <>
      <section class="card dn-batalla">
        <h2>¿Cuántos dados?</h2>
        <h3>Atacante</h3>
        <Stepper etiqueta="Unidades (no Líderes)" valor={b.atU} min={0} max={6} onChange={(v) => set('atU', v)} nombre="atU" />
        <Stepper etiqueta="Cartas descartadas" valor={b.atC} min={0} max={6} onChange={(v) => set('atC', v)} nombre="atC" />
        <label class="dn-casilla"><input type="checkbox" checked={b.sorpresa} onChange={(e) => set('sorpresa', e.currentTarget.checked)} /> Ataque sorpresa (+1 ✸ en la 1.ª ronda)</label>
        <h3>Defensor</h3>
        <Stepper etiqueta="Unidades (no Líderes)" valor={b.deU} min={0} max={6} onChange={(v) => set('deU', v)} nombre="deU" />
        <Stepper etiqueta="Cartas descartadas" valor={b.deC} min={0} max={6} onChange={(v) => set('deC', v)} nombre="deC" />
        <Stepper etiqueta="Rango del Asentamiento" valor={b.rango} min={0} max={3} onChange={(v) => set('rango', v)} nombre="rango" />
        <div class="dn-dados-batalla">
          <div><span>Atacante</span><b data-dados-at>{dAt}</b>{b.sorpresa && <small>+1 ✸</small>}</div>
          <div><span>Defensor</span><b data-dados-de>{dDe}</b></div>
        </div>
        {(b.atU + b.atC > 6 || b.deU + b.deC + b.rango > 6) && <p class="hint">Máximo 6 dados por bando.</p>}
        {b.rango > 0 && <p class="hint">Contra un Asentamiento: tras cada ronda, para seguir el atacante encaja 1 impacto.</p>}
      </section>
      <section class="card dn-ref">
        <h3>Cada ronda de combate</h3>
        <ol>
          <li>Se revelan el Sietch y las fichas de Despliegue (la primera vez).</li>
          <li>Atacante y luego defensor pueden descartar cartas: +1 dado cada una.</li>
          <li>Se tira. ✦: Líder genérico = 1 ✸; de renombre = lo de su carta (sobran → fallos).</li>
          <li>Cada Sardaukar / Fedaykin anula 1 ⛨ rival. Cada ⛨ anula 1 ✸.</li>
          <li>Bajas (primero el atacante): quitar Regular, Élite → Regular, o quitar Líder.</li>
          <li>¿Seguir? (contra Asentamiento: el atacante encaja 1 impacto). El defensor puede retirarse.</li>
        </ol>
        <h3>Ataques especiales</h3>
        <p class="hint">Gusano 4 dados · Hacedor Salvaje 6 · Coriolis 2. ✸ = 1; ✦ = 2 en Desierto profundo, 1 en Desierto, 0 en Meseta/Erg. No destruyen Asentamientos.</p>
      </section>
    </>
  );
}

// ---------- chuleta ----------

function Reglas() {
  const [q, setQ] = useState('');
  const t = q.trim().toLowerCase();
  const sin = (x) => x.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const casa = (x) => !t || sin(x).includes(sin(t));
  const secciones = CHULETA.map((c) => ({ ...c, puntos: casa(c.titulo) ? c.puntos : c.puntos.filter(casa) })).filter((c) => c.puntos.length);
  const faq = FAQ.filter(([p, r]) => casa(p) || casa(r));
  return (
    <>
      <input class="dn-buscar" type="search" placeholder="Buscar en la chuleta y la FAQ…" value={q} onInput={(e) => setQ(e.currentTarget.value)} />
      {secciones.map((c) => (
        <section key={c.titulo} class="card dn-chuleta">
          <h3>{c.titulo}</h3>
          <ul>{c.puntos.map((x, i) => <li key={i}>{x}</li>)}</ul>
        </section>
      ))}
      {faq.length > 0 && (
        <section class="card dn-chuleta">
          <h3>Preguntas frecuentes</h3>
          <dl>{faq.map(([p, r]) => [<dt key={`p${p}`}>{p}</dt>, <dd key={`r${p}`}>{r}</dd>])}</dl>
        </section>
      )}
      {!secciones.length && !faq.length && <p class="hint center">Nada con «{q}».</p>}
    </>
  );
}

// ---------- fin ----------

function Fin({ s, onVolverALaSala }) {
  const fin = s.fin || {};
  return (
    <section class={`card dn-fin dn-fin-${fin.f}`}>
      <span class="label">Fin de la partida</span>
      <h1>🏆 ¡Ganan los {FACCIONES[fin.f]?.nombre}!</h1>
      <p>{fin.motivo}</p>
      {s.objRevelado && (
        <p>Objetivo secreto Atreides: {ORDEN_PRESCIENCIA.map((m) => `${PRESCIENCIA[m].corto} ${s.objRevelado[m]}`).join(' · ')}</p>
      )}
      <p class="hint">¿Ha sido un error? «Deshacer» vuelve atrás.</p>
      {onVolverALaSala && <button class="btn btn-primary" onClick={onVolverALaSala}>Volver a la sala</button>}
    </section>
  );
}

// ---------- Tablero para la tele ----------

export function Tablero(props) {
  return props.room.state?.phase === 'tutorial' ? <TutorialTele {...props} /> : <TableroPartida {...props} />;
}

// Todo cabe en un lienzo de 1920×1080 que se escala a la tele: nunca hay scroll.
// Izquierda, los dos bandos con sus dados; centro, las pistas y las últimas jugadas; derecha, la especia, vetos y Líderes.
function TableroPartida({ room }) {
  const s = useMemo(() => L.norm(room.state || {}), [room.state]);
  const ahora = useAhora(!!s.cono);
  const conoActivo = s.cono && ahora < s.cono.hasta;
  const enTanque = ORDEN_LIDERES.filter((id) => s.lideres[id].e === 'tanque');
  const gastadas = ORDEN_LIDERES.filter((id) => s.lideres[id].e === 'activo' && s.lideres[id].g);
  const vetos = ORDEN_IMPERIO.filter((m) => s.vetos[m]);
  const jugando = s.phase === 'juego' && s.paso !== 'prep';
  return (
    <Lienzo class="dn-tele">
      <header class="dn-tele-top">
        <span class="dn-tele-ronda">{s.paso === 'prep' ? 'Preparación' : `Ronda ${s.ronda}`}</span>
        <span class="dn-tele-paso">{jugando ? NOMBRE_PASO[s.paso] : ''}</span>
        {s.phase === 'juego' && s.paso === 'acciones' && <span class={`dn-turno dn-turno-${s.turno} dn-tele-turno`}>Turno: {FACCIONES[s.turno].nombre}</span>}
      </header>
      <div class="dn-tele-main">
        <div class="dn-tele-col">
          {['A', 'H'].map((x) => <BandoTele key={x} s={s} x={x} room={room} />)}
        </div>
        <div class="dn-tele-col">
          <section class="dn-tele-panel">
            <h2>Supremacía Harkonnen <b>{s.sup}</b><small>/{MAX_SUPREMACIA}</small></h2>
            <Pista valor={s.sup} max={MAX_SUPREMACIA} hitos={HITOS_SUPREMACIA} color={FACCIONES.H.color} />
            <p class="dn-tele-nota">1 Thufir · 4 y 7 BG Atreides · 6 Feyd · 10 victoria</p>
          </section>
          <section class="dn-tele-panel">
            <h2>Presciencia Atreides</h2>
            {ORDEN_PRESCIENCIA.map((m) => (
              <div key={m} class="dn-tele-pres">
                <span style={{ color: PRESCIENCIA[m].color }}>{PRESCIENCIA[m].nombre} <b>{s.pres[m]}</b></span>
                <Pista valor={s.pres[m]} max={MAX_PRESCIENCIA} hitos={HITOS_PRESCIENCIA} color={PRESCIENCIA[m].color} />
              </div>
            ))}
            <p class="dn-tele-nota">3 Chani · Paul-Muad’Dib · R. M. Jessica — 6 Alia — 8 Atómicas{s.atomicas ? ` (☢ ${ATOMICAS[s.atomicas].nombre})` : ''}</p>
          </section>
          <section class="dn-tele-panel dn-tele-log">
            <h2>Últimas jugadas</h2>
            <ul>{s.log.slice(-12).reverse().map((t, i) => <li key={s.log.length - i}>{t}</li>)}</ul>
          </section>
        </div>
        <div class="dn-tele-col">
          <section class="dn-tele-panel">
            <h2>La especia debe manar <small>· reserva {s.reserva ? '1' : '—'}</small></h2>
            <EspeciaTele s={s} />
          </section>
          {vetos.length > 0 && (
            <section class="dn-tele-panel dn-tele-vetos">
              <h2>Vetos</h2>
              {vetos.map((m) => <p key={m}>⛔ <b>{IMPERIO[m].corto}:</b> {IMPERIO[m].vetoTele}</p>)}
            </section>
          )}
          {(enTanque.length > 0 || gastadas.length > 0) && (
            <section class="dn-tele-panel dn-tele-lideres">
              <h2>Líderes</h2>
              {enTanque.map((id) => <p key={id}><b>{LIDERES[id].nombre}</b> en el Tanque: faltan {s.lideres[id].t}</p>)}
              {gastadas.length > 0 && <p class="dn-tele-nota">Cartas gastadas: {gastadas.map((id) => LIDERES[id].nombre).join(', ')}</p>}
            </section>
          )}
        </div>
      </div>
      {s.phase === 'gameEnd' && (
        <div class={`dn-tele-fin dn-fin-${s.fin?.f}`}>
          <div>
            <h1>🏆 ¡Ganan los {FACCIONES[s.fin?.f]?.nombre}!</h1>
            <p>{s.fin?.motivo}</p>
            {s.objRevelado && <p>Objetivo Atreides: {ORDEN_PRESCIENCIA.map((m) => `${PRESCIENCIA[m].nombre} ${s.objRevelado[m]}`).join(' · ')}</p>}
          </div>
        </div>
      )}
      {conoActivo && (
        <div class={`dn-tele-cono dn-cono-${s.cono.f}`}>
          <span>🤫</span>
          <h1>Cono de silencio · {FACCIONES[s.cono.f].nombre}</h1>
          <b>{mmss(s.cono.hasta - ahora)}</b>
        </div>
      )}
    </Lienzo>
  );
}

// Un bando en la tele: sus dados por subfacción, tokens, Conos y qué móviles lo llevan
function BandoTele({ s, x, room }) {
  const puestos = L.dadosPuestos(s, x);
  const libres = L.sinUsar(s, x);
  const subs = s.comp[x] ? FACCIONES[x].subs : [FACCIONES[x].subs[0]];
  const dados = L.listaDados(s, x);
  const moviles = movilesDe(room, x);
  return (
    <section class={`dn-tele-fac dn-tele-fac-${x}${s.paso === 'acciones' && s.turno === x ? ' turno' : ''}`}>
      <header>
        <h2>{FACCIONES[x].nombre}</h2>
        <span class="dn-tele-libres">{puestos ? `${libres} dado${libres === 1 ? '' : 's'} sin usar` : (s.paso === 'dados' ? 'apuntando tirada…' : '')}</span>
        <span class="dn-tele-fichas">✶ BG {s.bg[x]} · 🤫 {s.conos[x]}</span>
      </header>
      {subs.map((sub) => {
        const suyos = dados.filter((d) => !s.comp[x] || d.p === sub);
        return (
          <div key={sub} class="dn-tele-sub">
            <span class="dn-tele-sub-n"><i>{SUBS[sub].icono}</i>{s.comp[x] ? SUBS[sub].nombre : `Tablero ${FACCIONES[x].nombre}`}</span>
            <div class="dn-tele-dados">
              {suyos.length ? suyos.map((d) => <Dado key={d.k} d={d} f={x} />) : <span class="dn-tele-vacio">sin dados</span>}
            </div>
          </div>
        );
      })}
      <footer>
        <span class="dn-tele-moviles">📱 {moviles.join(' · ') || 'ningún móvil'}</span>
        {x === 'A' && <span>Presciencia esta ronda {s.reclamadas}/{MAX_PRESCIENCIA_RONDA}</span>}
      </footer>
    </section>
  );
}

// La especia en la tele, girada: una fila por dato y una columna por casilla (la activa, resaltada)
function EspeciaTele({ s }) {
  const fila = L.filaActiva(s);
  const datos = [['Dados', 'dados'], ['Cosechadoras', 'cosechadoras'], ['Ornitópteros', 'ornitopteros'], ['Alas', 'alas']];
  const celda = (i) => `${i === fila ? 'activa' : ''}${i === FILA_FONDO ? ' fondo' : ''}`;
  return (
    <table class="dn-tele-especia">
      <tbody>
        {datos.map(([t, k]) => (
          <tr key={k}><th>{t}</th>{FILAS_ESPECIA.map((e, i) => <td key={i} class={celda(i)}>{e[k]}</td>)}</tr>
        ))}
        {ORDEN_IMPERIO.map((m) => (
          <tr key={m} class={`imp${s.vetos[m] ? ' veto' : ''}`}>
            <th>{s.vetos[m] ? '⛔ ' : ''}{IMPERIO[m].corto}</th>
            {FILAS_ESPECIA.map((e, i) => <td key={i} class={celda(i)}>{s.imp[m] === i ? '◆' : ''}</td>)}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
