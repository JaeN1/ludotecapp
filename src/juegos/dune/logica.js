// Dune: La guerra de Arrakis — compañero de mesa. Funciones puras sobre el estado de la sala.
// Cada acción devuelve el estado nuevo, o undefined si no vale en ese momento (sirven directamente
// como función de una transacción). El tablero y las piezas son los físicos: aquí solo se lleva la
// cuenta de lo que se olvida (fase, dados, Tanque de regeneración, marcadores, especia, vetos…).
//
// Firebase no guarda null, objetos vacíos ni listas vacías: todo lo que se lee pasa por `norm`.
// Información oculta: el Objetivo secreto no está en el estado. Lo escribe un móvil Atreides en
// secrets/{sala}/{uid} de los dos jugadores Atreides (state.dealer = ese móvil).
import {
  FACCIONES, SUBS, ORDEN_SUBS, ORDEN_CARAS, TABLERO_SUB, HUECOS_SUB, HUECOS_SOLO, DADOS_ATREIDES, DADOS_HARKONNEN,
  FILAS_ESPECIA, FILA_FONDO, ORDEN_IMPERIO, MAX_SUPREMACIA, MAX_PRESCIENCIA, ORDEN_PRESCIENCIA, PRESCIENCIA,
  ASENTAMIENTOS, ORDEN_ASENTAMIENTOS, ATOMICAS, BG_INICIO, BG_TOTAL, CONOS, CONO_MS, LIDERES, ORDEN_LIDERES,
  PASOS, NOMBRE_PASO, HITOS_SUPREMACIA, MAX_PRESCIENCIA_RONDA, CARAS, IMPERIO, otra,
} from './datos.js';

// Personas en cada bando: 2 = partida compartida (Casa + Aliado, tableros de 3-4 jugadores)
// modo: 'partida' o 'tutorial' (el admin explica el reglamento paso a paso en la tele y los móviles)
export const DEFAULT_SETTINGS = { modo: 'partida', jugA: 2, jugH: 2 };
const MAX_LOG = 14;
const MAX_HIST = 6;

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lista = (x) => (Array.isArray(x) ? x.filter((v) => v !== null && v !== undefined) : x && typeof x === 'object' ? Object.values(x) : []);

// ---------- asientos y móviles ----------
// Los asientos son de MÓVILES, no de personas: cada móvil se sienta en un bando (A Atreides, H Harkonnen)
// o es «el móvil de la mesa» (M), que lleva los dos. Cualquier móvil de un bando lleva sus dos
// subfacciones, así que si uno se queda sin batería, el resto sigue. Cuántas PERSONAS juegan en cada
// bando (1 o 2) es una opción de la sala, y de eso dependen las reglas (tableros, Tanque, mano).

export const MESA = 'M';
export const bandosDe = (players, uid) => {
  const t = players?.[uid]?.team;
  return t === MESA ? ['A', 'H'] : FACCIONES[t] ? [t] : [];
};
const moviles = (players, t) => Object.entries(players || {}).filter(([, p]) => p.team === t).map(([u]) => u);
// Móviles que pueden guardar el Objetivo secreto: los Atreides y el de la mesa
export const movilesConObjetivo = (players) => [...moviles(players, 'A'), ...moviles(players, MESA)];

// Para lanzar: algún móvil que lleve a cada bando (el tutorial se lanza aunque no haya nadie sentado)
export function faltanFacciones(players, settings) {
  if (settings?.modo === 'tutorial') return null;
  const hay = (f) => moviles(players, f).length || moviles(players, MESA).length;
  const falta = Object.keys(FACCIONES).filter((f) => !hay(f));
  return falta.length ? `Falta un móvil ${falta.map((f) => FACCIONES[f].nombre).join(' y ')}` : null;
}

// ---------- estado ----------

const lideresIniciales = () => Object.fromEntries(ORDEN_LIDERES.map((id) => [id, { e: LIDERES[id].inicio ? 'activo' : 'reserva', g: false, t: 0 }]));

