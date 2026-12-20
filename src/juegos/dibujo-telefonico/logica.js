// Reglas de Dibujo telefónico (Telestrations, de USAopoly / The Op) como funciones puras sobre el estado de la sala.
// Cada función devuelve el estado nuevo, o undefined si la acción no vale en ese momento
// (así sirven directamente como función de una transacción).
//
// Cada jugador tiene un cuaderno. Página 0: la palabra que elige su dueño. Luego las páginas se alternan:
// dibujo (impares) y lo que alguien cree que es (pares). En cada paso todos trabajan a la vez, cada uno en un
// cuaderno distinto, y los cuadernos van pasando al siguiente. Sin puntos: al final se ven en la galería.
//
//   N par:   el dueño dibuja su palabra (página 1) y el cuaderno da la vuelta: N páginas, la última es un texto.
//   N impar: el dueño pasa el cuaderno sin dibujar; dibuja el siguiente: N − 1 páginas, la última es un texto.
//
// Las páginas son pesadas (dibujos): van en jugadas/{sala}/dt/{autor}/{gameId}-{página}, que solo escribe su autor.
// En el estado solo van el paso en curso y quién ha entregado.
//
// Fases: jugar (paso 0 … P) → galeria → (otra partida) jugar
export const DEFAULT_SETTINGS = {};
export const MIN_JUGADORES = 4;
export const MAX_JUGADORES = 12;
export const MAX_TEXTO = 40;
export const MAX_PUNTOS = 9000; // puntos de todos los trazos de un dibujo (unos 36 000 caracteres)

const lista = (txt) => (txt ? String(txt).split(',').filter(Boolean) : []);
export const orderOf = (s) => lista(s?.order);
export const nameOf = (s, players, uid) => players?.[uid]?.name || s?.names?.[uid] || '¿?';
export const online = (players, uid) => !!players?.[uid] && players[uid].online !== false;
export const activos = (s) => orderOf(s).filter((u) => !s?.fuera?.[u]);
export const paginas = (n) => (n % 2 === 0 ? n : n - 1);
export const tipoDe = (j) => (j === 0 ? 'palabra' : j % 2 === 1 ? 'dibujo' : 'texto');
export const claveDe = (s, j) => `${s.gameId}-${j}`;

export function seated(players) {
  return Object.entries(players || {})
    .filter(([, p]) => p?.team)
    .map(([uid, p]) => ({ uid, ...p }))
    .sort((a, b) => (a.joinedAt ?? 0) - (b.joinedAt ?? 0) || a.uid.localeCompare(b.uid));
}

// ---------- quién hace qué ----------
const mod = (a, n) => ((a % n) + n) % n;
// Autor de la página j del cuaderno del jugador número b (orden de la partida)
export function autor(s, b, j) {
  const o = orderOf(s);
  const n = o.length;
  if (j === 0) return o[b];
  return o[mod(b + j - 1 + (n % 2), n)];
}
// En el paso j, el jugador número p trabaja en el cuaderno número…
export function libroDe(s, p, j) {
  const n = orderOf(s).length;
  if (j === 0) return p;
  return mod(p - (j - 1 + (n % 2)), n);
}
export const indiceDe = (s, uid) => orderOf(s).indexOf(uid);
// Ruta (relativa a jugadas/{sala}/dt) de la página j del cuaderno b
export const rutaPagina = (s, b, j) => `${autor(s, b, j)}/${claveDe(s, j)}`;
export const leerPagina = (dt, s, b, j) => dt?.[autor(s, b, j)]?.[claveDe(s, j)] ?? null;

// La página anterior que sí existe (si alguien se quedó sin entregar, se enseña la de antes)
export function anteriorQueHay(dt, s, b, j) {
  for (let k = j - 1; k >= 0; k--) {
    const v = leerPagina(dt, s, b, k);
    if (typeof v === 'string' && v) return { j: k, v, tipo: tipoDe(k), salto: k < j - 1 };
  }
  return null;
}

