// Pantallas de Unánimo una vez lanzada la partida.
// El núcleo se encarga de la sala, los asientos y el lanzamiento; aquí solo vive el juego.
import { useEffect, useRef, useState } from 'preact/hooks';
import { BotonConfirmar, Lienzo } from '../../nucleo/ui.jsx';
import { gestiona } from '../../nucleo/permisos.js';
import * as L from './logica.js';
import * as A from './acciones.js';
import { aviso, limpias, normal, parecidas } from './texto.js';
import './unanimo.css';

const { orderOf, nameOf, gruposDe, puntosGrupo, puntosCarta, totalDe, quedanA } = L;

// Un color por palabra acertada (claros, para leer el texto oscuro encima)
const COLORES = ['#ffd166', '#5fd6c4', '#ff8fa3', '#8ecbff', '#b7e36a', '#d3a6ff', '#ffab66', '#7ee0a1', '#f7a1dc', '#a9b8ff', '#e6d08a', '#6fdcf0', '#ffc2a1', '#c9e8a0', '#e0b5c8', '#9fd8c0'];
const color = (g) => (g?.c === undefined ? undefined : COLORES[g.c % COLORES.length]);
const puntosTxt = (n) => `${n} ${n === 1 ? 'punto' : 'puntos'}`;

export default function Unanimo(props) {
  const { net, code, room, uid, secret, onVolverALaSala } = props;
  const s = room.state || {};
  const juega = orderOf(s).includes(uid);
  const mias = A.misPalabras(secret, s);
  const manda = gestiona(net, room);
  const act = useAccion();
  const ctx = { net, code, room, s, uid, secret, mias, juega, manda, ...act };
  useIncorporarme(ctx);
  useSobras(ctx);
  return (
    <main class="screen un">
      <Tema s={s} />
      {!juega && <p class="hint center">{room.players?.[uid] && s.phase !== 'gameEnd' ? 'Entras en la siguiente carta. Mientras, puedes mirar.' : 'Estás mirando la partida.'}</p>}
      {s.phase === 'escribir' && <Escribir key={L.cartaKey(s)} {...ctx} />}
      {s.phase === 'decir' && <Decir {...ctx} />}
      {s.phase === 'cartaEnd' && <FinCarta {...ctx} />}
      {s.phase === 'gameEnd' && <FinPartida {...ctx} onVolverALaSala={onVolverALaSala} />}
      {act.error && <p class="error" role="alert">{act.error}</p>}
      {s.phase !== 'escribir' && <Tarjetas s={s} room={room} uid={uid} />}
      {manda && (
        <div class="center un-gestion">
          {s.phase === 'escribir' && <BotonConfirmar class="link" label="Cambiar de tema" confirm="¿Otro tema? Se borra lo escrito" onConfirm={() => act.hacer(() => A.cambiarTema(net, code, s, room))} />}
          {s.phase === 'decir' && <BotonConfirmar class="link" label="Saltar turno" confirm="¿Saltar este turno?" onConfirm={() => act.hacer(() => A.saltar(net, code, s, room))} />}
          {s.phase === 'decir' && <BotonConfirmar class="link" label="Terminar esta carta" confirm="¿Terminar ya? Lo que falta no puntúa" onConfirm={() => act.hacer(() => A.terminarCarta(net, code, s))} />}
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
      .catch((e) => { console.error('[unanimo]', e); setError('No se ha podido enviar. Comprueba la conexión y vuelve a intentarlo.'); })
      .finally(() => setBusy(false));
  };
  return { busy, hacer, error };
}

// Si la mesa siguió sin mí, al volver entro con lo que tenía escrito
function useIncorporarme({ net, code, s, uid, mias, juega }) {
  const falta = juega && s.phase === 'decir' && s.n?.[uid] === undefined && mias.length > 0;
  useEffect(() => { if (falta) A.incorporarme(net, code, s, mias.length).catch((e) => console.error('[unanimo]', e)); }, [falta]);
}

// Al acabar la carta, mis palabras sin decir salen tachadas para todos
function useSobras({ net, code, s, uid, mias, juega }) {
  const usadas = L.usadasDe(s, uid);
  const sobras = Object.fromEntries(mias.map((t, i) => [i, t]).filter(([i]) => i < (s.n?.[uid] || 0) && !usadas.includes(i)));
  const toca = juega && s.phase === 'cartaEnd' && !s.sobras?.[uid] && Object.keys(sobras).length > 0;
  useEffect(() => { if (toca) A.mostrarSobras(net, code, s, sobras).catch((e) => console.error('[unanimo]', e)); }, [toca]);
}

// Cuenta atrás local: cada dispositivo cuenta desde que ve la carta (y no se reinicia al recargar)
function useCuenta(s) {
  const [, tic] = useState(0);
  const activa = s.phase === 'escribir' && s.tiempo > 0;
  const k = activa ? `unanimo-${L.cartaKey(s)}` : '';
  const ini = useRef({});
  if (activa && ini.current.k !== k) {
    let t = Number(sessionStorage.getItem(k));
    if (!t) { t = Date.now(); sessionStorage.setItem(k, String(t)); }
    ini.current = { k, t };
  }
  useEffect(() => {
    if (!activa) return undefined;
    const t = setInterval(() => tic((n) => n + 1), 250);
    return () => clearInterval(t);
  }, [k]);
  return activa ? Math.ceil(s.tiempo - (Date.now() - ini.current.t) / 1000) : null;
}

function Reloj({ quedan }) {
  if (quedan === null) return null;
  const q = Math.max(0, quedan);
  return <span class={`un-reloj${q <= 10 ? ' poco' : ''}`} data-quedan={q}>{Math.floor(q / 60)}:{String(q % 60).padStart(2, '0')}</span>;
}

function Tema({ s }) {
  return (
    <header class="un-tema">
      <span class="label">{L.esUltima(s) && s.carta > s.cartas ? 'Desempate' : `Carta ${s.carta} de ${s.cartas}`}</span>
      <h1 data-tema>{s.tema}</h1>
    </header>
  );
}

// ---------- 1. escribir ----------
function Escribir(ctx) {
  const { secret, juega, s, room, uid } = ctx;
  const quedan = useCuenta(s);
  if (juega && secret === undefined) return <p class="hint center">Cargando…</p>;
  return (
    <>
      {juega && <Formulario {...ctx} quedan={quedan} />}
      <Escribiendo s={s} room={room} uid={uid} />
      <SeguirSinEsperar {...ctx} quedan={quedan} />
    </>
  );
}

function Formulario({ net, code, s, uid, secret, quedan, busy, hacer }) {
  const [b, setB] = useState(() => { const x = A.miBorrador(secret, s) || []; return Array.from({ length: s.palabras }, (_, i) => x[i] || ''); });
  const refs = useRef([]);
  const pendiente = useRef(null);
  const enviado = s.n?.[uid] !== undefined;
  const van = limpias(b).length;
  // El borrador se guarda solo: si se recarga el móvil, no se pierde
  useEffect(() => {
    if (enviado) return undefined;
    pendiente.current = setTimeout(() => A.guardar(net, code, s, b).catch(() => {}), 500);
    return () => clearTimeout(pendiente.current);
  }, [b.join('\n'), enviado]);
  useEffect(() => { if (!enviado) A.contar(net, code, van).catch(() => {}); }, [van]);
  const enviar = () => { clearTimeout(pendiente.current); return hacer(() => A.enviar(net, code, s, b)); };
  // Se acabó el tiempo: se envía lo que haya (y se reintenta si falla la red)
  const fin = quedan !== null && quedan <= 0 && !enviado;
  useEffect(() => {
    if (!fin) return undefined;
    enviar();
    const t = setInterval(enviar, 3000);
    return () => clearInterval(t);
  }, [fin]);

  if (enviado) {
    return (
      <section class="card un-enviado">
        <h2>Tus palabras están listas</h2>
        <p class="un-fichas">{limpias(b).map((p) => <span key={p}>{p}</span>)}</p>
        {(quedan === null || quedan > 0) && <button class="btn btn-small" data-act="editar" disabled={busy} onClick={() => hacer(() => A.seguirEscribiendo(net, code, s))}>Seguir escribiendo</button>}
      </section>
    );
  }
  return (
    <form class="card un-form" onSubmit={(e) => { e.preventDefault(); }}>
      <div class="un-form-cab">
        <p class="hint">Escribe lo que crees que pondrán los demás.</p>
        <Reloj quedan={quedan} />
      </div>
      {b.map((v, i) => {
        const repe = v.trim() && limpias(b.slice(0, i)).length === limpias(b.slice(0, i + 1)).length;
        const av = repe && !aviso(v, s.tema) ? 'Repetida' : aviso(v, s.tema);
        return (
          <label key={i} class="un-hueco">
            <span>{i + 1}</span>
            <input value={v} maxLength={24} disabled={fin} autocomplete="off" enterkeyhint={i + 1 < b.length ? 'next' : 'done'} aria-label={`Palabra ${i + 1}`}
              ref={(el) => { refs.current[i] = el; }}
              onInput={(e) => { const x = e.currentTarget.value; setB((y) => y.map((z, j) => (j === i ? x : z))); }}
              onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); (refs.current[i + 1] || e.currentTarget)[i + 1 < b.length ? 'focus' : 'blur'](); } }} />
            {av && <em>{av}</em>}
          </label>
        );
      })}
      <button class="btn btn-primary btn-big" type="button" data-act="listo" disabled={busy || !van} onClick={enviar}>
        {van < s.palabras ? `Ya está, con ${van} de ${s.palabras}` : '¡Ya está!'}
      </button>
    </form>
  );
}

