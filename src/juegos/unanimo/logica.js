// Reglas de Unánimo (Theo y Ora Coster) como funciones puras sobre el estado de la sala.
// Cada función devuelve el estado nuevo, o undefined si la acción no vale en ese momento
// (así sirven directamente como función de una transacción).
//
// Información oculta: las palabras de cada uno están en secrets/{sala}/{uid} = { key, b: [huecos] }.
// En el estado solo aparecen cuántas tiene (`n[uid]`) y las que ya se han dicho en voz alta.
//
// Una palabra dicha es un grupo: { q: quién la dice, p: { uid: { i, t } }, c?: color, x?: anulada }
//   p = quienes la tienen (incluido q), con su número de palabra y cómo la escribió cada uno.
// Lo usado y los puntos no se guardan: se calculan a partir de los grupos.
//
// Fases: escribir → decir → cartaEnd → escribir (siguiente carta) | gameEnd
import { TEMAS } from './temas.js';

export const DEFAULT_SETTINGS = { palabras: 8, cartas: 3, tiempo: '90', bonus: true };
export const MIN_JUGADORES = 3;
export const MAX_JUGADORES = 12;
export const EN_CARTA = ['escribir', 'decir'];

const lista = (txt) => (txt ? String(txt).split(',').filter(Boolean) : []);
export const orderOf = (s) => lista(s?.order);
export const winnersOf = (s) => lista(s?.winners);
export const nameOf = (s, players, uid) => players?.[uid]?.name || s?.names?.[uid] || '¿?';
export const cartaKey = (s) => `${s.gameId}-${s.carta}-${s.retry || 0}`;
export const gruposDe = (s) => Object.values(s?.grupos || {});
export const online = (players, uid) => !!players?.[uid] && players[uid].online !== false;

export function seated(players) {
  return Object.entries(players || {})
    .filter(([, p]) => p?.team)
    .map(([uid, p]) => ({ uid, ...p }))
    .sort((a, b) => (a.joinedAt ?? 0) - (b.joinedAt ?? 0) || a.uid.localeCompare(b.uid));
}

// Números de palabra que un jugador ya ha gastado (dichas o sumadas a la de otro)
export const usadasDe = (s, uid) => [...gruposDe(s), ...(s?.actual ? [s.actual] : [])].filter((g) => g.p?.[uid]).map((g) => g.p[uid].i);
export const quedanA = (s, uid) => Math.max(0, (s?.n?.[uid] || 0) - usadasDe(s, uid).length);

// ---------- puntos ----------
// Cada palabra vale tantos puntos como jugadores la tienen; sola o anulada, 0
export const puntosGrupo = (g) => { const k = Object.keys(g?.p || {}).length; return !g?.x && k > 1 ? k : 0; };
// Puntos para el bonus de 5: la tabla del reglamento llega a 7 jugadores; de 8 a 12 se sigue sumando 2 por jugador
const UMBRAL = { 3: 12, 4: 15, 5: 18, 6: 20, 7: 22 };
export const umbral = (n) => (n > 7 ? 22 + 2 * (n - 7) : UMBRAL[n] ?? Infinity);
export function puntosCarta(s, uid) {
  const palabras = gruposDe(s).filter((g) => g.p?.[uid]).reduce((a, g) => a + puntosGrupo(g), 0);
  const bonus = s?.bonus && palabras >= umbral(s.de) ? 5 : 0;
  return { palabras, bonus, total: palabras + bonus };
}
export const totalDe = (s, uid) => (s?.score?.[uid] || 0) + puntosCarta(s, uid).total;
export const clasificacion = (s) => orderOf(s).map((uid) => ({ uid, total: totalDe(s, uid) })).sort((a, b) => b.total - a.total);
export function enCabeza(s) {
  const c = clasificacion(s);
  return c.filter((x) => x.total === c[0].total).map((x) => x.uid);
}
export const esUltima = (s) => (s?.carta || 1) >= (s?.cartas || 3);

// ---------- preparar ----------
function sacarTema(usados) {
  const fuera = new Set(lista(usados).map(Number));
  let libres = TEMAS.map((_, i) => i).filter((i) => !fuera.has(i));
  if (!libres.length) libres = TEMAS.map((_, i) => i);
  return libres[Math.floor(Math.random() * libres.length)];
}

