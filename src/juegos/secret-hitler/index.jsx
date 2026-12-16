// Pantallas de Secret Hitler una vez lanzada la partida.
// El núcleo se encarga de la sala, los asientos y el lanzamiento; aquí solo vive el juego.
import { useEffect, useRef, useState } from 'preact/hooks';
import { BotonConfirmar } from '../../nucleo/ui.jsx';
import * as L from './logica.js';
import * as A from './acciones.js';
import ARTE from './arte/index.js';
import { gestiona } from '../../nucleo/permisos.js';

const { orderOf, nameOf, vivos, vivo, muertosDe, investigadosDe, histDe, PODERES } = L;

const ROL = {
  L: { nombre: 'Liberal', icono: '🕊', clase: 'lib' },
  F: { nombre: 'Fascista', icono: '💀', clase: 'fas' },
  H: { nombre: 'Hitler', icono: '💀', clase: 'hit' },
};
const POL = { L: { nombre: 'Liberal', icono: '🕊' }, F: { nombre: 'Fascista', icono: '💀' } };
const ESPERA_MASTER = 10000;

export default function SecretHitler(props) {
  const { net, code, room, uid, secret, onVolverALaSala } = props;
  const s = room.state || {};
  const carta = A.miCarta(secret, s);
  useDeberes(net, code, room, s);
  useMaestro(net, code, s);
  const juega = orderOf(s).includes(uid);
  const admin = gestiona(net, room);
  const nom = (u) => (u === uid ? 'tú' : nameOf(s, room.players, u));
  return (
    <main class="screen sh">
      <Cabecera s={s} carta={carta} room={room} uid={uid} />
      {s.phase !== 'gameEnd' && <PrimeraVez s={s} carta={carta} room={room} uid={uid} />}
      {s.phase === 'gameEnd' ? <FinPartida s={s} room={room} uid={uid} onVolverALaSala={onVolverALaSala} /> : (
        <>
          <Avisos s={s} nom={(u) => nameOf(s, room.players, u)} />
          {juega && !vivo(s, uid) && s.phase !== 'reparto' && <p class="sh-aviso muerto">☠ Te han ejecutado: ya no puedes hablar, votar ni formar gobierno.</p>}
          <Fase net={net} code={code} s={s} room={room} uid={uid} secret={secret} nom={nom} />
          <Tablas s={s} />
          <Jugadores s={s} room={room} uid={uid} />
          <Historial s={s} room={room} />
        </>
      )}
      {admin && L.EN_PARTIDA.includes(s.phase) && (
        <div class="center">
          <BotonConfirmar class="link" label="Anular la partida y volver a la sala"
            confirm="¿Anular? (se pierde la partida)" onConfirm={onVolverALaSala} />
        </div>
      )}
    </main>
  );
}

// ---------- lo que hace cada dispositivo sin que nadie pulse nada ----------

const useOnce = (tag) => {
  const done = useRef({});
  return (id, fn) => {
    if (done.current[id]) return;
    done.current[id] = true;
    fn().catch((e) => { console.error(`[secret-hitler] ${tag}`, id, e); done.current[id] = false; });
  };
};

// Móviles: elegir máster al empezar (la tele si hay), relevarla si no responde y aplicar sus respuestas
function useDeberes(net, code, room, s) {
  const once = useOnce('deberes');
  const juego = orderOf(s).includes(net.uid);
  useEffect(() => {
    if (!juego || s.phase !== 'reparto' || s.dealer) return;
    once(`master-${s.gameId}`, () => A.elegirMaster(net, code, room));
  }, [s.phase, s.dealer, s.gameId]);

  // La tele elegida no reparte: un móvil se queda el papel
  const repartido = room.public?.[s.gameId]?.r0;
  const deTele = s.dealer && !orderOf(s).includes(s.dealer);
  useEffect(() => {
    if (!juego || s.phase !== 'reparto' || !deTele || repartido) return;
    const t = setTimeout(() => once(`relevo-${s.gameId}-${s.intento}`, () => A.tomarMaster(net, code, s.dealer)), ESPERA_MASTER);
    return () => clearTimeout(t);
  }, [s.phase, s.dealer, s.intento, !!repartido]);

  const n = s.pide?.n;
  const valor = L.esperaRespuesta(s) ? room.public?.[s.gameId]?.[`r${n}`] : null;
  useEffect(() => {
    if (!juego || valor == null) return;
    once(`r-${s.gameId}-${n}`, () => A.resolver(net, code, n, valor));
  }, [valor, n, s.gameId]);
}

