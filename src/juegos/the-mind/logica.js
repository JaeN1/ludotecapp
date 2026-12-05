// Reglas de The Mind (Wolfgang Warsch) como funciones puras sobre el estado de la sala.
// Cada función devuelve el estado nuevo, o undefined si la acción no vale en ese momento
// (así sirven directamente como función de una transacción).
//
// Información oculta: las manos no están en el estado. Quien reparte (state.dealer) escribe a cada
// jugador su mano en secrets/{sala}/{uid} = { key, mano: '7,35,81' }. Lo que le queda en la mano es
// su mano repartida menos lo que ha jugado (`pila`), lo que ha descartado por un error (`desc`) y lo
// que ha descartado con una estrella ninja (`est`). Cuántas cartas le quedan a cada uno es público.
//
// Errores (modo normal): cada móvil vigila la pila; si la carta de arriba es mayor que alguna de las
// suyas, avisa él solo (fallo): el equipo pierde 1 vida (una por carta mal jugada, aunque la tuvieran
// más bajas varios) y descarta esas cartas. Modo ciego: las cartas van bocabajo y se cuentan los
// errores al acabar el nivel.

export const DEFAULT_SETTINGS = { extension: false };
export const MIN_JUGADORES = 2;
export const MAX_JUGADORES = 4;
export const MAX_EXTENSION = 6;
export const MAX_VIDAS = 5;
export const MAX_ESTRELLAS = 3;

// Niveles y vidas según los jugadores (5 y 6: extensión casera). Siempre se empieza con 1 estrella ninja.
export const MESA = {
  2: { niveles: 12, vidas: 2 },
  3: { niveles: 10, vidas: 3 },
  4: { niveles: 8, vidas: 4 },
  5: { niveles: 7, vidas: 4 },
  6: { niveles: 6, vidas: 4 },
};

// Recompensa al superar un nivel (la de la esquina de la carta de nivel)
export const RECOMPENSAS = { 2: 'estrella', 3: 'vida', 5: 'estrella', 6: 'vida', 8: 'estrella', 9: 'vida' };

// ---------- textos guardados como listas ----------

const lista = (txt) => (txt ? String(txt).split(',').filter(Boolean) : []);
export const numeros = (txt) => lista(txt).map(Number);
export const orderOf = (s) => lista(s?.order);
// Pila: «uid:carta,uid:carta» en el orden en que se han jugado
export const pilaDe = (txt) => lista(txt).map((x) => { const [uid, n] = x.split(':'); return { uid, n: Number(n) }; });
const pilaATexto = (cartas) => cartas.map((c) => `${c.uid}:${c.n}`).join(',');
const anadir = (txt, ns) => [...numeros(txt), ...ns].join(',');

export const roundKey = (s) => `${s.gameId}-${s.ciego ? 'c' : 'n'}${s.level}-${s.retry ?? 0}`;
export const nameOf = (s, players, uid) => players?.[uid]?.name || s?.names?.[uid] || '¿?';
export const EN_NIVEL = ['deal', 'concentrar', 'cuenta', 'play', 'estrella'];

// Cartas que ya no están en la mano de un jugador
function fuera(s, uid) {
  return [
    ...pilaDe(s?.pila).filter((c) => c.uid === uid).map((c) => c.n),
    ...numeros(s?.desc?.[uid]),
    ...numeros(s?.est?.[uid]),
  ];
}
// Lo que le queda en la mano: la mano repartida menos lo que ya no tiene
export function manoRestante(mano, s, uid) {
  const out = new Set(fuera(s, uid));
  return (Array.isArray(mano) ? mano : numeros(mano)).filter((n) => !out.has(n)).sort((a, b) => a - b);
}
// Cuántas cartas le quedan (público)
export const quedan = (s, uid) => Math.max(0, (s?.level || 0) - fuera(s, uid).length);
export const conCartas = (s) => orderOf(s).filter((u) => quedan(s, u) > 0);
export const cartasEnJuego = (s) => orderOf(s).reduce((t, u) => t + quedan(s, u), 0);
export const cima = (s) => pilaDe(s?.pila).at(-1) || null;

// ---------- partida ----------

