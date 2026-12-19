// Reglas de Perudo como funciones puras sobre el estado de la sala.
// Cada función devuelve el estado nuevo, o undefined si la acción no vale en ese momento
// (así sirven directamente como función de una transacción).
//
// Información oculta: los dados NO están en el estado, solo cuántos tiene cada uno. Al empezar la ronda, un móvil
// (`dealer`) tira por todos y escribe en la zona privada de cada jugador
// secrets/{sala}/{uid} = { key, dados: '3,1,5', parte: '04162…' }. La `parte` es para destapar (ver partir/juntar).
//
// Fases: tirar → apostar → destapar → resultado → tirar (siguiente ronda) → … → gameEnd

export const DEFAULT_SETTINGS = { calza: false, ocultar: false };
export const MIN_JUGADORES = 2;
export const MAX_JUGADORES = 6;
export const DADOS = 5;
export const PACO = 1;
// Orden en el que se enseñan los valores para elegir: los Pacos van aparte, al final
export const VALORES = [2, 3, 4, 5, 6, PACO];

const NOMBRES = { 1: ['Paco', 'Pacos'], 2: ['dos', 'doses'], 3: ['tres', 'treses'], 4: ['cuatro', 'cuatros'], 5: ['cinco', 'cincos'], 6: ['seis', 'seises'] };
export const nombreValor = (v, n = 1) => NOMBRES[v]?.[n === 1 ? 0 : 1] || '?';
// «5 cuatros», «un Paco»
export const texto = (n, v) => `${n === 1 ? 'un' : n} ${nombreValor(v, n)}`;

const lista = (txt) => (txt ? String(txt).split(',').filter(Boolean) : []);
export const numeros = (txt) => lista(txt).map(Number);
export const orderOf = (s) => lista(s?.order);
export const winnersOf = (s) => lista(s?.winners);
export const nameOf = (s, players, uid) => players?.[uid]?.name || s?.names?.[uid] || '¿?';
export const roundKey = (s) => `${s.gameId}-${s.round}-${s.retry ?? 0}`;

export const dadosDe = (s, uid) => s?.dados?.[uid] || 0;
export const vivos = (s) => orderOf(s).filter((u) => dadosDe(s, u) > 0);
export const totalDados = (s) => orderOf(s).reduce((t, u) => t + dadosDe(s, u), 0);
// Apuestas de la ronda, en orden: «uid:cantidad:valor,…»
export const apuestasDe = (s) => lista(s?.apuestas).map((x) => { const [uid, n, v] = x.split(':'); return { uid, n: Number(n), v: Number(v) }; });
export const ultima = (s) => apuestasDe(s).at(-1) || null;
export const apuestaDe = (s, uid) => apuestasDe(s).filter((a) => a.uid === uid).at(-1) || null;

// El siguiente con dados, en el orden de la mesa (hacia la izquierda)
export function siguienteVivo(s, uid) {
  const o = orderOf(s);
  const i = o.indexOf(uid);
  for (let k = 1; k <= o.length; k++) { const u = o[(i + k) % o.length]; if (dadosDe(s, u) > 0) return u; }
  return null;
}

export function seated(players) {
  return Object.entries(players || {})
    .filter(([, p]) => p?.team)
    .map(([uid, p]) => ({ uid, ...p }))
    .sort((a, b) => (a.joinedAt ?? 0) - (b.joinedAt ?? 0) || a.uid.localeCompare(b.uid));
}

// Número al azar de 0 a n − 1, sin sesgo
export function azarSeguro(n) {
  const x = new Uint32Array(1);
  const tope = 2 ** 32 - (2 ** 32 % n);
  do globalThis.crypto.getRandomValues(x); while (x[0] >= tope);
  return x[0] % n;
}

// ---------- rondas ----------

const RONDA_LIMPIA = { dealer: null, turn: null, apuestas: null, duda: null, partes: null, result: null, winners: null };

function nuevaRonda(s, { round, retry = 0, abre, palifico = null }) {
  // Con 2 jugadores no hay ronda Palífico
  const pal = palifico && vivos(s).length > 2 ? palifico : null;
  return {
    ...s,
    ...RONDA_LIMPIA,
    phase: 'tirar',
    round,
    retry,
    abre,
    palifico: pal,
    fue: pal ? { ...(s.fue || {}), [pal]: true } : (s.fue || null),
  };
}

