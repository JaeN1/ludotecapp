// Vista de una sala (#/sala/CODIGO): espera con asientos y, al lanzar, el juego correspondiente.
import { useEffect, useState } from 'preact/hooks';
import QRCode from 'qrcode';
import { cargarJuego, cargarPanelSala, fichaDe } from '../juegos/catalogo.js';
import { CambiarJuego } from './CambiarJuego.jsx';
import { sePuedeLanzar, faltan } from '../nucleo/asientos.js';
import { cambiarJuego, cambiarOpcion, expulsar, aprobarPantalla, emparejarTele, quitarPantalla, convertirEnPantalla, lanzar, levantarse, phaseOf, sentarse, volverALaSala } from '../nucleo/salas.js';
import { Asientos, Pantallas, Mensaje, Opciones } from '../nucleo/ui.jsx';

export function Sala({ net, code, rooms, name, loaded }) {
  const room = rooms?.[code];
  const ficha = room ? fichaDe(room.game) : null;
  const [Juego, setJuego] = useState(null);
  const [Panel, setPanel] = useState(null);
  const [secret, setSecret] = useState(undefined);
  const [error, setError] = useState('');
  const me = room?.players?.[net.uid];
  const phase = phaseOf(room);

  useEffect(() => net.subscribe(`secrets/${code}/${net.uid}`, setSecret), [code]);
  useEffect(() => { if (me) return net.presenceOnline(`rooms/${code}/players/${net.uid}`); }, [code, !!me]);
  // El componente va con su id: si se cambia de juego, no se pinta el anterior con el estado del nuevo
  useEffect(() => { if (ficha) cargarJuego(ficha.id).then((C) => setJuego({ id: ficha.id, C })); }, [ficha?.id]);
  // Panel para organizadores fuera de los asientos (solo si el juego lo tiene)
  const organiza = net.member || (room?.host && room.host === net.uid);
  useEffect(() => { if (ficha && organiza) cargarPanelSala(ficha.id).then((P) => setPanel({ id: ficha.id, P })); }, [ficha?.id, organiza]);

  const act = (p) => Promise.resolve(p).then(() => setError('')).catch((e) => setError(e.message || String(e)));

  if (!loaded) return <Mensaje text="Cargando sala…" />;
  if (!room?.host) return <Mensaje title="Sala cerrada" text={`La sala ${code} no existe o la han cerrado.`} action={['Volver a LudotecAPP', () => { location.hash = '#/'; }]} />;
  if (room.banned?.[net.uid]) return <Mensaje title="Te han expulsado" text={`Un organizador te ha sacado de la sala ${code}.`} action={['Volver a LudotecAPP', () => { location.hash = '#/'; }]} />;
  if (!ficha) return <Mensaje title="Juego desconocido" text="Esta sala es de un juego que esta versión no conoce." />;

  // En juego y sentado: manda el juego
  if (phase !== 'lobby' && me) {
    if (Juego?.id !== ficha.id) return <Mensaje text="Cargando juego…" />;
    return <Juego.C net={net} code={code} room={room} uid={net.uid} secret={secret} ficha={ficha}
      onVolverALaSala={() => act(volverALaSala(net, code))} />;
  }

  // Sala de espera (o partida empezada vista desde fuera)
  const isHost = room.host === net.uid;
  const canLaunch = net.member || isHost;
  const playing = phase !== 'lobby' && phase !== 'gameEnd';
  const link = `${location.origin}${location.pathname}#/sala/${code}`;
  return (
    <main class="screen">
      <section class="card code-card" style={{ '--game': ficha.color }}>
        <span class="label">{ficha.titulo} · código de la sala</span>
        <div class="big-code">{code}</div>
        <Compartir link={link} code={code} titulo={ficha.titulo} />
      </section>

      {phase !== 'lobby' && canLaunch && Panel?.id === ficha.id && Panel.P && (
        <Panel.P net={net} code={code} room={room} ficha={ficha} />
      )}

      {playing && <p class="hint center">La partida ya ha empezado.{ficha.entrarConLaPartidaEmpezada ? ' Si queda un asiento libre, puedes sentarte y unirte.' : ''}</p>}

      <section class="card">
        <h2>Asientos</h2>
        <Asientos room={room} ficha={ficha} uid={net.uid} admin={net.member} playing={playing}
          onSit={(g) => act(sentarse(net, rooms, code, ficha, g, name))}
          onKick={(uid) => act(expulsar(net, code, room, ficha, uid))}
          onScreen={(uid) => act(convertirEnPantalla(net, code, room, ficha, uid))} />
        {phase === 'lobby' && me && <button class="btn btn-small" data-act="stand" onClick={() => act(levantarse(net, code))}>Levantarme</button>}
      </section>

      <section class="card">
        <Pantallas room={room} code={code} admin={net.member}
          onPair={(pin) => act(emparejarTele(net, code, pin))}
          onApprove={(uid) => act(aprobarPantalla(net, code, uid))} onRemove={(uid) => act(quitarPantalla(net, code, uid))} />
      </section>

      {canLaunch && (
        <CambiarJuego ficha={ficha} room={room} onChange={(f) => act(cambiarJuego(net, code, room, f))} />
      )}

      {phase === 'lobby' && (
        <section class="card">
          <h2>Opciones</h2>
          <Opciones ficha={ficha} settings={room.settings} editable={isHost || net.member} onChange={(k, v) => act(cambiarOpcion(net, code, k, v))} />
          {canLaunch ? (
            <button class="btn btn-primary btn-big" data-act="launch" disabled={!sePuedeLanzar(room.players, ficha, room.settings)}
              onClick={() => act(lanzar(net, code, room, ficha))}>
              {sePuedeLanzar(room.players, ficha, room.settings) ? (ficha.textoLanzar?.({ ...(ficha.opcionesPorDefecto || {}), ...(room.settings || {}) }) || 'Lanzar partida') : faltan(room.players, ficha, room.settings)}
            </button>
          ) : <p class="hint center">{me ? 'Esperando a que el organizador lance la partida…' : 'Elige asiento para jugar.'}</p>}
        </section>
      )}
      {error && <p class="error" role="alert">{error}</p>}

      <details class="card rules">
        <summary>Cómo se juega</summary>
        <ol class="rules-list">{ficha.reglas.map((x, i) => <li key={i}>{x}</li>)}</ol>
      </details>
    </main>
  );
}

function Compartir({ link, code, titulo }) {
  const [qr, setQr] = useState(null);
  const [show, setShow] = useState(false);
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    QRCode.toDataURL(link, { margin: 1, width: 240, color: { dark: '#1d1b2e', light: '#ffffff' } }).then(setQr).catch(() => {});
  }, [link]);
  const share = async () => {
    if (navigator.share) {
      try { await navigator.share({ title: titulo, text: `Únete a la partida de ${titulo} con el código ${code}`, url: link }); return; } catch { /* cancelado */ }
    }
    await navigator.clipboard?.writeText(link).catch(() => {});
    setCopied(true); setTimeout(() => setCopied(false), 1800);
  };
  return (
    <>
      <div class="row">
        <button class="btn" onClick={share}>{copied ? '¡Enlace copiado!' : 'Compartir enlace'}</button>
        <button class="btn btn-ghost" onClick={() => setShow(!show)}>{show ? 'Ocultar QR' : 'Ver QR'}</button>
      </div>
      {show && qr && <img class="qr" src={qr} alt={`Código QR para unirse a la sala ${code}`} />}
    </>
  );
}
