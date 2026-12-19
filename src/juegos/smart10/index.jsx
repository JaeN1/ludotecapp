// Pantallas de Smart10 una vez lanzada la partida: el móvil (por defecto) y la tele (Tablero).
import { useEffect, useRef, useState } from 'preact/hooks';
import QRCode from 'qrcode';
import './smart10.css';
import { BotonConfirmar, Lienzo } from '../../nucleo/ui.jsx';
import { gestiona } from '../../nucleo/permisos.js';
import * as L from './logica.js';
import * as A from './acciones.js';
import { COLORES, TIPOS, opcionesDe, preguntaDe, textoValor } from './preguntas.js';

const PALETA = ['#ff7a5c', '#3cc9b8', '#ffd166', '#b79bff', '#7db8ff', '#8be070', '#ff9ad1', '#e0c9a6'];
const EQUIPO = { A: 'var(--team-a)', B: 'var(--team-b)', C: 'var(--team-c)', D: 'var(--team-d)' };
const colorDe = (s, b) => (L.porEquipos(s) ? EQUIPO[b] : PALETA[Math.max(0, L.ordenDe(s).indexOf(b)) % PALETA.length]);
const nombreDe = (s, room, b) => (L.porEquipos(s) ? `Equipo ${b}` : room.players?.[b]?.name || '¿?');

export default function Smart10({ net, code, room, uid, onVolverALaSala }) {
  const s = room.state || {};
  const preg = preguntaDe(s.preg);
  const yo = L.bandoDe(s, room.players, uid);
  const dentro = L.ordenDe(s).includes(yo);
  const p = { net, code, room, s, preg, yo, dentro, admin: gestiona(net, room) };
  const pedida = useRef(null);
  // Pone la pregunta el primer móvil que llega; si no se puede, se reintenta
  useEffect(() => {
    const k = `${s.gameId}-${s.mov}`;
    if (s.phase !== 'ronda' || s.preg || pedida.current === k) return;
    pedida.current = k;
    A.ponerPregunta(net, code).catch((e) => { console.error('[smart10]', e); pedida.current = null; });
  }, [s.phase, s.preg, s.mov]);
  useEffect(() => { if (s.preg) A.apuntarVista(s.preg); }, [s.preg]);

  return (
    <main class="screen s10">
      <Marcador {...p} />
      {!dentro && s.phase !== 'gameEnd' && <p class="s10-aviso">Entras en la siguiente pregunta. Mientras, ¡a ver cuántas sabes!</p>}
      {s.phase === 'gameEnd' && <Ganador {...p} />}
      {!preg ? <p class="hint center">Sacando una pregunta…</p>
        : s.phase === 'ronda' ? <Ronda key={s.preg} {...p} /> : <Fin {...p} onVolverALaSala={onVolverALaSala} />}
    </main>
  );
}

// ---------- piezas ----------

function Marcador({ s, room, yo }) {
  return (
    <ul class="s10-marcador" aria-label={`Puntos. Se juega a ${s.cfg?.meta}`}>
      {L.ordenDe(s).map((b) => {
        const g = s.phase === 'ronda' ? L.ganadas(s, b) : 0;
        const f = s.phase === 'ronda' ? s.fuera?.[b] : null;
        return (
          <li key={b} class={`${s.turno === b ? 'turno' : ''}${f ? ' fuera' : ''}`} style={{ '--b': colorDe(s, b) }} data-bando={nombreDe(s, room, b)}>
            <span class="s10-nombre">{nombreDe(s, room, b)}</span>
            <span class="s10-pts"><b>{s.puntos?.[b] ?? 0}</b>{g > 0 && <i>+{g}</i>}{f && <small>{f === 'fallo' ? '✗ falló' : 'pasó'}</small>}{b === yo && <em>tú</em>}</span>
          </li>
        );
      })}
      <li class="s10-meta">a {s.cfg?.meta}</li>
    </ul>
  );
}