export function startGame(players, settings) {
  const cfg = { ...DEFAULT_SETTINGS, ...(settings || {}) };
  if (cfg.modo === 'tutorial') return { phase: 'tutorial', gameId: Math.random().toString(36).slice(2, 8), cfg, tut: 0 };
  const comp = { A: Number(cfg.jugA) !== 1, H: Number(cfg.jugH) !== 1 };
  return {
    phase: 'juego',
    gameId: Math.random().toString(36).slice(2, 8),
    cfg,
    comp,
    names: Object.fromEntries(Object.entries(players || {}).map(([u, p]) => [u, p.name])),
    paso: 'prep',
    ronda: 0,
    turno: 'A',
    sup: 0,
    pres: { k: 0, s: 0, j: 0 },
    imp: { choam: 0, guild: 0, land: 0 },
    vetos: { choam: false, guild: false, land: false },
    reserva: 0,
    bg: { ...BG_INICIO },
    bgRes: BG_TOTAL - BG_INICIO.A - BG_INICIO.H,
    bgUsado: { A: false, H: false },
    conos: { A: CONOS, H: CONOS },
    lideres: lideresIniciales(),
    asent: Object.fromEntries(ORDEN_ASENTAMIENTOS.map((id) => [id, true])),
    sietchs: 0,
    reclamadas: 0,
    log: ['Partida preparada. ¡Que fluya la especia!'],
  };
}

// Rellena lo que Firebase no guarda (vacíos, false a veces, listas)
export function norm(s0) {
  if (!s0) return s0;
  const s = JSON.parse(JSON.stringify(s0));
  s.comp = { A: !!s.comp?.A, H: !!s.comp?.H };
  s.pres = { k: 0, s: 0, j: 0, ...(s.pres || {}) };
  s.imp = { choam: 0, guild: 0, land: 0, ...(s.imp || {}) };
  s.vetos = { choam: false, guild: false, land: false, ...(s.vetos || {}) };
  s.bg = { A: 0, H: 0, ...(s.bg || {}) };
  s.bgUsado = { A: false, H: false, ...(s.bgUsado || {}) };
  s.conos = { A: 0, H: 0, ...(s.conos || {}) };
  const ini = lideresIniciales();
  s.lideres = Object.fromEntries(ORDEN_LIDERES.map((id) => [id, { ...ini[id], ...(s.lideres?.[id] || {}) }]));
  s.asent = Object.fromEntries(ORDEN_ASENTAMIENTOS.map((id) => [id, s.asent?.[id] !== false]));
  s.dados = { A: { ...(s.dados?.A || {}) }, H: { ...(s.dados?.H || {}) } };
  s.tirada = { ...(s.tirada || {}) };
  s.hechos = { ...(s.hechos || {}) };
  s.hitos = { ...(s.hitos || {}) };
  s.conocen = { ...(s.conocen || {}) };
  s.log = lista(s.log);
  s.hist = lista(s.hist);
  for (const k of ['sup', 'ronda', 'reserva', 'bgRes', 'sietchs', 'reclamadas']) s[k] = s[k] || 0;
  return s;
}

// Envoltorio de toda acción: normaliza, guarda la foto para deshacer y apunta en el registro
function cambio(s0, texto, fn, { historial = true, enFin = false } = {}) {
  const s = norm(s0);
  if (!s || !(s.phase === 'juego' || (enFin && s.phase === 'gameEnd'))) return undefined;
  const foto = historial ? JSON.stringify({ ...s, hist: [] }) : null;
  const r = fn(s);
  if (r === false) return undefined;
  const t = typeof texto === 'function' ? texto(s) : texto;
  if (t) s.log = [...s.log, t].slice(-MAX_LOG);
  if (foto) s.hist = [...s.hist, foto].slice(-MAX_HIST);
  return s;
}

export function deshacer(s0) {
  const s = norm(s0);
  if (!s?.hist.length) return undefined;
  const prev = norm(JSON.parse(s.hist[s.hist.length - 1]));
  prev.hist = s.hist.slice(0, -1);
  prev.log = [...prev.log, '↶ Deshecho lo último'].slice(-MAX_LOG);
  return prev;
}

// ---------- pasos de la ronda ----------

export const filaActiva = (s) => Math.max(...ORDEN_IMPERIO.map((m) => s.imp?.[m] ?? 0));
export const especiaRonda = (s) => FILAS_ESPECIA[filaActiva(s)];
export const dadosHarkonnen = (s) => DADOS_HARKONNEN - especiaRonda(s).dados;
export const dadosDe = (s, f) => (f === 'A' ? DADOS_ATREIDES : dadosHarkonnen(s));

export function empezarRonda(s0) {
  return cambio(s0, (s) => `— Ronda ${s.ronda} —`, (s) => {
    if (s.paso !== 'prep' && s.paso !== 'final') return false;
    if (s.paso === 'final') finDeRonda(s);
    s.ronda += 1;
    s.paso = 'inicio';
    s.reclamadas = 0;
    s.hechos = {};
    s.tirada = {};
    s.dados = { A: {}, H: {} };
    s.bgUsado = { A: false, H: false };
    s.turno = 'A';
    delete s.arrakeen;
  });
}

