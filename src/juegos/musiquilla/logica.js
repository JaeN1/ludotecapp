// Reglas de Musiquilla como funciones puras sobre el estado de la sala.
// Cada función devuelve el estado nuevo, o undefined si la acción no vale en ese momento
// (así sirven directamente como función de una transacción).
//
// «Bando» = quien tiene una línea temporal: un jugador (modo individual, su uid) o un equipo ('A', 'B'…).
// La canción en juego va en `state.carta`: solo la enseña el móvil del DJ (con herramientas de desarrollador se vería).
// Las líneas se guardan como texto «id,id,id», de la más antigua a la más reciente.
import { enGrupo } from '../../nucleo/asientos.js';

export const MAX_FICHAS = 5;
export const FICHAS_INICIO = 2;
export const PRECIO_CARTA = 3;
export const DEFAULT_SETTINGS = { modo: 'individual', canciones: 'todas', dj: 'rota', meta: 10 };
export const EQUIPOS = { equipos2: ['A', 'B'], equipos3: ['A', 'B', 'C'], equipos4: ['A', 'B', 'C', 'D'] };

export const porEquipos = (s) => !!EQUIPOS[s?.cfg?.modo];
export const bandoDe = (s, players, uid) => {
  const t = players?.[uid]?.team;
  if (!t || t === 'DJ') return null;
  return porEquipos(s) ? t : uid;
};
export const movilesDe = (s, players, b) => (porEquipos(s) ? enGrupo(players, b) : players?.[b] ? [{ uid: b, ...players[b] }] : []);
const conectado = (p) => p.online !== false;
export const ausente = (s, players, b) => !movilesDe(s, players, b).some(conectado);

const lista = (t) => (t ? t.split(',') : []);
export const ordenDe = (s) => lista(s?.orden);
export const lineaDe = (s, b) => lista(s?.lineas?.[b]);
export const fichasDe = (s, b) => s?.fichas?.[b] ?? 0;
export const metaDe = (s) => s?.cfg?.meta || DEFAULT_SETTINGS.meta;
export const robosDe = (s) => Object.entries(s?.robos || {}).map(([b, r]) => ({ b, ...r })).sort((x, y) => x.n - y.n);

// Aparato de la música (opcional): un móvil o tableta conectado como pantalla, con Spotify abierto, que enseña el botón
// de cada canción. Se reconoce por el nombre de la pantalla: así no hace falta cambiar las reglas de la base de datos.
export const NOMBRE_MUSICA = '🎵 Música';
export const aparatoMusica = (room) => Object.entries(room?.screens || {}).find(([, x]) => x.approved && x.name === NOMBRE_MUSICA)?.[0] || null;

// ---------- línea temporal ----------

// Huecos en los que `anio` queda bien: 0 = antes de la primera, n = después de la última.
// Con años iguales valen los dos lados de la carta repetida.
export const huecosBuenos = (linea, anio, anioDe) => {
  const a = linea.map(anioDe);
  return Array.from({ length: a.length + 1 }, (_, i) => i).filter((i) => (i === 0 || a[i - 1] <= anio) && (i === a.length || anio <= a[i]));
};
const meter = (linea, id, i) => [...linea.slice(0, i), id, ...linea.slice(i)].join(',');
const enOrden = (linea, id, anioDe) => meter(linea, id, huecosBuenos(linea, anioDe(id), anioDe).pop());

// ---------- inicio ----------

const bandosDe = (cfg, players) => EQUIPOS[cfg.modo] || enGrupo(players, 'J').map((p) => p.uid);

// Las canciones no se cargan hasta entrar en la partida: el primer móvil que llega reparte
export function startGame(players, settings) {
  const cfg = { ...DEFAULT_SETTINGS, ...(settings || {}) };
  const orden = bandosDe(cfg, players);
  return {
    phase: 'reparto',
    gameId: Math.random().toString(36).slice(2, 8),
    cfg,
    orden: orden.join(','),
    fichas: Object.fromEntries(orden.map((b) => [b, FICHAS_INICIO])),
    mov: 1,
  };
}