function prepararCarta(s, players, carta, retry = 0) {
  const list = seated(players).slice(0, MAX_JUGADORES);
  if (list.length < MIN_JUGADORES) return { phase: 'lobby' };
  const names = { ...(s.names || {}) };
  for (const p of list) names[p.uid] = p.name || names[p.uid] || '';
  const i = sacarTema(s.usados);
  return {
    ...s,
    phase: 'escribir', carta, retry, names,
    order: list.map((p) => p.uid).join(','),
    de: list.length,
    tema: TEMAS[i],
    usados: [...lista(s.usados), i].join(','),
    n: null, van: null, turno: null, actual: null, grupos: null, sobras: null, winners: null,
  };
}

export function startGame(players, settings) {
  const o = { ...DEFAULT_SETTINGS, ...(settings || {}) };
  return prepararCarta({
    gameId: Math.random().toString(36).slice(2, 8),
    palabras: Number(o.palabras) || 8,
    cartas: Number(o.cartas) || 3,
    tiempo: Number(o.tiempo) || 0,
    bonus: !!o.bonus,
    score: null,
  }, players, 1);
}

// ---------- 1. escribir ----------
export function listo(s, uid, n) {
  if (!s || !orderOf(s).includes(uid) || !(n >= 0 && n <= s.palabras)) return undefined;
  // Si la mesa siguió sin mí (móvil dormido o sin red), me incorporo con lo que tenía escrito
  if (s.phase === 'decir') return s.n?.[uid] === undefined && n > 0 ? { ...s, n: { ...(s.n || {}), [uid]: n } } : undefined;
  if (s.phase !== 'escribir') return undefined;
  const t = { ...s, n: { ...(s.n || {}), [uid]: n } };
  return orderOf(t).every((u) => t.n[u] !== undefined) ? empezarADecir(t) : t;
}

export function seguirEscribiendo(s, uid) {
  if (!s || s.phase !== 'escribir' || s.n?.[uid] === undefined) return undefined;
  const n = { ...s.n };
  delete n[uid];
  return { ...s, n: Object.keys(n).length ? n : null };
}

// Seguir sin esperar a quien falta (móvil apagado…)
export function cerrarEscritura(s, players) {
  if (!s || s.phase !== 'escribir' || !Object.keys(s.n || {}).length) return undefined;
  return empezarADecir(s, players);
}

// Abre cada carta un jugador distinto
function empezarADecir(s, players) {
  const o = orderOf(s);
  const abre = o[((s.carta || 1) - 1) % o.length];
  return pasarTurno({ ...s, phase: 'decir', van: null, actual: null }, o[(o.indexOf(abre) - 1 + o.length) % o.length], players);
}

// El turno va al siguiente con palabras sin decir (mejor si está conectado). Si solo queda uno
// con palabras, nadie más puede tenerlas: se acaba la carta.
function pasarTurno(s, desde, players) {
  const o = orderOf(s);
  const k = Math.max(0, o.indexOf(desde));
  const rueda = o.map((_, j) => o[(k + 1 + j) % o.length]).filter((u) => quedanA(s, u) > 0);
  if (rueda.length < 2) return { ...s, phase: 'cartaEnd', turno: null, actual: null };
  return { ...s, turno: (players && rueda.find((u) => online(players, u))) || rueda[0] };
}

// ---------- 2. decir ----------
const valeIndice = (s, uid, i) => Number.isInteger(i) && i >= 0 && i < (s.n?.[uid] || 0);

export function decir(s, uid, i, t) {
  if (!s || s.phase !== 'decir' || s.turno !== uid || s.actual || !t) return undefined;
  if (!valeIndice(s, uid, i) || usadasDe(s, uid).includes(i)) return undefined;
  return { ...s, actual: { q: uid, p: { [uid]: { i, t } } } };
}

// «¡Yo también!», con la palabra mía que corresponda (igual o parecida)
export function yoTambien(s, uid, i, t) {
  if (!s || s.phase !== 'decir' || !s.actual || s.actual.q === uid || !t || !orderOf(s).includes(uid)) return undefined;
  if (!valeIndice(s, uid, i) || gruposDe(s).some((g) => g.p?.[uid]?.i === i)) return undefined;
  return { ...s, actual: { ...s.actual, p: { ...s.actual.p, [uid]: { i, t } } } };
}

// Quitar a alguien de la palabra: él mismo, o quien la ha dicho si la mesa no la acepta
export function quitar(s, uid) {
  if (!s || s.phase !== 'decir' || !s.actual?.p?.[uid] || s.actual.q === uid) return undefined;
  const p = { ...s.actual.p };
  delete p[uid];
  return { ...s, actual: { ...s.actual, p } };
}

// Quien la ha dicho se lo piensa y elige otra
export function retirar(s) {
  if (!s || s.phase !== 'decir' || !s.actual) return undefined;
  return { ...s, actual: null };
}

