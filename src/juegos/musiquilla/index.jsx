// Pantallas de Musiquilla una vez lanzada la partida: el móvil (por defecto) y la tele (Tablero).
import { useEffect, useRef, useState } from 'preact/hooks';
import QRCode from 'qrcode';
import '@fontsource/fraunces/latin-800.css';
import './musiquilla.css';
import { BotonConfirmar, Lienzo } from '../../nucleo/ui.jsx';
import { gestiona } from '../../nucleo/permisos.js';
import * as L from './logica.js';
import * as A from './acciones.js';
import { cancionDe, enlaceSpotify } from './canciones.js';
import { mazoDe } from './mazos.js';

const PALETA = ['#ff7a5c', '#3cc9b8', '#ffd166', '#b79bff', '#7db8ff', '#8be070', '#ff9ad1', '#e0c9a6', '#5fd0ff', '#ffa94d'];
const EQUIPO = { A: 'var(--team-a)', B: 'var(--team-b)', C: 'var(--team-c)', D: 'var(--team-d)' };
const colorDe = (s, b) => (L.porEquipos(s) ? EQUIPO[b] : PALETA[Math.max(0, L.ordenDe(s).indexOf(b)) % PALETA.length]);
const nombreDe = (s, room, b) => (L.porEquipos(s) ? `Equipo ${b}` : room.players?.[b]?.name || '¿?');
const persona = (room, uid) => room.players?.[uid]?.name || '¿?';
const fichas = (n) => `${n} ${n === 1 ? 'ficha' : 'fichas'}`;

// Cada década tiene su color: de un vistazo se ve por dónde anda cada línea
const DECADAS = { 1940: '#c9b79c', 1950: '#f2a65a', 1960: '#f4c95d', 1970: '#e07a3f', 1980: '#ef6aa8', 1990: '#4cc3b5', 2000: '#6ea8fe', 2010: '#a78bfa', 2020: '#86d67a' };
const tono = (anio) => DECADAS[Math.min(2020, Math.floor(anio / 10) * 10)] || '#c9b79c';