// Una carta para cada uno; empieza quien tenga la más antigua
export function repartir(s, players, sacar, anioDe) {
  if (!s || s.phase !== 'reparto') return undefined;
  const usadas = {};
  const lineas = {};
  for (const b of ordenDe(s)) { const id = sacar(usadas); usadas[id] = true; lineas[b] = id; }
  const turno = ordenDe(s).reduce((x, y) => (anioDe(lineas[y]) < anioDe(lineas[x]) ? y : x));
  return nuevoTurno({ ...s, lineas, usadas, ronda: 0 }, players, turno, sacar);
}

// Quién pone la música. Con DJ fijo, quien se sentó de DJ. Si rota: alguien que no juegue este turno,
// conectado y que pueda poner música; primero quien menos veces lo ha sido y, si empatan, quien jugó hace menos.
export function elegirDj(s, players, turno, evitar = null) {
  const fijo = enGrupo(players, 'DJ').find((p) => conectado(p));
  if (fijo && fijo.uid !== evitar) return fijo.uid;
  const orden = ordenDe(s);
  const tras = (b) => (orden.indexOf(turno) - orden.indexOf(b) + orden.length) % orden.length;
  const todos = orden.filter((b) => b !== turno).flatMap((b) => movilesDe(s, players, b).map((p) => ({ ...p, b })));
  const nota = (p) => [conectado(p) ? 0 : 1, p.uid === evitar ? 1 : 0, s.sinMusica?.[p.uid] ? 1 : 0, s.veces?.[p.uid] || 0, tras(p.b)];
  const peor = (x, y) => { const a = nota(x), b = nota(y); for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return a[i] - b[i]; return 0; };
  return [...todos].sort(peor)[0]?.uid || null;
}

function nuevoTurno(s, players, turno, sacar, { evitar = null, mismo = false } = {}) {
  const carta = sacar(s.usadas);
  const dj = elegirDj(s, players, turno, evitar);
  return {
    phase: 'sonando',
    gameId: s.gameId, cfg: s.cfg, orden: s.orden, fichas: s.fichas, lineas: s.lineas,
    sinMusica: s.sinMusica || null,
    veces: dj ? { ...(s.veces || {}), [dj]: (s.veces?.[dj] || 0) + 1 } : s.veces || null,
    usadas: { ...s.usadas, [carta]: true },
    ronda: (s.ronda || 0) + (mismo ? 0 : 1),
    mov: s.mov + 1,
    turno, dj, carta,
  };
}

const siguienteDe = (s, b) => { const o = ordenDe(s); return o[(o.indexOf(b) + 1) % o.length]; };

// ---------- mientras suena ----------

const vale = (s, fase, mov) => s && s.phase === fase && s.mov === mov;

export function saltar(s, b, mov, sacar) {
  if (!vale(s, 'sonando', mov) || s.turno !== b || fichasDe(s, b) < 1) return undefined;
  return otraCancion({ ...s, fichas: { ...s.fichas, [b]: fichasDe(s, b) - 1 } }, mov, sacar);
}

// La canción no sirve (no está en Spotify, se ha visto el título…): otra, gratis y con el mismo DJ
export function otraCancion(s, mov, sacar) {
  if (!vale(s, 'sonando', mov)) return undefined;
  const carta = sacar(s.usadas);
  return { ...s, carta, usadas: { ...s.usadas, [carta]: true }, mov: s.mov + 1 };
}

// Otro DJ. Como el anterior ya ha visto la canción, se saca otra. Vale hasta que se destapa la carta.
export function cambiarDj(s, players, mov, sacar, noPuede = false) {
  if (!['sonando', 'robos'].includes(s?.phase) || s.mov !== mov) return undefined;
  const base = noPuede && s.dj ? { ...s, sinMusica: { ...(s.sinMusica || {}), [s.dj]: true } } : s;
  return nuevoTurno(base, players, s.turno, sacar, { evitar: s.dj, mismo: true });
}