export function seated(players) {
  return Object.entries(players || {})
    .filter(([, p]) => p?.team)
    .map(([uid, p]) => ({ uid, ...p }))
    .sort((a, b) => (a.joinedAt ?? 0) - (b.joinedAt ?? 0) || a.uid.localeCompare(b.uid));
}

export function maxJugadores(cfg) { return cfg?.extension ? MAX_EXTENSION : MAX_JUGADORES; }

// Prepara un nivel: hay que repartir (lo hace el primer móvil que lo pide)
export function setupLevel(s, players, level, retry = 0) {
  const list = seated(players);
  if (list.length < MIN_JUGADORES) return { phase: 'lobby' };
  const names = { ...(s.names || {}) };
  for (const p of list) names[p.uid] = p.name || names[p.uid] || '';
  return {
    phase: 'deal',
    gameId: s.gameId,
    cfg: s.cfg,
    order: list.map((p) => p.uid).join(','),
    names,
    niveles: s.niveles,
    lives: s.lives,
    stars: s.stars,
    ciego: !!s.ciego,
    ciegoSuperados: s.ciegoSuperados || 0,
    cuenta: s.cuenta || 0, // sigue subiendo entre niveles
    level,
    retry,
    dealer: null,
  };
}

export function startGame(players, settings) {
  const cfg = { ...DEFAULT_SETTINGS, ...(settings || {}) };
  const n = seated(players).length;
  if (n < MIN_JUGADORES || n > maxJugadores(cfg)) return undefined;
  const mesa = MESA[n];
  return setupLevel({ gameId: Math.random().toString(36).slice(2, 8), cfg, niveles: mesa.niveles, lives: mesa.vidas, stars: 1 }, players, 1);
}

// Un móvil cualquiera se ofrece para repartir (la transacción garantiza que solo uno)
export function claimDeal(s, uid) {
  if (!s || s.phase !== 'deal' || s.dealer || !orderOf(s).includes(uid)) return undefined;
  return { ...s, dealer: uid };
}

// Baraja las 100 cartas y da `level` a cada uno: { uid: [cartas…] }
export function repartir(s, azar = Math.random) {
  const m = Array.from({ length: 100 }, (_, i) => i + 1);
  for (let i = m.length - 1; i > 0; i--) { const j = Math.floor(azar() * (i + 1)); [m[i], m[j]] = [m[j], m[i]]; }
  const manos = {};
  orderOf(s).forEach((u, k) => { manos[u] = m.slice(k * s.level, (k + 1) * s.level).sort((a, b) => a - b); });
  return manos;
}

// Tras escribir las manos secretas, quien reparte abre el nivel: primero, concentración
export function startLevel(s, uid) {
  if (!s || s.phase !== 'deal' || s.dealer !== uid) return undefined;
  return { ...s, phase: 'concentrar', dealer: null, pila: '', desc: null, est: null, fallo: null, prop: null, pend: null, alto: null, resultado: null };
}

// ---------- concentración ----------

// Antes de jugar (al empezar el nivel, tras un error, un «¡Alto!» o una estrella) el equipo espera
// preparado ('concentrar'). Cualquiera lanza la cuenta atrás (5…1, en grande en la tele) y al terminar
// se juega. `cuenta` numera cada cuenta atrás para que solo la última pueda dar paso al juego.
export const SEGUNDOS_CUENTA = 5;

export function empezarCuenta(s, uid) {
  if (!s || s.phase !== 'concentrar' || s.prop || !orderOf(s).includes(uid)) return undefined;
  return { ...s, phase: 'cuenta', cuenta: (s.cuenta || 0) + 1, alto: null, rechazo: null };
}

// La cuenta atrás ha llegado a 0 en algún móvil: ¡a jugar!
export function finCuenta(s, uid, n) {
  if (!s || s.phase !== 'cuenta' || s.cuenta !== n || !orderOf(s).includes(uid)) return undefined;
  return { ...s, phase: 'play' };
}

// «¡Alto!»: se para el juego (o la cuenta atrás) y todos vuelven a prepararse
export function alto(s, uid) {
  if (!s || !['play', 'cuenta'].includes(s.phase) || !orderOf(s).includes(uid)) return undefined;
  return { ...s, phase: 'concentrar', alto: uid, fallo: null };
}