function Tipo({ preg }) {
  const t = TIPOS[preg.tipo];
  return <span class="s10-tipo" style={{ '--t': t.color }}>{t.nombre}</span>;
}

const Muestra = ({ c }) => <span class="s10-muestra" style={{ background: COLORES[c] }} aria-hidden="true" />;

function Valor({ preg, v }) {
  return <>{preg.tipo === 'color' && <Muestra c={v} />}{textoValor(preg, v)}</>;
}

// Una de las 10 respuestas. Tapada, es un botón si puedo responder; destapada, enseña si acertaron y la respuesta.
function Casilla({ s, room, preg, i, elegida, onElegir, todo }) {
  const r = preg.respuestas[i];
  const a = L.abierta(s, i);
  const puedo = !a && onElegir;
  const clase = a ? (a.ok ? 'ok' : 'mal') : todo ? 'vista' : 'tapada';
  return (
    <button class={`s10-casilla ${clase}${elegida ? ' elegida' : ''}`} data-i={i} disabled={!puedo} aria-pressed={puedo ? !!elegida : undefined}
      style={a ? { '--b': colorDe(s, a.b) } : undefined} onClick={puedo ? () => onElegir(i) : undefined}>
      <span class="s10-ficha" aria-hidden="true">{a ? (a.ok ? '✓' : '✗') : ''}</span>
      <span class="s10-texto">
        <span class="s10-resp">{r.t}</span>
        {(a || todo) && <span class="s10-valor"><Valor preg={preg} v={r.v} />{a && <em> · {nombreDe(s, room, a.b)}</em>}</span>}
      </span>
    </button>
  );
}

function Tablilla({ preg, ...p }) {
  return (
    <div class="s10-caja">
      <div class="s10-pregunta"><Tipo preg={preg} /><h1>{preg.pregunta}</h1></div>
      <div class="s10-casillas">
        {preg.respuestas.map((_, i) => <Casilla key={i} preg={preg} i={i} {...p} elegida={p.elegida === i} />)}
      </div>
    </div>
  );
}

// Lo último que ha pasado, con el botón para dar por buena una respuesta abierta que la app no ha reconocido
function Ultima({ net, code, s, room, preg, yo, admin }) {
  const u = s.ultima;
  const [busy, setBusy] = useState(false);
  if (!u) return null;
  const quien = nombreDe(s, room, u.b);
  if (u.paso) return <p class="s10-ultima" role="status"><b>{quien}</b> pasa y guarda sus fichas.</p>;
  const r = preg.respuestas[u.i];
  const dijo = preg.tipo === 'vf' ? r.t : `${r.t}: «${u.dicho}»`;
  const puedo = !u.ok && preg.tipo === 'abierta' && (yo !== u.b || admin);
  return (
    <div class={`s10-ultima ${u.ok ? 'ok' : 'mal'}`} role="status">
      <p><b>{quien}</b> · {dijo} {u.ok ? '✓ ¡Bien!' : <>✗ Era <b>{preg.tipo === 'vf' ? 'falsa' : textoValor(preg, r.v)}</b></>}</p>
      {puedo && <button class="btn btn-small" data-act="dar-por-buena" disabled={busy}
        onClick={() => { setBusy(true); A.darPorBuena(net, code, s.mov).finally(() => setBusy(false)); }}>Era correcta: darla por buena</button>}
    </div>
  );
}

// ---------- la pregunta en juego ----------

