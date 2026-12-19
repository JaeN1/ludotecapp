// Reglas de Smart10 como funciones puras sobre el estado de la sala.
// Cada función devuelve el estado nuevo, o undefined si la acción no vale en ese momento
// (así sirven directamente como función de una transacción).
//
// «Bando» = quien juega un turno: un jugador (modo individual, su uid) o un equipo ('A', 'B'…).
// Nada es secreto en `state`: las respuestas viajan con la app y cada móvil las tapa hasta que se destapan.
import { enGrupo } from '../../nucleo/asientos.js';

export const N = 10; // respuestas por pregunta
export const DEFAULT_SETTINGS = { modo: 'individual', meta: 30 };
export const EQUIPOS = { equipos2: ['A', 'B'], equipos3: ['A', 'B', 'C'], equipos4: ['A', 'B', 'C', 'D'] };

export const porEquipos = (s) => !!EQUIPOS[s?.cfg?.modo];
export const bandoDe = (s, players, uid) => (porEquipos(s) ? players?.[uid]?.team || null : uid);
export const movilesDe = (s, players, b) => (porEquipos(s) ? enGrupo(players, b) : players?.[b] ? [{ uid: b, ...players[b] }] : []);
// Nadie de ese bando está conectado: cualquiera puede pasar por él
export const ausente = (s, players, b) => !movilesDe(s, players, b).some((p) => p.online !== false);

// Orden de juego: se guarda como texto «a,b,c» (la base de datos no garantiza devolver listas como listas)
export const ordenDe = (s) => (s?.orden ? s.orden.split(',') : []);

export const abierta = (s, i) => s?.abiertas?.['r' + i] || null;
export const activos = (s) => ordenDe(s).filter((b) => !s.fuera?.[b]);
// Fichas ganadas en esta pregunta: quien falla las pierde todas
export const ganadas = (s, b) => (s.fuera?.[b] === 'fallo' ? 0
  : Object.values(s.abiertas || {}).filter((a) => a.ok && a.b === b).length);

// ---------- comprobar respuestas ----------