export function startGame(players, settings = {}, azar = azarSeguro) {
  const list = seated(players).slice(0, MAX_JUGADORES);
  if (list.length < MIN_JUGADORES) return { phase: 'lobby' };
  const s = {
    gameId: Math.random().toString(36).slice(2, 8),
    order: list.map((p) => p.uid).join(','),
    names: Object.fromEntries(list.map((p) => [p.uid, p.name || ''])),
    asiento: Object.fromEntries(list.map((p, i) => [p.uid, i])), // color de sus dados (no cambia aunque se vaya alguien)
    cfg: { calza: !!settings.calza, ocultar: !!settings.ocultar },
    dados: Object.fromEntries(list.map((p) => [p.uid, DADOS])),
    fue: null, // quién ha sido ya Palífico (solo se es una vez)
    caidos: null, // eliminados, en orden
  };
  return nuevaRonda(s, { round: 1, abre: list[azar(list.length)].uid });
}

// Un móvil se pide tirar por todos…
export function claimDeal(s, uid) {
  if (!s || s.phase !== 'tirar' || s.dealer || !orderOf(s).includes(uid)) return undefined;
  return { ...s, dealer: uid };
}

// …calcula lo que ve cada uno…
export function repartir(s, azar = azarSeguro) {
  const o = orderOf(s);
  const tiradas = o.map((u) => Array.from({ length: dadosDe(s, u) }, () => 1 + azar(6)));
  const partes = partir(tiradas.flat(), o.length, azar);
  return Object.fromEntries(o.map((u, i) => [u, { dados: tiradas[i].join(','), parte: partes[i] }]));
}

// …y, cuando ya está escrito, empiezan las apuestas
export function startBid(s, uid) {
  if (!s || s.phase !== 'tirar' || s.dealer !== uid) return undefined;
  return { ...s, phase: 'apostar', turn: s.abre };
}

// ---------- destapar con dos móviles ----------
// Al destapar hay que enseñar los dados de todos, pero alguno tendrá el móvil bloqueado. Para no esperarle, quien tira
// da a cada jugador una «parte» de la mesa: por cada dado, un punto de una recta al azar (módulo 7) que en x = 0 vale
// lo que marca el dado. Con una sola parte no se sabe nada (cualquier valor encaja igual de bien); con dos
// cualesquiera sale la recta y, con ella, todos los dados. Así bastan dos móviles encendidos, sean los que sean.

const M = 7;
const INVERSO = [0, 1, 4, 5, 2, 3, 6];
const mod = (a) => ((a % M) + M) % M;

export function partir(valores, jugadores, azar = azarSeguro) {
  const pendientes = valores.map(() => azar(M));
  return Array.from({ length: jugadores }, (_, i) => valores.map((d, k) => mod(d + pendientes[k] * (i + 1))).join(''));
}

// Partes de los jugadores en las posiciones i y j de la mesa (empezando en 0)
export function juntar(i, parteI, j, parteJ) {
  const inv = INVERSO[mod(i - j)];
  return [...parteI].map((a, k) => { const p = mod((Number(a) - Number(parteJ[k])) * inv); return mod(Number(a) - p * (i + 1)); });
}

const parteValida = (s, parte) => typeof parte === 'string' && parte.length === totalDados(s) && /^[0-6]+$/.test(parte);

// ---------- apostar ----------

// En la ronda Palífico solo puede cambiar de valor quien ya fue Palífico en una ronda anterior
export const cambiaValor = (s, uid) => !s.palifico || (!!s.fue?.[uid] && uid !== s.palifico);

// Cantidad mínima que puede apostar `uid` de un valor, o null si ahora no puede apostar ese valor
export function minimo(s, uid, v) {
  const a = ultima(s);
  if (s.palifico) {
    // Los Pacos no son comodín: cuentan como un valor más, el más bajo
    if (!a) return 1;
    if (v === a.v) return a.n + 1;
    if (!cambiaValor(s, uid)) return null;
    return v > a.v ? a.n : a.n + 1;
  }
  if (!a) return v === PACO ? null : 1; // no se abre con Pacos
  if (a.v === PACO) return v === PACO ? a.n + 1 : a.n * 2 + 1; // salir de Pacos: el doble más uno
  if (v === PACO) return Math.ceil(a.n / 2); // pasar a Pacos: la mitad, hacia arriba
  return v > a.v ? a.n : a.n + 1;
}

