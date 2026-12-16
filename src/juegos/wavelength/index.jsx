// Pantallas de Wavelength una vez lanzada la partida.
// El núcleo se encarga de la sala, los asientos y el lanzamiento; aquí solo vive el juego.
import { useEffect, useRef, useState } from 'preact/hooks';
import { BotonConfirmar } from '../../nucleo/ui.jsx';
import { EN_TURNO, MAX_PISTA, other, psiquicoSolo, parElegido, cartaDe, turnKey } from './logica.js';
import * as A from './acciones.js';
import { Dial, useEnvioDial } from './Dial.jsx';
import { gestiona } from '../../nucleo/permisos.js';

const EQUIPO = { A: 'Equipo A', B: 'Equipo B' };
const nombre = (room, uid) => room.players?.[uid]?.name || '¿?';

export default function Wavelength(props) {
  const { net, code, room, uid, secret } = props;
  const s = room.state || {};
  useDeberes(net, code, s, secret);
  const yo = room.players?.[uid];
  const p = { ...props, s, team: yo?.team, admin: gestiona(net, room) };
  return (
    <main class="screen wl">
      <Cabecera room={room} s={s} team={yo?.team} />
      {s.phase === 'pista' && (s.psiquico === uid ? <Psiquico {...p} /> : <EsperaPista {...p} />)}
      {s.phase === 'equipo' && <FaseEquipo {...p} />}
      {s.phase === 'lado' && <FaseLado {...p} />}
      {s.phase === 'revelar' && <Revelando {...p} />}
      {s.phase === 'resultado' && <Resultado {...p} />}
      {s.phase === 'gameEnd' && <FinPartida {...p} />}
      {p.admin && EN_TURNO.includes(s.phase) && (
        <div class="center">
          <BotonConfirmar class="link" label="Repetir turno con otro Psíquico"
            confirm="¿Repetir turno? (sin puntos)" onConfirm={() => A.repetirTurno(net, code, room)} />
        </div>
      )}
    </main>
  );
}

// Tareas del móvil del Psíquico, sin que nadie pulse nada. Es lo que mantiene el objetivo en secreto sin servidor:
//  - saca la carta del turno;
//  - al elegir espectro, sortea el objetivo en su nodo privado;
//  - cuando el otro equipo ha apostado, desvela el objetivo y reparte los puntos.
function useDeberes(net, code, s, secret) {
  const done = useRef({});
  const once = (id, fn) => {
    if (done.current[id]) return;
    done.current[id] = true;
    fn().catch((e) => { console.error('[wavelength]', id, e); done.current[id] = false; });
  };
  const soy = s?.psiquico && s.psiquico === net.uid;
  const tk = s?.gameId ? turnKey(s) : null;
  const tengo = A.miObjetivo(secret, s) !== null;
  useEffect(() => {
    if (!soy || !tk) return;
    if (s.phase === 'pista' && !s.carta) once(`carta-${tk}`, () => A.ponerCarta(net, code));
    // `secret` llega como undefined mientras carga: no sortear hasta saber que no hay objetivo guardado
    if (s.phase === 'pista' && parElegido(s) !== null && secret !== undefined && !tengo) once(`obj-${tk}`, () => A.sortearObjetivo(net, code, s));
    if (s.phase === 'revelar' && tengo) once(`rev-${tk}`, () => A.revelar(net, code, secret));
  }, [soy, tk, s?.phase, s?.carta, s?.par, tengo, secret === undefined]);
}

// ---------- piezas ----------

function Marcador({ s }) {
  return (
    <div class="score" aria-label="Marcador">
      <span class="score-a">A {s.score?.A ?? 0}</span><span class="score-sep">·</span>
      <span class="score-b">{s.score?.B ?? 0} B</span>
      {s.cfg?.target ? <span class="score-target">(a {s.cfg.target})</span> : null}
    </div>
  );
}

const Tag = ({ team, children }) => <span class={`team-tag team-${team}`}>{children || EQUIPO[team]}</span>;