// Final de la ronda: se refrescan todas las cartas de Líder gastadas
function finDeRonda(s) {
  for (const id of ORDEN_LIDERES) s.lideres[id].g = false;
}

export function siguientePaso(s0) {
  return cambio(s0, (s) => NOMBRE_PASO[s.paso], (s) => {
    const i = PASOS.indexOf(s.paso);
    if (i < 0 || s.paso === 'final' || s.paso === 'acciones' || s.paso === 'cosecha') return false;
    if (s.paso === 'dados' && !(dadosPuestos(s, 'A') && dadosPuestos(s, 'H'))) return false;
    s.paso = PASOS[i + 1];
    if (s.paso === 'acciones') s.turno = 'A';
  });
}

// Corrección: ir a cualquier paso de la ronda (sin efectos)
export function irAPaso(s0, paso) {
  return cambio(s0, `Corrección: vamos a «${NOMBRE_PASO[paso]}»`, (s) => {
    if (!PASOS.includes(paso) || s.paso === 'prep') return false;
    s.paso = paso;
  });
}

export function marcar(s0, clave) {
  return cambio(s0, null, (s) => { s.hechos[clave] = !s.hechos[clave]; }, { historial: false });
}

// ---------- dados de acción ----------

export const dadosPuestos = (s, f) => Object.keys(s.dados?.[f] || {}).length > 0;
export const listaDados = (s, f) => Object.entries(s.dados?.[f] || {}).map(([k, d]) => ({ k, ...d })).sort((a, b) => (!!a.bg - !!b.bg) || a.k.localeCompare(b.k, 'es', { numeric: true }));
export const sinUsar = (s, f) => listaDados(s, f).filter((d) => !d.u).length;
export const puedePoderDesierto = (s) => s.paso === 'acciones' && s.turno === 'A' && sinUsar(s, 'A') < sinUsar(s, 'H');

// Reparte la tirada entre los tableros (procedimiento de 3-4 jugadores, o tablero de 2 si la facción
// la lleva un solo jugador). Devuelve los dados [{ c, p, cambio? }] (cambio = cara original si se cambió).
export function repartir(f, conteo, compartida) {
  const subs = FACCIONES[f].subs;
  const dados = [];
  const tirados = ORDEN_CARAS.flatMap((c) => Array(conteo?.[c] || 0).fill(c));
  if (!compartida) {
    const huecos = HUECOS_SOLO[f];
    const n = Object.fromEntries(ORDEN_CARAS.map((c) => [c, 0]));
    const sobran = [];
    for (const c of tirados) { if (n[c] < huecos) { n[c]++; dados.push({ c, p: subs[0] }); } else sobran.push(c); }
    for (const o of sobran) {
      // se cambia por el resultado con más huecos libres (uno a uno)
      const c = ORDEN_CARAS.filter((x) => n[x] < huecos).sort((a, b) => n[a] - n[b])[0];
      if (!c) break;
      n[c]++; dados.push({ c, p: subs[0], cambio: o });
    }
    return dados;
  }
  const huecos = HUECOS_SUB[f];
  const n = Object.fromEntries(subs.map((x) => [x, {}]));
  const total = Object.fromEntries(subs.map((x) => [x, 0]));
  const tiene = (sub, c) => TABLERO_SUB[sub].includes(c);
  const libre = (sub, c) => tiene(sub, c) && (n[sub][c] || 0) < huecos;
  // empates a favor de la Casa (primer elemento de subs)
  const menos = (cands) => (cands.length === 1 ? cands[0] : total[cands[1]] < total[cands[0]] ? cands[1] : cands[0]);
  const poner = (sub, c, cambioDe) => {
    n[sub][c] = (n[sub][c] || 0) + 1; total[sub]++;
    dados.push(cambioDe ? { c, p: sub, cambio: cambioDe } : { c, p: sub });
  };
  const aparte = [];
  // 1. resultados que solo están en un tablero
  for (const c of tirados) {
    const en = subs.filter((x) => tiene(x, c));
    if (en.length !== 1) continue;
    if (libre(en[0], c)) poner(en[0], c); else aparte.push(c);
  }
  // 2. resultados de los dos tableros: lo más igualado posible
  for (const c of tirados) {
    if (subs.filter((x) => tiene(x, c)).length !== 2) continue;
    const opts = subs.filter((x) => libre(x, c));
    if (!opts.length) { aparte.push(c); continue; }
    poner(menos(opts), c);
  }
  // 3-4. los apartados, a quien tenga menos dados, cambiados al resultado con menos dados de su tablero
  for (const o of aparte) {
    const cands = subs.filter((x) => TABLERO_SUB[x].some((c) => libre(x, c)));
    if (!cands.length) break;
    const sub = menos(cands);
    const c = TABLERO_SUB[sub].filter((x) => libre(sub, x)).sort((a, b) => (n[sub][a] || 0) - (n[sub][b] || 0))[0];
    poner(sub, c, o);
  }
  return dados;
}