function Escribiendo({ s, room, uid }) {
  return (
    <ul class="un-van">
      {orderOf(s).map((u) => {
        const ok = s.n?.[u] !== undefined;
        return (
          <li key={u} class={`${ok ? 'ok' : ''}${L.online(room.players, u) ? '' : ' off'}`} data-van={nameOf(s, room.players, u)}>
            {nameOf(s, room.players, u)}{u === uid && <em> tú</em>} <b>{ok ? `✓ ${s.n[u]}` : s.van?.[u] || 0}</b>
          </li>
        );
      })}
    </ul>
  );
}

// Para no quedarse bloqueados por un móvil apagado. Quien falta entra solo si vuelve a tiempo.
function SeguirSinEsperar({ net, code, s, room, uid, juega, manda, quedan, busy, hacer }) {
  const faltan = orderOf(s).filter((u) => s.n?.[u] === undefined);
  const tarde = quedan !== null && quedan <= -4;
  const apagados = faltan.length > 0 && faltan.every((u) => !L.online(room.players, u));
  const yoListo = !juega || s.n?.[uid] !== undefined;
  if (!faltan.length || !Object.keys(s.n || {}).length || !yoListo || !(manda || tarde || apagados)) return null;
  return (
    <BotonConfirmar class="btn btn-small" disabled={busy} label={`Seguir sin esperar a ${faltan.map((u) => nameOf(s, room.players, u)).join(', ')}`}
      confirm="¿Seguir ya?" onConfirm={() => hacer(() => A.cerrarEscritura(net, code, s, room))} />
  );
}

