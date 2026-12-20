// Pantallas de Código Secreto una vez lanzada la partida.
// El núcleo se encarga de la sala, los asientos y el lanzamiento; aquí solo vive el juego.
import { useEffect, useRef, useState } from 'preact/hooks';
import { BotonConfirmar, Lienzo } from '../../nucleo/ui.jsx';
import { gestiona } from '../../nucleo/permisos.js';
import { normal } from '../unanimo/texto.js';
import * as L from './logica.js';
import * as A from './acciones.js';
import './codigo.css';

const EQUIPO = { A: 'Equipo A', B: 'Equipo B' };
const NOMBRE_C = { A: 'del Equipo A', B: 'del Equipo B', N: 'civil', X: '¡el asesino!' };
const nombre = (room, uid) => room.players?.[uid]?.name || '¿?';
const numTxt = (n) => (n === L.INFINITO ? '∞' : String(n));
const Tag = ({ team, children }) => <span class={`team-tag team-${team}`}>{children || EQUIPO[team]}</span>;

export default function CodigoSecreto(props) {
  const { net, code, room, uid, secret, onVolverALaSala } = props;
  const s = room.state || {};
  const team = room.players?.[uid]?.team;
  const clave = A.miClave(secret, s);
  const act = useAccion();
  useDeberes(net, code, s, clave, secret);
  const ctx = { net, code, room, uid, s, team, clave, jefe: L.esJefe(s, uid), admin: gestiona(net, room), ...act };
  return (
    <main class="screen cs">
      <Cabecera {...ctx} />
      {s.phase === 'clave' && <p class="hint center">Repartiendo la clave a los jefes de espías…</p>}
      {s.phase === 'pista' && <FasePista {...ctx} />}
      {s.phase === 'adivinar' && <FaseAdivinar {...ctx} />}
      {s.phase === 'rondaEnd' && <FinRonda {...ctx} onVolverALaSala={onVolverALaSala} />}
      {act.error && <p class="error" role="alert">{act.error}</p>}
      {s.phase !== 'clave' && <Historial s={s} />}
      {ctx.admin && L.EN_RONDA.includes(s.phase) && (
        <div class="center cs-gestion">
          {(s.phase === 'pista' || s.phase === 'adivinar') && (
            <BotonConfirmar class="link" label="Pasar el turno" confirm="¿Pasar el turno al otro equipo?" onConfirm={() => act.hacer(() => A.saltarTurno(net, code, s))} />
          )}
          <BotonConfirmar class="link" label="Repetir la ronda" confirm="¿Ronda nueva con otras palabras? (sin puntos)" onConfirm={() => act.hacer(() => A.repetirRonda(net, code, s, room))} />
        </div>
      )}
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
      .catch((e) => { console.error('[codigo]', e); setError('No se ha podido enviar. Comprueba la conexión y vuelve a intentarlo.'); })
      .finally(() => setBusy(false));
  };
  return { busy, hacer, error };
}

// Tareas de los móviles de los jefes, sin que nadie pulse nada. Es lo que mantiene la clave en secreto sin servidor:
//  - el que reparte genera la clave y la escribe en los dos jefes; si no responde en 8 s, la reparte el otro;
//  - cuando su equipo toca una palabra, el móvil del jefe la destapa (el del otro jefe, si el primero tarda).
function useDeberes(net, code, s, clave, secret) {
  const done = useRef({});
  const once = (id, fn) => {
    if (done.current[id]) return;
    done.current[id] = true;
    fn().catch((e) => { console.error('[codigo]', id, e); done.current[id] = false; });
  };
  const yo = net.uid;
  const jefe = L.esJefe(s, yo);
  const rk = s?.gameId ? L.rondaKey(s) : null;
  const t = s?.toque ? `${rk}-${s.toque.i}-${s.nh}` : null;
  useEffect(() => {
    if (!jefe || !rk) return undefined;
    // `secret` llega como undefined mientras carga: no repartir hasta saberlo
    if (s.phase === 'clave' && s.dealer === yo && secret !== undefined) once(`rep-${rk}-${s.dealer}`, () => A.repartir(net, code, s));
    if (s.phase === 'clave' && s.dealer !== yo) {
      const k = setTimeout(() => once(`tomar-${rk}`, () => A.tomarReparto(net, code, s)), 8000);
      return () => clearTimeout(k);
    }
    if (s.phase === 'adivinar' && t && clave) {
      // Primero el jefe del equipo en turno; el otro, por si el primero está dormido
      const k = setTimeout(() => once(`des-${t}`, () => A.destapar(net, code, s, clave)), s.jefes[s.equipo] === yo ? 0 : 1500);
      return () => clearTimeout(k);
    }
    return undefined;
  }, [jefe, rk, s?.phase, s?.dealer, t, !!clave, secret === undefined]);
}