// ---------- jugar ----------

// Jugar la carta más baja de la mano (no se puede jugar otra)
export function jugar(s, uid, mano) {
  if (!s || s.phase !== 'play' || !orderOf(s).includes(uid)) return undefined;
  const resto = manoRestante(mano, s, uid);
  if (!resto.length) return undefined;
  const n = resto[0];
  const top = cima(s);
  // Alguien ha jugado una carta más alta mientras tanto: es un error (la tuya era más baja)
  if (!s.ciego && top && top.n > n) return fallo(s, uid, mano);
  const st = { ...s, pila: pilaATexto([...pilaDe(s.pila), { uid, n }]), alto: null };
  return cerrarSiCompleto(st);
}

// Modo normal: mi móvil ve en la pila una carta más alta que alguna de las mías.
// El equipo pierde 1 vida por cada carta mal jugada (aunque varios tuvieran cartas más bajas)
// y se descartan todas las cartas más bajas que esa. Después, a concentrarse otra vez.
export function fallo(s, uid, mano) {
  if (!s || s.ciego || !['concentrar', 'cuenta', 'play', 'estrella'].includes(s.phase) || !orderOf(s).includes(uid)) return undefined;
  const top = cima(s);
  if (!top) return undefined;
  const bajas = manoRestante(mano, s, uid).filter((n) => n < top.n);
  if (!bajas.length) return undefined;
  const len = pilaDe(s.pila).length;
  const nuevo = s.fallo?.idx !== len;
  const fl = nuevo
    ? { idx: len, n: top.n, por: top.uid, quien: { [uid]: bajas.join(',') }, num: (s.fallos || 0) + 1 }
    : { ...s.fallo, quien: { ...(s.fallo.quien || {}), [uid]: anadir(s.fallo.quien?.[uid], bajas) } };
  const st = {
    ...s,
    desc: { ...(s.desc || {}), [uid]: anadir(s.desc?.[uid], bajas) },
    fallo: fl,
    fallos: nuevo ? (s.fallos || 0) + 1 : s.fallos || 0,
    lives: nuevo ? s.lives - 1 : s.lives,
  };
  if (st.lives <= 0) return { ...st, phase: 'gameEnd', ganado: false, prop: null, pend: null };
  // Durante el descarte de una estrella se sigue con ella; si no, a concentrarse otra vez
  const fase = s.phase === 'estrella' ? 'estrella' : 'concentrar';
  return cerrarSiCompleto({ ...st, phase: fase, alto: null, prop: nuevo ? null : (s.prop || null) });
}

// ---------- estrella ninja ----------

// Alguien levanta la mano para proponer una estrella (cuenta como su «sí»)
export function proponerEstrella(s, uid) {
  if (!s || !['concentrar', 'play'].includes(s.phase) || (s.stars || 0) < 1 || s.prop || !conCartas(s).includes(uid)) return undefined;
  return votarEstrella({ ...s, prop: { por: uid, si: {} } }, uid, true);
}

// Sí o no. Con un «no» se retira; con el «sí» de todos los que tienen cartas, se juega.
export function votarEstrella(s, uid, si) {
  if (!s?.prop || !['concentrar', 'play'].includes(s.phase) || !conCartas(s).includes(uid)) return undefined;
  if (!si) return { ...s, prop: null, rechazo: uid };
  const votos = { ...(s.prop.si || {}), [uid]: true };
  if (!conCartas(s).every((u) => votos[u])) return { ...s, prop: { ...s.prop, si: votos }, rechazo: null };
  // Todos de acuerdo: cada móvil descarta bocarriba su carta más baja (descartarEstrella)
  return { ...s, phase: 'estrella', stars: s.stars - 1, prop: null, rechazo: null, pend: conCartas(s).join(','), estrellas: (s.estrellas || 0) + 1, alto: null };
}