// ---------- 2. decir ----------
function Decir(ctx) {
  const { net, code, s, room, uid, mias, juega, manda, busy, hacer } = ctx;
  const a = s.actual;
  const nom = (u) => nameOf(s, room.players, u);
  const dicha = a?.p?.[a.q]?.t;
  const usadas = L.usadasDe(s, uid);
  const n = s.n?.[uid] || 0;
  const libres = mias.map((t, i) => ({ t, i })).filter(({ i }) => i < n && !usadas.includes(i));
  const mia = a?.p?.[uid];
  const igual = a && a.q !== uid && !mia ? libres.find((x) => parecidas(x.t, dicha)) : null;
  const meToca = s.turno === uid;
  const turnoFuera = !L.online(room.players, s.turno);
  useEffect(() => { if (igual || (meToca && !a)) navigator.vibrate?.(100); }, [igual?.i, meToca && !a]);

  return (
    <>
      <Actual s={s} room={room} uid={uid}
        onQuitar={a && (a.q === uid || manda) ? (u) => hacer(() => A.quitar(net, code, s, u)) : null} />

      {a && (a.q === uid || manda || turnoFuera) && (
        <section class="un-cerrar">
          <button class="btn btn-primary btn-big" data-act="cerrar" disabled={busy} onClick={() => hacer(() => A.cerrar(net, code, s, room))}>
            {puntosGrupo(a) ? `Siguiente · ${puntosTxt(puntosGrupo(a))} cada uno` : 'Siguiente · nadie más la tiene'}
          </button>
          <div class="row">
            <button class="btn btn-small" data-act="retirar" disabled={busy} onClick={() => hacer(() => A.retirar(net, code, s))}>Elegir otra</button>
            <BotonConfirmar label="No vale" confirm="¿Anular? 0 puntos para todos" disabled={busy} onConfirm={() => hacer(() => A.cerrar(net, code, s, room, true))} />
          </div>
        </section>
      )}

      {igual && (
        <button class="btn btn-good btn-big un-yo" data-act="yo-tambien" disabled={busy} onClick={() => hacer(() => A.yoTambien(net, code, s, igual.i, igual.t))}>
          ¡Yo también! <small>{igual.t}</small>
        </button>
      )}
      {mia && a.q !== uid && (
        <p class="center un-marcada">Has marcado <b>{mia.t}</b>. <button class="link" data-act="desmarcar" disabled={busy} onClick={() => hacer(() => A.quitar(net, code, s, uid))}>Quitarla</button></p>
      )}

      {juega && (
        <section class={`card un-mias${meToca && !a ? ' activa' : ''}`}>
          <h2>{meToca && !a ? 'Di una palabra en voz alta y tócala'
            : a && a.q !== uid && !mia && libres.length ? (igual ? 'O marca otra, si la mesa la acepta' : '¿Tienes una parecida? Si la mesa la acepta, tócala')
            : 'Tus palabras'}</h2>
          <MisPalabras {...ctx}
            onTocar={meToca && !a ? (x) => hacer(() => A.decir(net, code, s, x.i, x.t))
              : a && a.q !== uid && !mia ? (x) => hacer(() => A.yoTambien(net, code, s, x.i, x.t)) : null} />
        </section>
      )}

      {!a && <Reabrir {...ctx} />}
      {!a && turnoFuera && !manda && (
        <button class="btn btn-small" data-act="saltar" disabled={busy} onClick={() => hacer(() => A.saltar(net, code, s, room))}>{nom(s.turno)} no está conectado: saltar su turno</button>
      )}
    </>
  );
}