export default function Musiquilla({ net, code, room, uid, onVolverALaSala }) {
  const s = room.state || {};
  const yo = L.bandoDe(s, room.players, uid);
  const dentro = L.ordenDe(s).includes(yo);
  const p = { net, code, room, s, uid, yo, dentro, soyDj: s.dj === uid, admin: gestiona(net, room), onVolverALaSala };
  const pedido = useRef(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  p.busy = busy;
  p.hacer = (fn) => {
    setBusy(true); setError('');
    fn().catch((e) => { console.error('[musiquilla]', e); setError('No ha llegado a la partida. Comprueba la conexión y prueba otra vez.'); }).finally(() => setBusy(false));
  };
  // Reparte (o saca otra canción si se fue quien jugaba o el DJ) el primer móvil que llega; si no se puede, se reintenta
  useEffect(() => {
    const fn = { reparto: A.repartir, pausa: A.reanudar }[s.phase];
    const k = `${s.gameId}-${s.mov}`;
    if (!fn || pedido.current === k) return;
    pedido.current = k;
    fn(net, code, room).catch((e) => { console.error('[musiquilla]', e); pedido.current = null; });
  }, [s.phase, s.mov]);
  // Para no repetir canciones entre partidas
  useEffect(() => {
    if (['destapada', 'gameEnd'].includes(s.phase) && s.carta) A.apuntarVistas([...L.ordenDe(s).flatMap((b) => L.lineaDe(s, b)), s.carta]);
  }, [s.phase, s.mov]);

  if (!s.lineas || s.phase === 'pausa') return <main class="screen mq"><p class="hint center">Sacando una canción…</p></main>;
  const juega = dentro && s.turno === yo;
  return (
    <main class="screen mq">
      <Marcador {...p} />
      {s.phase === 'gameEnd' ? <Final {...p} /> : s.phase === 'destapada' ? <Destapada {...p} /> : (
        <>
          <Turno {...p} juega={juega} />
          {p.soyDj && <PanelDj {...p} />}
          {juega ? <MiTurno key={`${s.turno}-${s.ronda}`} {...p} /> : s.phase === 'robos' && <Robar {...p} />}
          <Ayudas {...p} />
        </>
      )}
      {error && <p class="error" role="alert">{error}</p>}
      {s.phase !== 'gameEnd' && <Comprar {...p} />}
      {dentro && !(juega && s.phase !== 'destapada') && s.phase !== 'gameEnd' && (
        <section class="card mq-mia"><h2>{L.porEquipos(s) ? 'Vuestra línea' : 'Tu línea'} · {L.lineaDe(s, yo).length} de {L.metaDe(s)}</h2><Linea ids={L.lineaDe(s, yo)} /></section>
      )}
      {!dentro && !enDj(p) && s.phase !== 'gameEnd' && <p class="mq-aviso">Entras en el próximo turno, con una canción y {fichas(L.FICHAS_INICIO)}.</p>}
    </main>
  );
}
const enDj = ({ room, uid }) => room.players?.[uid]?.team === 'DJ';

// ---------- piezas ----------

const Fichas = ({ n }) => <span class="mq-fichas" aria-label={fichas(n)}>{Array.from({ length: n }, (_, i) => <i key={i} />)}</span>;

function Marcador({ s, room, yo }) {
  return (
    <ul class="mq-marcador" aria-label={`Canciones de cada uno. Se juega a ${L.metaDe(s)}`}>
      {L.ordenDe(s).map((b) => (
        <li key={b} class={s.turno === b ? 'turno' : ''} style={{ '--b': colorDe(s, b) }} data-bando={nombreDe(s, room, b)}>
          <span class="mq-nombre">{nombreDe(s, room, b)}{b === yo && <em> tú</em>}</span>
          <span><b>{L.lineaDe(s, b).length}</b><small>/{L.metaDe(s)}</small> <Fichas n={L.fichasDe(s, b)} /></span>
        </li>
      ))}
    </ul>
  );
}

function Carta({ id, clase = '' }) {
  const c = cancionDe(id);
  if (!c) return null;
  return (
    <div class={`mq-carta ${clase}`} style={{ '--d': tono(c.anio) }} data-id={id}>
      <b>{c.anio}</b><span><strong>{c.titulo}</strong><small>{c.artista}</small></span>
    </div>
  );
}

const textoHueco = (ids, i) => {
  const a = i > 0 ? cancionDe(ids[i - 1])?.anio : null;
  const b = i < ids.length ? cancionDe(ids[i])?.anio : null;
  if (a === null) return `Antes de ${b}`;
  if (b === null) return `Después de ${a}`;
  return a === b ? `También en ${a}` : `Entre ${a} y ${b}`;
};

// La línea de arriba (antigua) a abajo (reciente). Con `onElegir`, los huecos libres son botones.
// `marcas`: { hueco: [{ t, color }] } para la carta puesta y las fichas de quien quiere robar.
function Linea({ ids, elegido = null, onElegir, marcas = {}, libre = () => true }) {
  const hueco = (i) => {
    const m = marcas[i];
    if (m) return <li key={`h${i}`} class="mq-marca">{m.map((x) => <span key={x.t} style={{ '--b': x.color }}>{x.t}</span>)}</li>;
    if (!onElegir || !libre(i)) return null;
    return (
      <li key={`h${i}`}><button class={`mq-hueco${elegido === i ? ' on' : ''}`} data-hueco={i} aria-pressed={elegido === i} onClick={() => onElegir(elegido === i ? null : i)}>{textoHueco(ids, i)}</button></li>
    );
  };
  return <ol class="mq-linea">{hueco(0)}{ids.map((id, i) => [<li key={id}><Carta id={id} /></li>, hueco(i + 1)])}</ol>;
}

function marcasDe(s, room) {
  const m = {};
  if (s.hueco !== undefined && s.hueco !== null) m[s.hueco] = [{ t: `Aquí dice ${nombreDe(s, room, s.turno)}`, color: colorDe(s, s.turno) }];
  for (const r of L.robosDe(s)) m[r.i] = [...(m[r.i] || []), { t: `Ficha de ${nombreDe(s, room, r.b)}`, color: colorDe(s, r.b) }];
  return m;
}

function Turno({ s, room, juega, soyDj }) {
  return (
    <p class="mq-turno" style={{ '--b': colorDe(s, s.turno) }}>
      <b>{juega ? (L.porEquipos(s) ? 'Os toca' : 'Te toca') : `Juega ${nombreDe(s, room, s.turno)}`}</b>
      <span>🎧 {soyDj ? 'Eres el DJ' : `Pone la música ${persona(room, s.dj)}`}</span>
    </p>
  );
}

// ---------- el DJ ----------

function PanelDj(p) {
  const { net, code, room, s, hacer, busy } = p;
  const c = cancionDe(s.carta);
  const [abierta, setAbierta] = useState(null);
  const faltan = L.pendientes(s, room.players);
  const quien = nombreDe(s, room, s.turno);
  const aparato = L.aparatoMusica(room);
  return (
    <section class="card mq-dj" data-carta={s.carta}>
      <span class="label">Solo para ti: que nadie vea tu pantalla</span>
      <h1>{c.titulo}</h1>
      <p>{c.artista}</p>
      {aparato && <p class="mq-aviso">{s.phase === 'sonando' ? 'Ponla en el aparato de la música: allí tienes el botón.' : 'Suena en el aparato de la música.'}</p>}
      {aparato ? <a class="link" data-act="spotify" href={enlaceSpotify(c)} target="_blank" rel="noopener">Abrirla en este móvil</a> : <a class={`btn btn-big ${abierta === s.carta || s.phase === 'robos' ? '' : 'btn-primary'}`} data-act="spotify" href={enlaceSpotify(c)} target="_blank" rel="noopener"
        onClick={() => setAbierta(s.carta)}>{abierta === s.carta ? 'Volver a abrir Spotify' : 'Abrir en Spotify'}</a>}
      {s.phase === 'sonando' ? (
        <>
          <p class="hint">Dale al play en la primera que salga{aparato ? '' : ' y vuelve aquí'}. {quien} está eligiendo hueco.</p>
          <div class="mq-enlaces">
            <button class="link" data-act="otra" disabled={busy} onClick={() => hacer(() => A.otraCancion(net, code, s.mov))}>No aparece: otra canción</button>
            {!aparato && <button class="link" data-act="no-puedo" disabled={busy} onClick={() => hacer(() => A.cambiarDj(net, code, room, s.mov, true))}>No puedo ponerla: otro DJ</button>}
          </div>
        </>
      ) : (
        <div class="mq-destapar">
          <p class="hint">{faltan.length ? `Decidiendo si roban: ${faltan.map((b) => nombreDe(s, room, b)).join(', ')}.` : 'Nadie más va a robar. Puedes destapar.'}</p>
          <p><b>¿{quien} ha dicho el título y el artista?</b></p>
          <div class="row">
            <button class="btn btn-primary" data-act="destapar-si" disabled={busy} onClick={() => hacer(() => A.destapar(net, code, true, s.mov))}>Sí, destapar</button>
            <button class="btn btn-primary" data-act="destapar-no" disabled={busy} onClick={() => hacer(() => A.destapar(net, code, false, s.mov))}>No, destapar</button>
          </div>
        </div>
      )}
    </section>
  );
}

// ---------- quien juega ----------

function MiTurno({ net, code, s, room, yo, hacer, busy }) {
  const [i, setI] = useState(null);
  const ids = L.lineaDe(s, yo);
  // Si la línea cambia (se ha comprado una carta), los huecos ya no son los mismos
  useEffect(() => { setI(null); }, [s.lineas[yo], s.phase]);
  if (s.phase === 'robos') {
    return (
      <section class="card mq-mia">
        <h2>Canción colocada. Ahora los demás pueden robar.</h2>
        <Linea ids={ids} marcas={marcasDe(s, room)} />
        {!s.robos && <button class="link" data-act="mover" disabled={busy} onClick={() => hacer(() => A.recolocar(net, code, yo, s.mov))}>Cambiar de hueco</button>}
      </section>
    );
  }
  return (
    <>
      <section class="card mq-mia">
        <h2>¿Dónde va la canción que suena?</h2>
        <Linea ids={ids} elegido={i} onElegir={setI} />
      </section>
      <div class="mq-panel">
        <p>Di el título y el artista en voz alta para ganar 1 ficha.</p>
        <button class="btn btn-primary btn-big" data-act="colocar" disabled={i === null || busy} onClick={() => hacer(() => A.colocar(net, code, yo, i, s.mov))}>
          {i === null ? 'Elige un hueco' : `Colocar: ${textoHueco(ids, i).toLowerCase()}`}
        </button>
        {L.fichasDe(s, yo) > 0 && <BotonConfirmar class="link" label="Saltar esta canción (1 ficha)" confirm="¿Gastar 1 ficha y saltarla?" disabled={busy} onConfirm={() => hacer(() => A.saltar(net, code, yo, s.mov))} />}
      </div>
    </>
  );
}

// ---------- robar ----------

function Robar({ net, code, s, room, uid, yo, hacer, busy, soyDj }) {
  const [i, setI] = useState(null);
  const ids = L.lineaDe(s, s.turno);
  const puedo = L.puedeRobar(s, yo) && !L.djFuera(s, room.players, uid);
  const libre = (k) => L.huecoLibre(s, k);
  const elegido = i !== null && libre(i) ? i : null; // otro puede haber ocupado ese hueco mientras tanto
  const quien = nombreDe(s, room, s.turno);
  return (
    <section class="card mq-robo">
      <h2>{puedo ? `¿${quien} se equivoca?` : `La línea de ${quien}`}</h2>
      {puedo && <p class="hint">{soyDj ? 'Que elija tu equipo sin ver el título. ' : ''}Pon 1 ficha en otro hueco: si es el bueno, la canción es {L.porEquipos(s) ? 'vuestra' : 'tuya'}.</p>}
      <Linea ids={ids} marcas={marcasDe(s, room)} libre={libre} elegido={elegido} onElegir={puedo ? setI : undefined} />
      {puedo ? (
        <div class="row">
          <button class="btn" data-act="no-robar" disabled={busy} onClick={() => hacer(() => A.noRobar(net, code, yo, s.mov))}>No robo</button>
          <button class="btn btn-primary" data-act="robar" disabled={elegido === null || busy} onClick={() => hacer(() => A.robar(net, code, yo, elegido, s.mov))}>Robar (1 ficha)</button>
        </div>
      ) : s.robos?.[yo] ? <p class="hint">Tu ficha está puesta. A ver qué año sale.</p>
        : yo && !soyDj && L.fichasDe(s, yo) === 0 && <p class="hint">Sin fichas no se puede robar.</p>}
    </section>
  );
}

function Comprar({ net, code, s, yo, hacer, busy }) {
  if (!yo || !L.puedeComprar(s, yo)) return null;
  return <BotonConfirmar class="btn" label={`Comprar una canción (${fichas(L.PRECIO_CARTA)})`} confirm={`¿Gastar ${fichas(L.PRECIO_CARTA)}?`} disabled={busy} onConfirm={() => hacer(() => A.comprar(net, code, yo, s.mov))} />;
}

// Salidas para no bloquearse: DJ o jugador que no está
function Ayudas({ net, code, room, s, yo, admin, soyDj, hacer, busy }) {
  const sinDj = room.players?.[s.dj]?.online === false;
  const sinJugador = L.ausente(s, room.players, s.turno);
  return (
    <div class="mq-enlaces">
      {!soyDj && (sinDj || admin) && <BotonConfirmar class="link" label={sinDj ? `${persona(room, s.dj)} no está conectado: otro DJ` : 'Cambiar de DJ'} confirm="¿Otro DJ y otra canción?" disabled={busy} onConfirm={() => hacer(() => A.cambiarDj(net, code, room, s.mov, false))} />}
      {s.turno !== yo && (sinJugador || admin) && <BotonConfirmar class="link" label={sinJugador ? `${nombreDe(s, room, s.turno)} no está: pasar su turno` : 'Pasar este turno'} confirm="¿Pasar al siguiente?" disabled={busy} onConfirm={() => hacer(() => A.pasarTurno(net, code, room, s.mov))} />}
    </div>
  );
}

// ---------- carta destapada y final ----------

function frase(s, room) {
  const q = nombreDe(s, room, s.turno);
  const r = s.result || {};
  if (r.bien) return `${q} acierta y se la queda`;
  if (r.ladron) return `${q} falla y ${nombreDe(s, room, r.ladron)} se la roba`;
  return `${q} falla. Carta descartada`;
}

// Lo que se compró justo en este turno
const Compra = ({ s, room }) => (s.compra?.mov === s.mov ? <p class="mq-aviso">{nombreDe(s, room, s.compra.b)} compra «{cancionDe(s.compra.id)?.titulo}» ({cancionDe(s.compra.id)?.anio}).</p> : null);

function Destapada(p) {
  const { net, code, room, s, soyDj, hacer, busy } = p;
  const c = cancionDe(s.carta);
  return (
    <section class={`card mq-destapada ${s.result.bien ? 'ok' : s.result.ladron ? 'robada' : 'mal'}`} style={{ '--d': tono(c.anio) }} role="status">
      <b class="mq-anio">{c.anio}</b>
      <h1>{c.titulo}</h1>
      <p>{c.artista}</p>
      <p class="mq-frase">{frase(s, room)}.{s.result.sabe && ` ${nombreDe(s, room, s.turno)} sabía título y artista${s.result.suma ? ': +1 ficha' : ', pero ya tiene 5 fichas'}.`}</p>
      <Compra s={s} room={room} />
      <button class="btn btn-primary btn-big" data-act="siguiente" disabled={busy} onClick={() => hacer(() => A.siguiente(net, code, room, s.mov))}>Siguiente turno</button>
      {soyDj && <button class="link" data-act="corregir" disabled={busy} onClick={() => hacer(() => A.corregirFicha(net, code, s.mov))}>{s.result.sabe ? 'Corregir: no lo ha dicho bien' : 'Corregir: sí dijo título y artista'}</button>}
    </section>
  );
}

function Final({ s, room, onVolverALaSala }) {
  const orden = [...L.ordenDe(s)].sort((a, b) => L.lineaDe(s, b).length - L.lineaDe(s, a).length || L.fichasDe(s, b) - L.fichasDe(s, a));
  return (
    <>
      <section class="card winner mq-ganador" style={{ '--b': colorDe(s, s.winner) }}>
        <span class="label">Fin de la partida</span>
        <h1>¡Gana {L.porEquipos(s) ? 'el ' : ''}{nombreDe(s, room, s.winner)}!</h1>
        <p class="hint">{L.metaDe(s)} canciones en su línea</p>
      </section>
      <button class="btn btn-primary btn-big" data-act="volver-sala" onClick={onVolverALaSala}>Volver a la sala para otra partida</button>
      {orden.map((b) => (
        <details class="card" key={b} open={b === s.winner}><summary>{nombreDe(s, room, b)} · {L.lineaDe(s, b).length}</summary><Linea ids={L.lineaDe(s, b)} /></details>
      ))}
    </>
  );
}

// ---------- Tablero para la tele: la línea de quien juega en grande y debajo las de todos, sin scroll ----------

function useQR(link) {
  const [qr, setQr] = useState(null);
  useEffect(() => { QRCode.toDataURL(link, { margin: 1, width: 240, color: { dark: '#1d1b2e', light: '#ffffff' } }).then(setQr).catch(() => {}); }, [link]);
  return qr;
}

function LineaTele({ s, room }) {
  const fin = s.phase === 'gameEnd';
  const destapada = s.phase === 'destapada';
  const b = fin ? s.winner : s.turno;
  const ids = destapada ? (s.antes || '').split(',') : L.lineaDe(s, b);
  const puesta = !fin && s.hueco !== undefined && s.hueco !== null;
  const c = cancionDe(s.carta);
  const ladrones = puesta ? L.robosDe(s) : [];
  // Ancho de carta: todas, la que se está jugando y las fichas tienen que caber en 1840 px
  const n = ids.length + (puesta ? 1 : 0);
  const w = Math.min(230, Math.floor((1840 - ladrones.length * 76 - (n - 1) * 12) / n));
  const hueco = (i) => {
    if (!puesta) return null;
    if (i === s.hueco) {
      return (
        <div key="puesta" class={`mq-carta puesta${destapada ? (s.result.bien ? ' ok' : ' mal') : ''}`} style={{ '--d': destapada ? tono(c.anio) : colorDe(s, s.turno) }}>
          {destapada ? <><b>{c.anio}</b><span><strong>{c.titulo}</strong><small>{c.artista}</small></span></> : <b class="mq-incognita">?</b>}
        </div>
      );
    }
    const r = ladrones.find((x) => x.i === i);
    return r && <div key={`r${i}`} class={`mq-ladron${s.result?.ladron === r.b ? ' gana' : ''}`} style={{ '--b': colorDe(s, r.b) }}><i /><span>{nombreDe(s, room, r.b)}</span></div>;
  };
  return <div class="mq-tele-linea" style={{ '--w': `${w}px` }}>{hueco(0)}{ids.map((id, i) => [<Carta key={id} id={id} />, hueco(i + 1)])}</div>;
}

// Una pantalla puede ser la tele o el aparato de la música
export function Tablero({ net, room, code }) {
  const aparato = L.aparatoMusica(room);
  if (aparato && aparato === net?.uid) return <Reproductor net={net} room={room} code={code} />;
  return (
    <>
      <Tele room={room} code={code} />
      {net && !aparato && <button class="fs-btn flotante mq-ser-musica" data-act="ser-musica" onClick={() => A.serAparatoMusica(net, code, true).catch((e) => console.error('[musiquilla]', e))}>🎵 <span>Usar este aparato para la música</span></button>}
    </>
  );
}

// Aparato de la música: no enseña el título hasta que se destapa la carta (Spotify sí lo enseña al abrirlo)
function Reproductor({ net, room, code }) {
  const s = room.state || {};
  const c = cancionDe(s.carta);
  const [abierta, setAbierta] = useState(null);
  const ya = abierta === s.carta;
  const dj = persona(room, s.dj);
  const enJuego = ['sonando', 'robos'].includes(s.phase) && c;
  return (
    <main class="mq-repro" data-carta={enJuego ? s.carta : null}>
      <div class={`mq-disco${enJuego && ya ? ' gira' : ''}`} aria-hidden="true" />
      {enJuego ? (
        <>
          <h1>Canción {s.ronda}</h1>
          <p>Solo la toca <b>{dj}</b>, que es el DJ. Juega {nombreDe(s, room, s.turno)}.</p>
          <a class={`btn btn-big ${ya ? '' : 'btn-primary'}`} data-act="spotify" href={enlaceSpotify(c)} target="_blank" rel="noopener" onClick={() => setAbierta(s.carta)}>{ya ? 'Volver a abrirla en Spotify' : 'Abrir en Spotify'}</a>
          <p class="hint">En Spotify, dale al play en la primera que salga. El resto lo llevas desde tu móvil.</p>
        </>
      ) : s.phase === 'destapada' && c ? (
        <><h1>{c.anio}</h1><p><b>{c.titulo}</b> · {c.artista}</p><p class="hint">Cuando paséis al siguiente turno, aquí saldrá otra canción.</p></>
      ) : <h1>{s.phase === 'gameEnd' ? 'Fin de la partida' : 'Sacando una canción…'}</h1>}
      <button class="link" data-act="dejar-musica" onClick={() => A.serAparatoMusica(net, code, false).catch((e) => console.error('[musiquilla]', e))}>Usar como tele</button>
    </main>
  );
}

function Tele({ room, code }) {
  const s = room.state || {};
  const qr = useQR(`${location.origin}${location.pathname}#/sala/${code}`);
  if (!s.lineas) return <Lienzo class="mq-tele"><h1 class="mq-tele-espera">Repartiendo canciones…</h1></Lienzo>;
  const orden = L.ordenDe(s);
  const equipos = L.porEquipos(s);
  const c = cancionDe(s.carta);
  const q = nombreDe(s, room, s.turno);
  const faltan = L.pendientes(s, room.players);
  const fin = s.phase === 'gameEnd';
  const [titulo, texto] = fin ? [`¡Gana ${equipos ? 'el ' : ''}${nombreDe(s, room, s.winner)}!`, `${L.metaDe(s)} canciones en su línea`]
    : s.phase === 'destapada' ? [`${c.anio} · ${c.titulo}`, `${c.artista}. ${frase(s, room)}.${s.result.suma ? ` ${q} gana 1 ficha por saberse la canción.` : ''}`]
    : s.phase === 'robos' ? [`¿Se equivoca ${q}?`, faltan.length ? `Pueden robar: ${faltan.map((b) => nombreDe(s, room, b)).join(', ')}` : `${persona(room, s.dj)} va a destapar la carta`]
    : s.phase === 'sonando' ? [`Juega ${q}`, `${s.cfg?.canciones && s.cfg.canciones !== 'todas' ? `${mazoDe(s.cfg.canciones).t}. ` : ''}¿En qué hueco va la canción que suena?`] : ['Sacando una canción…', ''];
  return (
    <Lienzo class={`mq-tele fase-${s.phase}`}>
      <header>
        <div class="mq-disco" aria-hidden="true" />
        <div class="mq-tele-titulo" role="status"><h1 class={titulo.length > 34 ? 'largo' : ''} style={{ '--b': colorDe(s, fin ? s.winner : s.turno) }}>{titulo}</h1><p>{texto}</p></div>
        <div class="mq-tele-dj">{!fin && <><span class="label">🎧 DJ</span><b>{persona(room, s.dj)}</b></>}</div>
        <div class="mq-tele-qr">{qr && <img src={qr} alt={`QR de la sala ${code}`} />}<div><span class="label">Únete</span><b>{code}</b></div></div>
      </header>
      <section class="mq-tele-escena"><LineaTele s={s} room={room} /></section>
      <ul class={`mq-tele-todos${orden.length > 5 ? ' dos' : ''}`} style={{ '--filas': orden.length > 5 ? Math.ceil(orden.length / 2) : orden.length }}>
        {orden.map((b) => (
          <li key={b} data-bando={nombreDe(s, room, b)} class={`${s.turno === b && !fin ? 'turno' : ''}${s.winner === b ? ' gana' : ''}`} style={{ '--b': colorDe(s, b) }}>
            <div class="mq-tele-quien"><span class="mq-nombre">{nombreDe(s, room, b)}</span>
              {equipos && <small>{L.movilesDe(s, room.players, b).map((m) => m.name).join(', ') || 'Sin nadie'}</small>}</div>
            <b>{L.lineaDe(s, b).length}<small>/{L.metaDe(s)}</small></b>
            <Fichas n={L.fichasDe(s, b)} />
            <span class="mq-anios">{L.lineaDe(s, b).map((id) => <i key={id} class={id === s.carta || (id === s.compra?.id && s.compra.mov === s.mov) ? 'nueva' : ''} style={{ '--d': tono(cancionDe(id).anio) }}>{cancionDe(id).anio}</i>)}</span>
          </li>
        ))}
      </ul>
    </Lienzo>
  );
}