function Ronda(p) {
  const { net, code, room, s, preg, yo, dentro, admin } = p;
  const [elegida, setElegida] = useState(null);
  const [busy, setBusy] = useState(false);
  const mio = dentro && s.turno === yo;
  useEffect(() => { setElegida(null); }, [s.mov]);
  const hacer = (fn) => { setBusy(true); fn().catch((e) => console.error('[smart10]', e)).finally(() => setBusy(false)); };
  const turno = nombreDe(s, room, s.turno);
  const nadie = L.ausente(s, room.players, s.turno);
  const g = L.ganadas(s, yo);
  return (
    <>
      <Ultima {...p} />
      <Tablilla s={s} room={room} preg={preg} elegida={elegida} onElegir={mio && !busy ? (i) => setElegida(i === elegida ? null : i) : null} />
      {mio ? (
        <section class="s10-panel" aria-label="Tu turno">
          {elegida === null || L.abierta(s, elegida) ? (
            <>
              <p class="s10-tuturno">{L.porEquipos(s) ? '¡Os toca!' : '¡Te toca!'} <small>{TIPOS[preg.tipo].ayuda}: toca una respuesta, o pasa.</small></p>
              <button class="btn btn-big" data-act="pasar" disabled={busy} onClick={() => hacer(() => A.pasar(net, code, yo, s.mov))}>
                {g ? `Pasar y guardar ${g} ${g === 1 ? 'punto' : 'puntos'}` : 'Pasar'}
              </button>
            </>
          ) : (
            <Responder key={elegida} s={s} preg={preg} i={elegida} busy={busy} onCancelar={() => setElegida(null)}
              onEnviar={(valor) => hacer(() => A.responder(net, code, { b: yo, i: elegida, valor, dicho: textoValor(preg, valor), mov: s.mov }))} />
          )}
        </section>
      ) : (
        <section class="s10-panel espera">
          <p>Turno de <b style={{ color: colorDe(s, s.turno) }}>{turno}</b>
            {dentro && s.fuera?.[yo] && <small>{s.fuera[yo] === 'fallo' ? 'Has fallado: fuera hasta la siguiente pregunta.' : `Has pasado: ${g} ${g === 1 ? 'punto guardado' : 'puntos guardados'}.`}</small>}</p>
          {(nadie || admin) && (
            <BotonConfirmar class="link" label={nadie ? `${turno} no está conectado: pasar por ${L.porEquipos(s) ? 'ellos' : 'él o ella'}` : 'Saltar su turno'}
              confirm="¿Seguro? Cuenta como pasar" disabled={busy} onConfirm={() => hacer(() => A.pasar(net, code, s.turno, s.mov))} />
          )}
        </section>
      )}
      {admin && (
        <div class="center">
          <BotonConfirmar class="link" label="Cambiar esta pregunta por otra" confirm="¿Cambiarla? (nadie suma)"
            disabled={busy} onConfirm={() => hacer(() => A.cambiarPregunta(net, code))} />
        </div>
      )}
    </>
  );
}

function Responder({ s, preg, i, busy, onEnviar, onCancelar }) {
  const [v, setV] = useState('');
  const campo = useRef(null);
  const panel = useRef(null);
  const r = preg.respuestas[i];
  const ops = opcionesDe(preg);
  const escrita = preg.tipo === 'numero' || preg.tipo === 'abierta';
  useEffect(() => { campo.current?.focus({ preventScroll: true }); panel.current?.scrollIntoView?.({ block: 'nearest' }); }, []);
  // En «orden», los puestos ya destapados no se pueden repetir
  const gastados = preg.tipo === 'orden' ? preg.respuestas.filter((_, k) => L.abierta(s, k)).map((x) => x.v) : [];
  const listo = preg.tipo === 'vf' || (preg.tipo === 'numero' ? /\d/.test(v) : String(v).trim() !== '');
  const enviar = (e) => { e.preventDefault(); if (listo && !busy) onEnviar(preg.tipo === 'vf' ? true : v); };
  return (
    <form class="s10-responder" ref={panel} onSubmit={enviar}>
      <p class="s10-tuturno">{r.t}{preg.tipo === 'vf' && <small>¿Seguro que es verdadera? Si no, pierdes las fichas de esta pregunta.</small>}</p>
      {ops && (
        <div class={`s10-ops s10-ops-${preg.tipo}`}>
          {ops.map((o) => (
            <button type="button" key={o} data-op={o} class={v === o ? 'on' : ''} aria-pressed={v === o} disabled={gastados.includes(o)} onClick={() => setV(o)}>
              {preg.tipo === 'siglo' ? o : preg.tipo === 'orden' ? `${o}.º` : preg.tipo === 'decada' ? o : <Valor preg={preg} v={o} />}
            </button>
          ))}
        </div>
      )}
      {escrita && (
        <input ref={campo} name="respuesta" maxLength={40} autocomplete="off" autocorrect="off" spellcheck={false}
          inputMode={preg.tipo === 'numero' ? 'numeric' : 'text'} placeholder={preg.tipo === 'numero' ? 'Número exacto' : 'Tu respuesta'}
          aria-label={`Respuesta para ${r.t}`} value={v} onInput={(e) => setV(e.currentTarget.value)} />
      )}
      <div class="row">
        <button type="button" class="btn" data-act="cancelar" disabled={busy} onClick={onCancelar}>Volver</button>
        <button class="btn btn-primary" data-act="responder" disabled={!listo || busy}>{preg.tipo === 'vf' ? 'Es verdadera' : 'Responder'}</button>
      </div>
    </form>
  );
}