const siguienteColor = (gs) => gs.reduce((m, g) => Math.max(m, g.c ?? -1), -1) + 1;

// Cerrar la palabra: con coincidencias se colorea; si no, queda tachada. `anulada`: la mesa no la acepta.
export function cerrar(s, players, anulada = false) {
  if (!s || s.phase !== 'decir' || !s.actual) return undefined;
  const gs = gruposDe(s);
  const g = { q: s.actual.q, p: s.actual.p };
  if (anulada) g.x = true;
  if (puntosGrupo(g)) g.c = siguienteColor(gs);
  return pasarTurno({ ...s, actual: null, grupos: [...gs, g] }, g.q, players);
}

export function reabrir(s) {
  if (!s || !['decir', 'cartaEnd'].includes(s.phase) || s.actual) return undefined;
  const gs = gruposDe(s);
  if (!gs.length) return undefined;
  const g = gs[gs.length - 1];
  if (!orderOf(s).includes(g.q)) return undefined;
  return { ...s, phase: 'decir', turno: g.q, actual: { q: g.q, p: g.p }, grupos: gs.slice(0, -1), sobras: null };
}

// Me despisté: tenía una palabra que ya se cerró
export function sumarse(s, uid, k, i, t) {
  if (!s || !['decir', 'cartaEnd'].includes(s.phase) || !t || !orderOf(s).includes(uid)) return undefined;
  const gs = gruposDe(s);
  if (!gs[k] || gs[k].x || gs[k].p[uid] || !valeIndice(s, uid, i) || usadasDe(s, uid).includes(i)) return undefined;
  const g = { ...gs[k], p: { ...gs[k].p, [uid]: { i, t } } };
  if (g.c === undefined) g.c = siguienteColor(gs);
  const t2 = { ...s, grupos: gs.map((x, j) => (j === k ? g : x)) };
  // Puede que fuera la última que le quedaba a quien tenía el turno
  if (s.phase !== 'decir' || s.actual) return t2;
  const con = orderOf(t2).filter((u) => quedanA(t2, u) > 0);
  return con.length < 2 || !quedanA(t2, s.turno) ? pasarTurno(t2, s.turno) : t2;
}

export function saltar(s, players) {
  if (!s || s.phase !== 'decir') return undefined;
  const t = pasarTurno({ ...s, actual: null }, s.turno, players);
  return t.turno === s.turno ? undefined : t;
}

export function terminarCarta(s) {
  if (!s || s.phase !== 'decir') return undefined;
  return { ...s, phase: 'cartaEnd', turno: null, actual: null };
}

// ---------- 3. fin de la carta ----------
export function siguiente(s, players) {
  if (!s || s.phase !== 'cartaEnd') return undefined;
  if (esUltima(s)) {
    const w = enCabeza(s);
    if (w.length === 1) return { ...s, phase: 'gameEnd', winners: w[0] };
  }
  const score = { ...(s.score || {}) };
  for (const u of orderOf(s)) score[u] = totalDe(s, u);
  return prepararCarta({ ...s, score }, players, (s.carta || 1) + 1);
}

export function cambiarTema(s, players) {
  if (!s || s.phase !== 'escribir') return undefined;
  return prepararCarta(s, players, s.carta || 1, (s.retry || 0) + 1);
}

// Si sale alguien, la partida sigue sin él (lo ya dicho se queda). Con menos de 3, vuelta a la sala.
export function afterPlayerLeft(s, players, uid) {
  const o = orderOf(s);
  if (!s || !o.includes(uid) || s.phase === 'gameEnd') return null;
  const resto = o.filter((u) => u !== uid);
  if (resto.length < MIN_JUGADORES) return { phase: 'lobby' };
  let t = { ...s, order: resto.join(',') };
  if (t.phase === 'escribir') return resto.every((u) => t.n?.[u] !== undefined) ? empezarADecir(t, players) : t;
  if (t.phase !== 'decir') return t;
  if (t.actual?.p?.[uid] && t.actual.q !== uid) t = quitar(t, uid);
  if (t.actual?.q === uid) t = { ...t, actual: null };
  if (t.actual) return t;
  // El turno sigue por donde iba: justo después del que se ha ido
  const desde = s.turno === uid ? resto[(o.indexOf(uid) - 1 + resto.length) % resto.length] : null;
  if (desde) return pasarTurno(t, desde, players);
  return resto.filter((u) => quedanA(t, u) > 0).length < 2 ? pasarTurno(t, t.turno, players) : t;
}