export function ponerTirada(s0, f, conteo) {
  return cambio(s0, (s) => {
    const cambios = listaDados(s, f).filter((d) => d.cambio).map((d) => `${CARAS[d.cambio].nombre}→${CARAS[d.c].nombre}`);
    return `Tirada ${FACCIONES[f].nombre}: ${ORDEN_CARAS.filter((c) => conteo[c]).map((c) => `${conteo[c]} ${CARAS[c].nombre}`).join(', ')}${cambios.length ? ` (cambiados: ${cambios.join(', ')})` : ''}`;
  }, (s) => {
    if (s.paso !== 'dados' || !FACCIONES[f]) return false;
    const limpio = Object.fromEntries(ORDEN_CARAS.map((c) => [c, Math.max(0, Math.floor(conteo?.[c] || 0))]));
    const n = ORDEN_CARAS.reduce((a, c) => a + limpio[c], 0);
    if (n !== dadosDe(s, f)) return false;
    s.tirada[f] = limpio;
    s.dados[f] = Object.fromEntries(repartir(f, limpio, s.comp[f]).map((d, i) => [`d${i}`, { ...d, u: false }]));
  });
}

export function borrarTirada(s0, f) {
  return cambio(s0, `Se repite la entrada de la tirada ${FACCIONES[f]?.nombre}`, (s) => {
    if (s.paso !== 'dados') return false;
    delete s.tirada[f];
    s.dados[f] = {};
    if (s.bgUsado[f]) { s.bgUsado[f] = false; s.bg[f] += 1; }
  });
}

// Caras que puede tener un dado en el tablero de esa subfacción
export const carasDe = (s, sub) => (s.comp[SUBS[sub].fac] ? TABLERO_SUB[sub] : ORDEN_CARAS);

// Token Bene Gesserit como dado temporal: en el resultado del tablero con menos dados (se elige si hay empate)
export function carasBG(s, sub) {
  const f = SUBS[sub].fac;
  const enTablero = listaDados(s, f).filter((d) => (s.comp[f] ? d.p === sub : true));
  const n = (c) => enTablero.filter((d) => d.c === c).length;
  const caras = carasDe(s, sub);
  const min = Math.min(...caras.map(n));
  return caras.filter((c) => n(c) === min);
}

export function usarBG(s0, sub, cara) {
  const f = SUBS[sub]?.fac;
  return cambio(s0, `${SUBS[sub]?.nombre} usa un token Bene Gesserit como dado (${CARAS[cara]?.nombre})`, (s) => {
    if (!f || !['dados', 'acciones'].includes(s.paso) || !dadosPuestos(s, f) || s.bg[f] < 1 || s.bgUsado[f]) return false;
    if (s.paso === 'acciones' && s.turno !== f) return false;
    if (!carasBG(s, sub).includes(cara)) return false;
    s.bg[f] -= 1;
    s.bgUsado[f] = true;
    s.dados[f][`bg${s.ronda}`] = { c: cara, p: sub, u: false, bg: true };
  });
}

export function corregirDado(s0, f, k, { c, p }) {
  return cambio(s0, `Corrección de un dado ${FACCIONES[f]?.nombre}: ${CARAS[c]?.nombre} (${SUBS[p]?.corto})`, (s) => {
    const d = s.dados[f]?.[k];
    if (!d || d.u || !CARAS[c] || SUBS[p]?.fac !== f) return false;
    d.c = c; d.p = p; delete d.cambio;
  });
}