function Cabecera({ room, s, team }) {
  if (!s.equipo) return null;
  return (
    <div class="wl-cabecera">
      <Marcador s={s} />
      {EN_TURNO.includes(s.phase) && (
        <p class="wl-quien">
          <Tag team={s.equipo} /> Psíquico: <b>{nombre(room, s.psiquico)}</b>
          {team && <small>{team === s.equipo ? ' · tu equipo' : ' · rivales'}</small>}
        </p>
      )}
      {s.desempate && s.phase !== 'gameEnd' && <p class="wl-aviso">⚡ Muerte súbita: gana quien más sume en esta ronda</p>}
    </div>
  );
}

function Pista({ s }) {
  if (s.pista) return <div class="wl-pista">«{s.pista}»</div>;
  return <div class="wl-pista wl-pista-voz">Pista en voz alta 🗣️</div>;
}

const espectro = (s) => A.par(parElegido(s)) || ['', ''];

// ---------- fase de pista ----------

function Psiquico({ net, code, s, secret }) {
  const [texto, setTexto] = useState('');
  const [busy, setBusy] = useState(false);
  const elegido = parElegido(s);
  const obj = A.miObjetivo(secret, s);
  if (!s.carta) return <p class="hint center">Sacando carta…</p>;

  if (elegido === null) {
    return (
      <section class="card">
        <h1>Eres el Psíquico 🔮</h1>
        <p>Elige el espectro de esta carta. Después verás dónde está la diana.</p>
        <div class="wl-caras">
          {cartaDe(s).map((i, k) => {
            const [a, b] = A.par(i);
            return (
              <button key={k} class="wl-cara" data-cara={k} onClick={() => A.elegirPar(net, code, k)}>
                <span>{a}</span><span class="wl-flecha">↔</span><span>{b}</span>
              </button>
            );
          })}
        </div>
      </section>
    );
  }

  const [izq, der] = espectro(s);
  const escrita = !!s.cfg?.pistaEscrita;
  const enviar = async (e) => {
    e?.preventDefault();
    setBusy(true);
    await A.darPista(net, code, texto, secret).finally(() => setBusy(false));
  };
  return (
    <section class="card">
      <h1>Eres el Psíquico 🔮</h1>
      <p class="hint">Que nadie vea tu pantalla. Da una pista que esté <b>en el espectro</b> justo donde está el centro de la diana.</p>
      {obj === null ? <p class="hint center">Girando la rueda…</p> : <Dial izq={izq} der={der} objetivo={obj} valor={obj} />}
      <form class="wl-form" onSubmit={enviar}>
        {escrita && (
          <input name="pista" maxLength={MAX_PISTA} autocomplete="off" placeholder="Tu pista (5 palabras o menos)"
            value={texto} onInput={(e) => setTexto(e.currentTarget.value)} />
        )}
        <button class="btn btn-primary btn-big" data-act="dar-pista" disabled={busy || obj === null || (escrita && !texto.trim())}>
          {escrita ? 'Dar pista' : 'Ya he dicho la pista'}
        </button>
      </form>
      <details class="wl-normas">
        <summary>Normas para la pista</summary>
        <ul>
          <li>Una sola idea, que exista (aunque sea ficción) y relacionada con la carta.</li>
          <li>Ni palabras de la carta ni sinónimos. Nada de números ni porcentajes.</li>
          <li>Mejor corta, sin «muy» ni «un poco», y con nombres propios.</li>
          <li>Después de dar la pista, ¡ni una palabra ni una mueca!</li>
        </ul>
      </details>
    </section>
  );
}

function EsperaPista({ room, s, team }) {
  const elegido = parElegido(s);
  const [izq, der] = espectro(s);
  return (
    <section class="card center">
      <p><b>{nombre(room, s.psiquico)}</b> {team === s.equipo ? '(de tu equipo)' : '(rival)'} está {elegido === null ? 'eligiendo la carta' : 'pensando una pista'}…</p>
      <Dial izq={izq} der={der} valor={50} oculto />
    </section>
  );
}

// ---------- fase de equipo: el dial compartido ----------

