// Aplicación: conexión, nombre, presencia en la biblioteca y navegación (#/ y #/sala/CODIGO)
import { useEffect, useRef, useState } from 'preact/hooks';
import { connect } from './nucleo/red/index.js';
import { cleanCode, cleanName, phaseOf } from './nucleo/salas.js';
import { Marca, Mensaje, Modal, BotonPantallaCompleta } from './nucleo/ui.jsx';
import { Biblioteca } from './biblioteca/Biblioteca.jsx';
import { Sala } from './sala/Sala.jsx';
import { useRecolocar } from './sala/CambiarJuego.jsx';
import { Pantalla } from './sala/Pantalla.jsx';
import { Tele } from './sala/Tele.jsx';

const NAME_KEY = 'biblioteca-nombre';
const AUTH_ERRORS = {
  'auth/invalid-credential': 'Usuario o contraseña incorrectos.',
  'auth/invalid-email': 'Ese usuario no es válido.',
  'auth/user-disabled': 'Esta cuenta está desactivada.',
  'auth/too-many-requests': 'Demasiados intentos. Espera un poco y vuelve a probar.',
  'auth/network-request-failed': 'Sin conexión. Revisa tu red.',
};

function parseRoute() {
  const h = location.hash.replace(/^#\/?/, '');
  const m = h.match(/^sala\/([A-Za-z0-9]{6})/);
  if (m) return { sala: cleanCode(m[1]) };
  const t = h.match(/^pantalla\/([A-Za-z0-9]{6})(\/tele)?/);
  if (t) return { pantalla: cleanCode(t[1]), tele: !!t[2] }; // …/tele: llegó desde #/tv (sabe volver allí)
  if (/^tv\/?$/i.test(h)) return { tv: true };
  if (/^[A-Za-z0-9]{6}$/.test(h)) return { sala: cleanCode(h) }; // enlaces antiguos #CODIGO
  if (!h && /\/tv\/?$/i.test(location.pathname)) return { tv: true }; // …/ludotecapp/tv
  return {};
}

export function App() {
  const [net, setNet] = useState(null);
  const [fatal, setFatal] = useState(null);
  const [name, setName] = useState(() => localStorage.getItem(NAME_KEY) || localStorage.getItem('tri-name') || '');
  const [askName, setAskName] = useState(false);
  const [route, setRoute] = useState(parseRoute);
  const [rooms, setRooms] = useState(undefined);
  const [online, setOnline] = useState({});
  const [viewing, setViewing] = useState(null);
  const [login, setLogin] = useState(false);
  const presence = useRef(null);
  const phases = useRef({});

  useEffect(() => { connect().then(setNet).catch((e) => setFatal(e.message || String(e))); }, []);
  useEffect(() => {
    const on = () => setRoute(parseRoute());
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  // La tele no tiene que escribir nombre: se llama «Tele»
  useEffect(() => { if (route.tv && !name) { localStorage.setItem(NAME_KEY, 'Tele'); setName('Tele'); } }, [route.tv]);
  useEffect(() => {
    if (!net) return;
    if (!name && net.memberName) setName(net.memberName);
    const a = net.subscribe('rooms', (v) => setRooms(v || {}), () => setRooms({}));
    const b = net.subscribe('lobby', (v) => setOnline(v || {}));
    return () => { a(); b(); };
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
    const sc = Object.entries(rooms).find(([, r]) => r?.screens?.[net.uid]?.approved);
    if (sc && route.pantalla !== sc[0]) { location.hash = `#/pantalla/${sc[0]}${route.tv || route.tele ? '/tele' : ''}`; return; }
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
    return <NameScreen initial={name} invite={route.sala} onDone={(n) => { localStorage.setItem(NAME_KEY, n); setName(n); setAskName(false); }} />;
  }

  const logout = async () => {
    await presence.current?.stop();
    await net.logout();
  };

  return (
    <>
      <header class="top">
        <Marca />
        <div class="who">
          {(route.sala || route.pantalla) && <a class="link" href="#/">← LudotecAPP</a>}
          <BotonPantallaCompleta />
          <button class="link" onClick={() => setAskName(true)} title="Cambiar nombre">{name} ✎</button>
          {net.member
            ? <><span class="badge-admin">admin</span><button class="link" onClick={logout}>Salir de admin</button></>
            : <button class="link" onClick={() => setLogin(true)}>Acceso admin</button>}
        </div>
      </header>
      {route.tv
        ? <Tele net={net} name={name} />
        : route.pantalla
        ? <Pantalla net={net} code={route.pantalla} tele={route.tele} rooms={rooms || {}} loaded={rooms !== undefined} name={name} />
        : route.sala
        ? <Sala net={net} code={route.sala} rooms={rooms || {}} loaded={rooms !== undefined} name={name} />
        : <Biblioteca net={net} name={name} online={online} rooms={rooms || {}} onViewing={setViewing} />}
      {(route.pantalla || route.tv) && <BotonPantallaCompleta flotante />}
      {login && <LoginModal net={net} rooms={rooms} presence={presence} onClose={() => setLogin(false)} />}
      {net.mode === 'demo' && <p class="demo-note">Modo demo: cada pestaña es una persona. Admin: cualquier usuario con la contraseña «demo».</p>}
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
  const submit = async (e) => {
    e.preventDefault();
    const f = e.currentTarget;
    setBusy(true); setError('');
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
      setError(AUTH_ERRORS[err.code] || 'No se pudo iniciar sesión.');
    }
  };
  return (
    <Modal onClose={onClose}>
      <h2>Acceso admin</h2>
      <p class="hint">Para quien organiza: abrir salas, lanzar partidas, cerrar salas y expulsar.</p>
      <form onSubmit={submit} autocomplete="on">
        <label class="field"><span>Usuario</span><input name="user" autocomplete="username" autocapitalize="none" spellcheck={false} required /></label>
        <label class="field"><span>Contraseña</span><input name="pass" type="password" autocomplete="current-password" required /></label>
        <button class="btn btn-primary" type="submit" disabled={busy}>{busy ? 'Entrando…' : 'Entrar como admin'}</button>
        {error && <p class="error" role="alert">{error}</p>}
      </form>
    </Modal>
  );
}
