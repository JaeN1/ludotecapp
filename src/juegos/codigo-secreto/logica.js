// Reglas de Código Secreto (Codenames, de Vlaada Chvátil) como funciones puras sobre el estado de la sala.
// Cada función devuelve el estado nuevo, o undefined si la acción no vale en ese momento
// (así sirven directamente como función de una transacción).
//
// Información oculta: la clave (de qué color es cada palabra) solo la tienen los dos jefes de espías,
// en secrets/{sala}/{jefe} = { key, clave, por }. La genera el móvil de uno de ellos (state.dealer) y la
// escribe en el suyo y en el del otro jefe. Cuando un equipo toca una palabra, el móvil de un jefe la destapa.
//
// clave: 25 caracteres, uno por palabra: A, B (agentes de cada equipo), N (civil) o X (asesino).
// destapadas: 25 caracteres, «.» sin destapar o la letra de lo que había.
//
// Fases: clave → pista → adivinar → pista … → rondaEnd → (otra ronda) clave …
import { enGrupo } from '../../nucleo/asientos.js';

export const TEAMS = ['A', 'B'];
export const other = (t) => (t === 'A' ? 'B' : 'A');
export const DEFAULT_SETTINGS = { pistaEscrita: true };
export const N = 25;
export const MAX_PISTA = 30;
export const INFINITO = 99;
export const EN_RONDA = ['clave', 'pista', 'adivinar'];

const lista = (txt) => (txt ? String(txt).split(',').filter(Boolean) : []);
export const palabrasDe = (s) => lista(s?.palabras).map(Number);
export const rondaKey = (s) => `${s.gameId}-${s.ronda}-${s.retry || 0}`;
export const jugadoresDe = (players, team) => enGrupo(players, team);
export const destapadas = (s) => (s?.destapadas || '.'.repeat(N)).split('');
export const totalDe = (s, team) => (team === s?.empieza ? 9 : 8);
export const encontradas = (s, team) => destapadas(s).filter((c) => c === team).length;
export const quedan = (s, team) => totalDe(s, team) - encontradas(s, team);
// El jefe es el único móvil de su equipo: puede tocar él las palabras que le digan sus compañeros
export const jefeSolo = (s, players, team) => jugadoresDe(players, team).length <= 1;
export const esJefe = (s, uid) => !!uid && (s?.jefes?.A === uid || s?.jefes?.B === uid);
export const historial = (s) => Object.entries(s?.hist || {})
  .sort(([a], [b]) => Number(a.slice(1)) - Number(b.slice(1))).map(([, h]) => h);
// Cuántas palabras puede tocar aún el equipo en este turno (Infinity: sin límite)
export function intentosQuedan(s) {
  const n = s?.pista?.n;
  if (n === undefined || n === null) return 0;
  if (n === 0 || n === INFINITO) return Infinity;
  return n + 1 - (s.hechas || 0);
}
export const puedePasar = (s) => s?.phase === 'adivinar' && (s.hechas || 0) >= 1 && !s.toque;

// ---------- preparar ----------

// La clave de una ronda: 9 del equipo que empieza, 8 del otro, 7 civiles y 1 asesino, barajados
export function generarClave(empieza, azar = Math.random) {
  const c = [...Array(9).fill(empieza), ...Array(8).fill(other(empieza)), ...Array(7).fill('N'), 'X'];
  for (let i = c.length - 1; i > 0; i--) {
    const j = Math.floor(azar() * (i + 1));
    [c[i], c[j]] = [c[j], c[i]];
  }
  return c.join('');
}
export const claveValida = (clave, empieza) => typeof clave === 'string' && clave.length === N
  && [...clave].filter((x) => x === empieza).length === 9 && [...clave].filter((x) => x === other(empieza)).length === 8
  && [...clave].filter((x) => x === 'N').length === 7 && [...clave].filter((x) => x === 'X').length === 1;