// La palabra que está en la mesa y quién la tiene (o a quién le toca)
export function Actual({ s, room, uid, onQuitar }) {
  const nom = (u) => (u === uid ? 'Tú' : nameOf(s, room.players, u));
  const a = s.actual;
  if (!a) {
    const gs = gruposDe(s);
    const g = gs[gs.length - 1];
    return (
      <section class="card un-actual">
        <p class="un-turno" data-turno={nameOf(s, room.players, s.turno)}>{s.turno === uid ? <b>¡Te toca!</b> : <>Le toca a <b>{nom(s.turno)}</b></>}</p>
        {g && (
          <p class="un-ultima">Última: <span class={`un-p ${puntosGrupo(g) ? 'acierto' : 'sola'}`} style={{ '--c': color(g) }}>{g.p[g.q].t}</span>{' '}
            {puntosGrupo(g) ? `+${puntosGrupo(g)}` : g.x ? 'anulada' : 'solo la tenía uno'}</p>
        )}
      </section>
    );
  }
  const otros = Object.keys(a.p).filter((u) => u !== a.q).sort((x, y) => orderOf(s).indexOf(x) - orderOf(s).indexOf(y));
  return (
    <section class={`card un-actual con${otros.length > 5 ? ' muchos' : ''}`}>
      <p class="un-turno">{a.q === uid ? <>Has puesto</> : <><b>{nom(a.q)}</b> ha puesto</>}</p>
      <p class="un-palabra" data-palabra>{a.p[a.q].t}</p>
      <ul class="un-yotb">
        {otros.map((u) => (
          <li key={u} data-tambien={nameOf(s, room.players, u)}>
            <b>{nom(u)}</b><span class="un-con">{normal(a.p[u].t) === normal(a.p[a.q].t) ? ' también' : `: ${a.p[u].t}`}</span>
            {onQuitar && u !== uid && <button class="link" aria-label={`Quitar a ${nom(u)}`} onClick={() => onQuitar(u)}>✕</button>}
          </li>
        ))}
        {!otros.length && <li class="nadie">¿Alguien más?</li>}
      </ul>
    </section>
  );
}