// Máster (tele o móvil): atiende cada petición con sus datos privados (secrets/{sala}/{yo}/m)
export function useMaestro(net, code, s) {
  const soy = !!s?.gameId && s.dealer === net.uid;
  const [m, setM] = useState(undefined);
  useEffect(() => {
    if (!soy) return undefined;
    setM(undefined);
    return net.subscribe(`secrets/${code}/${net.uid}/m`, (v) => setM(v ?? null));
  }, [soy, code]);
  const once = useOnce('máster');
  useEffect(() => {
    if (!soy || m === undefined) return;
    once(`${s.gameId}-${s.phase}-${s.pide?.n}-${m?.gk === s.gameId ? m.hecho : 'x'}`, () => A.atender(net, code, s, m));
  }, [soy, m, s.phase, s.pide?.n, s.gameId]);
}

// ---------- piezas ----------

function Cabecera({ s, carta }) {
  return (
    <div class="sh-cabecera">
      <span class="label">Secret Hitler</span>
      {carta && <MiRol carta={carta} />}
    </div>
  );
}

// Tu rol, oculto hasta que lo tocas (para que no lo vea el de al lado)
function MiRol({ carta }) {
  const [ver, setVer] = useState(false);
  const r = ROL[carta.rol];
  return (
    <button class={`sh-mirol${ver ? ` ${r.clase}` : ''}`} data-act="mi-rol" data-rol={ver ? carta.rol : undefined} onClick={() => setVer(!ver)}>
      {ver ? <>{r.icono} {r.nombre}</> : '👁 Mi rol'}
    </button>
  );
}

function textoEquipo(carta, s, room, uid) {
  const eq = (carta.equipo || '').split(',').filter(Boolean).map((x) => x.split(':'));
  const n = (u) => nameOf(s, room.players, u);
  if (carta.rol === 'L') return 'No sabes quién es quién. Descubre a los fascistas y a Hitler.';
  if (carta.rol === 'F') {
    const h = eq.find(([, r]) => r === 'H');
    const f = eq.filter(([, r]) => r === 'F').map(([u]) => n(u));
    return <>Hitler es <b>{h ? n(h[0]) : '¿?'}</b>.{f.length > 0 && <> {f.length === 1 ? 'El otro fascista es' : 'Los otros fascistas son'} <b>{f.join(', ')}</b>.</>} Ayuda a Hitler sin que se note.</>;
  }
  if (eq.length) return <>El fascista es <b>{eq.map(([u]) => n(u)).join(', ')}</b>. Juega como un liberal convencido.</>;
  return 'No sabes quiénes son los fascistas, pero ellos saben quién eres. Juega como un liberal convencido.';
}

// Al empezar: un sobre cerrado. Cada uno lo abre cuando nadie mira, ve su identidad y lo vuelve a cerrar.
// Después se puede consultar cuando se quiera con «👁 Mi rol».
function PrimeraVez({ s, carta, room, uid }) {
  const clave = `sh-visto-${s.gameId}`;
  const [visto, setVisto] = useState(() => { try { return !!sessionStorage.getItem(clave); } catch { return false; } });
  const [abierto, setAbierto] = useState(false);
  if (!carta || visto) return null;
  const r = ROL[carta.rol];
  const cerrar = () => { try { sessionStorage.setItem(clave, '1'); } catch { /* nada */ } setAbierto(false); setVisto(true); };
  if (!abierto) {
    return (
      <section class="card sh-sobre" data-sobre="cerrado">
        <img class="sh-carta-rol" src={ARTE.rolDorso} alt="Carta de rol bocabajo" />
        <p class="sh-fase"><b>Tu identidad secreta</b> está en este sobre.</p>
        <p class="hint center">Tápate un poco antes de abrirlo para que nadie vea tu pantalla.</p>
        <button class="btn btn-primary btn-big" data-act="revelar" onClick={() => setAbierto(true)}>✉ Revelar rol</button>
      </section>
    );
  }
  return (
    <section class={`card sh-identidad ${r.clase}`} data-identidad={carta.rol} data-sobre="abierto">
      <span class="label">Tu identidad secreta · que no la vea nadie</span>
      <img class="sh-carta-rol" src={ARTE.rol[carta.rol]} alt={`Tu rol: ${r.nombre}`} />
      <div class="sh-rol-grande">{r.nombre}</div>
      <p>{carta.rol === 'L' ? 'Eres del partido liberal.' : 'Eres del partido fascista.'} {textoEquipo(carta, s, room, uid)}</p>
      <button class="btn btn-primary" data-act="cerrar-sobre" onClick={cerrar}>Cerrar el sobre</button>
      <p class="hint">Si se te olvida, vuelve a verla con «👁 Mi rol», arriba.</p>
    </section>
  );
}