function FaseEquipo({ net, code, room, uid, s, team }) {
  const [izq, der] = espectro(s);
  const mio = team === s.equipo;
  const soyPsiquico = uid === s.psiquico;
  const solo = psiquicoSolo(s, room.players);
  const puedo = mio && (!soyPsiquico || solo);
  const envio = useEnvioDial((v) => A.moverDial(net, code, v));
  const [busy, setBusy] = useState(false);
  const [ultimo, setUltimo] = useState(null);
  const fijar = () => {
    setBusy(true);
    A.fijarDial(net, code, team, ultimo ?? s.dial ?? 50, room.players).finally(() => setBusy(false));
  };
  return (
    <section class="card">
      <Pista s={s} />
      <Dial izq={izq} der={der} valor={s.dial ?? 50} editable={puedo}
        onMover={(v) => { setUltimo(v); envio.mover(v); }} onSoltar={(v) => { setUltimo(v); envio.soltar(v); }} />
      {puedo && (
        <>
          <p class="hint center">{soyPsiquico ? 'Pasa el móvil a tu equipo: ' : ''}Discutid y girad el dial entre todos (lo ve todo el mundo). Sin hablar de números.</p>
          <button class="btn btn-primary btn-big" data-act="fijar" disabled={busy} onClick={fijar}>¡Lo dejamos aquí!</button>
        </>
      )}
      {mio && !puedo && <p class="wl-aviso center">🤐 Eres el Psíquico: ni una palabra ni una mueca hasta la revelación.</p>}
      {!mio && <p class="hint center">Turno del {EQUIPO[s.equipo]}. Mientras deciden… ¡envenenad su mente con malas ideas! 😈</p>}
    </section>
  );
}

// ---------- fase de izquierda / derecha ----------

function FaseLado({ net, code, room, s, team }) {
  const [izq, der] = espectro(s);
  const rival = team === other(s.equipo);
  const [busy, setBusy] = useState(false);
  const elegir = (lado) => { setBusy(true); A.elegirLado(net, code, team, lado).finally(() => setBusy(false)); };
  return (
    <section class="card">
      <Pista s={s} />
      <Dial izq={izq} der={der} valor={s.dialFinal ?? s.dial} />
      {rival ? (
        <>
          <p class="center">El {EQUIPO[s.equipo]} lo ha dejado ahí. ¿El centro de la diana está más a la izquierda o más a la derecha?</p>
          <div class="row">
            <button class="btn btn-big" data-lado="izq" disabled={busy} onClick={() => elegir('izq')}>◀ Más «{izq}»</button>
            <button class="btn btn-big" data-lado="der" disabled={busy} onClick={() => elegir('der')}>Más «{der}» ▶</button>
          </div>
          <p class="hint center">Si aciertas, tu equipo gana 1 punto (salvo que hayan dado en el centro).</p>
        </>
      ) : <p class="hint center">El {EQUIPO[other(s.equipo)]} está decidiendo si la diana está a la izquierda o a la derecha…</p>}
    </section>
  );
}

function Revelando({ room, s }) {
  const [izq, der] = espectro(s);
  return (
    <section class="card center">
      <Pista s={s} />
      <Dial izq={izq} der={der} valor={s.dialFinal ?? s.dial} lado={s.lado} />
      <p>Abriendo la pantalla… <small class="hint">(lo hace el móvil de {nombre(room, s.psiquico)})</small></p>
    </section>
  );
}

// ---------- resultado ----------

const TITULO = { 4: '¡En el centro!', 3: '¡Muy cerca!', 2: '¡Dentro!', 0: 'Fuera de la diana' };

export function ResultadoTurno({ room, r }) {
  if (!r) return null;
  const [izq, der] = A.par(r.par) || ['', ''];
  const O = other(r.equipo);
  return (
    <section class={`card wl-resultado result-${r.equipo}`}>
      <h1>{TITULO[r.puntos]}</h1>
      <p><Tag team={r.equipo} /> +{r.puntos} · pista de {nombre(room, r.psiquico)}</p>
      {r.pista ? <div class="wl-pista">«{r.pista}»</div> : null}
      <Dial izq={izq} der={der} valor={r.dial} objetivo={r.objetivo} lado={r.lado} />
      {r.lado && (
        <p><Tag team={O} /> apostó {r.lado === 'izq' ? '◀ izquierda' : 'derecha ▶'}: {r.puntos === 4 ? 'no puntúa (diana en el centro)' : r.ladoOk ? '¡acierto, +1!' : 'fallo'}</p>
      )}
      {r.remontada && <p class="wl-aviso">🔥 ¡Remontada! El {EQUIPO[r.remontada]} ha dado en el centro y sigue perdiendo: vuelve a jugar.</p>}
      {r.desempate && <p class="wl-aviso">⚡ ¡Empate! Muerte súbita: un turno más para cada equipo.</p>}
    </section>
  );
}

