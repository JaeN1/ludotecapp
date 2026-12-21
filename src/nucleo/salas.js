// Acciones comunes sobre salas (iguales para todos los juegos).
// Las reglas de la base de datos deciden quién puede hacer cada cosa.
import { hayHueco, recolocar, sePuedeLanzar } from './asientos.js';

export const CODE_RE = /^[A-HJKMNP-Z2-9]{6}$/;
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const newCode = () => [...crypto.getRandomValues(new Uint32Array(6))].map((n) => ALPHABET[n % ALPHABET.length]).join('');
export const cleanCode = (s) => (s || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
export const cleanName = (s) => (s || '').trim().replace(/\s+/g, ' ').slice(0, 20);
export const phaseOf = (room) => room?.state?.phase || 'lobby';

export async function abrirSala(net, ficha) {
  for (let i = 0; i < 6; i++) {
    const code = newCode();
    const res = await net.transaction(`rooms/${code}/host`, (cur) => (cur === null ? net.uid : undefined));
    if (!res.committed) continue;
    await net.update({
      [`rooms/${code}/game`]: ficha.id,
      [`rooms/${code}/createdAt`]: net.stamp(),
      [`rooms/${code}/settings`]: ficha.opcionesPorDefecto || null,
      [`rooms/${code}/state`]: { phase: 'lobby' },
    });
    return code;
  }
  throw new Error('No se pudo abrir la sala. Inténtalo otra vez.');
}

// Sentarse (o cambiar de grupo). Solo se puede estar sentado en una sala que aún no ha empezado.
export async function sentarse(net, rooms, code, ficha, grupo, name) {
  const room = rooms[code];
  if (!room) throw new Error('Esa sala ya no existe.');
  if (room.banned?.[net.uid]) throw new Error('Te han expulsado de esta sala.');
  const me = room.players?.[net.uid];
  if (me?.team === grupo) return;
  if (!hayHueco(room.players, ficha, grupo, room.settings)) throw new Error('No quedan asientos libres ahí.');
  if (phaseOf(room) !== 'lobby' && !ficha.entrarConLaPartidaEmpezada) throw new Error('La partida ya ha empezado.');
  const updates = {};
  for (const [c, r] of Object.entries(rooms)) {
    if (c !== code && r?.players?.[net.uid] && phaseOf(r) === 'lobby') updates[`rooms/${c}/players/${net.uid}`] = null;
  }
  if (me) updates[`rooms/${code}/players/${net.uid}/team`] = grupo;
  else updates[`rooms/${code}/players/${net.uid}`] = { name: cleanName(name), team: grupo, joinedAt: net.stamp(), online: true };
  await net.update(updates);
}

export const levantarse = (net, code) => net.remove(`rooms/${code}/players/${net.uid}`);

export const cambiarOpcion = (net, code, key, value) => net.set(`rooms/${code}/settings/${key}`, value);

export async function lanzar(net, code, room, ficha) {
  const res = await net.transaction(`rooms/${code}/state`, (cur) => {
    if (cur?.phase && cur.phase !== 'lobby') return undefined;
    if (!sePuedeLanzar(room.players, ficha, room.settings)) return undefined;
    return ficha.iniciar(room.players, { ...(ficha.opcionesPorDefecto || {}), ...(room.settings || {}) });
  });
  if (!res.committed) throw new Error('No se pudo lanzar: revisa que haya jugadores suficientes.');
}

// Cambiar de juego sin cerrar la sala: mismos jugadores, mismo código y mismas pantallas.
// Si hay una partida (en marcha o acabada), primero se termina: la sala vuelve a espera
// (las reglas solo dejan cambiar el juego así). Opciones por defecto del juego nuevo y fuera los secretos del anterior.
export async function cambiarJuego(net, code, room, ficha) {
  if (room.game === ficha.id && phaseOf(room) === 'lobby') return;
  if (phaseOf(room) !== 'lobby') await volverALaSala(net, code);
  await net.update({
    [`rooms/${code}/game`]: ficha.id,
    [`rooms/${code}/settings`]: ficha.opcionesPorDefecto || null,
    [`rooms/${code}/state`]: { phase: 'lobby' },
    [`secrets/${code}`]: null,
  });
  await net.update({ [`jugadas/${code}`]: null }).catch((e) => console.warn('[salas] jugadas', e));
}

// Me muevo yo solo al grupo que me toca en el juego nuevo (ver recolocar en asientos.js)
export async function recolocarme(net, code, room, ficha) {
  const g = recolocar(room.players, ficha, room.settings, net.uid);
  if (g === null) return;
  if (g === false) await net.remove(`rooms/${code}/players/${net.uid}`);
  else await net.set(`rooms/${code}/players/${net.uid}/team`, g);
}

export const volverALaSala = (net, code) => net.set(`rooms/${code}/state`, { phase: 'lobby' });

export async function cerrarSalas(net, codes) {
  // Datos voluminosos de los juegos (p. ej. los trazos de Artista falso): aparte, para que un fallo no impida cerrar,
  // y antes que la sala: un usuario solo puede borrarlos mientras la sala exista y conste que es suya
  const extra = Object.fromEntries(codes.map((c) => [`jugadas/${c}`, null]));
  await net.update(extra).catch((e) => console.warn('[salas] jugadas', e));
  const updates = {};
  for (const c of codes) { updates[`rooms/${c}`] = null; updates[`secrets/${c}`] = null; }
  await net.update(updates);
}

export function expulsar(net, code, room, ficha, uid) {
  const rest = { ...room.players };
  delete rest[uid];
  const updates = { [`rooms/${code}/players/${uid}`]: null, [`rooms/${code}/banned/${uid}`]: true };
  // Cada juego decide si hay que rehacer algo (p. ej. en Triangulación, si se va el Insider)
  const fixed = ficha.alSalirJugador?.(room.state, rest, uid);
  if (fixed) updates[`rooms/${code}/state`] = fixed;
  return net.update(updates);
}

export function haceCuanto(ts) {
  if (!ts) return '';
  const rtf = new Intl.RelativeTimeFormat('es', { numeric: 'auto' });
  const min = Math.round((ts - Date.now()) / 60000);
  if (Math.abs(min) < 60) return rtf.format(min, 'minute');
  const h = Math.round(min / 60);
  return Math.abs(h) < 48 ? rtf.format(h, 'hour') : rtf.format(Math.round(h / 24), 'day');
}

// ---------- Pantallas (dispositivos de visualización: tele, iPad en la mesa…) ----------
// Una pantalla no juega: muestra el tablero público del juego. Solo la activa quien gestiona la sala.

export const pedirPantalla = (net, code, name) =>
  net.set(`rooms/${code}/screens/${net.uid}`, { name: cleanName(name) || 'Pantalla', approved: false, at: net.stamp() });

export const aprobarPantalla = (net, code, uid) => net.set(`rooms/${code}/screens/${uid}/approved`, true);

export const quitarPantalla = (net, code, uid) => net.remove(`rooms/${code}/screens/${uid}`);

// ¿Tiene que pasar este dispositivo solo al modo pantalla? Devuelve el código de la sala o null.
// Un invitado tiene un uid por aparato: si su uid es una pantalla, la pantalla es este aparato.
// Una cuenta usa el mismo uid en el móvil, la tele y el iPad: que sea pantalla no dice cuál de ellos lo es. Por eso solo
// pasa si aquí se está conectando una tele (#/tv) o si acaban de convertir en pantalla su asiento (`antes`: salas previas).
export function pantallaPropia(rooms, uid, { cuenta = false, tv = false, actual = null, antes = null } = {}) {
  const mias = Object.entries(rooms || {}).filter(([, r]) => r?.screens?.[uid]?.approved);
  if (mias.some(([c]) => c === actual)) return null;
  const valen = !cuenta || tv ? mias : mias.filter(([c]) => antes?.[c]?.players?.[uid] && !antes[c].screens?.[uid]?.approved);
  valen.sort(([, a], [, b]) => (b.screens[uid].at || 0) - (a.screens[uid].at || 0)); // la última que se activó
  return valen[0]?.[0] || null;
}

// Emparejar una tele con un código corto: la tele abre #/tv (o …/tv) y enseña 4 letras;
// quien gestiona la sala las escribe en la sala y la tele pasa a ser pantalla activa sin teclear el código de la sala.
const PIN_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const nuevoPin = () => Array.from({ length: 4 }, () => PIN_CHARS[Math.floor(Math.random() * PIN_CHARS.length)]).join('');
export const limpiarPin = (s) => (s || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4);

export async function emparejarTele(net, code, pin) {
  const p = limpiarPin(pin);
  const tele = p.length === 4 ? await net.get(`emparejar/${p}`) : null;
  if (!tele?.uid) throw new Error(`No hay ninguna tele con el código ${p || '…'}. Revisa las letras de la pantalla.`);
  return net.update({
    [`rooms/${code}/screens/${tele.uid}`]: { name: cleanName(tele.name) || 'Tele', approved: true, at: net.stamp() },
    [`emparejar/${p}`]: null,
  });
}

// Un dispositivo sentado pasa a ser pantalla (deja su asiento; si el juego lo necesita, rehace la ronda)
export function convertirEnPantalla(net, code, room, ficha, uid) {
  const p = room.players?.[uid];
  const rest = { ...room.players };
  delete rest[uid];
  const updates = {
    [`rooms/${code}/players/${uid}`]: null,
    [`rooms/${code}/screens/${uid}`]: { name: cleanName(p?.name) || 'Pantalla', approved: true },
  };
  const fixed = ficha.alSalirJugador?.(room.state, rest, uid);
  if (fixed) updates[`rooms/${code}/state`] = fixed;
  return net.update(updates);
}