export function Politica({ tipo, onClick, sel, mini, boca }) {
  const p = POL[tipo];
  const cls = ['sh-pol', boca ? 'boca' : tipo === 'L' ? 'lib' : 'fas', sel && 'sel', mini && 'mini'].filter(Boolean).join(' ');
  const inner = boca ? <span class="sh-pol-ico">?</span> : <img src={ARTE.politica[tipo]} alt={`Política ${p.nombre.toLowerCase()}`} draggable={false} />;
  return onClick
    ? <button class={cls} data-pol={tipo} onClick={onClick}>{inner}</button>
    : <div class={cls} data-pol={boca ? undefined : tipo}>{inner}</div>;
}

// Los dos tableros, el contador de elecciones y el mazo
// Centro de cada hueco de los tableros (en % del ancho de la imagen) y de los círculos del contador
const HUECOS = {
  lib: [21.1, 35.5, 49.9, 64.3, 79.2],
  fas: [14.7, 28.5, 42.9, 57.3, 71.7, 86.2],
  tracker: [34.4, 44.2, 54.0, 63.8],
};

export function Tablas({ s, grande }) {
  return (
    <section class={`card sh-tablas${grande ? ' grande' : ''}`}>
      <div class="sh-tablero lib" data-lib={s.lib || 0}>
        <img src={ARTE.tablero.lib} alt="Tablero liberal" draggable={false} />
        {Array.from({ length: s.lib || 0 }, (_, i) => (
          <img key={i} class="sh-tab-pol" style={{ left: `${HUECOS.lib[i]}%` }} src={ARTE.politica.L} alt="" />
        ))}
        <i class="sh-tab-tracker" style={{ left: `${HUECOS.tracker[Math.min(s.tracker || 0, 3)]}%` }} title="Contador de elecciones" />
      </div>
      <div class="sh-tablero fas" data-fas={s.fas || 0}>
        <img src={ARTE.tablero.fas[L.tableroDe(s.n || 5)]} alt="Tablero fascista" draggable={false} />
        {Array.from({ length: s.fas || 0 }, (_, i) => (
          <img key={i} class="sh-tab-pol" style={{ left: `${HUECOS.fas[i]}%` }} src={ARTE.politica.F} alt="" />
        ))}
      </div>
      <div class="sh-contadores">
        <span class="sh-tracker" data-tracker={s.tracker || 0} title="Contador de elecciones">
          Elecciones fallidas {[0, 1, 2].map((i) => <i key={i} class={i < (s.tracker || 0) ? 'on' : ''} />)}
        </span>
        <span title="Mazo y descartes">🂠 {s.mazo ?? 17} · 🗑 {s.desc ?? 0}</span>
      </div>
      {(s.fas || 0) >= L.HITLER_DESDE && <p class="sh-peligro">⚠ Si Hitler sale elegido canciller, ganan los fascistas.</p>}
    </section>
  );
}