// Cada móvil descarta su carta más baja; cuando lo han hecho todos, a concentrarse
export function descartarEstrella(s, uid, mano) {
  if (!s || s.phase !== 'estrella' || !lista(s.pend).includes(uid)) return undefined;
  const resto = manoRestante(mano, s, uid);
  const pend = lista(s.pend).filter((u) => u !== uid).join(',');
  const st = { ...s, pend: pend || null, est: resto.length ? { ...(s.est || {}), [uid]: anadir(s.est?.[uid], [resto[0]]) } : s.est };
  if (pend) return st;
  return cerrarSiCompleto({ ...st, phase: 'concentrar' });
}

// Cartas descartadas con estrellas en este nivel (públicas)
export const cartasEstrella = (s) => orderOf(s).flatMap((u) => numeros(s?.est?.[u]).map((n) => ({ uid: u, n }))).sort((a, b) => a.n - b.n);

// ---------- fin de nivel ----------

// Modo ciego: al dar la vuelta a la pila, cuántas vidas se pierden. Se aplica la misma regla que en
// el modo normal: cada carta jugada cuando aún quedaba alguna más baja por jugar es un error (1 vida),
// y esas cartas más bajas cuentan como descartadas (no provocan otro error).
export function fallosCiego(cartas) {
  const quitadas = new Set();
  const malas = [];
  cartas.forEach((c, i) => {
    if (quitadas.has(i)) return;
    const despues = cartas.map((d, j) => ({ ...d, j })).filter((d) => d.j > i && !quitadas.has(d.j) && d.n < c.n);
    if (!despues.length) return;
    malas.push(i);
    for (const d of despues) quitadas.add(d.j);
  });
  return { vidas: malas.length, malas, fuera: [...quitadas].sort((a, b) => a - b) };
}

// Si ya no quedan cartas en ninguna mano, el nivel termina
function cerrarSiCompleto(s) {
  if (cartasEnJuego(s) > 0 || s.phase === 'estrella') return s;
  let lives = s.lives;
  let resultado = null;
  if (s.ciego) {
    const r = fallosCiego(pilaDe(s.pila));
    lives -= r.vidas;
    resultado = { vidas: r.vidas, malas: r.malas.join(','), fuera: r.fuera.join(',') };
    if (lives <= 0) return { ...s, lives: 0, resultado, phase: 'gameEnd', ganado: true, prop: null };
  }
  const premio = RECOMPENSAS[s.level] || null;
  let stars = s.stars;
  let premioReal = null;
  if (premio === 'vida' && lives < MAX_VIDAS) { lives += 1; premioReal = 'vida'; }
  if (premio === 'estrella' && stars < MAX_ESTRELLAS) { stars += 1; premioReal = 'estrella'; }
  const base = { ...s, lives, stars, resultado, premio: premioReal, prop: null, pend: null, alto: null };
  if (s.ciego) base.ciegoSuperados = (s.ciegoSuperados || 0) + 1;
  if (s.level >= s.niveles) return { ...base, phase: 'gameEnd', ganado: true };
  return { ...base, phase: 'nivel' };
}

export function siguienteNivel(s, players) {
  if (!s || s.phase !== 'nivel') return undefined;
  return setupLevel(s, players, s.level + 1);
}

// Tras superar todos los niveles: se sigue en modo ciego desde el nivel 1 con lo que quede
export function empezarCiego(s, players) {
  if (!s || s.phase !== 'gameEnd' || !s.ganado || s.ciego) return undefined;
  return setupLevel({ ...s, ciego: true, ciegoSuperados: 0 }, players, 1);
}

// Si sale (o expulsan) a alguien en pleno nivel, el nivel se reparte de nuevo sin él.
// Con menos de 2 jugadores, vuelta a la sala.
export function afterPlayerLeft(s, players, uid) {
  if (!s || !EN_NIVEL.includes(s.phase) || !orderOf(s).includes(uid)) return null;
  return setupLevel(s, players, s.level || 1, (s.retry || 0) + 1);
}

// El admin vuelve a repartir el nivel en curso (p. ej. si el móvil que repartía se ha colgado)
export function repetirNivel(s, players) {
  if (!s || !EN_NIVEL.includes(s.phase)) return undefined;
  return setupLevel(s, players, s.level || 1, (s.retry || 0) + 1);
}