// ---------- piezas ----------

function Marcador({ s }) {
  return (
    <div class="score" aria-label="Rondas ganadas">
      <span class="score-a">A {s.score?.A ?? 0}</span><span class="score-sep">·</span>
      <span class="score-b">{s.score?.B ?? 0} B</span>
    </div>
  );
}

function Quedan({ s }) {
  return (
    <div class="cs-quedan">
      {['A', 'B'].map((e) => (
        <span key={e} class={`cs-quedan-${e}${s.equipo === e && s.phase !== 'rondaEnd' ? ' turno' : ''}`} data-quedan={e}>
          {L.quedan(s, e)}
        </span>
      ))}
    </div>
  );
}

function Cabecera({ room, s, team, jefe }) {
  if (!s.jefes) return null;
  return (
    <div class="cs-cabecera">
      <div class="cs-cab-fila">
        <Marcador s={s} />
        <span class="label">Ronda {s.ronda}</span>
        <Quedan s={s} />
      </div>
      <p class="cs-rol">
        {jefe ? <>Eres el <b>jefe de espías</b> del <Tag team={team} /> 🕵️</>
          : team ? <>Agente del <Tag team={team} /> · tu jefe: <b>{nombre(room, s.jefes[team])}</b></>
          : 'Estás mirando'}
      </p>
    </div>
  );
}

function Pista({ s, grande }) {
  if (!s.pista) return null;
  const q = L.intentosQuedan(s);
  return (
    <div class={`cs-pista cs-pista-${s.equipo}${grande ? ' grande' : ''}`} data-pista>
      <span class="cs-pista-t">{s.pista.t ? `«${s.pista.t}»` : '🗣️'}</span>
      <span class="cs-pista-n">{numTxt(s.pista.n)}</span>
      {s.phase === 'adivinar' && <small>{q === Infinity ? 'sin límite' : `quedan ${q} ${q === 1 ? 'intento' : 'intentos'}`}</small>}
    </div>
  );
}

// La cuadrícula de 25 palabras. `clave`: la ven los jefes (y todos al final). `onTocar`: si se puede tocar.
export function Cuadricula({ s, clave, sel, onTocar, tele }) {
  const d = L.destapadas(s);
  const ultimo = s.ultimo?.i;
  return (
    <div class={`cs-grid${tele ? ' tele' : ''}${clave ? ' con-clave' : ''}`}>
      {L.palabrasDe(s).map((p, i) => {
        const c = d[i] !== '.' ? d[i] : null;
        const k = clave ? clave[i] : null;
        const cls = ['cs-carta', c ? `dest c-${c}` : '', !c && k ? `k-${k}` : '', sel === i ? 'sel' : '',
          s.toque?.i === i ? 'tocada' : '', ultimo === i && s.phase !== 'rondaEnd' ? 'ultima' : '', onTocar && !c ? 'tocable' : ''].filter(Boolean).join(' ');
        const txt = A.palabra(p);
        return onTocar && !c
          ? <button key={i} type="button" class={cls} data-carta={txt} data-i={i} onClick={() => onTocar(i)}><span>{txt}</span></button>
          : <div key={i} class={cls} data-carta={txt} data-i={i} data-color={c || undefined}><span>{txt}</span>{c === 'X' && <i>☠</i>}</div>;
      })}
    </div>
  );
}

// ---------- fase de pista ----------