export function colocar(s, b, i, mov) {
  if (!vale(s, 'sonando', mov) || s.turno !== b || !(i >= 0 && i <= lineaDe(s, b).length)) return undefined;
  return { ...s, phase: 'robos', hueco: i, mov: s.mov + 1 };
}

// Aún no se ha destapado y nadie ha puesto ficha: se puede mover
export function recolocar(s, b, mov) {
  if (!vale(s, 'robos', mov) || s.turno !== b || s.robos) return undefined;
  return { ...s, phase: 'sonando', hueco: null, pasan: null, mov: s.mov + 1 };
}

// ---------- robos ----------

export const puedeRobar = (s, b) => s?.phase === 'robos' && !!b && b !== s.turno && ordenDe(s).includes(b)
  && fichasDe(s, b) > 0 && !s.robos?.[b] && !s.pasan?.[b];
export const huecoLibre = (s, i) => i !== s.hueco && !robosDe(s).some((r) => r.i === i);
// En individual el DJ no puede robar: ha visto la canción. Por equipos puede pulsarlo si es el único móvil de su equipo.
export const djFuera = (s, players, uid) => uid === s?.dj
  && (!porEquipos(s) || movilesDe(s, players, bandoDe(s, players, uid)).filter(conectado).length > 1);
export const pendientes = (s, players) => ordenDe(s).filter((b) => puedeRobar(s, b)
  && movilesDe(s, players, b).some((p) => conectado(p) && !djFuera(s, players, p.uid)));

// Un hueco, una ficha: se lo queda quien llega antes. No cambia `mov`, para que varios puedan poner a la vez.
export function robar(s, b, i, mov) {
  if (!vale(s, 'robos', mov) || !puedeRobar(s, b) || !(i >= 0 && i <= lineaDe(s, s.turno).length) || !huecoLibre(s, i)) return undefined;
  return { ...s, robos: { ...(s.robos || {}), [b]: { i, n: robosDe(s).length + 1 } } };
}
export function noRobar(s, b, mov) {
  if (!vale(s, 'robos', mov) || !puedeRobar(s, b)) return undefined;
  return { ...s, pasan: { ...(s.pasan || {}), [b]: true } };
}

// ---------- destapar ----------

// `sabe`: ha dicho título y artista (lo decide el DJ) → 1 ficha, acierte o no el hueco
export function destapar(s, sabe, mov, anioDe) {
  if (!vale(s, 'robos', mov)) return undefined;
  const anio = anioDe(s.carta);
  const buenos = huecosBuenos(lineaDe(s, s.turno), anio, anioDe);
  const bien = buenos.includes(s.hueco);
  const robos = robosDe(s);
  const ladron = bien ? null : robos.find((r) => buenos.includes(r.i))?.b || null;
  const fichas = { ...s.fichas };
  for (const r of robos) fichas[r.b] = fichasDe(s, r.b) - 1;
  const lineas = { ...s.lineas };
  if (bien) lineas[s.turno] = meter(lineaDe(s, s.turno), s.carta, s.hueco);
  if (ladron) lineas[ladron] = enOrden(lineaDe(s, ladron), s.carta, anioDe);
  const n = {
    ...s, phase: 'destapada', mov: s.mov + 1, fichas, lineas,
    antes: s.lineas[s.turno],
    result: { bien, ladron, sabe: false },
  };
  return ganar(sabe ? darFicha(n, true) : n);
}

function darFicha(s, sabe) {
  const f = fichasDe(s, s.turno);
  // `suma` recuerda si la ficha entró de verdad (con 5 no caben más), por si el DJ se corrige
  if (sabe) return { ...s, fichas: { ...s.fichas, [s.turno]: Math.min(MAX_FICHAS, f + 1) }, result: { ...s.result, sabe: true, suma: f < MAX_FICHAS } };
  return { ...s, fichas: { ...s.fichas, [s.turno]: s.result.suma ? Math.max(0, f - 1) : f }, result: { ...s.result, sabe: false, suma: false } };
}