const fasePublica = (s, n) => {
  switch (s.phase) {
    case 'reparto': return 'Repartiendo los roles en secreto…';
    case 'nominar': return <>{s.especial && '🗳 Elecciones especiales · '}<b>{n(s.pres)}</b> es candidato a presidente y elige canciller.</>;
    case 'votar': return <>Gobierno propuesto: <b>{n(s.pres)}</b> presidente y <b>{n(s.canc)}</b> canciller.</>;
    case 'gobierno': return s.pide?.hitler ? '¡Gobierno aprobado! ¿Es Hitler el canciller?…' : '¡Gobierno aprobado!';
    case 'legPres': return <>🤫 Sesión legislativa: <b>{n(s.pres)}</b> (presidente) mira 3 políticas y descarta una.</>;
    case 'legCanc': return <>🤫 Sesión legislativa: <b>{n(s.canc)}</b> (canciller) aprueba una de las 2 políticas.</>;
    case 'veto': return <><b>{n(s.canc)}</b> quiere vetar esta agenda. ¿Acepta <b>{n(s.pres)}</b>?</>;
    case 'caos': return 'Tres gobiernos fallidos: el pueblo aprueba la política de arriba del mazo…';
    case 'poder': return <>{PODERES[s.poder].icono} <b>{n(s.pres)}</b> usa su poder: {PODERES[s.poder].nombre}.</>;
    case 'ejecutando': return <>🔫 <b>{n(s.pres)}</b> ejecuta a <b>{n(s.objetivo)}</b>…</>;
    default: return '';
  }
};

function Avisos({ s, nom }) {
  const out = [];
  const v = s.voto;
  if (v && ['nominar', 'gobierno', 'legPres', 'legCanc', 'caos'].includes(s.phase)) {
    out.push(<p key="v" class={`sh-aviso ${v.ok ? 'ok' : 'no'}`} data-voto={v.ok ? 'si' : 'no'}>
      🗳 {v.ok ? 'Aprobado' : 'Rechazado'} el gobierno de {nom(v.pres)} y {nom(v.canc)}: {v.ja ? v.ja.split(',').length : 0} ¡Ja! y {v.nein ? v.nein.split(',').length : 0} ¡Nein!
    </p>);
  }
  const u = s.ultimaPolitica;
  if (u && s.phase === 'nominar') {
    out.push(<p key="p" class={`sh-aviso ${u.tipo === 'L' ? 'lib' : 'fas'}`} data-aprobada={u.tipo}>
      {u.caos ? 'El pueblo ha aprobado' : 'Se ha aprobado'} una política {u.tipo === 'L' ? '🕊 liberal' : '💀 fascista'}.
    </p>);
  }
  if (s.ejecutado && s.phase === 'nominar') out.push(<p key="e" class="sh-aviso">☠ {nom(s.ejecutado)} ha sido ejecutado. No era Hitler.</p>);
  if (s.barajado && s.phase === 'nominar') out.push(<p key="b" class="sh-aviso">🔀 Quedaban menos de 3 políticas: se ha barajado el mazo con los descartes.</p>);
  return out;
}

function Esperando({ s, room, children }) {
  const [tarde, setTarde] = useState(false);
  useEffect(() => { setTarde(false); const t = setTimeout(() => setTarde(true), 12000); return () => clearTimeout(t); }, [s.phase, s.pide?.n]);
  const tele = s.dealer && room.screens?.[s.dealer];
  return (
    <>
      <p class="sh-fase">{children}</p>
      {tarde && (
        <p class="hint center">
          {tele ? <>La tele «{tele.name}» guarda los roles y el mazo y no responde. Si se ha apagado o cerrado, vuelve a abrirla.</>
            : <>El móvil de {nameOf(s, room.players, s.dealer)} guarda los roles y el mazo y no responde. Que vuelva a abrir la partida.</>}
        </p>
      )}
    </>
  );
}