function sacarPalabras(usadas, total, azar) {
  const fuera = new Set(lista(usadas).map(Number));
  let libres = [...Array(total).keys()].filter((i) => !fuera.has(i));
  if (libres.length < N) { libres = [...Array(total).keys()]; fuera.clear(); }
  const out = [];
  while (out.length < N) out.push(libres.splice(Math.floor(azar() * libres.length), 1)[0]);
  return { palabras: out, usadas: [...fuera, ...out].join(',') };
}

// Los jefes rotan en cada ronda dentro de cada equipo (por orden de llegada)
function prepararRonda(s, players, ronda, total, azar = Math.random, retry = 0) {
  const listas = { A: jugadoresDe(players, 'A'), B: jugadoresDe(players, 'B') };
  if (!listas.A.length || !listas.B.length) return { phase: 'lobby' };
  const jefes = { A: listas.A[(ronda - 1) % listas.A.length].uid, B: listas.B[(ronda - 1) % listas.B.length].uid };
  const empieza = azar() < 0.5 ? 'A' : 'B';
  const { palabras, usadas } = sacarPalabras(s.usadas, total, azar);
  return {
    gameId: s.gameId, cfg: s.cfg, score: s.score || { A: 0, B: 0 },
    ronda, retry, usadas, palabras: palabras.join(','),
    jefes, empieza, equipo: empieza,
    // Reparte la clave el móvil del jefe del equipo que empieza
    dealer: jefes[empieza],
    phase: 'clave',
    destapadas: '.'.repeat(N),
    pista: null, hechas: 0, toque: null, hist: null, nh: 0,
    ganador: null, motivo: null, final: null,
  };
}

export function startGame(players, settings, total, azar = Math.random) {
  const s = {
    gameId: Math.random().toString(36).slice(2, 8),
    cfg: { ...DEFAULT_SETTINGS, ...(settings || {}) },
    score: { A: 0, B: 0 },
  };
  return prepararRonda(s, players, 1, total, azar);
}

// El jefe que reparte ya ha escrito la clave en los dos móviles: empieza la ronda
export function claveLista(s, uid) {
  if (!s || s.phase !== 'clave' || uid !== s.dealer) return undefined;
  return { ...s, phase: 'pista' };
}

// Si el móvil que reparte no responde, el otro jefe se queda el reparto
export function tomarReparto(s, uid) {
  if (!s || s.phase !== 'clave' || !esJefe(s, uid) || uid === s.dealer) return undefined;
  return { ...s, dealer: uid };
}

// ---------- turno ----------

// El jefe del equipo en turno da la pista: una palabra (escrita o en voz alta) y un número (0–9 o ∞)
export function darPista(s, uid, texto, n) {
  if (!s || s.phase !== 'pista' || uid !== s.jefes?.[s.equipo]) return undefined;
  const num = Number(n);
  if (!(Number.isInteger(num) && ((num >= 0 && num <= 9) || num === INFINITO))) return undefined;
  const t = String(texto || '').trim().replace(/\s+/g, ' ').slice(0, MAX_PISTA);
  if (s.cfg?.pistaEscrita && !t) return undefined;
  const nh = s.nh || 0;
  return {
    ...s, phase: 'adivinar', pista: { t: t || null, n: num }, hechas: 0, toque: null,
    nh: nh + 1, hist: { ...(s.hist || {}), [`h${nh}`]: { e: s.equipo, t: t || null, n: num, a: 0 } },
  };
}

// Un jugador del equipo en turno toca una palabra. La destapa después el móvil de un jefe.
export function tocar(s, uid, team, i, players) {
  if (!s || s.phase !== 'adivinar' || s.toque || team !== s.equipo) return undefined;
  if (esJefe(s, uid) && !(uid === s.jefes[team] && jefeSolo(s, players, team))) return undefined;
  if (!(Number.isInteger(i) && i >= 0 && i < N) || destapadas(s)[i] !== '.') return undefined;
  if (intentosQuedan(s) <= 0) return undefined;
  return { ...s, toque: { i, por: uid } };
}

