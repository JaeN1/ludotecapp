// Reglas de Solo una (Just One, de Ludovic Roudy y Bruno Sautter; Repos Production) como funciones puras
// sobre el estado de la sala. Cada función devuelve el estado nuevo, o undefined si la acción no vale en ese
// momento (así sirven directamente como función de una transacción).
//
// Cooperativo: 13 cartas. En cada carta adivina uno (rota); los demás escriben una pista en su móvil
// (dos cada uno si sois 3). Las pistas iguales se tachan solas; la mesa puede tachar más a mano.
//
// Las pistas van en el estado (state.pistas = { 'uid_0': 'texto' }). El móvil de quien adivina no las enseña
// hasta la fase de adivinar, y la tele tampoco (con herramientas de desarrollador se verían: es un juego de confianza).
//
// Fases: elegir → pistas → revisar → adivinar → resultado → elegir … → gameEnd
import { normal, parecidas, aviso } from '../unanimo/texto.js';

export const DEFAULT_SETTINGS = { cartas: 13 };
export const MIN_JUGADORES = 3;
export const MAX_JUGADORES = 7;
export const MAX_PISTA = 24;
export const EN_CARTA = ['elegir', 'pistas', 'revisar', 'adivinar'];

const lista = (txt) => (txt ? String(txt).split(',').filter(Boolean) : []);
export const orderOf = (s) => lista(s?.order);
export const cartaDe = (s) => lista(s?.carta).map(Number);
export const nameOf = (s, players, uid) => players?.[uid]?.name || s?.names?.[uid] || '¿?';
export const cartaKey = (s) => `${s.gameId}-${s.n}-${s.retry || 0}`;
export const online = (players, uid) => !!players?.[uid] && players[uid].online !== false;
export const escritores = (s) => orderOf(s).filter((u) => u !== s.adivina);
// Con 3 jugadores, cada uno da dos pistas
export const pistasPor = (s) => s?.por || 1;
export const clavesDe = (s, uid) => Array.from({ length: pistasPor(s) }, (_, k) => `${uid}_${k}`);
export const autorDe = (k) => k.slice(0, k.lastIndexOf('_'));
export const listo = (s, uid) => clavesDe(s, uid).every((k) => typeof s?.pistas?.[k] === 'string');
export const todasLasPistas = (s) => Object.entries(s?.pistas || {}).map(([k, t]) => ({ k, t, autor: autorDe(k), x: s.tachadas?.[k] || null }));
export const validas = (s) => todasLasPistas(s).filter((p) => !p.x && p.t);

export function seated(players) {
  return Object.entries(players || {})
    .filter(([, p]) => p?.team)
    .map(([uid, p]) => ({ uid, ...p }))
    .sort((a, b) => (a.joinedAt ?? 0) - (b.joinedAt ?? 0) || a.uid.localeCompare(b.uid));
}

// Puntuación del reglamento (aciertos de 13)
export function valoracion(n, total = 13) {
  const k = Math.round((n * 13) / (total || 13));
  if (k >= 13) return '¡Puntuación perfecta! ¿Podéis repetirlo?';
  if (k === 12) return '¡Increíble! Tus amigos deben de estar impresionados.';
  if (k === 11) return '¡Genial! Eso promete.';
  if (k >= 9) return '¡Muy bien! Estáis en la media alta. ¿Lo podéis hacer mejor?';
  if (k >= 7) return 'No está mal. Es un comienzo.';
  if (k >= 4) return 'Es un buen comienzo. ¡Volved a intentarlo!';
  return 'Probad otra vez, y otra, y otra…';
}

// ---------- preparar ----------

function sacarCarta(usadas, total, azar) {
  const fuera = new Set(lista(usadas).map(Number));
  let libres = [...Array(total).keys()].filter((i) => !fuera.has(i));
  if (libres.length < 5) { libres = [...Array(total).keys()]; fuera.clear(); }
  const out = [];
  while (out.length < 5) out.push(libres.splice(Math.floor(azar() * libres.length), 1)[0]);
  return { carta: out.join(','), usadas: [...fuera, ...out].join(',') };
}

// Carta n: adivina el siguiente de la lista (por orden de llegada)
function prepararCarta(s, players, n, total, azar = Math.random, retry = 0) {
  const list = seated(players).slice(0, MAX_JUGADORES);
  if (list.length < MIN_JUGADORES) return { phase: 'lobby' };
  const names = { ...(s.names || {}) };
  for (const p of list) names[p.uid] = p.name || names[p.uid] || '';
  const turno = retry ? (s.turno || 0) : (s.turno ?? -1) + 1;
  const { carta, usadas } = sacarCarta(s.usadas, total, azar);
  return {
    gameId: s.gameId, cartas: s.cartas, aciertos: s.aciertos || 0, mazo: s.mazo, usadas, names,
    n, retry, turno,
    order: list.map((p) => p.uid).join(','),
    adivina: list[turno % list.length].uid,
    // Con 3 jugadores, dos pistas cada uno (se fija al empezar la carta)
    por: list.length === 3 ? 2 : 1,
    phase: 'elegir', carta, elegida: null, vistas: null, pistas: null, tachadas: null, respuesta: null, result: null,
    hist: s.hist || null,
  };
}