// ---------- fin de la pregunta y de la partida ----------

function Suma({ s, room }) {
  const orden = [...L.ordenDe(s)].sort((a, b) => (s.puntos[b] ?? 0) - (s.puntos[a] ?? 0));
  return (
    <ol class="s10-suma">
      {orden.map((b) => (
        <li key={b} style={{ '--b': colorDe(s, b) }}><span>{nombreDe(s, room, b)}</span><i>+{s.result?.suma?.[b] ?? 0}</i><b>{s.puntos[b] ?? 0}</b></li>
      ))}
    </ol>
  );
}

function Fin(p) {
  const { net, code, room, s, preg, onVolverALaSala } = p;
  const [busy, setBusy] = useState(false);
  return (
    <>
      <Ultima {...p} />
      <section class="card"><h2>{s.phase === 'gameEnd' ? 'Así ha quedado' : 'Puntos de esta pregunta'}</h2><Suma s={s} room={room} />
        {s.result?.empate && <p class="s10-aviso">⚡ ¡Empate en cabeza! Se juega otra pregunta.</p>}</section>
      {s.phase === 'gameEnd'
        ? <button class="btn btn-primary btn-big" data-act="volver-sala" onClick={onVolverALaSala}>Volver a la sala para otra partida</button>
        : <button class="btn btn-primary btn-big" data-act="siguiente" disabled={busy}
            onClick={() => { setBusy(true); A.siguienteRonda(net, code, room).finally(() => setBusy(false)); }}>Siguiente pregunta</button>}
      <Tablilla s={s} room={room} preg={preg} todo />
    </>
  );
}

const Ganador = ({ s, room }) => (
  <section class="card winner s10-ganador" style={{ '--b': colorDe(s, s.winner) }}>
    <span class="label">Fin de la partida</span>
    <h1>¡Gana {L.porEquipos(s) ? 'el ' : ''}{nombreDe(s, room, s.winner)}!</h1>
  </section>
);

// ---------- Tablero para la tele: la caja con las 10 fichas alrededor de la pregunta, sin scroll ----------

function useQR(link) {
  const [qr, setQr] = useState(null);
  useEffect(() => { QRCode.toDataURL(link, { margin: 1, width: 240, color: { dark: '#1d1b2e', light: '#ffffff' } }).then(setQr).catch(() => {}); }, [link]);
  return qr;
}