// El DJ se ha equivocado al decir si lo sabía
export function corregirFicha(s, mov) {
  if (!vale(s, 'destapada', mov)) return undefined;
  return { ...darFicha(s, !s.result.sabe), mov: s.mov + 1 };
}

const ganar = (s) => {
  const w = ordenDe(s).find((b) => lineaDe(s, b).length >= metaDe(s));
  return w ? { ...s, phase: 'gameEnd', winner: w } : s;
};

// En individual, quien se ha sentado tarde entra ahora, el último del orden, con su carta y sus fichas
export function siguiente(s, players, mov, sacar) {
  if (!vale(s, 'destapada', mov)) return undefined;
  let n = s;
  for (const b of porEquipos(s) ? [] : enGrupo(players, 'J').map((p) => p.uid)) {
    if (ordenDe(n).includes(b)) continue;
    const id = sacar(n.usadas);
    n = { ...n, orden: `${n.orden},${b}`, usadas: { ...n.usadas, [id]: true }, lineas: { ...n.lineas, [b]: id }, fichas: { ...n.fichas, [b]: FICHAS_INICIO } };
  }
  return nuevoTurno(n, players, siguienteDe(n, s.turno), sacar);
}

// Quien juega no está o la mesa no quiere esperar: pasa el turno, sin carta y sin gastar las fichas puestas
export function pasarTurno(s, players, mov, sacar) {
  if (!['sonando', 'robos'].includes(s?.phase) || s.mov !== mov) return undefined;
  return nuevoTurno(s, players, siguienteDe(s, s.turno), sacar);
}

// ---------- comprar ----------

// 3 fichas → una carta directa a la línea. En cualquier momento, salvo con una carta puesta sin destapar
// (se moverían los huecos que los demás están mirando).
export const puedeComprar = (s, b) => ['sonando', 'destapada'].includes(s?.phase) && ordenDe(s).includes(b) && fichasDe(s, b) >= PRECIO_CARTA;
export function comprar(s, b, mov, sacar, anioDe) {
  if (!s || s.mov !== mov || !puedeComprar(s, b)) return undefined;
  const id = sacar(s.usadas);
  return ganar({
    ...s, mov: s.mov + 1,
    usadas: { ...s.usadas, [id]: true },
    fichas: { ...s.fichas, [b]: fichasDe(s, b) - PRECIO_CARTA },
    lineas: { ...s.lineas, [b]: enOrden(lineaDe(s, b), id, anioDe) },
    compra: { b, id, mov: s.mov + 1 },
  });
}

// ---------- alguien se va ----------

// Por equipos sigue su equipo. En individual sale de la mesa con su línea; si le tocaba, pasa al siguiente.
// Si no queda canción en marcha (era su turno o era el DJ), se vuelve a `pausa` y el primer móvil saca otra.
export function afterPlayerLeft(s, players, uid) {
  if (!s || ['lobby', 'gameEnd'].includes(s.phase)) return null;
  const previo = ordenDe(s);
  let n = s;
  if (!porEquipos(s) && previo.includes(uid)) {
    const orden = previo.filter((b) => b !== uid);
    if (orden.length < 2) return { phase: 'lobby' };
    const sin = (o) => { const r = { ...(o || {}) }; delete r[uid]; return Object.keys(r).length ? r : null; };
    n = { ...s, orden: orden.join(','), fichas: sin(s.fichas), lineas: sin(s.lineas), robos: sin(s.robos), pasan: sin(s.pasan) };
    if (s.phase === 'reparto') return n;
    if (s.turno === uid) return { ...n, phase: 'pausa', turno: siguienteDe(s, uid), mov: s.mov + 1 };
  }
  if (s.dj === uid && ['sonando', 'robos'].includes(s.phase)) return { ...n, phase: 'pausa', mov: s.mov + 1 };
  return n === s ? null : n;
}
export function reanudar(s, players, sacar) {
  if (!s || s.phase !== 'pausa') return undefined;
  return nuevoTurno(s, players, s.turno, sacar, { mismo: true });
}