function Resultado({ net, code, room, s }) {
  const [busy, setBusy] = useState(false);
  const sig = s.result?.siguiente;
  return (
    <>
      <ResultadoTurno room={room} r={s.result} />
      <button class="btn btn-primary btn-big" data-act="siguiente" disabled={busy}
        onClick={() => { setBusy(true); A.siguienteTurno(net, code, room).finally(() => setBusy(false)); }}>
        Siguiente turno ({EQUIPO[sig]})
      </button>
      <p class="hint center">Cualquiera puede pulsar cuando estéis listos.</p>
    </>
  );
}

function FinPartida({ room, s, onVolverALaSala }) {
  return (
    <>
      <section class={`card winner team-bg-${s.winner}`}>
        <span class="label">Fin de la partida</span>
        <h1>¡Gana el {EQUIPO[s.winner]}!</h1>
        <Marcador s={s} />
      </section>
      <ResultadoTurno room={room} r={s.result} />
      <button class="btn btn-primary btn-big" onClick={onVolverALaSala}>Volver a la sala para otra partida</button>
    </>
  );
}

// ---------- Tablero para pantallas (tele, tablet en la mesa) ----------
// Solo información pública: espectro, pista, dial en directo y marcador. La diana, al revelar.
export function Tablero({ room }) {
  const s = room.state || {};
  const [izq, der] = espectro(s);
  const fin = s.phase === 'resultado' || s.phase === 'gameEnd';
  const r = s.result;
  const texto = {
    pista: parElegido(s) === null ? `${nombre(room, s.psiquico)} está eligiendo la carta…` : `${nombre(room, s.psiquico)} está pensando una pista…`,
    equipo: `El ${EQUIPO[s.equipo]} gira el dial`,
    lado: `El ${EQUIPO[other(s.equipo)]} decide: ¿izquierda o derecha?`,
    revelar: 'Abriendo la pantalla…',
  }[s.phase];
  return (
    <div class="board wl-board">
      <div class="board-top">
        <span class="board-round">{s.equipo && <Tag team={fin ? r?.equipo : s.equipo} />} Turno {s.turno}</span>
        <Marcador s={s} />
      </div>
      {s.phase === 'gameEnd' && <h1 class={`board-winner team-bg-${s.winner}`}>¡Gana el {EQUIPO[s.winner]}!</h1>}
      {s.desempate && s.phase !== 'gameEnd' && <p class="wl-aviso center">⚡ Muerte súbita</p>}
      {texto && <p class="wl-board-fase">{texto}</p>}
      {(s.phase === 'equipo' || s.phase === 'lado' || s.phase === 'revelar') && <Pista s={s} />}
      {fin && r?.pista && <div class="wl-pista">«{r.pista}»</div>}
      <div class="wl-board-dial">
        {fin && r ? (
          <Dial izq={(A.par(r.par) || [])[0]} der={(A.par(r.par) || [])[1]} valor={r.dial} objetivo={r.objetivo} lado={r.lado} />
        ) : (
          <Dial izq={izq} der={der} valor={s.phase === 'equipo' ? s.dial ?? 50 : s.dialFinal ?? 50} oculto lado={s.lado} />
        )}
      </div>
      {fin && r && (
        <p class="wl-board-fase">
          <Tag team={r.equipo} /> {TITULO[r.puntos]} +{r.puntos}
          {r.lado && r.puntos < 4 && <> · <Tag team={other(r.equipo)} /> {r.ladoOk ? '+1' : 'falla'}</>}
          {r.remontada && ' · 🔥 ¡Remontada!'}
        </p>
      )}
    </div>
  );
}