export function Tablero({ room, code }) {
  const s = room.state || {};
  const preg = preguntaDe(s.preg);
  const qr = useQR(`${location.origin}${location.pathname}#/sala/${code}`);
  const todo = s.phase !== 'ronda';
  const u = s.ultima;
  const equipos = L.porEquipos(s);
  return (
    <Lienzo class="s10-tele">
      <div class="s10-tele-caja">
        {preg && preg.respuestas.map((r, i) => {
          const a = L.abierta(s, i);
          const ang = ((-90 + i * 36) * Math.PI) / 180;
          // El tamaño cuenta ya con la respuesta, para que no cambie al destaparla
          const largo = Math.max(r.t.length, textoValor(preg, r.v).length) + Math.min(r.t.length, textoValor(preg, r.v).length) / 2;
          return (
            <div key={i} data-i={i} class={`s10-tele-casilla ${a ? (a.ok ? 'ok' : 'mal') : todo ? 'vista' : 'tapada'}${u?.i === i ? ' ultima' : ''}${largo > 36 || /\S{14}/.test(`${r.t} ${r.v}`) ? ' muy-larga' : largo > 22 ? ' larga' : ''}`}
              style={{ left: `${660 + 500 * Math.cos(ang)}px`, top: `${516 + 408 * Math.sin(ang)}px`, '--b': a ? colorDe(s, a.b) : undefined }}>
              <span class="s10-ficha">{a ? (a.ok ? '✓' : '✗') : ''}</span>
              <span class="s10-texto"><span class="s10-resp">{r.t}</span>
                {(a || todo) && <span class="s10-valor"><Valor preg={preg} v={r.v} /></span>}</span>
            </div>
          );
        })}
        <div class="s10-tele-centro" style={{ '--t': preg ? TIPOS[preg.tipo].color : 'var(--line)' }}>
          {preg ? <><Tipo preg={preg} /><h1 class={preg.pregunta.length > 60 ? 'larga' : ''}>{preg.pregunta}</h1></> : <h1>Sacando una pregunta…</h1>}
        </div>
      </div>
      <aside class="s10-tele-lado">
        <header><b>Smart10</b><span>Pregunta {s.ronda} · a {s.cfg?.meta}</span></header>
        <ul class={`s10-tele-puntos n${L.ordenDe(s).length}`}>
          {L.ordenDe(s).map((b) => {
            const g = L.ganadas(s, b);
            const f = s.phase === 'ronda' ? s.fuera?.[b] : null;
            const moviles = equipos ? L.movilesDe(s, room.players, b) : [];
            return (
              <li key={b} data-bando={nombreDe(s, room, b)} style={{ '--b': colorDe(s, b) }}
                class={`${s.turno === b ? 'turno' : ''}${f ? ' fuera' : ''}${s.winner === b ? ' gana' : ''}`}>
                <div><span class="s10-nombre">{nombreDe(s, room, b)}</span>
                  {equipos && <small>{moviles.map((m, k) => <span key={m.uid} class={m.online === false ? 'off' : ''}>{k > 0 && ', '}{m.name}</span>)}{!moviles.length && 'Sin nadie'}</small>}</div>
                {f ? <em>{f === 'fallo' ? '✗' : `pasa${g ? ` +${g}` : ''}`}</em> : g > 0 && <i>+{g}</i>}
                <b>{s.puntos?.[b] ?? 0}</b>
              </li>
            );
          })}
        </ul>
        <div class="s10-tele-fase" role="status">
          {s.phase === 'gameEnd' ? <h2>🏆 ¡Gana {equipos ? 'el ' : ''}{nombreDe(s, room, s.winner)}!</h2>
            : s.result?.empate ? <h2>⚡ ¡Empate! Otra pregunta</h2>
            : s.phase === 'fin' ? <h2>Fin de la pregunta</h2>
            : s.turno && <h2>Turno de <span style={{ color: colorDe(s, s.turno) }}>{nombreDe(s, room, s.turno)}</span></h2>}
          {u && preg && <p>{nombreDe(s, room, u.b)} {u.paso ? 'pasa' : <>{preg.tipo === 'vf' ? `elige ${preg.respuestas[u.i].t}` : `dice «${u.dicho}»`} {u.ok ? '✓' : '✗'}</>}</p>}
        </div>
        <footer>{qr && <img src={qr} alt={`QR de la sala ${code}`} />}<div><span class="label">¿Llegas tarde? Únete</span><b>{code}</b></div></footer>
      </aside>
    </Lienzo>
  );
}