function Fase({ net, code, s, room, uid, secret, nom }) {
  const yoPres = s.pres === uid && vivo(s, uid);
  const yoCanc = s.canc === uid;
  const esperaMaster = s.phase === 'reparto' || L.esperaRespuesta(s);
  const publica = fasePublica(s, (u) => nameOf(s, room.players, u));
  if (esperaMaster) return <section class="card sh-panel"><Esperando s={s} room={room}>{publica}</Esperando></section>;
  let mio = null;
  if (s.phase === 'nominar' && yoPres) mio = <Nominar net={net} code={code} s={s} room={room} />;
  if (s.phase === 'votar' && vivo(s, uid)) mio = <Votar net={net} code={code} s={s} uid={uid} />;
  if (s.phase === 'legPres' && yoPres) mio = <Legislar net={net} code={code} s={s} secret={secret} pres room={room} />;
  if ((s.phase === 'legCanc') && yoCanc) mio = <Legislar net={net} code={code} s={s} secret={secret} room={room} />;
  if (s.phase === 'veto' && yoPres) mio = <Veto net={net} code={code} s={s} room={room} />;
  if (s.phase === 'poder' && yoPres) mio = <Poder net={net} code={code} s={s} room={room} secret={secret} />;
  return (
    <section class={`card sh-panel${mio ? ' mio' : ''}`}>
      {mio || (
        <>
          <p class="sh-fase">{publica}</p>
          {s.phase === 'votar' && <p class="hint center">Han votado {vivos(s).filter((u) => s.votos?.[u]).length} de {vivos(s).length}.</p>}
          {['legPres', 'legCanc'].includes(s.phase) && <p class="hint center">Presidente y canciller no pueden hablar hasta que se apruebe una política.</p>}
        </>
      )}
    </section>
  );
}

function useBusy() {
  const [busy, setBusy] = useState(false);
  return [busy, (p) => { setBusy(true); Promise.resolve(p).finally(() => setBusy(false)); }];
}

// Elegir jugador (canciller, investigar, elecciones especiales, ejecutar) y confirmar
function ElegirJugador({ s, room, opciones, titulo, boton, onElegir, peligro }) {
  const [sel, setSel] = useState(null);
  const [busy, act] = useBusy();
  return (
    <>
      <p class="sh-fase">{titulo}</p>
      <div class="sh-elegir">
        {opciones.map((u) => (
          <button key={u} class={`btn${sel === u ? ' btn-primary' : ''}`} data-jugador={nameOf(s, room.players, u)} onClick={() => setSel(u)}>
            {nameOf(s, room.players, u)}
          </button>
        ))}
      </div>
      <button class={`btn btn-big${peligro ? ' danger' : ' btn-primary'}`} data-act="confirmar" disabled={!sel || busy} onClick={() => act(onElegir(sel))}>
        {sel ? boton(nameOf(s, room.players, sel)) : 'Elige un jugador'}
      </button>
    </>
  );
}

function Nominar({ net, code, s, room }) {
  const el = L.elegibles(s);
  const fuera = vivos(s).filter((u) => u !== s.pres && !el.includes(u));
  return (
    <>
      <ElegirJugador s={s} room={room} opciones={el} titulo={<>{s.especial && '🗳 Elecciones especiales · '}Eres candidato a presidente. <b>Propón canciller:</b></>}
        boton={(n) => `Proponer a ${n} como canciller`} onElegir={(u) => A.nominar(net, code, u)} />
      {fuera.length > 0 && <p class="hint center">No pueden ser canciller (último gobierno): {fuera.map((u) => nameOf(s, room.players, u)).join(', ')}.</p>}
    </>
  );
}

function Votar({ net, code, s, uid }) {
  const [busy, act] = useBusy();
  const mio = s.votos?.[uid];
  return (
    <>
      <p class="sh-fase">{fasePublica(s, (u) => nameOf(s, null, u))}</p>
      <div class="row sh-votos">
        <button class={`sh-voto ja${mio === 'ja' ? ' sel' : ''}`} data-act="ja" disabled={busy} onClick={() => act(A.votar(net, code, true))}><img src={ARTE.voto.ja} alt="¡Ja! (sí)" draggable={false} /></button>
        <button class={`sh-voto nein${mio === 'nein' ? ' sel' : ''}`} data-act="nein" disabled={busy} onClick={() => act(A.votar(net, code, false))}><img src={ARTE.voto.nein} alt="¡Nein! (no)" draggable={false} /></button>
      </div>
      <p class="hint center">
        {mio ? 'Has votado. Puedes cambiar tu voto hasta que vote el último.' : 'Vota en secreto: los votos se ven todos a la vez.'}
        {' '}Han votado {vivos(s).filter((u) => s.votos?.[u]).length} de {vivos(s).length}.
      </p>
    </>
  );
}