export function startGame(players, settings, total, azar = Math.random) {
  const o = { ...DEFAULT_SETTINGS, ...(settings || {}) };
  const cartas = Number(o.cartas) || 13;
  return prepararCarta({ gameId: Math.random().toString(36).slice(2, 8), cartas, aciertos: 0, mazo: cartas - 1 }, players, 1, total, azar);
}

export const palabraDe = (s, palabras) => (s?.elegida === null || s?.elegida === undefined ? null : palabras[cartaDe(s)[s.elegida]] ?? null);

// ---------- 1. elegir ----------
// Quien adivina elige un número del 1 al 5 sin ver la carta
export function elegir(s, uid, k) {
  if (!s || s.phase !== 'elegir' || uid !== s.adivina || !(Number.isInteger(k) && k >= 0 && k < 5)) return undefined;
  return { ...s, phase: 'pistas', elegida: k };
}

// Alguien no conoce la palabra: otra de la misma carta (si ya se han visto las 5, carta nueva)
export function otraPalabra(s, uid, total, azar = Math.random) {
  if (!s || s.phase !== 'pistas' || uid === s.adivina || !orderOf(s).includes(uid)) return undefined;
  const vistas = (s.vistas || 1) + 1;
  if (vistas > 5) {
    const { carta, usadas } = sacarCarta(s.usadas, total, azar);
    return { ...s, carta, usadas, elegida: 0, vistas: 1, pistas: null, tachadas: null };
  }
  return { ...s, elegida: (s.elegida + 1) % 5, vistas, pistas: null, tachadas: null };
}

// ---------- 2. pistas ----------
// Las pistas de un jugador (1, o 2 si sois 3). Si ya las había mandado, las cambia.
export function escribir(s, uid, textos, players, palabras) {
  if (!s || s.phase !== 'pistas' || !escritores(s).includes(uid)) return undefined;
  const ks = clavesDe(s, uid);
  const ts = (Array.isArray(textos) ? textos : [textos]).map((t) => String(t || '').replace(/\s+/g, ' ').trim().slice(0, MAX_PISTA));
  if (ts.length !== ks.length || ts.some((t) => !normal(t))) return undefined;
  const pistas = { ...(s.pistas || {}) };
  ks.forEach((k, i) => { pistas[k] = ts[i]; });
  const t = { ...s, pistas };
  return escritores(t).every((u) => listo(t, u)) ? aRevisar(t, palabras) : t;
}

// Seguir sin esperar a quien falta: las suyas no cuentan
export function seguirSinEsperar(s, palabras) {
  if (!s || s.phase !== 'pistas' || !todasLasPistas(s).length) return undefined;
  return aRevisar(s, palabras);
}

// Tacha solas las pistas iguales entre sí (todas las copias) y las que se parecen a la palabra misteriosa
export function tachadasAuto(pistas, palabra) {
  const out = {};
  const ps = Object.entries(pistas || {});
  for (const [k, t] of ps) {
    if (palabra && (parecidas(t, palabra) || aviso(t, palabra) === 'Se parece demasiado al tema')) out[k] = 'palabra';
    else if (ps.some(([k2, t2]) => k2 !== k && parecidas(t, t2))) out[k] = 'igual';
  }
  return out;
}

function aRevisar(s, palabras) {
  const t = tachadasAuto(s.pistas, palabraDe(s, palabras));
  return { ...s, phase: 'revisar', tachadas: Object.keys(t).length ? t : null };
}

// ---------- 3. revisar ----------
// La mesa (no quien adivina) tacha o recupera una pista (de la misma familia, inventada, en otro idioma…)
export function tachar(s, uid, k) {
  if (!s || s.phase !== 'revisar' || uid === s.adivina || !orderOf(s).includes(uid) || typeof s.pistas?.[k] !== 'string') return undefined;
  const tachadas = { ...(s.tachadas || {}) };
  if (tachadas[k]) delete tachadas[k]; else tachadas[k] = 'mano';
  return { ...s, tachadas: Object.keys(tachadas).length ? tachadas : null };
}

// Se enseñan las pistas a quien adivina. Si no queda ninguna, la carta se pierde como si pasara.
export function ensenar(s, uid) {
  if (!s || s.phase !== 'revisar' || uid === s.adivina || !orderOf(s).includes(uid)) return undefined;
  if (!validas(s).length) return resolver(s, { tipo: 'sinPistas', respuesta: null });
  return { ...s, phase: 'adivinar' };
}

