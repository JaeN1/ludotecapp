// Vista de pantalla (#/pantalla/CODIGO): tele o tablet en la mesa. No juega: muestra el tablero público.
import { useEffect, useRef, useState } from 'preact/hooks';
import { useSinReposo } from '../nucleo/sinReposo.js';
import QRCode from 'qrcode';
import { cargarTablero, fichaDe } from '../juegos/catalogo.js';
import { enGrupo, grupos } from '../nucleo/asientos.js';
import { pedirPantalla, phaseOf } from '../nucleo/salas.js';
import { Mensaje } from '../nucleo/ui.jsx';

export function Pantalla({ net, code, tele, rooms, name, loaded }) {
  const room = rooms?.[code];
  const ficha = room ? fichaDe(room.game) : null;
  const screen = room?.screens?.[net.uid];
  const [Tablero, setTablero] = useState(undefined);
  const [qr, setQr] = useState(null);
  const link = `${location.origin}${location.pathname}#/sala/${code}`;

  // Modo pantalla: ocupa todo el ancho
  useEffect(() => { document.body.classList.add('modo-pantalla'); return () => document.body.classList.remove('modo-pantalla'); }, []);
  useSinReposo();
  // Se registra como pantalla pendiente (una sola vez: si el admin la quita, no vuelve a pedirlo)
  const asked = useRef(false);
  const removed = asked.current && room?.host && !screen;
  useEffect(() => {
    if (room?.host && !screen && !room.players?.[net.uid] && !asked.current) {
      asked.current = true;
      pedirPantalla(net, code, name).catch(() => {});
    }
    if (screen) asked.current = true;
  }, [room?.host, !!screen]);
  useEffect(() => { if (ficha) cargarTablero(ficha.id).then((T) => setTablero({ id: ficha.id, T })); }, [ficha?.id]);
  useEffect(() => { QRCode.toDataURL(link, { margin: 1, width: 360, color: { dark: '#1d1b2e', light: '#ffffff' } }).then(setQr).catch(() => {}); }, [link]);

  if (!loaded) return <Mensaje text="Cargando sala…" />;
  if (!room?.host) return <Fuera tele={tele} title="Sala cerrada" text={`La sala ${code} no existe o la han cerrado.`} />;
  if (removed && room?.screens !== undefined && !screen) return <Fuera tele={tele} title="Pantalla retirada" text="El organizador ha quitado esta pantalla de la sala." />;
  if (!screen) return <Mensaje text="Registrando pantalla…" />;
  if (!screen.approved) {
    return (
      <main class="screen center">
        <h1>Pantalla «{screen.name}»</h1>
        <p class="hint">Esperando a que el organizador active esta pantalla en la sala <b>{code}</b>.</p>
        <p class="hint">Desde LudotecAPP o la sala: «Pantallas» → «Activar».</p>
      </main>
    );
  }

  const phase = phaseOf(room);
  if (phase === 'lobby' || Tablero?.id !== ficha.id || !Tablero.T) {
    // Sala de espera: código, QR y quién está sentado, en grande
    return (
      <main class="board board-lobby" style={{ '--game': ficha.color }}>
        <div class="board-join">
          <div>
            <p class="label">{ficha.titulo} · únete con el código</p>
            <div class="big-code board-code">{code}</div>
            <p class="hint">o escanea el QR con el móvil</p>
          </div>
          {qr && <img class="qr board-qr" src={qr} alt={`QR de la sala ${code}`} />}
        </div>
        <div class="board-seats">
          {grupos(ficha, room.settings).map((g) => (
            <div class={`seat-col seat-${g.id}`} key={g.id}>
              <h2>{g.label}</h2>
              <ul>{enGrupo(room.players, g.id).map((p) => <li key={p.uid}>{p.name}</li>)}</ul>
            </div>
          ))}
        </div>
        {phase !== 'lobby' && <p class="hint center">Partida en curso.</p>}
      </main>
    );
  }
  return <Tablero.T room={room} ficha={ficha} net={net} code={code} />;
}

// La sala ya no existe o han quitado esta pantalla. Si llegó desde #/tv, vuelve allí con un código nuevo
// (el botón ya tiene el foco: basta con pulsar OK en el mando). Si no, a LudotecAPP, o a modo tele si se quiere.
function Fuera({ tele, title, text }) {
  const boton = useRef(null);
  useEffect(() => { boton.current?.focus(); }, []);
  const aTele = () => { location.hash = '#/tv'; };
  return (
    <main class="screen center fuera">
      <img class="big-icon" src="./icon.svg" alt="" />
      <h1>{title}</h1>
      <p class="hint">{text}</p>
      {tele
        ? <>
            <button class="btn btn-primary" data-act="volver-tele" ref={boton} onClick={aTele}>Volver al inicio</button>
            <p class="hint">La tele sacará un código nuevo para conectarla a otra sala.</p>
          </>
        : <div class="row actions">
            <button class="btn btn-primary" data-act="volver" ref={boton} onClick={() => { location.hash = '#/'; }}>Volver a LudotecAPP</button>
            <button class="btn" data-act="volver-tele" onClick={aTele}>Usar como tele (código nuevo)</button>
          </div>}
    </main>
  );
}