// Presidente (3 cartas, descarta 1) o canciller (2 cartas, aprueba 1 o propone veto)
function Legislar({ net, code, s, secret, pres, room }) {
  const [sel, setSel] = useState(null);
  const [busy, act] = useBusy();
  const mano = A.deLaPeticion(secret?.mano, s);
  if (!mano) return <p class="sh-fase">Recibiendo las políticas…</p>;
  const cartas = [...mano.cartas];
  const veto = !pres && s.fas >= L.VETO_DESDE && !s.vetoRechazado;
  return (
    <>
      <p class="sh-fase">{pres
        ? <>Eres presidente. <b>Descarta una</b> política; las otras dos pasan a {nameOf(s, room.players, s.canc)}.</>
        : <>Eres canciller. <b>Aprueba una</b> de las dos políticas.</>}</p>
      <div class="sh-mano" data-mano={mano.cartas}>
        {cartas.map((t, i) => <Politica key={i} tipo={t} sel={sel === i} onClick={() => setSel(i)} />)}
      </div>
      <button class="btn btn-primary btn-big" data-act={pres ? 'descartar' : 'aprobar'} disabled={sel == null || busy}
        onClick={() => act(pres ? A.descartar(net, code, sel) : A.aprobar(net, code, cartas[sel]))}>
        {sel == null ? 'Toca una política' : pres ? `Descartar la ${POL[cartas[sel]].nombre.toLowerCase()}` : `Aprobar la ${POL[cartas[sel]].nombre.toLowerCase()}`}
      </button>
      {veto && <button class="btn" data-act="veto" disabled={busy} onClick={() => act(A.pedirVeto(net, code))}>✋ Deseo vetar esta agenda</button>}
      {!pres && s.vetoRechazado && <p class="hint center">El presidente no ha aceptado el veto: tienes que aprobar una.</p>}
      <p class="hint center">🤫 Silencio hasta que se apruebe una política.</p>
    </>
  );
}

function Veto({ net, code, s, room }) {
  const [busy, act] = useBusy();
  return (
    <>
      <p class="sh-fase"><b>{nameOf(s, room.players, s.canc)}</b> desea vetar esta agenda. Si aceptas, se descartan las dos políticas y el contador de elecciones avanza.</p>
      <div class="row">
        <button class="btn btn-primary" data-act="veto-si" disabled={busy} onClick={() => act(A.responderVeto(net, code, true))}>Acepto el veto</button>
        <button class="btn" data-act="veto-no" disabled={busy} onClick={() => act(A.responderVeto(net, code, false))}>No, que elija</button>
      </div>
    </>
  );
}

