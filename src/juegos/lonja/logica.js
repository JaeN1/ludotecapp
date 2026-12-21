// Reglas de Lonja (juego propio de LudotecAPP) como funciones puras sobre el estado de la sala.
// Cada función devuelve el estado nuevo, o undefined si la acción no vale en ese momento
// (así sirven directamente como función de una transacción).
//
// Todo va en `state`: cada jugada es una sola transacción y no hay que esperar a que el otro móvil esté encendido ni con
// cobertura. A cambio, el mazo y las cajas del rival se podrían ver con herramientas de desarrollador.
//
// Fases: jugar → jornadaEnd → jugar (siguiente jornada) → … → gameEnd
//
// Las cajas son letras (ver ESPECIES) y los grupos de cajas, textos: «gga» = dos de gambas y una de atún.

export const DEFAULT_SETTINGS = { verRival: false };
export const JORNADAS = 2; // jornadas que hay que ganar (al mejor de 3)
export const CAMION = 8; // cajas que caben en el camión
export const HIELO_MAX = 6;
export const PICAR = 3; // hielo que se coge al picar
export const COSTE = [0, 1, 2, 2, 3]; // hielo que cuesta cada sitio de la cinta, de la salida a la entrada
export const CINTA = COSTE.length;
export const MANO_INICIAL = 3;
export const PIZARRAS_FIN = 2; // la jornada acaba al vaciarse tantas pizarras
export const PREMIO_HIELO = 4;
export const LOTES = { 3: 3, 4: 6, 5: 10 }; // extra por vender 3, 4 o 5+ cajas iguales de una vez

// De la más cara a la más barata. `cajas` en el mazo y `precios` de la pizarra (siempre hay alguna caja de sobra)
export const ESPECIES = {
  c: { nombre: 'Centollo', plural: 'centollos', cajas: 6, precios: [9, 8, 7, 7, 6] },
  a: { nombre: 'Atún', plural: 'atunes', cajas: 7, precios: [7, 7, 6, 5, 5, 4] },
  p: { nombre: 'Pulpo', plural: 'pulpos', cajas: 8, precios: [6, 5, 5, 4, 3, 3, 2] },
  g: { nombre: 'Gamba', plural: 'gambas', cajas: 9, precios: [5, 5, 4, 3, 3, 2, 2, 1] },
  m: { nombre: 'Mejillón', plural: 'mejillones', cajas: 10, precios: [4, 4, 3, 3, 2, 2, 1, 1, 1] },
};
export const LETRAS = Object.keys(ESPECIES);

// Encargos de los restaurantes del puerto: se sirven de una vez y pagan un precio fijo
export const ENCARGOS = [
  { nombre: 'Arroz a banda', pide: 'ggm', paga: 14 },
  { nombre: 'Salpicón', pide: 'pgm', paga: 15 },
  { nombre: 'Mariscada', pide: 'cgm', paga: 20 },
  { nombre: 'Tartar y pulpo', pide: 'app', paga: 21 },
  { nombre: 'Fideuá', pide: 'pgg', paga: 16 },
  { nombre: 'Marmitako', pide: 'aam', paga: 21 },
  { nombre: 'Vapor de mejillones', pide: 'mmm', paga: 13 },
  { nombre: 'Croquetas del día', pide: 'pmm', paga: 14 },
  { nombre: 'Boda en el puerto', pide: 'cagm', paga: 29 },
  { nombre: 'Cazuela marinera', pide: 'apgm', paga: 25 },
  { nombre: 'Barra libre', pide: 'ggmm', paga: 19 },
  { nombre: 'Mesa del patrón', pide: 'cc', paga: 19 },
];
export const ENCARGOS_VISTA = 3;

// ---------- utilidades ----------

const lista = (txt) => (txt || txt === 0 ? String(txt).split(',').filter(Boolean) : []);
export const orderOf = (s) => lista(s?.order);
export const rivalDe = (s, uid) => orderOf(s).find((u) => u !== uid) || null;
export const nameOf = (s, players, uid) => players?.[uid]?.name || s?.names?.[uid] || '¿?';
export const manoDe = (s, uid) => s?.manos?.[uid] || '';
export const hieloDe = (s, uid) => s?.hielo?.[uid] || 0;
export const dineroDe = (s, uid) => s?.dinero?.[uid] || 0;
export const ganadasDe = (s, uid) => s?.ganadas?.[uid] || 0;
export const encargosDe = (s) => lista(s?.encargos).map(Number);
export const ordenar = (cajas) => [...cajas].sort((x, y) => LETRAS.indexOf(x) - LETRAS.indexOf(y)).join('');
export const cuantas = (cajas, e) => [...cajas].filter((x) => x === e).length;
export const iguales = (cajas) => cajas.length > 0 && [...cajas].every((x) => x === cajas[0]);
export const llamar = (n, e) => (n === 1 ? `1 ${ESPECIES[e].nombre.toLowerCase()}` : `${n} ${ESPECIES[e].plural}`);