// ---------- 4. adivinar ----------
export const acierta = (respuesta, palabra) => !!normal(respuesta) && (normal(respuesta) === normal(palabra) || parecidas(respuesta, palabra));

export function adivinar(s, uid, respuesta, palabras) {
  if (!s || s.phase !== 'adivinar' || uid !== s.adivina) return undefined;
  const r = String(respuesta || '').replace(/\s+/g, ' ').trim().slice(0, 40);
  if (!normal(r)) return undefined;
  return resolver(s, { tipo: acierta(r, palabraDe(s, palabras)) ? 'acierto' : 'fallo', respuesta: r });
}

export function pasar(s, uid) {
  if (!s || s.phase !== 'adivinar' || uid !== s.adivina) return undefined;
  return resolver(s, { tipo: 'paso', respuesta: null });
}

// Acierto: +1. Paso o sin pistas: la carta se descarta. Fallo: se descarta también la siguiente del mazo
// (si era la última, se pierde un acierto).
function resolver(s, { tipo, respuesta }) {
  let aciertos = s.aciertos || 0;
  let mazo = s.mazo || 0;
  let castigo = null;
  if (tipo === 'acierto') aciertos += 1;
  if (tipo === 'fallo') {
    if (mazo > 0) { mazo -= 1; castigo = 'carta'; } else if (aciertos > 0) { aciertos -= 1; castigo = 'acierto'; }
  }
  const result = { tipo, respuesta, castigo, n: s.n, adivina: s.adivina, elegida: s.elegida, carta: s.carta };
  return { ...s, phase: 'resultado', aciertos, mazo, result };
}

// La mesa da por buena una respuesta (una errata, un plural…): deshace el castigo y suma el acierto
export function darPorBuena(s, uid) {
  if (!s || s.phase !== 'resultado' || s.result?.tipo !== 'fallo' || uid === s.adivina || !orderOf(s).includes(uid)) return undefined;
  let { aciertos = 0, mazo = 0 } = s;
  if (s.result.castigo === 'carta') mazo += 1;
  if (s.result.castigo === 'acierto') aciertos += 1;
  return { ...s, aciertos: aciertos + 1, mazo, result: { ...s.result, tipo: 'acierto', castigo: null, buena: uid } };
}

// ---------- siguiente carta ----------
export function siguiente(s, players, total, azar = Math.random) {
  if (!s || s.phase !== 'resultado') return undefined;
  const hist = { ...(s.hist || {}), [`c${s.n}`]: { a: s.adivina, w: s.carta.split(',')[s.elegida], r: s.result.tipo } };
  if ((s.mazo || 0) <= 0) return { ...s, phase: 'gameEnd', hist };
  const t = prepararCarta({ ...s, hist, mazo: s.mazo - 1 }, players, s.n + 1, total, azar);
  return t;
}

export function otraPartida(s, players, settings, total, azar = Math.random) {
  if (!s || s.phase !== 'gameEnd') return undefined;
  return startGame(players, { cartas: s.cartas, ...(settings || {}) }, total, azar);
}

// Repetir la carta (sin penalización) con otra palabra y el mismo que adivina; p. ej. si alguien la ha visto
export function repetirCarta(s, players, total, azar = Math.random) {
  if (!s || !EN_CARTA.includes(s.phase)) return undefined;
  return prepararCarta(s, players, s.n, total, azar, (s.retry || 0) + 1);
}

// Si sale quien adivina, la carta vuelve a empezar con otro. Si sale uno que escribe, sus pistas desaparecen.
export function afterPlayerLeft(s, players, uid, total, palabras) {
  if (!s || !EN_CARTA.includes(s.phase) || !orderOf(s).includes(uid)) return null;
  if (seated(players).length < MIN_JUGADORES) return { phase: 'lobby' };
  if (uid === s.adivina) return prepararCarta(s, players, s.n, total, Math.random, (s.retry || 0) + 1) || null;
  const order = orderOf(s).filter((u) => u !== uid).join(',');
  const pistas = Object.fromEntries(Object.entries(s.pistas || {}).filter(([k]) => autorDe(k) !== uid));
  const tachadas = Object.fromEntries(Object.entries(s.tachadas || {}).filter(([k]) => autorDe(k) !== uid));
  const t = { ...s, order, pistas: Object.keys(pistas).length ? pistas : null, tachadas: Object.keys(tachadas).length ? tachadas : null };
  if (t.phase === 'pistas' && todasLasPistas(t).length && escritores(t).every((u) => listo(t, u))) return aRevisar(t, palabras);
  return t;
}