function Poder({ net, code, s, room, secret }) {
  const [busy, act] = useBusy();
  const p = PODERES[s.poder];
  const nom = (u) => nameOf(s, room.players, u);
  const opciones = vivos(s).filter((u) => L.puedeSer(s, s.pres, u));
  const hecho = <button class="btn btn-primary btn-big" data-act="hecho" disabled={busy} onClick={() => act(A.terminarPoder(net, code))}>Hecho</button>;
  if (s.poder === 'ver') {
    const ver = A.deLaPeticion(secret?.ver, s);
    return (
      <>
        <p class="sh-fase">{p.icono} <b>{p.nombre}</b>: estas son las 3 políticas de arriba del mazo, en orden. Puedes contarlo (o mentir).</p>
        {ver ? <div class="sh-mano" data-ver={ver.cartas}>{[...ver.cartas].map((t, i) => <Politica key={i} tipo={t} />)}</div> : <p class="hint center">Mirando el mazo…</p>}
        {ver && hecho}
      </>
    );
  }
  if (s.poder === 'investigar' && s.objetivo) {
    const inv = A.deLaPeticion(secret?.inv, s);
    return (
      <>
        <p class="sh-fase">{p.icono} Carta de partido de <b>{nom(s.objetivo)}</b>:</p>
        {inv ? (
          <div class={`sh-partido ${inv.partido === 'L' ? 'lib' : 'fas'}`} data-partido={inv.partido}>
            <img src={ARTE.partido[inv.partido]} alt={inv.partido === 'L' ? 'Partido liberal' : 'Partido fascista'} />
          </div>
        ) : <p class="hint center">Investigando…</p>}
        <p class="hint center">Solo tú lo ves. Puedes contarlo (o mentir).</p>
        {inv && hecho}
      </>
    );
  }
  const textos = {
    investigar: ['¿A quién investigas? Verás su carta de partido (no su rol).', (n) => `Investigar a ${n}`],
    especial: ['¿Quién será el próximo candidato a presidente? Después el turno sigue por donde iba.', (n) => `${n}, candidato a presidente`],
    ejecutar: ['¿A quién ejecutas? Si es Hitler, ganan los liberales.', (n) => `Ejecutar a ${n}`],
  };
  const [titulo, boton] = textos[s.poder];
  const fn = { investigar: A.investigar, especial: A.especial, ejecutar: A.ejecutar }[s.poder];
  return <ElegirJugador s={s} room={room} opciones={opciones} titulo={<>{p.icono} <b>{p.nombre}</b>. {titulo}</>} boton={boton}
    peligro={s.poder === 'ejecutar'} onElegir={(u) => fn(net, code, u)} />;
}