// Gastar un dado: acción, carta de Planificación o carta de Presciencia. Avanza el Tanque de su facción.
export function gastar(s0, f, k, { motivo = 'accion', lider = null } = {}) {
  return cambio(s0, (s) => {
    const d = s.dados[f][k];
    const que = motivo === 'carta' ? 'juega una carta de Planificación'
      : motivo === 'presciencia' ? 'gasta un dado para una carta de Presciencia'
        : lider ? `acción especial de ${LIDERES[lider].nombre} (${CARAS[d.c].nombre})` : `acción de ${CARAS[d.c].nombre}`;
    return `${SUBS[d.p].corto}: ${que}${d.bg ? ' [token BG]' : ''}`;
  }, (s) => {
    const d = s.dados[f]?.[k];
    if (s.paso !== 'acciones' || s.turno !== f || !d || d.u) return false;
    if (lider) {
      const L = s.lideres[lider];
      if (LIDERES[lider]?.sub && SUBS[LIDERES[lider].sub].fac !== f) return false;
      if (L.e !== 'activo' || L.g) return false;
      L.g = true;
    }
    d.u = true;
    if (motivo !== 'accion') d.m = motivo;
    avanzarTanque(s, f);
    pasarTurno(s);
  });
}

function pasarTurno(s) {
  if (sinUsar(s, 'H') === 0) {
    const perdidos = sinUsar(s, 'A');
    s.paso = 'peligros';
    s.log.push(`Fin de las acciones${perdidos ? ` (los Atreides pierden ${perdidos} dado${perdidos > 1 ? 's' : ''})` : ''}`);
    return;
  }
  s.turno = otra(s.turno);
}

export function poderDesierto(s0) {
  return cambio(s0, 'Atreides: Poder del desierto', (s) => {
    if (!puedePoderDesierto(s)) return false;
    pasarTurno(s);
  });
}

// Sin dados (y sin querer el Poder del desierto): los Atreides pasan
export function pasar(s0) {
  return cambio(s0, 'Atreides: pasan', (s) => {
    if (s.paso !== 'acciones' || s.turno !== 'A' || sinUsar(s, 'A') > 0) return false;
    pasarTurno(s);
  });
}

// Corrección: terminar las acciones ya
export function terminarAcciones(s0) {
  return cambio(s0, 'Corrección: fin de las acciones', (s) => {
    if (s.paso !== 'acciones') return false;
    s.paso = 'peligros';
  });
}

// ---------- Tanque de regeneración ----------

const grupoTanque = (s, id) => (s.comp[SUBS[LIDERES[id].sub].fac] ? LIDERES[id].sub : SUBS[LIDERES[id].sub].fac);
export const tamTanque = (s, id) => {
  const f = SUBS[LIDERES[id].sub].fac;
  return s.comp[f] ? 4 : f === 'A' ? 3 : 5;
};

function avanzarTanque(s, f) {
  for (const id of ORDEN_LIDERES) {
    const L = s.lideres[id];
    if (L.e !== 'tanque' || SUBS[LIDERES[id].sub].fac !== f) continue;
    L.t -= 1;
    if (L.t <= 0) { L.e = 'activo'; L.t = 0; s.log.push(`${LIDERES[id].nombre} sale del Tanque (disponible desde el siguiente turno)`); }
  }
}

export function alTanque(s0, id) {
  return cambio(s0, `${LIDERES[id]?.nombre} va al Tanque de regeneración`, (s) => {
    if (!LIDERES[id] || LIDERES[id].sinTanque || s.lideres[id].e !== 'activo') return false;
    const grupo = grupoTanque(s, id);
    const otros = ORDEN_LIDERES.filter((x) => x !== id && s.lideres[x].e === 'tanque' && grupoTanque(s, x) === grupo);
    let p = tamTanque(s, id);
    s.lideres[id].e = 'tanque';
    s.lideres[id].t = p;
    // si el primer hueco está ocupado, empuja al que está ahí (y ese al siguiente…)
    let mueve = id;
    for (;;) {
      const b = otros.find((x) => x !== mueve && s.lideres[x].t === p);
      if (!b) break;
      p -= 1;
      if (p <= 0) { s.lideres[b].e = 'activo'; s.lideres[b].t = 0; break; }
      s.lideres[b].t = p;
      mueve = b;
    }
  });
}

// ---------- Líderes ----------

function entra(s, id) {
  const L = s.lideres[id];
  const def = LIDERES[id];
  if (!L || L.e !== 'reserva') return;
  if (def.sustituye) {
    const v = s.lideres[def.sustituye];
    const heredado = v.e === 'tanque' || v.e === 'activo' ? v.e : 'activo';
    L.e = heredado; L.t = v.t; L.g = v.g;
    v.e = 'fuera'; v.t = 0; v.g = false;
    s.log.push(`Entra ${def.nombre} (sustituye a ${LIDERES[def.sustituye].nombre})`);
  } else {
    L.e = 'activo';
    s.log.push(`Entra en juego ${def.nombre}`);
  }
}

export function liderEntra(s0, id) {
  return cambio(s0, null, (s) => {
    if (s.lideres[id]?.e !== 'reserva') return false;
    entra(s, id);
  });
}