// No tiene sentido apostar más dados de los que hay. Si los dados que quedan van ocultos, el tope son los del principio
// (para no dar la pista)
export const maximo = (s) => (s.cfg?.ocultar ? orderOf(s).length * DADOS : totalDados(s));

// Lo que puede apostar ahora mismo: [{ v, min }], con min = null en los valores que no puede
export function opciones(s, uid) {
  const max = maximo(s);
  return VALORES.map((v) => { const m = minimo(s, uid, v); return { v, min: m !== null && m <= max ? m : null }; });
}

export function apostar(s, uid, n, v) {
  if (!s || s.phase !== 'apostar' || s.turn !== uid || !Number.isInteger(n) || !VALORES.includes(v)) return undefined;
  const min = minimo(s, uid, v);
  if (min === null || n < min || n > maximo(s)) return undefined;
  return { ...s, apuestas: [...lista(s.apuestas), `${uid}:${n}:${v}`].join(','), turn: siguienteVivo(s, uid) };
}

// ---------- ¡Dudo! y ¡Calza! ----------

export const puedeDudar = (s, uid) => s?.phase === 'apostar' && s.turn === uid && !!ultima(s);

// Calza: cualquiera menos quien ha hecho la apuesta. No en ronda Palífico ni con 2 jugadores
export function puedeCalzar(s, uid) {
  const a = s?.phase === 'apostar' ? ultima(s) : null;
  return !!a && !!s.cfg?.calza && !s.palifico && a.uid !== uid && dadosDe(s, uid) > 0 && vivos(s).length > 2;
}

// Quien duda (o dice calza) pone ya su parte; la siguiente que llegue destapa la mesa.
// `cuantas` = apuestas que había al pulsar: si mientras tanto ha subido otro, no vale.
function levantar(s, uid, tipo, parte, cuantas) {
  if (!parteValida(s, parte) || apuestasDe(s).length !== cuantas) return undefined;
  return { ...s, phase: 'destapar', turn: null, duda: { tipo, uid }, partes: { [uid]: parte } };
}
export const dudar = (s, uid, parte, cuantas) => (puedeDudar(s, uid) ? levantar(s, uid, 'dudo', parte, cuantas) : undefined);
export const calzar = (s, uid, parte, cuantas) => (puedeCalzar(s, uid) ? levantar(s, uid, 'calza', parte, cuantas) : undefined);

// Cualquier móvil de la mesa aporta su parte; con la segunda se destapan todos los dados y se resuelve
export function destapar(s, uid, parte) {
  if (!s || s.phase !== 'destapar' || s.partes?.[uid] || !orderOf(s).includes(uid) || !parteValida(s, parte)) return undefined;
  const o = orderOf(s);
  const [otro] = Object.keys(s.partes || {});
  if (!otro) return { ...s, partes: { [uid]: parte } };
  const todos = juntar(o.indexOf(otro), s.partes[otro], o.indexOf(uid), parte);
  // Un 0 no es una cara: las partes no casan (no debería pasar). Se vuelve a tirar
  if (todos.includes(0)) return repetirRonda(s);
  const mesa = {};
  for (const u of o) mesa[u] = todos.splice(0, dadosDe(s, u));
  return resolver(s, mesa);
}

// ¿Cuenta este dado para la apuesta? Los Pacos son comodín salvo en la ronda Palífico
export const cuenta = (s, v, dado) => dado === v || (dado === PACO && !s.palifico);

function resolver(s, mesa) {
  const bid = ultima(s);
  const { tipo, uid } = s.duda;
  const todos = Object.values(mesa).flat();
  const iguales = todos.filter((d) => d === bid.v).length;
  const hay = todos.filter((d) => cuenta(s, bid.v, d)).length;
  const exacta = hay === bid.n;
  const pierde = tipo === 'calza' ? (exacta ? null : uid) : (hay >= bid.n ? uid : bid.uid);
  const acierta = tipo === 'calza' && exacta;

  const dados = { ...s.dados };
  if (pierde) dados[pierde] -= 1;
  const gana = acierta && dados[uid] < DADOS; // nadie pasa de 5
  if (gana) dados[uid] += 1;
  const fuera = !!pierde && dados[pierde] === 0;

  const t = { ...s, dados, caidos: fuera ? [...lista(s.caidos), pierde].join(',') : (s.caidos || null) };
  const quedan = vivos(t);
  // Abre quien ha perdido el dado; si se ha quedado sin dados, el siguiente. Si nadie pierde (calza), el mismo que abrió
  const abre = !pierde ? s.abre : fuera ? siguienteVivo(t, pierde) : pierde;
  const palifico = !!pierde && dados[pierde] === 1 && !s.fue?.[pierde] && quedan.length > 2;
  const fin = quedan.length === 1;
  return {
    ...t,
    phase: fin ? 'gameEnd' : 'resultado',
    partes: null,
    winners: fin ? quedan[0] : null,
    result: {
      tipo, uid, bid, hay, iguales, pacos: hay - iguales, exacta, pierde, acierta, gana, fuera, abre, palifico,
      mesa: Object.fromEntries(Object.entries(mesa).map(([u, ds]) => [u, ds.join(',')])),
    },
  };
}

