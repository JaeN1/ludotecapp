// Aplicación: conexión, nombre, presencia en la biblioteca y navegación (#/, #/sala/CODIGO y #/usuarios)
import { useEffect, useRef, useState } from 'preact/hooks';
import { connect } from './nucleo/red/index.js';
import { esAdmin, rolDe, ROLES } from './nucleo/permisos.js';
import { esEmail, textoError } from './nucleo/usuarios.js';
import { Cuenta, Usuarios } from './biblioteca/Usuarios.jsx';
import { cleanCode, cleanName, pantallaPropia, phaseOf } from './nucleo/salas.js';
import { Marca, Mensaje, Modal, BotonPantallaCompleta } from './nucleo/ui.jsx';
import { Biblioteca } from './biblioteca/Biblioteca.jsx';
import { Sala } from './sala/Sala.jsx';
import { CompartirModal } from './sala/Compartir.jsx';
import { fichaDe } from './juegos/catalogo.js';
import { useRecolocar } from './sala/CambiarJuego.jsx';
import { Pantalla } from './sala/Pantalla.jsx';
import { Tele } from './sala/Tele.jsx';

const NAME_KEY = 'biblioteca-nombre';
// Con ?pestana cada pestaña es una persona distinta: el nombre tampoco se comparte con las demás
const POR_PESTANA = new URLSearchParams(location.search).has('pestana');
const leerNombre = () => (POR_PESTANA
  ? sessionStorage.getItem(NAME_KEY)
  : localStorage.getItem(NAME_KEY) || localStorage.getItem('tri-name')) || '';
const guardarNombre = (n) => (POR_PESTANA ? sessionStorage : localStorage).setItem(NAME_KEY, n);