export const normalizar = (t) => String(t ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .replace(/[^a-z0-9]+/g, ' ').trim().replace(/^(el|la|los|las|un|una)\s+/, '').replace(/\s+/g, '');

export function distancia(a, b) {
  let fila = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const nueva = [i];
    for (let j = 1; j <= b.length; j++) {
      nueva[j] = Math.min(fila[j] + 1, nueva[j - 1] + 1, fila[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    fila = nueva;
  }
  return fila[b.length];
}

const erratas = (n) => (n >= 9 ? 2 : n >= 5 ? 1 : 0);

// valor: true en verdadero/falso; número, puesto, siglo, década, color o texto en las demás
export function acierta(preg, i, valor) {
  const r = preg.respuestas[i];
  if (preg.tipo === 'vf') return r.v === true;
  if (preg.tipo === 'numero') return /\d/.test(String(valor)) && Number(String(valor).replace(/[\s.]/g, '')) === r.v;
  if (preg.tipo !== 'abierta') return String(valor) === String(r.v);
  const dicho = normalizar(valor);
  if (!dicho) return false;
  const validas = [r.v, ...(r.alt || [])].map(normalizar);
  if (validas.includes(dicho)) return true;
  // Si es justo la respuesta de otra casilla, no es una errata
  if (preg.respuestas.some((o) => o !== r && [o.v, ...(o.alt || [])].some((x) => normalizar(x) === dicho))) return false;
  return validas.some((v) => distancia(v, dicho) <= erratas(v.length));
}

// ---------- inicio y preguntas ----------

const bandosDe = (cfg, players) => EQUIPOS[cfg.modo] || enGrupo(players, 'J').map((p) => p.uid);

export function startGame(players, settings, azar = Math.random) {
  const cfg = { ...DEFAULT_SETTINGS, ...(settings || {}) };
  const orden = [...bandosDe(cfg, players)];
  return nuevaRonda({
    gameId: Math.random().toString(36).slice(2, 8),
    cfg,
    orden: orden.join(','),
    puntos: Object.fromEntries(orden.map((b) => [b, 0])),
    ronda: 0,
  }, orden[Math.floor(azar() * orden.length)]);
}

const nuevaRonda = (s, abre) => ({
  phase: 'ronda',
  gameId: s.gameId,
  cfg: s.cfg,
  orden: s.orden,
  puntos: s.puntos,
  usadas: s.usadas || null,
  anterior: s.preg || s.anterior || null,
  ronda: (s.ronda || 0) + 1,
  mov: (s.mov || 0) + 1,
  abre,
  turno: abre,
});

// El primer móvil que puede pone la pregunta (las preguntas no se cargan hasta entrar en la partida)
export function ponerPregunta(s, id) {
  if (!s || s.phase !== 'ronda' || s.preg || !id) return undefined;
  return { ...s, preg: id, usadas: { ...(s.usadas || {}), [id]: true } };
}

const trasEl = (orden, b) => orden[(orden.indexOf(b) + 1) % orden.length];

// Nueva pregunta: abre el siguiente al que abrió la anterior. En individual, entran los que se han sentado tarde.
export function siguienteRonda(s, players) {
  if (!s || s.phase !== 'fin') return undefined;
  const previo = ordenDe(s);
  let orden = previo;
  if (!porEquipos(s)) {
    const hay = bandosDe(s.cfg, players);
    orden = [...previo.filter((b) => hay.includes(b)), ...hay.filter((b) => !previo.includes(b))];
    if (orden.length < 2) return undefined;
  }
  let abre = trasEl(previo, s.abre);
  for (let k = 0; k < previo.length && !orden.includes(abre); k++) abre = trasEl(previo, abre);
  if (!orden.includes(abre)) [abre] = orden;
  const puntos = Object.fromEntries(orden.map((b) => [b, s.puntos?.[b] ?? 0]));
  return nuevaRonda({ ...s, orden: orden.join(','), puntos }, abre);
}

// Cambiar la pregunta en marcha por otra (p. ej. si alguien ya se la sabe): mismo turno inicial y sin puntos
export function cambiarPregunta(s) {
  if (!s || s.phase !== 'ronda' || !s.preg) return undefined;
  return nuevaRonda({ ...s, ronda: s.ronda - 1 }, s.abre);
}

// ---------- turnos ----------

// `mov` evita que dos móviles del mismo equipo respondan a la vez dos veces
const esTurno = (s, b, mov) => s && s.phase === 'ronda' && s.preg && s.turno === b && s.mov === mov;

export function responder(s, preg, { b, uid, i, valor, dicho, mov }) {
  if (!esTurno(s, b, mov) || preg?.id !== s.preg || !preg.respuestas[i] || abierta(s, i)) return undefined;
  const ok = acierta(preg, i, valor);
  const jugada = { b, ok, dicho: String(dicho ?? valor ?? '').slice(0, 60) };
  return avanzar({
    ...s,
    abiertas: { ...(s.abiertas || {}), ['r' + i]: jugada },
    fuera: ok ? s.fuera || null : { ...(s.fuera || {}), [b]: 'fallo' },
    ultima: { ...jugada, i, uid: uid || null },
  });
}

export function pasar(s, b, mov) {
  if (!esTurno(s, b, mov)) return undefined;
  return avanzar({ ...s, fuera: { ...(s.fuera || {}), [b]: 'paso' }, ultima: { b, paso: true } });
}

function avanzar(s) {
  const mov = s.mov + 1;
  const quedan = activos(s);
  if (!quedan.length || Object.keys(s.abiertas || {}).length >= N) return cerrar({ ...s, mov }, s.puntos);
  const orden = ordenDe(s);
  let b = trasEl(orden, s.turno);
  while (!quedan.includes(b)) b = trasEl(orden, b);
  return { ...s, mov, turno: b };
}

// Fin de la pregunta: cada uno suma sus fichas. Gana quien más tenga cuando alguien llega a la meta;
// si hay empate en cabeza, se juega otra pregunta (el reglamento no lo aclara).
function cerrar(s, antes) {
  const orden = ordenDe(s);
  const suma = Object.fromEntries(orden.map((b) => [b, ganadas(s, b)]));
  const puntos = Object.fromEntries(orden.map((b) => [b, (antes?.[b] ?? 0) + suma[b]]));
  const tope = Math.max(...Object.values(puntos));
  const lideres = orden.filter((b) => puntos[b] === tope);
  const acaba = tope >= (s.cfg?.meta || DEFAULT_SETTINGS.meta);
  return {
    ...s,
    phase: acaba && lideres.length === 1 ? 'gameEnd' : 'fin',
    winner: acaba && lideres.length === 1 ? lideres[0] : null,
    turno: null,
    puntos,
    result: { suma, antes, empate: acaba && lideres.length > 1 },
  };
}

// Respuesta abierta que la app no ha reconocido pero la mesa da por buena: recupera sus fichas.
// Si la pregunta ya se había cerrado (y se han visto las respuestas), solo se rehace la cuenta.
export function darPorBuena(s, preg, mov) {
  const u = s?.ultima;
  if (!u || u.ok || u.paso || s.mov !== mov || preg?.id !== s.preg || preg.tipo !== 'abierta') return undefined;
  const cerrada = s.phase !== 'ronda';
  const fuera = { ...(s.fuera || {}) };
  if (cerrada) fuera[u.b] = 'paso'; else delete fuera[u.b];
  const n = {
    ...s, mov: s.mov + 1, fuera,
    abiertas: { ...s.abiertas, ['r' + u.i]: { ...abierta(s, u.i), ok: true } },
    ultima: { ...u, ok: true },
  };
  return cerrada ? cerrar(n, s.result.antes) : n;
}

// Si expulsan a alguien: en individual sale de la mesa; por equipos, el equipo sigue con los que queden
export function afterPlayerLeft(s, players, uid) {
  if (!s || !['ronda', 'fin'].includes(s.phase) || porEquipos(s)) return null;
  const previo = ordenDe(s);
  if (!previo.includes(uid)) return null;
  const orden = previo.filter((b) => b !== uid);
  if (orden.length < 2) return { phase: 'lobby' };
  const puntos = { ...s.puntos };
  delete puntos[uid];
  const abre = s.abre === uid ? previo[(previo.indexOf(uid) + previo.length - 1) % previo.length] : s.abre;
  const n = { ...s, orden: orden.join(','), puntos, abre };
  if (s.phase === 'fin') return n;
  if (!activos(n).length) return cerrar({ ...n, mov: s.mov + 1 }, puntos);
  if (s.turno !== uid) return n;
  let b = trasEl(previo, uid);
  while (!activos(n).includes(b)) b = trasEl(previo, b);
  return { ...n, mov: s.mov + 1, turno: b };
}