// Jugadores: presidente, canciller, ejecutados, investigados, votos
export function Jugadores({ s, room, uid, grande }) {
  const muertos = muertosDe(s);
  const inv = investigadosDe(s);
  const v = s.voto;
  const verVoto = v && ['nominar', 'gobierno', 'legPres', 'legCanc', 'veto', 'caos', 'poder', 'ejecutando'].includes(s.phase);
  const enVoto = (u) => (verVoto ? ((v.ja || '').split(',').includes(u) ? 'ja' : (v.nein || '').split(',').includes(u) ? 'nein' : null) : null);
  const el = s.phase === 'nominar' ? L.elegibles(s) : null;
  return (
    <ol class={`sh-jugadores${grande ? ' grande' : ''}`}>
      {orderOf(s).map((u) => {
        const muerto = muertos.includes(u);
        const off = room.players?.[u]?.online === false;
        const voto = enVoto(u);
        return (
          <li key={u} class={`${muerto ? 'muerto' : ''}${off ? ' off' : ''}${u === s.pres ? ' pres' : ''}${u === s.canc ? ' canc' : ''}`} data-jugador={nameOf(s, room.players, u)}>
            <span class="sh-nombre">{muerto && '☠ '}{nameOf(s, room.players, u)}{u === uid && <em> tú</em>}</span>
            <span class="sh-datos">
              {u === s.pres && !muerto && <span class="sh-chapa pres">Presidente</span>}
              {u === s.canc && <span class="sh-chapa canc">Canciller</span>}
              {el && !muerto && u !== s.pres && !el.includes(u) && <span class="sh-chapa off">no elegible</span>}
              {inv.includes(u) && <span title="Investigado">🔍</span>}
              {s.phase === 'votar' && !muerto && <span>{s.votos?.[u] ? '✔' : '…'}</span>}
              {voto && <span class={`sh-v ${voto}`}>{voto === 'ja' ? 'Ja' : 'Nein'}</span>}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

// Gobiernos anteriores: quién fue presidente y canciller y qué salió
export function Historial({ s, room, grande, abierto }) {
  const h = histDe(s);
  if (!h.length) return null;
  const o = orderOf(s);
  const n = (i) => nameOf(s, room.players, o[Number(i)]);
  const items = h.map((e, k) => {
    const [a, b, r] = e.split('.');
    if (a === 'c') return <li key={k} data-hist={`caos-${b}`}>🔀 Caos: el pueblo aprueba una {b === 'L' ? '🕊 liberal' : '💀 fascista'}</li>;
    const res = { L: '🕊 liberal', F: '💀 fascista', X: '✗ rechazado', V: '✋ veto', H: '💀 ¡Hitler canciller!' }[r];
    return <li key={k} data-hist={r}><b>{n(a)}</b> + <b>{n(b)}</b> → {res}</li>;
  }).reverse();
  if (grande) return <ol class="sh-hist grande">{items.slice(0, 8)}</ol>;
  return (
    <details class="card sh-hist" open={abierto}>
      <summary>Gobiernos ({h.length})</summary>
      <ol>{items}</ol>
    </details>
  );
}

const MOTIVOS = {
  politicas: (s) => (s.ganador === 'liberales' ? 'Cinco políticas liberales aprobadas.' : 'Seis políticas fascistas aprobadas.'),
  hitlerCanciller: (s, n) => <>{n(s.canc)} era Hitler y ha sido elegido canciller.</>,
  hitlerEjecutado: (s, n) => <>{n(s.pide?.obj)} era Hitler y ha sido ejecutado.</>,
  abandono: (s, n) => <>{n(s.abandono)} ha salido de la partida.</>,
};

export function Resultado({ s, room, grande }) {
  const n = (u) => nameOf(s, room.players, u);
  const titulo = s.ganador === 'liberales' ? '🕊 Ganan los liberales' : s.ganador === 'fascistas' ? '💀 Ganan los fascistas' : 'Partida anulada';
  const roles = room.public?.[s.gameId]?.roles;
  const o = orderOf(s);
  return (
    <>
      <h1 class={`${grande ? 'board-winner ' : ''}sh-ganador ${s.ganador === 'liberales' ? 'lib' : 'fas'}`} data-ganador={s.ganador || 'nadie'}>{titulo}</h1>
      <p class="sh-motivo">{MOTIVOS[s.motivo]?.(s, n)}</p>
      {roles ? (
        <ol class={`sh-roles${grande ? ' grande' : ''}`} data-roles={roles}>
          {o.map((u, i) => (
            <li key={u} class={ROL[roles[i]]?.clase}>
              <span>{muertosDe(s).includes(u) && '☠ '}{n(u)}</span><b>{ROL[roles[i]]?.icono} {ROL[roles[i]]?.nombre}</b>
            </li>
          ))}
        </ol>
      ) : <p class="hint center">Desvelando los roles…</p>}
    </>
  );
}

function FinPartida({ s, room, onVolverALaSala }) {
  return (
    <>
      <section class="card sh-fin" data-fin={s.ganador || 'nadie'}>
        <span class="label">Fin de la partida</span>
        <Resultado s={s} room={room} />
      </section>
      <Tablas s={s} />
      <Historial s={s} room={room} abierto />
      <button class="btn btn-big" onClick={onVolverALaSala}>Volver a la sala para otra partida</button>
    </>
  );
}

// ---------- Tablero para pantallas (tele, tablet en la mesa) ----------
// Solo información pública. Si esta pantalla es el máster, además atiende las peticiones en silencio.
export function Tablero({ room, net, code }) {
  const s = room.state || {};
  useMaestro(net, code, s);
  const n = (u) => nameOf(s, room.players, u);
  const soyMaster = s.dealer === net.uid;
  return (
    <div class="board sh-board">
      <div class="board-top">
        <span class="board-round">Secret Hitler</span>
        {soyMaster && s.phase !== 'gameEnd' && <span class="hint" data-master>🔒 Esta pantalla guarda los roles y el mazo: no la cierres</span>}
      </div>
      {s.phase === 'gameEnd' ? (
        <div class="sh-board-main">
          <div class="sh-board-fin">
            <Resultado s={s} room={room} grande />
          </div>
          <aside>
            <Tablas s={s} grande />
            <Historial s={s} room={room} grande />
          </aside>
        </div>
      ) : (
        <>
          <p class="sh-board-fase" data-fase={s.phase}>{fasePublica(s, n)}</p>
          {s.phase === 'votar' && <p class="sh-board-sub">Han votado {vivos(s).filter((u) => s.votos?.[u]).length} de {vivos(s).length}</p>}
          <div class="sh-board-main">
            <Tablas s={s} grande />
            <aside>
              <Jugadores s={s} room={room} grande />
              <Historial s={s} room={room} grande />
            </aside>
          </div>
        </>
      )}
    </div>
  );
}