export function liderGastada(s0, id, gastada) {
  return cambio(s0, `${LIDERES[id]?.nombre}: carta ${gastada ? 'gastada' : 'boca arriba'}`, (s) => {
    const L = s.lideres[id];
    if (!L || L.e === 'reserva' || L.e === 'fuera' || L.g === !!gastada) return false;
    L.g = !!gastada;
  });
}

export function liderFuera(s0, id) {
  return cambio(s0, `${LIDERES[id]?.nombre} sale de la partida`, (s) => {
    const L = s.lideres[id];
    if (!L || L.e === 'fuera') return false;
    L.e = 'fuera'; L.t = 0; L.g = false;
  });
}

// Descartar 2 o 3 «Planes de Hawat»: Thufir sale de la partida y entra Gaius Helen Mohiam (+1 token BG)
export function retirarThufir(s0) {
  return cambio(s0, 'Thufir Hawat sale de la partida (Planes de Hawat)', (s) => {
    const L = s.lideres.thufir;
    if (L.e === 'fuera' || L.e === 'reserva') return false;
    L.e = 'fuera'; L.t = 0; L.g = false;
    entra(s, 'mohiam');
    darBG(s, 'H');
  });
}

function darBG(s, f) {
  if (s.bgRes < 1) { s.log.push('No quedan tokens Bene Gesserit en la reserva'); return; }
  s.bgRes -= 1; s.bg[f] += 1;
  s.log.push(`+1 token Bene Gesserit para los ${FACCIONES[f].nombre}`);
}

export function ajustarBG(s0, f, delta) {
  return cambio(s0, `Tokens Bene Gesserit ${FACCIONES[f]?.nombre}: ${delta > 0 ? '+1' : '−1'}`, (s) => {
    if (!FACCIONES[f]) return false;
    if (delta > 0) { if (s.bgRes < 1) return false; s.bgRes -= 1; s.bg[f] += 1; } else {
      if (s.bg[f] < 1) return false;
      s.bg[f] -= 1; s.bgRes += 1;
    }
  });
}

// ---------- marcadores ----------

function ponerSup(s, nuevo) {
  const viejo = s.sup;
  s.sup = clamp(nuevo, 0, MAX_SUPREMACIA);
  for (const h of [1, 4, 6, 7]) {
    if (!(viejo < h && s.sup >= h) || s.hitos[`s${h}`]) continue;
    s.hitos[`s${h}`] = true;
    s.log.push(`Supremacía ${h}: ${HITOS_SUPREMACIA[h]}`);
    if (h === 1) entra(s, 'thufir');
    if (h === 4 || h === 7) darBG(s, 'A');
    if (h === 6) entra(s, 'feyd');
  }
  if (s.sup >= MAX_SUPREMACIA) {
    s.phase = 'gameEnd';
    s.fin = { f: 'H', motivo: `Supremacía ${MAX_SUPREMACIA}` };
  }
}

function ponerPres(s, m, nuevo) {
  s.pres[m] = clamp(nuevo, 0, MAX_PRESCIENCIA);
  const hito = (clave, cond, id) => {
    if (!cond || s.hitos[clave]) return;
    s.hitos[clave] = true;
    entra(s, id);
  };
  hito('p-chani', s.pres.j >= 3, 'chani');
  hito('p-muaddib', s.pres.k >= 3, 'muaddib');
  hito('p-rmjessica', s.pres.s >= 3, 'rmjessica');
  hito('p-alia', ORDEN_PRESCIENCIA.some((x) => s.pres[x] >= 6), 'alia');
  if (!s.hitos['p-atom'] && ORDEN_PRESCIENCIA.some((x) => s.pres[x] >= 8)) {
    s.hitos['p-atom'] = true;
    s.log.push('Presciencia 8: los Atreides ya pueden detonar las Atómicas (acción libre)');
  }
}

export const puedeAtomicas = (s) => !s.atomicas && ORDEN_PRESCIENCIA.some((x) => (s.pres?.[x] || 0) >= 8);

// Corrección manual de la Supremacía (también dispara sus hitos al subir)
export function sumarSup(s0, delta, motivo) {
  return cambio(s0, (s) => `Supremacía ${delta > 0 ? '+' : ''}${delta}${motivo ? ` (${motivo})` : ''} → ${s.sup}`, (s) => {
    if (!delta) return false;
    ponerSup(s, s.sup + delta);
  });
}