function FasePista(ctx) {
  const { room, s, uid, clave } = ctx;
  const yo = s.jefes[s.equipo] === uid;
  return (
    <>
      {yo ? <FormPista {...ctx} /> : (
        <p class="center cs-espera">
          <Tag team={s.equipo} /> <b>{nombre(room, s.jefes[s.equipo])}</b> está pensando una pista…
        </p>
      )}
      <Cuadricula s={s} clave={clave} />
      {clave && !yo && <p class="hint center">Ves la clave porque eres jefe. ¡Ni una palabra!</p>}
    </>
  );
}

function FormPista({ net, code, s, clave, busy, hacer }) {
  const [t, setT] = useState('');
  const [n, setN] = useState(null);
  const escrita = !!s.cfg?.pistaEscrita;
  const enMesa = escrita && t.trim() && L.palabrasDe(s).some((p, i) => {
    if (L.destapadas(s)[i] !== '.') return false;
    const a = normal(A.palabra(p));
    const b = normal(t);
    return a === b || (b.length >= 4 && a.includes(b)) || (a.length >= 4 && b.includes(a));
  });
  const mias = clave ? [...clave].filter((c, i) => c === s.equipo && L.destapadas(s)[i] === '.').length : 0;
  if (!clave) return <p class="hint center">Esperando la clave…</p>;
  return (
    <form class="card cs-form" onSubmit={(e) => { e.preventDefault(); if (n !== null && !enMesa) hacer(() => A.darPista(net, code, s, t, n)); }}>
      <h2>Tu pista 🕵️</h2>
      <p class="hint">Que nadie vea tu pantalla. Te quedan <b>{mias}</b> palabras por encontrar (las de tu color).</p>
      {escrita && (
        <input name="pista" maxLength={L.MAX_PISTA} autocomplete="off" placeholder="Una palabra" value={t}
          onInput={(e) => setT(e.currentTarget.value.replace(/\s+/g, ' '))} />
      )}
      {enMesa && <p class="cs-aviso">Esa palabra está en la mesa (o es parte de una): no vale.</p>}
      <div class="cs-numeros" role="radiogroup" aria-label="Número">
        {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, L.INFINITO].map((k) => (
          <button key={k} type="button" role="radio" aria-checked={n === k} class={`cs-num${n === k ? ' on' : ''}`} data-num={numTxt(k)} onClick={() => setN(k)}>{numTxt(k)}</button>
        ))}
      </div>
      <button class="btn btn-primary btn-big" data-act="dar-pista" disabled={busy || n === null || enMesa || (escrita && !t.trim())}>
        {escrita ? 'Dar pista' : `Ya he dicho la pista (${n === null ? '?' : numTxt(n)})`}
      </button>
    </form>
  );
}

// ---------- fase de adivinar ----------

function FaseAdivinar(ctx) {
  const { net, code, room, s, uid, team, clave, busy, hacer } = ctx;
  const [sel, setSel] = useState(null);
  const mio = team === s.equipo;
  const soyJefe = L.esJefe(s, uid);
  const solo = L.jefeSolo(s, room.players, team);
  const puedo = mio && (!soyJefe || solo);
  const d = L.destapadas(s);
  useEffect(() => { if (sel !== null && d[sel] !== '.') setSel(null); }, [s.destapadas]);
  const ult = s.ultimo;
  return (
    <>
      <Pista s={s} />
      {ult && <p class="center cs-ultimo">Última: <b>{A.palabra(L.palabrasDe(s)[ult.i])}</b> era <span class={`cs-c c-${ult.c}`}>{NOMBRE_C[ult.c]}</span></p>}
      {s.toque ? <p class="center cs-espera">Destapando «{A.palabra(L.palabrasDe(s)[s.toque.i])}»…</p>
        : puedo ? <p class="hint center">{soyJefe ? 'Toca la palabra que te digan tus compañeros.' : 'Discutid y tocad una palabra.'}</p>
        : mio ? <p class="cs-aviso center">🤐 Eres el jefe: ni una palabra ni una mueca.</p>
        : <p class="hint center">Turno del <Tag team={s.equipo} />.</p>}
      <Cuadricula s={s} clave={clave} sel={sel} onTocar={puedo && !s.toque ? setSel : null} />
      {puedo && !s.toque && (
        <div class="cs-acciones">
          <button class="btn btn-primary btn-big" data-act="destapar" disabled={busy || sel === null}
            onClick={() => hacer(() => A.tocar(net, code, s, team, sel, room.players)).then(() => setSel(null))}>
            {sel === null ? 'Elige una palabra' : `Destapar «${A.palabra(L.palabrasDe(s)[sel])}»`}
          </button>
          {L.puedePasar(s) && <button class="btn" data-act="pasar" disabled={busy} onClick={() => hacer(() => A.pasar(net, code, s, team, room.players))}>Pasar y dejarlo aquí</button>}
        </div>
      )}
    </>
  );
}