// ---------- palabras para elegir ----------
// Cada jugador ve tres palabras propias de esta partida (barajadas con la semilla, sin que coincidan)
function mulberry32(a) {
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function opciones(s, p, total, tanda = 0) {
  const r = mulberry32(s.semilla || 1);
  const idx = [...Array(total).keys()];
  for (let i = idx.length - 1; i > 0; i--) { const k = Math.floor(r() * (i + 1)); [idx[i], idx[k]] = [idx[k], idx[i]]; }
  const n = orderOf(s).length;
  const base = (3 * p + 3 * n * tanda) % total;
  return [0, 1, 2].map((k) => idx[(base + k) % total]);
}

// ---------- inicio y pasos ----------
export function startGame(players, settings, azar = Math.random) {
  const list = seated(players).slice(0, MAX_JUGADORES);
  if (list.length < MIN_JUGADORES) return { phase: 'lobby' };
  const names = Object.fromEntries(list.map((p) => [p.uid, p.name || '']));
  return {
    phase: 'jugar',
    gameId: Math.random().toString(36).slice(2, 8),
    semilla: Math.floor(azar() * 2 ** 31) + 1,
    order: list.map((p) => p.uid).join(','),
    names,
    P: paginas(list.length),
    paso: 0,
    hechos: null, fuera: null, ver: null,
  };
}

const avanzar = (s) => (s.paso + 1 > s.P
  ? { ...s, phase: 'galeria', hechos: null, ver: { l: 0, p: 0 } }
  : { ...s, paso: s.paso + 1, hechos: null });

// Entrega la página del paso j (ya guardada en jugadas). Si ya han entregado todos, siguiente paso.
export function entregar(s, uid, j) {
  if (!s || s.phase !== 'jugar' || s.paso !== j || !activos(s).includes(uid)) return undefined;
  if (s.hechos?.[uid]) return undefined;
  const t = { ...s, hechos: { ...(s.hechos || {}), [uid]: true } };
  return activos(t).every((u) => t.hechos[u]) ? avanzar(t) : t;
}

// Seguir sin esperar a quien falta: sus páginas de este paso se quedan en blanco
export function seguirSinEsperar(s, j) {
  if (!s || s.phase !== 'jugar' || s.paso !== j || !Object.keys(s.hechos || {}).length) return undefined;
  return avanzar(s);
}

// Si sale alguien, sus cuadernos siguen dando la vuelta: las páginas que le tocaban se quedan en blanco
export function afterPlayerLeft(s, players, uid) {
  if (!s || s.phase !== 'jugar' || !orderOf(s).includes(uid) || s.fuera?.[uid]) return null;
  const t = { ...s, fuera: { ...(s.fuera || {}), [uid]: true } };
  if (activos(t).length < 2) return { phase: 'lobby' };
  return activos(t).every((u) => t.hechos?.[u]) ? avanzar(t) : t;
}

// ---------- galería ----------
// Se enseña cuaderno a cuaderno, página a página
export function mover(s, l, p) {
  if (!s || (s.phase !== 'galeria' && s.phase !== 'gameEnd')) return undefined;
  const n = orderOf(s).length;
  if (!(Number.isInteger(l) && Number.isInteger(p) && l >= 0 && l < n && p >= 0 && p <= s.P)) return undefined;
  return { ...s, phase: 'galeria', ver: { l, p } };
}
export function siguientePagina(s) {
  if (!s || s.phase !== 'galeria') return undefined;
  const { l, p } = s.ver || { l: 0, p: 0 };
  if (p < s.P) return { ...s, ver: { l, p: p + 1 } };
  if (l + 1 < orderOf(s).length) return { ...s, ver: { l: l + 1, p: 0 } };
  return { ...s, phase: 'gameEnd' };
}
export function paginaAnterior(s) {
  if (!s || (s.phase !== 'galeria' && s.phase !== 'gameEnd')) return undefined;
  if (s.phase === 'gameEnd') return { ...s, phase: 'galeria' };
  const { l, p } = s.ver || { l: 0, p: 0 };
  if (p > 0) return { ...s, ver: { l, p: p - 1 } };
  if (l > 0) return { ...s, ver: { l: l - 1, p: s.P } };
  return undefined;
}

export function otraPartida(s, players, azar = Math.random) {
  if (!s || (s.phase !== 'gameEnd' && s.phase !== 'galeria')) return undefined;
  return startGame(players, {}, azar);
}

// ---------- dibujos ----------
// Un dibujo se guarda como texto: los trazos separados por «|». Cada trazo: grosor (0 fino, 1 grueso, 2 goma,
// en base 36) + puntos (x e y de 0 a 1000, 2 caracteres base 36 cada uno)
const enc = (n) => Math.max(0, Math.min(1000, Math.round(n))).toString(36).padStart(2, '0');
export const encodeStroke = ({ c, pts }) => c.toString(36) + pts.map(([x, y]) => enc(x) + enc(y)).join('');
export function decodeStroke(str) {
  if (!str || typeof str !== 'string') return null;
  const c = parseInt(str[0], 36) || 0;
  const pts = [];
  for (let i = 1; i + 4 <= str.length; i += 4) pts.push([parseInt(str.slice(i, i + 2), 36), parseInt(str.slice(i + 2, i + 4), 36)]);
  return pts.length ? { c, pts } : null;
}
export const encodeDibujo = (trazos) => trazos.map(encodeStroke).join('|');
export const decodeDibujo = (txt) => String(txt || '').split('|').map(decodeStroke).filter(Boolean);
export const puntosDe = (trazos) => trazos.reduce((a, t) => a + t.pts.length, 0);
export const limpiarTexto = (t) => String(t || '').replace(/\s+/g, ' ').trim().slice(0, MAX_TEXTO);