// Quita unas cajas de otras; null si falta alguna
export function quitar(de, cajas) {
  const r = [...de];
  for (const x of cajas) { const i = r.indexOf(x); if (i < 0) return null; r.splice(i, 1); }
  return r.join('');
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

export function barajar(xs, azar = azarSeguro) {
  const r = [...xs];
  for (let i = r.length - 1; i > 0; i--) { const j = azar(i + 1); [r[i], r[j]] = [r[j], r[i]]; }
  return r;
}

// ---------- pizarra ----------

// `vendido[e]` = precios ya borrados de la pizarra de esa especie
export const borrados = (s, e) => s?.vendido?.[e] || 0;
export const quedan = (s, e) => ESPECIES[e].precios.slice(borrados(s, e));
export const vacias = (s) => LETRAS.filter((e) => !quedan(s, e).length).length;
export const extraLote = (n) => LOTES[Math.min(n, 5)] || 0;
// Lo que se cobra por vender ahora `n` cajas de una especie
export function cobro(s, e, n) {
  const p = quedan(s, e).slice(0, n);
  const cajas = p.reduce((t, x) => t + x, 0);
  const extra = extraLote(n);
  return { cajas, extra, total: cajas + extra };
}

// ---------- jornadas ----------

function abrirJornada(s, { jornada, abre }, azar) {
  const [u1, u2] = orderOf(s);
  const mazo = barajar(LETRAS.flatMap((e) => Array(ESPECIES[e].cajas).fill(e)), azar);
  const encargos = barajar(ENCARGOS.map((_, i) => i), azar);
  const saca = (n) => mazo.splice(0, n).join('');
  const manos = { [u1]: ordenar(saca(MANO_INICIAL)), [u2]: ordenar(saca(MANO_INICIAL)) };
  const cinta = saca(CINTA);
  return {
    ...s,
    phase: 'jugar',
    jornada,
    abre,
    turn: abre,
    mov: (s.mov || 0) + 1,
    cinta,
    mazo: mazo.join(''),
    manos,
    hielo: { [u1]: u1 === abre ? 2 : 3, [u2]: u2 === abre ? 2 : 3 }, // quien va segundo empieza con más hielo
    dinero: { [u1]: 0, [u2]: 0 },
    cajas: { [u1]: 0, [u2]: 0 }, // cajas vendidas (desempate)
    servidos: { [u1]: 0, [u2]: 0 }, // encargos servidos (desempate)
    vendido: Object.fromEntries(LETRAS.map((e) => [e, 0])),
    encargos: encargos.slice(0, ENCARGOS_VISTA).join(','),
    porServir: encargos.slice(ENCARGOS_VISTA).join(','),
    ultima: null,
    result: null,
    winners: null,
  };
}

export function startGame(players, settings = {}, azar = azarSeguro) {
  const list = seated(players).slice(0, 2);
  if (list.length < 2) return { phase: 'lobby' };
  const s = {
    gameId: Math.random().toString(36).slice(2, 8),
    order: list.map((p) => p.uid).join(','),
    names: Object.fromEntries(list.map((p) => [p.uid, p.name || ''])),
    cfg: { verRival: !!settings.verRival },
    ganadas: Object.fromEntries(list.map((p) => [p.uid, 0])),
    marcador: null, // jornadas acabadas: «dinero1:dinero2,…» en el orden de la mesa
  };
  return abrirJornada(s, { jornada: 1, abre: list[azar(2)].uid }, azar);
}

// ---------- jugadas ----------

const meToca = (s, uid) => s?.phase === 'jugar' && s.turn === uid;

// Termina el turno: se rellena la cinta, y si no hay con qué o ya hay bastantes pizarras vacías, acaba la jornada
function pasarTurno(s, uid, ultima) {
  const faltan = CINTA - s.cinta.length;
  const t = {
    ...s,
    cinta: s.cinta + s.mazo.slice(0, faltan),
    mazo: s.mazo.slice(faltan),
    turn: rivalDe(s, uid),
    mov: (s.mov || 0) + 1,
    ultima: { ...ultima, uid, nuevas: Math.min(faltan, s.mazo.length) },
  };
  if (vacias(t) >= PIZARRAS_FIN) return cerrar(t, 'pizarras');
  if (t.cinta.length < CINTA) return cerrar(t, 'mazo');
  return t;
}

// Hielo que cuestan los sitios elegidos de la cinta
export const costeDe = (sitios) => sitios.reduce((t, i) => t + COSTE[i], 0);
const sitiosBien = (s, sitios) => Array.isArray(sitios) && sitios.length > 0 && new Set(sitios).size === sitios.length
  && sitios.every((i) => Number.isInteger(i) && i >= 0 && i < s.cinta.length);
const cajasEn = (s, sitios) => [...sitios].sort((a, b) => a - b).map((i) => s.cinta[i]).join('');

// Por qué no se puede comprar lo elegido (texto), o null si se puede
export function pegaComprar(s, uid, sitios) {
  if (!sitiosBien(s, sitios)) return 'Elige cajas de la cinta';
  if (!iguales(cajasEn(s, sitios))) return 'Solo puedes comprar varias si son de la misma especie';
  if (costeDe(sitios) > hieloDe(s, uid)) return `Te falta hielo: cuesta ${costeDe(sitios)} y tienes ${hieloDe(s, uid)}`;
  if (manoDe(s, uid).length + sitios.length > CAMION) return `En el camión solo caben ${CAMION} cajas`;
  return null;
}

// Comprar una caja, o varias de la misma especie, pagando el hielo de cada sitio
export function comprar(s, uid, sitios) {
  if (!meToca(s, uid) || pegaComprar(s, uid, sitios)) return undefined;
  const cajas = cajasEn(s, sitios);
  const hielo = costeDe(sitios);
  return pasarTurno({
    ...s,
    cinta: [...s.cinta].filter((_, i) => !sitios.includes(i)).join(''),
    manos: { ...s.manos, [uid]: ordenar(manoDe(s, uid) + cajas) },
    hielo: { ...s.hielo, [uid]: hieloDe(s, uid) - hielo },
  }, uid, { tipo: 'comprar', cajas, hielo });
}

export function pegaCambiar(s, uid, sitios, dejo) {
  if (!sitiosBien(s, sitios) || !dejo) return 'Elige cajas de la cinta y de tu camión';
  if (sitios.length !== dejo.length) return `Eliges ${sitios.length} de la cinta y ${dejo.length} de tu camión: tienen que ser las mismas`;
  if (sitios.length < 2) return 'Para cambiar hacen falta al menos 2 cajas';
  if ([...cajasEn(s, sitios)].some((x) => dejo.includes(x))) return 'No puedes dejar y coger la misma especie';
  if (quitar(manoDe(s, uid), dejo) === null) return 'No tienes esas cajas';
  return null;
}

// Cambiar 2 o más cajas del camión por las mismas de la cinta, sin pagar hielo
export function cambiar(s, uid, sitios, dejo) {
  if (!meToca(s, uid) || pegaCambiar(s, uid, sitios, dejo)) return undefined;
  const cojo = cajasEn(s, sitios);
  const deja = [...dejo];
  return pasarTurno({
    ...s,
    cinta: [...s.cinta].map((x, i) => (sitios.includes(i) ? deja.shift() : x)).join(''),
    manos: { ...s.manos, [uid]: ordenar(quitar(manoDe(s, uid), dejo) + cojo) },
  }, uid, { tipo: 'cambiar', cajas: cojo, deja: dejo });
}

export const puedePicar = (s, uid) => meToca(s, uid) && hieloDe(s, uid) < HIELO_MAX;

// Picar hielo: la cinta avanza y se retira la caja más antigua
export function picar(s, uid) {
  if (!puedePicar(s, uid)) return undefined;
  const tengo = hieloDe(s, uid);
  const total = Math.min(HIELO_MAX, tengo + PICAR);
  return pasarTurno({
    ...s,
    cinta: s.cinta.slice(1),
    hielo: { ...s.hielo, [uid]: total },
  }, uid, { tipo: 'picar', hielo: total - tengo, retira: s.cinta[0] });
}

export function pegaVender(s, uid, e, n) {
  if (!ESPECIES[e] || !Number.isInteger(n) || n < 1 || cuantas(manoDe(s, uid), e) < n) return 'No tienes esas cajas';
  if (!quedan(s, e).length) return `Ya nadie compra ${ESPECIES[e].plural}: su pizarra está vacía`;
  return null;
}

// Vender cajas de una especie: se cobran los precios más altos que queden y un extra por lote.
// Si hay más cajas que precios, las que sobran cuentan para el lote pero no cobran.
export function vender(s, uid, e, n) {
  if (!meToca(s, uid) || pegaVender(s, uid, e, n)) return undefined;
  const { extra, total } = cobro(s, e, n);
  return pasarTurno({
    ...s,
    manos: { ...s.manos, [uid]: quitar(manoDe(s, uid), e.repeat(n)) },
    dinero: { ...s.dinero, [uid]: dineroDe(s, uid) + total },
    cajas: { ...s.cajas, [uid]: (s.cajas?.[uid] || 0) + n },
    vendido: { ...s.vendido, [e]: Math.min(ESPECIES[e].precios.length, borrados(s, e) + n) },
  }, uid, { tipo: 'vender', cajas: e.repeat(n), total, extra });
}

export const puedeServir = (s, uid, id) => encargosDe(s).includes(id) && quitar(manoDe(s, uid), ENCARGOS[id].pide) !== null;
// Cajas que le faltan para un encargo
export const faltaPara = (s, uid, id) => [...ENCARGOS[id].pide].reduce((r, x) => {
  const i = r.mano.indexOf(x);
  if (i < 0) r.falta.push(x); else r.mano.splice(i, 1);
  return r;
}, { mano: [...manoDe(s, uid)], falta: [] }).falta.join('');

// Servir un encargo: precio fijo, no toca la pizarra. Llega otro en su lugar
export function servir(s, uid, id) {
  if (!meToca(s, uid) || !puedeServir(s, uid, id)) return undefined;
  const { pide, paga } = ENCARGOS[id];
  const [nuevo, ...resto] = lista(s.porServir);
  return pasarTurno({
    ...s,
    manos: { ...s.manos, [uid]: quitar(manoDe(s, uid), pide) },
    dinero: { ...s.dinero, [uid]: dineroDe(s, uid) + paga },
    cajas: { ...s.cajas, [uid]: (s.cajas?.[uid] || 0) + pide.length },
    servidos: { ...s.servidos, [uid]: (s.servidos?.[uid] || 0) + 1 },
    encargos: encargosDe(s).map((x) => (x === id ? nuevo : x)).filter((x) => x !== undefined).join(','),
    porServir: resto.join(','),
  }, uid, { tipo: 'servir', cajas: pide, total: paga, encargo: id });
}

// Lo que significa lo que hay elegido en el móvil: `sitios` de la cinta, `cajas` del camión y, si se ha tocado, un encargo.
// { tipo, pega } con lo necesario para el botón; `pega` dice por qué no se puede (null si se puede). null = nada elegido.
export function intencion(s, uid, { sitios = [], cajas = '', encargo = null }) {
  if (encargo !== null) return { tipo: 'servir', id: encargo, pega: puedeServir(s, uid, encargo) ? null : 'Te faltan cajas para ese encargo' };
  if (sitios.length && cajas) return { tipo: 'cambiar', cojo: cajasEn(s, sitios), dejo: cajas, pega: pegaCambiar(s, uid, sitios, cajas) };
  if (sitios.length) {
    const cojo = cajasEn(s, sitios);
    const pega = iguales(cojo) ? pegaComprar(s, uid, sitios) : `De especies distintas no se compran: elige también ${sitios.length} cajas tuyas y cámbialas`;
    return { tipo: 'comprar', cojo, hielo: costeDe(sitios), pega };
  }
  if (!cajas) return null;
  if (iguales(cajas)) return { tipo: 'vender', e: cajas[0], n: cajas.length, ...cobro(s, cajas[0], cajas.length), pega: pegaVender(s, uid, cajas[0], cajas.length) };
  const id = encargosDe(s).find((x) => ordenar(ENCARGOS[x].pide) === ordenar(cajas));
  if (id !== undefined) return { tipo: 'servir', id, pega: null };
  return { tipo: 'vender', pega: 'Solo se venden juntas cajas de la misma especie' };
}

// ---------- fin de la jornada y de la partida ----------

function cerrar(s, motivo) {
  const [u1, u2] = orderOf(s);
  const h1 = hieloDe(s, u1);
  const h2 = hieloDe(s, u2);
  const masHielo = h1 === h2 ? null : h1 > h2 ? u1 : u2;
  const total = (u) => dineroDe(s, u) + (u === masHielo ? PREMIO_HIELO : 0);
  const segundo = rivalDe(s, s.abre);
  // Empate a dinero: más encargos servidos, luego más cajas vendidas y, si siguen igual, quien no abrió la jornada
  const pasos = [['dinero', total], ['encargos', (u) => s.servidos?.[u] || 0], ['cajas', (u) => s.cajas?.[u] || 0], ['segundo', (u) => (u === segundo ? 1 : 0)]];
  const [por, f] = pasos.find(([, g]) => g(u1) !== g(u2));
  const gana = f(u1) > f(u2) ? u1 : u2;
  const ganadas = { ...s.ganadas, [gana]: ganadasDe(s, gana) + 1 };
  const fin = ganadas[gana] >= JORNADAS;
  return {
    ...s,
    phase: fin ? 'gameEnd' : 'jornadaEnd',
    turn: null,
    ganadas,
    marcador: [...lista(s.marcador), `${total(u1)}:${total(u2)}`].join(','),
    dinero: { [u1]: total(u1), [u2]: total(u2) },
    winners: fin ? gana : null,
    result: { motivo, gana, por, masHielo },
  };
}

export const marcadorDe = (s) => lista(s?.marcador).map((x) => x.split(':').map(Number));

// La siguiente la abre quien ha perdido esta
export function siguienteJornada(s, azar = azarSeguro) {
  if (!s || s.phase !== 'jornadaEnd') return undefined;
  return abrirJornada(s, { jornada: s.jornada + 1, abre: rivalDe(s, s.result.gana) }, azar);
}

export function repetirJornada(s, azar = azarSeguro) {
  if (!s || s.phase !== 'jugar') return undefined;
  return abrirJornada(s, { jornada: s.jornada, abre: s.abre }, azar);
}

// Es un juego para dos: si se va uno, vuelta a la sala
export function afterPlayerLeft(s, players, uid) {
  if (!s || s.phase === 'gameEnd' || !orderOf(s).includes(uid)) return null;
  return { phase: 'lobby' };
}

// ---------- textos ----------

const enumerar = (xs) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} y ${xs.at(-1)}` : xs[0]);
export const contar = (cajas) => enumerar(LETRAS.filter((e) => cajas.includes(e)).map((e) => llamar(cuantas(cajas, e), e)));

// La última jugada, contada: «Eva vende 3 gambas por 17 €» o, a quien la hizo (`yo`), «Has vendido…»
export function textoUltima(u, quien, yo = false) {
  if (!u) return null;
  const dice = (el, tu) => (yo ? `Has ${tu}` : `${quien} ${el}`);
  switch (u.tipo) {
    case 'comprar': return `${dice('compra', 'comprado')} ${contar(u.cajas)}${u.hielo ? ` por ${u.hielo} de hielo` : ' sin gastar hielo'}`;
    case 'cambiar': return `${dice('cambia', 'cambiado')} ${contar(u.deja)} por ${contar(u.cajas)}`;
    case 'picar': return `${dice('pica', 'picado')} hielo; se retira ${contar(u.retira)}`;
    case 'vender': return `${dice('vende', 'vendido')} ${contar(u.cajas)} por ${u.total}\u00a0€`;
    case 'servir': return `${dice('sirve', 'servido')} «${ENCARGOS[u.encargo].nombre}» por ${u.total}\u00a0€`;
    default: return null;
  }
}

export const textoMotivo = (r) => (r?.motivo === 'pizarras' ? `Se han vaciado ${PIZARRAS_FIN} pizarras` : 'No quedan cajas para llenar la cinta');
const POR = { encargos: 'Empate a dinero: gana quien ha servido más encargos', cajas: 'Empate a dinero y encargos: gana quien ha vendido más cajas', segundo: 'Empate en todo: gana quien no abrió la jornada' };
export const textoPor = (r) => POR[r?.por] || null;