// Orden en el que se destapa: empieza el siguiente a quien apostó (quien duda) y el último es quien apostó
export function ordenDestape(s) {
  const o = orderOf(s).filter((u) => s.result?.mesa?.[u]);
  const i = o.indexOf(s.result?.bid?.uid);
  return [...o.slice(i + 1), ...o.slice(0, i + 1)];
}

export function siguienteRonda(s) {
  if (!s || s.phase !== 'resultado') return undefined;
  const { abre, palifico } = s.result;
  return nuevaRonda(s, { round: s.round + 1, abre, palifico: palifico ? abre : null });
}

// ---------- imprevistos ----------

export const EN_RONDA = ['tirar', 'apostar', 'destapar'];

// Se vuelve a tirar la ronda: mismos dados cada uno y abre el mismo
export function repetirRonda(s) {
  if (!s || !EN_RONDA.includes(s.phase)) return undefined;
  return nuevaRonda(s, { round: s.round, retry: (s.retry || 0) + 1, abre: s.abre, palifico: s.palifico });
}

// Si se va alguien que aún tenía dados, se los lleva y se vuelve a tirar sin él
export function afterPlayerLeft(s, players, uid) {
  if (!s || s.phase === 'gameEnd' || !orderOf(s).includes(uid) || !dadosDe(s, uid)) return null;
  const enResultado = s.phase === 'resultado';
  const sigue = siguienteVivo(s, uid);
  const dados = { ...s.dados };
  delete dados[uid];
  const t = { ...s, dados, order: orderOf(s).filter((u) => u !== uid).join(',') };
  if (orderOf(t).length < MIN_JUGADORES) return { phase: 'lobby' };
  if (vivos(t).length === 1) return { ...t, ...RONDA_LIMPIA, phase: 'gameEnd', winners: sigue };
  const abria = enResultado ? s.result.abre : s.abre;
  const pal = enResultado ? (s.result.palifico ? s.result.abre : null) : s.palifico;
  return nuevaRonda(t, {
    round: enResultado ? s.round + 1 : s.round,
    retry: enResultado ? 0 : (s.retry || 0) + 1,
    abre: abria === uid ? sigue : abria,
    palifico: pal === uid ? null : pal,
  });
}

// De primero a último: con dados (quien más tiene, delante) y luego los eliminados, del último al primero en caer
export function clasificacion(s) {
  const con = vivos(s).sort((a, b) => dadosDe(s, b) - dadosDe(s, a));
  const sin = lista(s?.caidos).filter((u) => orderOf(s).includes(u)).reverse();
  return [...con, ...sin].map((uid) => ({ uid, dados: dadosDe(s, uid) }));
}

// ---------- textos del resultado ----------

// «Hay 9 treses (4 + 5 Pacos): la apuesta era buena.»
export function textoHay(r) {
  const desglose = r.pacos ? ` (${r.iguales || 0} + ${r.pacos} ${nombreValor(PACO, r.pacos)})` : '';
  const hay = r.hay ? `Hay ${texto(r.hay, r.bid.v)}${desglose}` : `No hay ningún ${nombreValor(r.bid.v)}`;
  if (r.tipo === 'calza') return `${hay}: ${r.acierta ? 'justo lo que decía la apuesta' : 'la apuesta no era exacta'}.`;
  return `${hay}: la apuesta ${r.pierde === r.uid ? 'era buena' : 'no llegaba'}.`;
}

export function textoVeredicto(r, nom) {
  if (r.pierde) return `${nom(r.pierde)} ${r.fuera ? 'se queda sin dados' : 'pierde un dado'}`;
  return r.gana ? `¡Exacto! ${nom(r.uid)} recupera un dado` : `¡Exacto! ${nom(r.uid)} ya tenía ${DADOS} dados`;
}