// Cómo está cada hueco de la tarjeta de un jugador
function huecos(s, u) {
  const out = Array.from({ length: s.palabras }, (_, i) => (i < (s.n?.[u] || 0)
    ? (s.sobras?.[u]?.[i] ? { e: 'sola', t: s.sobras[u][i] } : { e: 'oculta' }) : { e: 'vacia' }));
  for (const g of gruposDe(s)) {
    const m = g.p?.[u];
    if (m && out[m.i]) out[m.i] = puntosGrupo(g) ? { e: 'acierto', t: m.t, c: color(g), pts: puntosGrupo(g) } : { e: g.x ? 'sola anulada' : 'sola', t: m.t };
  }
  const m = s.actual?.p?.[u];
  if (m && out[m.i]) out[m.i] = { e: 'actual', t: m.t };
  return out;
}

// Mi tarjeta: lo dicho, coloreado o tachado; lo que queda, para tocarlo
function MisPalabras({ net, code, s, uid, mias, busy, hacer, onTocar }) {
  const hs = huecos(s, uid);
  const gs = gruposDe(s);
  return (
    <ol class="un-lista">
      {mias.map((t, i) => {
        const h = hs[i];
        if (!h || h.e === 'vacia') return null;
        // Se cerró una palabra que yo tenía y no marqué: aún puedo sumarme
        const k = h.e === 'oculta' || (h.e === 'sola' && s.sobras?.[uid]?.[i]) ? gs.findIndex((g) => !g.x && !g.p[uid] && Object.values(g.p).some((m) => parecidas(m.t, t))) : -1;
        if (k >= 0) {
          return (
            <li key={i}><button class="un-p tarde" data-mia={t} data-act="sumarme" disabled={busy} onClick={() => hacer(() => A.sumarme(net, code, s, k, i, t))}>
              {t}<small>Ya ha salido: sumarme</small></button></li>
          );
        }
        return (
          <li key={i}>
            {h.e === 'oculta' && onTocar
              ? <button class="un-p libre" data-mia={t} disabled={busy} onClick={() => onTocar({ t, i })}>{t}</button>
              : <span class={`un-p ${h.e}`} data-mia={t} style={{ '--c': h.c }}>{t}{h.pts ? <small>+{h.pts}</small> : null}</span>}
          </li>
        );
      })}
    </ol>
  );
}

function Reabrir({ net, code, s, uid, manda, busy, hacer }) {
  const gs = gruposDe(s);
  const g = gs[gs.length - 1];
  if (!g || !(g.q === uid || manda) || !orderOf(s).includes(g.q)) return null;
  return <div class="center"><button class="link" data-act="reabrir" disabled={busy} onClick={() => hacer(() => A.reabrir(net, code, s))}>Reabrir «{g.p[g.q].t}»</button></div>;
}

// Una tarjeta por jugador: las palabras iguales, del mismo color
export function Tarjetas({ s, room, uid, tele }) {
  const fin = s.phase === 'cartaEnd' || s.phase === 'gameEnd';
  const orden = fin ? L.clasificacion(s).map((x) => x.uid) : orderOf(s);
  const col = orden.length <= 6 ? orden.length : Math.ceil(orden.length / 2);
  return (
    <div class={`un-tarjetas${tele ? ' tele' : ''}${orden.length > 6 ? ' dos' : ''}`} style={{ '--col': col }}>
      {orden.map((u) => {
        const p = puntosCarta(s, u);
        const cls = ['un-tarjeta', s.phase === 'decir' && s.turno === u && 'toca', !L.online(room.players, u) && 'off', L.winnersOf(s).includes(u) && 'gana'].filter(Boolean).join(' ');
        return (
          <section key={u} class={cls} data-tarjeta={nameOf(s, room.players, u)}>
            <header><b>{nameOf(s, room.players, u)}{u === uid && <em> tú</em>}</b>{fin && <span class="un-total" data-total={totalDe(s, u)}>{totalDe(s, u)}</span>}</header>
            <ol>
              {huecos(s, u).map((h, i) => (
                <li key={i} class={h.e} style={{ '--c': h.c }}>{h.t ? <span>{h.t}</span> : h.e === 'oculta' ? <i>?</i> : null}{h.pts ? <small>{h.pts}</small> : null}</li>
              ))}
            </ol>
            {fin && <footer>Carta: {p.palabras}{p.bonus ? <b> +{p.bonus} bonus</b> : null}</footer>}
          </section>
        );
      })}
    </div>
  );
}