// El móvil de un jefe (que tiene la clave) destapa la palabra tocada y aplica las reglas
export function destapar(s, uid, clave) {
  if (!s || s.phase !== 'adivinar' || !s.toque || !esJefe(s, uid) || !claveValida(clave, s.empieza)) return undefined;
  const i = s.toque.i;
  const d = destapadas(s);
  if (d[i] !== '.') return { ...s, toque: null };
  const c = clave[i];
  d[i] = c;
  const T = s.equipo;
  const t = { ...s, destapadas: d.join(''), toque: null, ultimo: { i, c, por: s.toque.por, e: T } };
  const h = `h${(s.nh || 1) - 1}`;
  if (c === T && t.hist?.[h]) t.hist = { ...t.hist, [h]: { ...t.hist[h], a: (t.hist[h].a || 0) + 1 } };

  // ¿Se acaba la ronda? Asesino: pierde el equipo en turno. Si no, gana quien haya destapado a todos sus agentes
  // (también si se los ha destapado el rival por error).
  if (c === 'X') return finRonda(t, other(T), 'asesino', clave);
  for (const e of [T, other(T)]) if (quedan(t, e) === 0) return finRonda(t, e, e === T ? 'todos' : 'regalo', clave);

  if (c !== T) return cambiarTurno(t); // civil o del rival: se acaba el turno
  const hechas = (s.hechas || 0) + 1;
  const sigue = { ...t, hechas };
  return intentosQuedan(sigue) > 0 ? sigue : cambiarTurno(sigue);
}

function cambiarTurno(s) {
  return { ...s, phase: 'pista', equipo: other(s.equipo), pista: null, hechas: 0, toque: null };
}

// El equipo decide parar (tras acertar al menos una)
export function pasar(s, uid, team, players) {
  if (!puedePasar(s) || team !== s.equipo) return undefined;
  if (esJefe(s, uid) && !(uid === s.jefes[team] && jefeSolo(s, players, team))) return undefined;
  return cambiarTurno(s);
}

function finRonda(s, ganador, motivo, clave) {
  const score = { A: 0, B: 0, ...(s.score || {}) };
  score[ganador] += 1;
  return { ...s, phase: 'rondaEnd', ganador, motivo, final: clave, score, toque: null, pista: null };
}

// ---------- entre rondas y gestión ----------

export function otraRonda(s, players, total, azar = Math.random) {
  if (!s || s.phase !== 'rondaEnd') return undefined;
  return prepararRonda(s, players, (s.ronda || 1) + 1, total, azar);
}

// Ronda nueva con los mismos jefes (p. ej. si se va un jefe o algo se atasca), sin puntos
export function repetirRonda(s, players, total, azar = Math.random) {
  if (!s || !EN_RONDA.includes(s.phase)) return undefined;
  return prepararRonda(s, players, s.ronda || 1, total, azar, (s.retry || 0) + 1);
}

// Pasar el turno sin más (gestión: p. ej. si nadie del equipo puede tocar)
export function saltarTurno(s) {
  if (!s || (s.phase !== 'pista' && s.phase !== 'adivinar')) return undefined;
  return cambiarTurno(s);
}

// Si sale un jefe, la ronda empieza de nuevo (la clave solo estaba en su móvil y en el del otro jefe)
export function afterPlayerLeft(s, players, uid, total) {
  if (!s || !EN_RONDA.includes(s.phase)) return null;
  if (!jugadoresDe(players, 'A').length || !jugadoresDe(players, 'B').length) return { phase: 'lobby' };
  if (!esJefe(s, uid)) return null;
  const nueva = repetirRonda(s, players, total);
  // Los jefes se recalculan con los que quedan: la rotación sigue por la misma ronda
  return nueva || null;
}