export function sumarPres(s0, avances, motivo) {
  return cambio(s0, (s) => `${motivo || 'Presciencia'}: ${ORDEN_PRESCIENCIA.filter((m) => avances?.[m]).map((m) => `${PRESCIENCIA[m].corto} ${avances[m] > 0 ? '+' : ''}${avances[m]}`).join(', ')} → ${ORDEN_PRESCIENCIA.map((m) => s.pres[m]).join('/')}`, (s) => {
    if (!ORDEN_PRESCIENCIA.some((m) => avances?.[m])) return false;
    for (const m of ORDEN_PRESCIENCIA) if (avances[m]) ponerPres(s, m, s.pres[m] + avances[m]);
  });
}

// Reclamar una carta de Presciencia (máx. 2 por ronda)
export function reclamar(s0, avances) {
  const s1 = norm(s0);
  if (!s1 || s1.reclamadas >= MAX_PRESCIENCIA_RONDA) return undefined;
  const s = sumarPres(s1, avances, 'Carta de Presciencia');
  if (s) s.reclamadas += 1;
  return s;
}

export function estacion(s0, m) {
  return sumarPres(s0, { [m]: 1 }, 'Estación de pruebas ecológicas');
}

// Los Atreides destruyen un Asentamiento Harkonnen: todos los marcadores avanzan su rango
export function asentamientoDestruido(s0, id) {
  const a = ASENTAMIENTOS[id];
  return cambio(s0, (s) => `¡${a.nombre} destruido! Presciencia +${a.rango} → ${ORDEN_PRESCIENCIA.map((m) => s.pres[m]).join('/')}`, (s) => {
    if (!a || !s.asent[id]) return false;
    s.asent[id] = false;
    for (const m of ORDEN_PRESCIENCIA) ponerPres(s, m, s.pres[m] + a.rango);
    if (id === 'arrakeen') s.arrakeen = true;
  });
}

// Los Harkonnen destruyen un Sietch: Supremacía + su rango
export function sietchDestruido(s0, rango) {
  return cambio(s0, (s) => `Sietch de rango ${rango} destruido → Supremacía ${s.sup}`, (s) => {
    if (![1, 2, 3].includes(rango)) return false;
    s.sietchs += 1;
    ponerSup(s, s.sup + rango);
  });
}

export function detonarAtomicas(s0, id) {
  return cambio(s0, `☢ Atómicas detonadas: ${ATOMICAS[id]?.nombre}`, (s) => {
    if (!ATOMICAS[id] || !puedeAtomicas(s)) return false;
    s.atomicas = id;
  });
}

// ---------- Cosecha de especia ----------

export const COSTE = { b: 0, m: 2, s: 3 };

// Lo que pasaría con una decisión de cosecha (para la calculadora y para aplicarla)
export function calcularCosecha(s0, { desierto = 0, profundo = 0, dec = {}, acopio = false, guardar = false } = {}) {
  const s = norm(s0);
  const total = Math.max(0, desierto) + 2 * Math.max(0, profundo) + (s.reserva ? 1 : 0);
  const coste = ORDEN_IMPERIO.reduce((a, m) => a + (COSTE[dec[m] || 'b'] ?? 0), 0) + (acopio ? 3 : 0);
  const sobra = total - coste;
  const errores = [];
  if (sobra < 0) errores.push(`Faltan ${-sobra} de especia`);
  if (acopio && s.sup > 5) errores.push('Acopio solo con Supremacía 5 o menos');
  for (const m of ORDEN_IMPERIO) if (dec[m] === 's' && s.imp[m] === 0) errores.push(`${IMPERIO[m].nombre} ya está arriba del todo`);
  if (guardar && sobra < 1) errores.push('No sobra especia para la Reserva');
  const filas = Object.fromEntries(ORDEN_IMPERIO.map((m) => {
    const d = dec[m] || 'b';
    return [m, clamp(s.imp[m] + (d === 'b' ? 1 : d === 's' ? -1 : 0), 0, FILA_FONDO)];
  }));
  const vetos = Object.fromEntries(ORDEN_IMPERIO.map((m) => [m, (dec[m] || 'b') === 'b' || filas[m] === FILA_FONDO]));
  return { total, coste, sobra, errores, filas, vetos, perdida: Math.max(0, sobra - (guardar ? 1 : 0)) };
}