// ---------- 3. resultados ----------
function Resultado({ s, room }) {
  const top = L.enCabeza(s).map((u) => nameOf(s, room.players, u));
  const ultima = L.esUltima(s);
  return (
    <>
      <p class="un-lider">{top.length > 4 ? `Empate entre ${top.length} jugadores` : top.length > 1 ? `Empatan ${top.slice(0, -1).join(', ')} y ${top[top.length - 1]}` : ultima ? `${top[0]} termina en cabeza` : `${top[0]} va en cabeza`} con {puntosTxt(L.clasificacion(s)[0]?.total || 0)}</p>
      {ultima && top.length > 1 && <p class="hint">⚡ Empate en cabeza: se juega otra carta y puede ganar cualquiera.</p>}
      {s.bonus && <p class="hint">Bonus de 5 a partir de {L.umbral(s.de)} puntos en la carta.</p>}
    </>
  );
}

function FinCarta(ctx) {
  const { net, code, s, room, uid, juega, busy, hacer } = ctx;
  const ultima = L.esUltima(s) && L.enCabeza(s).length === 1;
  // Solo enseño mi lista si aún puedo sumarme a algo que se me pasó
  const olvidada = juega && ctx.mias.some((t, i) => i < (s.n?.[uid] || 0) && !L.usadasDe(s, uid).includes(i)
    && gruposDe(s).some((g) => !g.x && !g.p[uid] && Object.values(g.p).some((m) => parecidas(m.t, t))));
  return (
    <>
      <section class="card center"><h2>Fin de la carta</h2><Resultado s={s} room={room} /></section>
      {olvidada && <section class="card un-mias activa"><h2>Se te ha pasado una</h2><MisPalabras {...ctx} /></section>}
      <button class="btn btn-primary btn-big" data-act="siguiente" disabled={busy} onClick={() => hacer(() => A.siguiente(net, code, s, room))}>
        {ultima ? 'Ver quién gana' : 'Siguiente carta'}
      </button>
      <Reabrir {...ctx} />
    </>
  );
}

function FinPartida({ s, room, onVolverALaSala }) {
  const w = L.winnersOf(s);
  return (
    <>
      <section class="card winner">
        <span class="label">Fin de la partida</span>
        <h1>¡Gana {w.map((u) => nameOf(s, room.players, u)).join(' y ')}!</h1>
        <p class="hint">Con {puntosTxt(totalDe(s, w[0]))}: quien mejor piensa como los demás.</p>
      </section>
      <button class="btn btn-primary btn-big" onClick={onVolverALaSala}>Volver a la sala para otra partida</button>
    </>
  );
}

// ---------- Tablero para pantallas (tele, tablet en la mesa) ----------
// Lienzo fijo escalado: todo cabe sin scroll, también con 12 jugadores. Solo información pública.
export function Tablero({ room, code }) {
  const s = room.state || {};
  const quedan = useCuenta(s);
  const w = L.winnersOf(s).map((u) => nameOf(s, room.players, u));
  return (
    <Lienzo class="un-tele">
      <div class="un-tele-cab">
        <Tema s={s} />
        <div class="un-tele-centro">
          {s.phase === 'escribir' && (quedan === null ? <p class="un-turno">Escribid vuestras palabras</p> : <Reloj quedan={quedan} />)}
          {s.phase === 'decir' && <Actual s={s} room={room} />}
          {s.phase === 'cartaEnd' && <Resultado s={s} room={room} />}
          {s.phase === 'gameEnd' && <h1 class="un-gana">¡Gana {w.join(' y ')}!</h1>}
        </div>
        <div class="un-tele-sala"><span class="label">Sala</span><b>{code}</b></div>
      </div>
      {s.phase === 'escribir' ? <Escribiendo s={s} room={room} /> : <Tarjetas s={s} room={room} tele />}
    </Lienzo>
  );
}