// ---------- fin de ronda ----------

const MOTIVO = { asesino: '¡Han tocado al asesino! ☠', todos: '¡Todos sus agentes encontrados!', regalo: 'El rival les ha regalado el último agente.' };

function FinRonda({ net, code, room, s, admin, busy, hacer, onVolverALaSala }) {
  const fin = { ...s, destapadas: s.destapadas };
  return (
    <>
      <section class={`card winner team-bg-${s.ganador}`}>
        <span class="label">Fin de la ronda {s.ronda}</span>
        <h1 data-gana={s.ganador}>¡Gana el {EQUIPO[s.ganador]}!</h1>
        <p>{MOTIVO[s.motivo]}</p>
        <Marcador s={s} />
      </section>
      <Cuadricula s={fin} clave={s.final} />
      <button class="btn btn-primary btn-big" data-act="otra" disabled={busy} onClick={() => hacer(() => A.otraRonda(net, code, s, room))}>
        Otra ronda (cambian los jefes)
      </button>
      {admin && <button class="btn" onClick={onVolverALaSala}>Volver a la sala</button>}
    </>
  );
}

function Historial({ s, tele }) {
  const h = L.historial(s);
  if (!h.length) return null;
  return (
    <ol class={`cs-hist${tele ? ' tele' : ''}`} reversed>
      {h.slice().reverse().slice(0, tele ? 8 : 20).map((x, k) => (
        <li key={k} class={`cs-h-${x.e}`}>
          <Tag team={x.e}>{x.e}</Tag> <b>{x.t || '🗣️'}</b> {numTxt(x.n)} <small>· {x.a} {x.a === 1 ? 'acierto' : 'aciertos'}</small>
        </li>
      ))}
    </ol>
  );
}

// ---------- Tablero para pantallas (tele, tablet en la mesa) ----------
// Solo información pública: palabras, las destapadas, la pista y el marcador. La clave, al final de la ronda.
export function Tablero({ room, code }) {
  const s = room.state || {};
  const texto = {
    clave: 'Repartiendo la clave…',
    pista: <><Tag team={s.equipo} /> {nombre(room, s.jefes?.[s.equipo])} piensa una pista…</>,
    adivinar: s.toque ? `Destapando «${A.palabra(L.palabrasDe(s)[s.toque.i])}»…` : <><Tag team={s.equipo} /> adivina</>,
  }[s.phase];
  return (
    <Lienzo class="cs-tele">
      <aside class="cs-tele-lado">
        <div class="cs-tele-equipos">
          {['A', 'B'].map((e) => (
            <div key={e} class={`cs-tele-eq eq-${e}${s.equipo === e && s.phase !== 'rondaEnd' ? ' turno' : ''}`}>
              <span class="cs-tele-q">{L.quedan(s, e)}</span>
              <span>{EQUIPO[e]}<small>jefe: {nombre(room, s.jefes?.[e])}</small></span>
            </div>
          ))}
        </div>
        <Historial s={s} tele />
        <div class="cs-tele-pie"><Marcador s={s} /><span>Ronda {s.ronda} · sala <b>{code}</b></span></div>
      </aside>
      <section class="cs-tele-centro">
        <div class="cs-tele-cab">
          {s.phase === 'rondaEnd'
            ? <h1 class={`cs-tele-gana gana-${s.ganador}`}>¡Gana el {EQUIPO[s.ganador]}! <small>{MOTIVO[s.motivo]}</small></h1>
            : s.phase === 'adivinar' ? <><Pista s={s} grande /><p class="cs-tele-fase">{texto}</p></>
            : <p class="cs-tele-fase">{texto}</p>}
        </div>
        <Cuadricula s={s} clave={s.phase === 'rondaEnd' ? s.final : null} tele />
      </section>
    </Lienzo>
  );
}