export function cosechar(s0, datos) {
  return cambio(s0, (s) => {
    const c = datos.__res;
    const partes = ORDEN_IMPERIO.map((m) => `${IMPERIO[m].nombre} ${{ b: '↓', m: '=', s: '↑' }[datos.dec?.[m] || 'b']}`);
    const vet = ORDEN_IMPERIO.filter((m) => s.vetos[m]).map((m) => IMPERIO[m].nombre);
    return `Cosecha: ${c.total} de especia · ${partes.join(' · ')}${datos.acopio ? ' · Acopio +1 Supremacía' : ''}${s.reserva ? ' · 1 a la Reserva' : ''}${vet.length ? ` · Vetos: ${vet.join(', ')}` : ''}`;
  }, (s) => {
    if (s.paso !== 'cosecha') return false;
    const c = calcularCosecha(s, datos);
    if (c.errores.length) return false;
    datos.__res = c;
    s.imp = c.filas;
    s.vetos = c.vetos;
    s.reserva = datos.guardar ? 1 : 0;
    if (datos.acopio) ponerSup(s, s.sup + 1);
    if (s.phase === 'juego') s.paso = 'final';
  });
}

// Correcciones de La especia debe manar
export function moverImperio(s0, m, delta) {
  return cambio(s0, (s) => `Corrección: ${IMPERIO[m].nombre} en el escalón ${s.imp[m]}`, (s) => {
    if (!IMPERIO[m]) return false;
    const v = clamp(s.imp[m] + delta, 0, FILA_FONDO);
    if (v === s.imp[m]) return false;
    s.imp[m] = v;
  });
}

export function alternarVeto(s0, m) {
  return cambio(s0, (s) => `Corrección: veto ${IMPERIO[m].nombre} ${s.vetos[m] ? 'activo' : 'quitado'}`, (s) => {
    if (!IMPERIO[m]) return false;
    s.vetos[m] = !s.vetos[m];
  });
}

export function alternarReserva(s0) {
  return cambio(s0, (s) => `Corrección: Reserva de especia ${s.reserva}`, (s) => { s.reserva = s.reserva ? 0 : 1; });
}

// ---------- Conos de silencio ----------

export function usarCono(s0, f, ahora) {
  return cambio(s0, `🤫 Cono de silencio ${FACCIONES[f]?.nombre} (3 min)`, (s) => {
    if (!FACCIONES[f] || s.conos[f] < 1 || (s.cono && s.cono.hasta > ahora)) return false;
    s.conos[f] -= 1;
    s.cono = { f, hasta: ahora + CONO_MS };
  });
}

export function acabarCono(s0) {
  return cambio(s0, null, (s) => { if (!s.cono) return false; delete s.cono; }, { historial: false });
}

// ---------- final de la partida ----------

export const cumpleObjetivo = (obj, pres) => !!obj && ORDEN_PRESCIENCIA.every((m) => (pres?.[m] || 0) >= (obj[m] || 0));

export function declararVictoria(s0, f, motivo) {
  return cambio(s0, `🏆 Victoria ${FACCIONES[f]?.nombre}: ${motivo}`, (s) => {
    if (!FACCIONES[f]) return false;
    s.phase = 'gameEnd';
    s.fin = { f, motivo };
  });
}

// El móvil que apunta (o reparte) el Objetivo pasa a ser `dealer`: solo así puede escribirlo en el
// secreto de los demás móviles Atreides. `conocen` dice qué móviles lo tienen (no el objetivo).
export function marcarObjetivo(s0, uid, nuevo) {
  return cambio(s0, nuevo ? 'Los Atreides han apuntado su Objetivo secreto' : null, (s) => {
    s.objetivo = true;
    s.dealer = uid;
    if (nuevo) s.conocen = {};
  }, { historial: false });
}

export function anotarConocen(s0, uids, si = true) {
  return cambio(s0, null, (s) => {
    for (const u of uids) { if (si) s.conocen[u] = true; else delete s.conocen[u]; }
  }, { historial: false });
}

export function revelarObjetivo(s0, obj) {
  const s = norm(s0);
  if (!s || s.phase !== 'gameEnd' || s.objRevelado || !obj) return undefined;
  s.objRevelado = { k: obj.k || 0, s: obj.s || 0, j: obj.j || 0 };
  return s;
}

export const objetivoValido = (o) => !!o && ORDEN_PRESCIENCIA.every((m) => Number.isInteger(o[m]) && o[m] >= 0 && o[m] <= MAX_PRESCIENCIA);

// ---------- tutorial ----------

// Ir a un paso del tutorial (lo hace el admin; todos los móviles y la tele lo siguen)
export function irTutorial(s0, n, total) {
  if (!s0 || s0.phase !== 'tutorial') return undefined;
  const tut = clamp(Math.floor(n), 0, Math.max(0, total - 1));
  if (tut === (s0.tut || 0)) return undefined;
  return { ...s0, tut };
}