function parseRoute() {
  const h = location.hash.replace(/^#\/?/, '');
  const m = h.match(/^sala\/([A-Za-z0-9]{6})/);
  if (m) return { sala: cleanCode(m[1]) };
  const t = h.match(/^pantalla\/([A-Za-z0-9]{6})(\/tele)?/);
  if (t) return { pantalla: cleanCode(t[1]), tele: !!t[2] }; // …/tele: llegó desde #/tv (sabe volver allí)
  if (/^tv\/?$/i.test(h)) return { tv: true };
  if (/^usuarios\/?$/i.test(h)) return { usuarios: true };
  if (/^[A-Za-z0-9]{6}$/.test(h)) return { sala: cleanCode(h) }; // enlaces antiguos #CODIGO
  if (!h && /\/tv\/?$/i.test(location.pathname)) return { tv: true }; // …/ludotecapp/tv
  return {};
}

export function App() {
  const [net, setNet] = useState(null);
  const [fatal, setFatal] = useState(null);
  const [name, setName] = useState(leerNombre);
  const [askName, setAskName] = useState(false);
  const [route, setRoute] = useState(parseRoute);
  const [rooms, setRooms] = useState(undefined);
  const [online, setOnline] = useState({});
  const [viewing, setViewing] = useState(null);
  const [login, setLogin] = useState(false);
  const [cuenta, setCuenta] = useState(false);
  const [invitar, setInvitar] = useState(false); // QR de la sala (doble toque en el logo)
  const [, setRol] = useState('');
  const presence = useRef(null);
  const phases = useRef({});
  const antes = useRef(null); // las salas antes del último cambio

  useEffect(() => { connect().then(setNet).catch((e) => setFatal(e.message || String(e))); }, []);
  useEffect(() => {
    const on = () => setRoute(parseRoute());
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  useEffect(() => { setInvitar(false); }, [route.sala]);
  // La tele no tiene que escribir nombre: se llama «Tele»
  useEffect(() => { if (route.tv && !name) { guardarNombre('Tele'); setName('Tele'); } }, [route.tv]);
  useEffect(() => {
    if (!net) return;
    if (!name && net.nombreCuenta) setName(net.nombreCuenta);
    const a = net.subscribe('rooms', (v) => setRooms(v || {}), () => setRooms({}));
    const b = net.subscribe('lobby', (v) => setOnline(v || {}));
    // Si me cambian el rol o me desactivan, se nota al momento sin recargar
    const c = net.cuenta && !net.owner
      ? net.subscribe(`usuarios/${net.uid}`, (f) => { net.rol = rolDe(false, f); setRol(net.rol); }) : () => {};
    return () => { a(); b(); c(); };
  }, [net]);

  const ready = net && name && !askName;

  // Estado que ven los demás en «Conectados»
  const myRoom = Object.entries(rooms || {}).find(([, r]) => r?.players?.[net?.uid]);
  const status = route.tv ? 'tele' : route.pantalla ? `pantalla:${route.pantalla}`
    : route.sala && rooms?.[route.sala]?.players?.[net?.uid] && phaseOf(rooms[route.sala]) !== 'lobby'
    ? `jugando:${route.sala}`
    : myRoom ? `sala:${myRoom[0]}` : viewing ? `viendo:${viewing}` : 'espera';

  useEffect(() => {
    if (!ready) return;
    presence.current = net.presenceEntry(`lobby/${net.uid}`, { name, status });
    presence.current.snapshot = { name, status };
    return () => { presence.current?.stop(); presence.current = null; };
  }, [ready, name]);
  useEffect(() => {
    if (!presence.current) return;
    presence.current.snapshot = { ...presence.current.snapshot, status };
    presence.current.update({ status });
  }, [status]);

  // Cuando lanzan una partida en la que estoy sentado, me lleva a ella;
  // y si el admin convierte este dispositivo en pantalla, pasa al modo pantalla
  useEffect(() => {
    if (!rooms || !net) return;
    const sc = pantallaPropia(rooms, net.uid, { cuenta: net.cuenta, tv: route.tv, actual: route.pantalla, antes: antes.current });
    antes.current = rooms;
    if (sc) { location.hash = `#/pantalla/${sc}${route.tv || route.tele ? '/tele' : ''}`; return; }
    for (const [code, r] of Object.entries(rooms)) {
      const ph = phaseOf(r);
      const prev = phases.current[code];
      phases.current[code] = ph;
      if (prev === 'lobby' && ph !== 'lobby' && ph !== 'gameEnd' && r.players?.[net.uid] && route.sala !== code) {
        location.hash = `#/sala/${code}`;
      }
    }
  }, [rooms]);

  // Si el organizador cambia el juego de mi sala, me recoloco solo en los asientos del juego nuevo
  useRecolocar(net, net ? rooms : null);

  if (fatal) return <Mensaje title="No se pudo conectar" text={fatal} />;
  if (!net) return <Mensaje text="Conectando…" />;
  if (!ready) {
    return <NameScreen initial={name} invite={route.sala} onDone={(n) => { guardarNombre(n); setName(n); setAskName(false); }} />;
  }

  // Sala abierta que estoy viendo: el doble toque en el logo enseña su QR, también con la partida en marcha
  const sala = route.sala && rooms?.[route.sala];
  const compartible = !!sala?.host && !sala.banned?.[net.uid];

  const logout = async () => {
    await presence.current?.stop();
    await net.logout();
  };

  return (
    <>
      <header class="top">
        <Marca onDoble={compartible ? () => setInvitar(true) : undefined} titulo={compartible ? 'Doble toque: QR para unirse a la sala' : undefined} />
        <div class="who">
          {(route.sala || route.pantalla || route.usuarios) && <a class="link" href="#/">← LudotecAPP</a>}
          <BotonPantallaCompleta />
          <button class="link" onClick={() => setAskName(true)} title="Cambiar nombre">{name} ✎</button>
          {esAdmin(net) && !route.usuarios && <a class="link" href="#/usuarios">Usuarios</a>}
          {net.cuenta
            ? <button class={`badge-admin rol-${net.rol || 'baja'}`} data-act="cuenta" title="Mi cuenta" onClick={() => setCuenta(true)}>{(ROLES[net.rol] || 'Sin permisos').toLowerCase()} ▾</button>
            : <button class="link" onClick={() => setLogin(true)}>Iniciar sesión</button>}
        </div>
      </header>
      {route.tv
        ? <Tele net={net} name={name} />
        : route.pantalla
        ? <Pantalla net={net} code={route.pantalla} tele={route.tele} rooms={rooms || {}} loaded={rooms !== undefined} name={name} />
        : route.sala
        ? <Sala net={net} code={route.sala} rooms={rooms || {}} loaded={rooms !== undefined} name={name} />
        : route.usuarios
        ? <Usuarios net={net} />
        : <Biblioteca net={net} name={name} online={online} rooms={rooms || {}} onViewing={setViewing} />}
      {invitar && compartible && <CompartirModal code={route.sala} titulo={fichaDe(sala.game)?.titulo || 'LudotecAPP'} onClose={() => setInvitar(false)} />}
      {login && <LoginModal net={net} rooms={rooms} presence={presence} onClose={() => setLogin(false)} />}
      {cuenta && <Cuenta net={net} onLogout={logout} onClose={() => setCuenta(false)} />}
      {net.mode === 'demo' && <p class="demo-note">Modo demo: cada pestaña es una persona. Owner: cualquier usuario con la contraseña «demo».</p>}
    </>
  );
}

function NameScreen({ initial, invite, onDone }) {
  const [v, setV] = useState(initial || '');
  return (
    <main class="screen">
      <header class="top"><Marca /></header>
      <section class="card login">
        <h1>¡Hola! ¿Cómo te llamas?</h1>
        {invite && <p class="invite">Te han invitado a la sala <b>{invite}</b></p>}
        <p class="hint">Es el nombre que verán los demás en LudotecAPP y en las partidas.</p>
        <form onSubmit={(e) => { e.preventDefault(); const n = cleanName(v); if (n) onDone(n); }}>
          <label class="field"><span>Tu nombre</span>
            <input name="name" maxLength={20} autocomplete="nickname" value={v} onInput={(e) => setV(e.currentTarget.value)} required /></label>
          <button class="btn btn-primary" type="submit">Entrar</button>
        </form>
      </section>
    </main>
  );
}

function LoginModal({ net, rooms, presence, onClose }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [aviso, setAviso] = useState('');
  const form = useRef(null);
  const olvidada = async () => {
    const u = form.current.user.value.trim();
    setError(''); setAviso('');
    if (!esEmail(u)) { setAviso('Escribe arriba tu email y vuelve a pulsar. Si entras con un nombre de usuario, pide a quien te dio la cuenta que te cree otra.'); return; }
    try { await net.recuperarClave(u); setAviso(`Si hay una cuenta con ${u}, recibirás un correo para poner una contraseña nueva. Mira también en spam.`); } catch (err) { setError(textoError(err)); }
  };
  const submit = async (e) => {
    e.preventDefault();
    const f = e.currentTarget;
    setBusy(true); setError(''); setAviso('');
    // Al cambiar de identidad, se libera el asiento en salas que aún no han empezado y se sale de «Conectados»
    const updates = {};
    for (const [c, r] of Object.entries(rooms || {})) {
      if (r?.players?.[net.uid] && phaseOf(r) === 'lobby') updates[`rooms/${c}/players/${net.uid}`] = null;
    }
    if (Object.keys(updates).length) await net.update(updates).catch(() => {});
    const prev = presence.current?.snapshot;
    await presence.current?.stop();
    presence.current = null;
    try {
      await net.login(f.user.value, f.pass.value); // recarga la página al entrar
    } catch (err) {
      if (prev) presence.current = net.presenceEntry(`lobby/${net.uid}`, prev);
      setBusy(false);
      setError(textoError(err, 'No se pudo iniciar sesión.'));
    }
  };
  return (
    <Modal onClose={onClose}>
      <h2>Iniciar sesión</h2>
      <p class="hint">Solo hace falta para abrir salas y organizar partidas. Para jugar basta con tu nombre.</p>
      <form ref={form} onSubmit={submit} autocomplete="on">
        <label class="field"><span>Usuario o email</span><input name="user" autocomplete="username" autocapitalize="none" spellcheck={false} required /></label>
        <label class="field"><span>Contraseña</span><input name="pass" type="password" autocomplete="current-password" required /></label>
        <button class="btn btn-primary" type="submit" disabled={busy}>{busy ? 'Entrando…' : 'Iniciar sesión'}</button>
        <button class="link" type="button" data-act="olvidada" onClick={olvidada}>He olvidado mi contraseña</button>
        {aviso && <p class="hint" role="status">{aviso}</p>}
        {error && <p class="error" role="alert">{error}</p>}
      </form>
    </Modal>
  );
}
