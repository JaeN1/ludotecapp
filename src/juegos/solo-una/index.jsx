// Pantallas de Solo una una vez lanzada la partida.
// El núcleo se encarga de la sala, los asientos y el lanzamiento; aquí solo vive el juego.
// Regla de oro: ni el móvil de quien adivina ni la tele enseñan la palabra ni las pistas antes de tiempo.
import { useState } from 'preact/hooks';
import { BotonConfirmar, Lienzo } from '../../nucleo/ui.jsx';
import { gestiona } from '../../nucleo/permisos.js';
import * as L from './logica.js';
import * as A from './acciones.js';
import './solo-una.css';

const { orderOf, nameOf } = L;
const RAZON = { igual: 'repetida', palabra: 'se parece a la palabra', mano: 'tachada por la mesa' };
const TIPO = { acierto: '¡Acierto! 🎉', fallo: 'Fallo', paso: 'Ha pasado', sinPistas: 'Sin pistas válidas' };

export default function SoloUna(props) {
  const { net, code, room, uid, onVolverALaSala } = props;
  const s = room.state || {};
  const juega = orderOf(s).includes(uid);
  const adivino = s.adivina === uid;
  const act = useAccion();
  const ctx = { net, code, room, s, uid, juega, adivino, manda: gestiona(net, room), ...act };
  return (
    <main class="screen su">
      <Cabecera {...ctx} />
      {!juega && s.phase !== 'gameEnd' && <p class="hint center">{room.players?.[uid] ? 'Entras en la carta siguiente. Mientras, puedes mirar.' : 'Estás mirando la partida.'}</p>}
      {s.phase === 'elegir' && <Elegir {...ctx} />}
      {s.phase === 'pistas' && <Pistas {...ctx} />}
      {s.phase === 'revisar' && <Revisar {...ctx} />}
      {s.phase === 'adivinar' && <Adivinar {...ctx} />}
      {s.phase === 'resultado' && <Resultado {...ctx} />}
      {s.phase === 'gameEnd' && <FinPartida {...ctx} onVolverALaSala={onVolverALaSala} />}
      {act.error && <p class="error" role="alert">{act.error}</p>}
      {ctx.manda && L.EN_CARTA.includes(s.phase) && (
        <div class="center su-gestion">
          {s.phase === 'pistas' && L.todasLasPistas(s).length > 0 && (
            <BotonConfirmar class="link" label="Seguir sin esperar" confirm="¿Seguir sin las pistas que faltan?" onConfirm={() => act.hacer(() => A.seguirSinEsperar(net, code, s))} />
          )}
          <BotonConfirmar class="link" label="Repetir esta carta" confirm="¿Otra palabra para el mismo? (sin perder la carta)" onConfirm={() => act.hacer(() => A.repetirCarta(net, code, s, room))} />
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
      .catch((e) => { console.error('[solo-una]', e); setError('No se ha podido enviar. Comprueba la conexión y vuelve a intentarlo.'); })
      .finally(() => setBusy(false));
  };
  return { busy, hacer, error };
}

function Marcador({ s }) {
  return (
    <div class="su-marcador">
      <span data-aciertos={s.aciertos || 0}>✓ {s.aciertos || 0}</span>
      <span>🂠 {s.mazo ?? 0}</span>
    </div>
  );
}

function Cabecera({ room, s, adivino }) {
  if (!s.gameId) return null;
  return (
    <header class="su-cab">
      <span class="label">{s.phase === 'gameEnd' ? 'Fin de la partida' : `Carta ${s.n}`}</span>
      <Marcador s={s} />
      {s.phase !== 'gameEnd' && (
        <p class="su-quien">{adivino ? <b>Adivinas tú 🤔</b> : <>Adivina <b>{nameOf(s, room.players, s.adivina)}</b></>}</p>
      )}
    </header>
  );
}

function Palabra({ s, peq }) {
  return <div class={`su-palabra${peq ? ' peq' : ''}`} data-palabra>{A.palabra(s)}</div>;
}

// Quién ha escrito ya
function Van({ s, room, uid }) {
  return (
    <ul class="su-van">
      {L.escritores(s).map((u) => (
        <li key={u} class={`${L.listo(s, u) ? 'ok' : ''}${L.online(room.players, u) ? '' : ' off'}`} data-van={nameOf(s, room.players, u)}>
          {nameOf(s, room.players, u)}{u === uid && <em> tú</em>} {L.listo(s, u) ? '✓' : '…'}
        </li>
      ))}
    </ul>
  );
}

// ---------- 1. elegir ----------
function Elegir({ net, code, room, s, adivino, busy, hacer }) {
  if (!adivino) return <p class="center su-espera"><b>{nameOf(s, room.players, s.adivina)}</b> está eligiendo un número…</p>;
  return (
    <section class="card center">
      <h2>Elige un número</h2>
      <p class="hint">Sin mirar: la palabra la verán todos menos tú.</p>
      <div class="su-numeros">
        {[0, 1, 2, 3, 4].map((k) => (
          <button key={k} class="su-num" data-num={k + 1} disabled={busy} onClick={() => hacer(() => A.elegir(net, code, s, k))}>{k + 1}</button>
        ))}
      </div>
    </section>
  );
}

// ---------- 2. pistas ----------
function Pistas(ctx) {
  const { room, s, uid, juega, adivino } = ctx;
  if (adivino) {
    return (
      <section class="card center">
        <h2>Tus compañeros escriben pistas</h2>
        <p class="hint">No mires sus móviles ni la tele hasta que te las enseñen.</p>
        <Van s={s} room={room} uid={uid} />
      </section>
    );
  }
  return (
    <>
      <section class="card center su-carta">
        <span class="label">La palabra misteriosa</span>
        <Palabra s={s} />
        {juega && <BotonConfirmar class="link" label="No la conocemos" confirm="¿Sacar otra palabra? Se borran las pistas" onConfirm={() => ctx.hacer(() => A.otraPalabra(ctx.net, ctx.code, s))} />}
      </section>
      {juega && <FormPista key={`${L.cartaKey(s)}-${s.elegida}-${s.vistas || 1}`} {...ctx} />}
      <Van s={s} room={room} uid={uid} />
    </>
  );
}

function FormPista({ net, code, room, s, uid, busy, hacer }) {
  const ks = L.clavesDe(s, uid);
  const mias = ks.map((k) => s.pistas?.[k] ?? '');
  const [t, setT] = useState(mias);
  const [editando, setEditando] = useState(!L.listo(s, uid));
  const ok = t.every((x) => x.trim());
  if (!editando) {
    return (
      <section class="card center su-enviada">
        <p>Tu pista: {mias.map((m) => <b key={m} class="su-mia">{m}</b>)}</p>
        <button class="btn btn-small" data-act="cambiar" onClick={() => setEditando(true)}>Cambiarla</button>
      </section>
    );
  }
  const enviar = (e) => { e.preventDefault(); if (ok) hacer(() => A.escribir(net, code, s, t, room)).then(() => setEditando(false)); };
  return (
    <form class="card su-form" onSubmit={enviar}>
      <p class="hint">{ks.length > 1 ? 'Escribe dos pistas de una sola palabra cada una.' : 'Escribe una pista de una sola palabra.'} Si coincide con la de otro, se tacha.</p>
      {t.map((v, i) => (
        <input key={i} name={`pista${i}`} maxLength={L.MAX_PISTA} autocomplete="off" autocapitalize="off" placeholder={ks.length > 1 ? `Pista ${i + 1}` : 'Tu pista'}
          value={v} onInput={(e) => { const x = e.currentTarget.value; setT((y) => y.map((z, j) => (j === i ? x : z))); }} />
      ))}
      {t.some((x) => x.trim().includes(' ')) && <p class="su-aviso">¿Una sola palabra? Los nombres propios valen.</p>}
      <button class="btn btn-primary btn-big" data-act="enviar" disabled={busy || !ok}>Enviar</button>
    </form>
  );
}

// ---------- 3. revisar ----------
function Revisar({ net, code, room, s, juega, adivino, busy, hacer }) {
  if (adivino || !juega) {
    return <p class="center su-espera">{adivino ? 'Tus compañeros revisan las pistas…' : 'Revisando las pistas…'}</p>;
  }
  const v = L.validas(s).length;
  return (
    <>
      <section class="card center su-carta"><span class="label">La palabra misteriosa</span><Palabra s={s} peq /></section>
      <section class="card">
        <h2>Revisad las pistas</h2>
        <p class="hint">Tocad una para tacharla o recuperarla: misma familia, inventada, en otro idioma… Las iguales ya están tachadas.</p>
        <ul class="su-lista">
          {L.todasLasPistas(s).map((p) => (
            <li key={p.k}>
              <button type="button" class={`su-pista${p.x ? ' tachada' : ''}`} data-pista={p.t} disabled={busy} onClick={() => hacer(() => A.tachar(net, code, s, p.k))}>
                <span>{p.t}</span><small>{nameOf(s, room.players, p.autor)}{p.x ? ` · ${RAZON[p.x]}` : ''}</small>
              </button>
            </li>
          ))}
        </ul>
        <button class="btn btn-primary btn-big" data-act="ensenar" disabled={busy} onClick={() => hacer(() => A.ensenar(net, code, s))}>
          {v ? `Enseñar ${v} ${v === 1 ? 'pista' : 'pistas'} a ${nameOf(s, room.players, s.adivina)}` : 'No queda ninguna: se pierde la carta'}
        </button>
      </section>
    </>
  );
}

function Validas({ s, tele }) {
  const v = L.validas(s);
  const fuera = L.todasLasPistas(s).length - v.length;
  return (
    <div class={`su-validas${tele ? ' tele' : ''}`}>
      <ul>{v.map((p) => <li key={p.k} data-valida={p.t}>{p.t}</li>)}</ul>
      {fuera > 0 && <p class="hint">{fuera} {fuera === 1 ? 'pista tachada' : 'pistas tachadas'}</p>}
    </div>
  );
}

// ---------- 4. adivinar ----------
function Adivinar({ net, code, room, s, adivino, busy, hacer }) {
  const [r, setR] = useState('');
  if (!adivino) {
    return (
      <>
        <section class="card center su-carta"><span class="label">La palabra misteriosa</span><Palabra s={s} peq /></section>
        <Validas s={s} />
        <p class="center su-espera"><b>{nameOf(s, room.players, s.adivina)}</b> está pensando… ¡sin ayudar!</p>
      </>
    );
  }
  return (
    <>
      <Validas s={s} />
      <form class="card su-form" onSubmit={(e) => { e.preventDefault(); if (r.trim()) hacer(() => A.adivinar(net, code, s, r)); }}>
        <p class="hint">Tienes un solo intento. Si no lo ves claro, mejor pasar: fallar cuesta una carta más.</p>
        <input name="respuesta" maxLength={40} autocomplete="off" placeholder="¿Cuál es la palabra?" value={r} onInput={(e) => setR(e.currentTarget.value)} />
        <button class="btn btn-primary btn-big" data-act="adivinar" disabled={busy || !r.trim()}>Adivinar</button>
        <BotonConfirmar class="btn" label="Paso" confirm="¿Pasar? Se pierde esta carta" onConfirm={() => hacer(() => A.pasar(net, code, s))} />
      </form>
    </>
  );
}

// ---------- resultado ----------
function Desenlace({ room, s, tele }) {
  const r = s.result || {};
  return (
    <section class={`su-desenlace r-${r.tipo}${tele ? ' tele' : ''}`} data-resultado={r.tipo}>
      <h2>{TIPO[r.tipo]}</h2>
      <div class="su-palabra" data-palabra>{A.palabra(s)}</div>
      {r.respuesta && <p>{nameOf(s, room.players, r.adivina)} ha dicho <b data-respuesta>«{r.respuesta}»</b>{r.buena ? ' (dada por buena)' : ''}</p>}
      {r.castigo === 'carta' && <p class="su-castigo">Se pierde también la siguiente carta del mazo.</p>}
      {r.castigo === 'acierto' && <p class="su-castigo">Era la última carta: se pierde un acierto.</p>}
    </section>
  );
}

function TodasLasPistas({ room, s, tele }) {
  return (
    <ul class={`su-todas${tele ? ' tele' : ''}`}>
      {L.todasLasPistas(s).map((p) => (
        <li key={p.k} class={p.x ? 'tachada' : ''}><span>{p.t}</span><small>{nameOf(s, room.players, p.autor)}</small></li>
      ))}
    </ul>
  );
}

function Resultado({ net, code, room, s, uid, juega, busy, hacer }) {
  const fin = (s.mazo || 0) <= 0;
  return (
    <>
      <Desenlace room={room} s={s} />
      <TodasLasPistas room={room} s={s} />
      {s.result?.tipo === 'fallo' && juega && uid !== s.adivina && (
        <BotonConfirmar class="btn" label="Darla por buena" confirm="¿Contarla como acierto?" onConfirm={() => hacer(() => A.darPorBuena(net, code, s))} />
      )}
      <button class="btn btn-primary btn-big" data-act="siguiente" disabled={busy} onClick={() => hacer(() => A.siguiente(net, code, s, room))}>
        {fin ? 'Ver la puntuación' : 'Siguiente carta'}
      </button>
      <p class="hint center">Cualquiera puede pulsar cuando estéis listos.</p>
    </>
  );
}

// ---------- fin ----------
function Historia({ s, room, tele }) {
  const h = Object.entries(s.hist || {}).sort(([a], [b]) => Number(a.slice(1)) - Number(b.slice(1))).map(([, x]) => x);
  return (
    <ol class={`su-historia${tele ? ' tele' : ''}`}>
      {h.map((x, i) => (
        <li key={i} class={x.r === 'acierto' ? 'ok' : 'ko'}>{x.r === 'acierto' ? '✓' : '✗'} <b>{A.palabraN(x.w)}</b> <small>{nameOf(s, room.players, x.a)}</small></li>
      ))}
    </ol>
  );
}

function FinPartida({ net, code, room, s, manda, busy, hacer, onVolverALaSala }) {
  return (
    <>
      <section class="card winner center">
        <span class="label">Puntuación</span>
        <h1 class="su-final" data-final={s.aciertos}>{s.aciertos} de {s.cartas}</h1>
        <p>{L.valoracion(s.aciertos, s.cartas)}</p>
      </section>
      <Historia s={s} room={room} />
      <button class="btn btn-primary btn-big" data-act="otra" disabled={busy} onClick={() => hacer(() => A.otraPartida(net, code, s, room))}>Otra partida</button>
      {manda && <button class="btn" onClick={onVolverALaSala}>Volver a la sala</button>}
    </>
  );
}

// ---------- Tablero para pantallas (tele) ----------
// La tele la ve quien adivina: nunca enseña la palabra ni las pistas antes de la fase de adivinar.
export function Tablero({ room, code }) {
  const s = room.state || {};
  const quien = nameOf(s, room.players, s.adivina);
  return (
    <Lienzo class="su-tele">
      <div class="su-tele-cab">
        <div><span class="label">{s.phase === 'gameEnd' ? 'Fin de la partida' : `Carta ${s.n}`}</span>
          {s.phase !== 'gameEnd' && <p class="su-tele-quien">Adivina <b>{quien}</b></p>}</div>
        <Marcador s={s} />
        <div class="su-tele-sala"><span class="label">Sala</span><b>{code}</b></div>
      </div>
      <div class="su-tele-centro">
        {s.phase === 'elegir' && <p class="su-tele-fase">{quien} elige un número del 1 al 5…</p>}
        {s.phase === 'pistas' && <><p class="su-tele-fase">Escribid vuestra pista</p><Van s={s} room={room} /></>}
        {s.phase === 'revisar' && <p class="su-tele-fase">Revisando las pistas…</p>}
        {s.phase === 'adivinar' && <><Validas s={s} tele /><p class="su-tele-fase peq">¿Qué palabra es, {quien}?</p></>}
        {s.phase === 'resultado' && <><Desenlace room={room} s={s} tele /><TodasLasPistas room={room} s={s} tele /></>}
        {s.phase === 'gameEnd' && (
          <>
            <h1 class="su-final">{s.aciertos} de {s.cartas}</h1>
            <p class="su-tele-fase peq">{L.valoracion(s.aciertos, s.cartas)}</p>
            <Historia s={s} room={room} tele />
          </>
        )}
      </div>
    </Lienzo>
  );
}
