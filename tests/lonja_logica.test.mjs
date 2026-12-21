// Pruebas de las reglas de Lonja y partidas al azar (sin red).   node tests/lonja_logica.test.mjs
import assert from 'node:assert/strict';
import * as L from '../src/juegos/lonja/logica.js';

let semilla = 7;
const azar = (n) => { semilla = (semilla * 1103515245 + 12345) & 0x7fffffff; return Math.floor((semilla / 0x80000000) * n); };
const P = { a: { team: 'J', name: 'Ana', joinedAt: 1 }, b: { team: 'J', name: 'Blas', joinedAt: 2 } };
const TOTAL = L.LETRAS.reduce((t, e) => t + L.ESPECIES[e].cajas, 0);
// Una mesa conocida, con el turno de Ana
const mesa = (x = {}) => ({ ...L.startGame(P, {}, azar), abre: 'a', turn: 'a', cinta: 'gmgca', mazo: 'mmmpppgggaaa', manos: { a: 'ggm', b: 'cap' }, hielo: { a: 3, b: 3 }, encargos: '0,1,2', porServir: '3,4', ...x });

// Datos: cada especie tiene más cajas que precios, los precios bajan, y los encargos pagan más que sus cajas sueltas de media
for (const e of L.LETRAS) {
  const { cajas, precios } = L.ESPECIES[e];
  assert(cajas > precios.length, e);
  precios.forEach((p, i) => assert(!i || p <= precios[i - 1], e));
}
for (const o of L.ENCARGOS) {
  assert(o.pide.length >= 2 && [...o.pide].every((e) => L.ESPECIES[e]), o.nombre);
  assert.equal(L.ordenar(o.pide), o.pide, `${o.nombre}: cajas en orden`);
  const media = [...o.pide].reduce((t, e) => t + L.ESPECIES[e].precios.reduce((x, y) => x + y, 0) / L.ESPECIES[e].precios.length, 0);
  assert(o.paga > media, o.nombre);
}
assert.equal(new Set(L.ENCARGOS.map((o) => L.ordenar(o.pide))).size, L.ENCARGOS.length, 'encargos distintos');

// Empezar
assert.deepEqual(L.startGame({ a: P.a }, {}), { phase: 'lobby' });
{
  const s = L.startGame(P, { verRival: true }, azar);
  assert.equal(s.phase, 'jugar'); assert.equal(s.cinta.length, 5); assert.equal(s.cfg.verRival, true);
  assert.deepEqual([s.manos.a.length, s.manos.b.length], [3, 3]);
  assert.equal(s.mazo.length, TOTAL - 11);
  assert.equal(L.hieloDe(s, s.abre), 2); assert.equal(L.hieloDe(s, L.rivalDe(s, s.abre)), 3);
}
// Comprar: una, varias iguales, sin hielo, distintas, camión lleno, fuera de turno
{
  const s = mesa();
  let t = L.comprar(s, 'a', [0]);
  assert.deepEqual([t.manos.a, t.hielo.a, t.cinta, t.turn, t.mov], ['gggm', 3, 'mgcam', 'b', s.mov + 1]);
  t = L.comprar(s, 'a', [2, 0]);
  assert.deepEqual([t.manos.a, t.hielo.a, t.cinta, t.ultima.nuevas], ['ggggm', 1, 'mcamm', 2]);
  assert.equal(L.comprar(s, 'a', [0, 1]), undefined, 'distintas');
  assert.equal(L.comprar(mesa({ hielo: { a: 2, b: 3 } }), 'a', [4]), undefined, 'sin hielo');
  assert.equal(L.comprar(mesa({ manos: { a: 'ccaappgg', b: '' } }), 'a', [0]), undefined, 'camión lleno');
  assert.equal(L.comprar(s, 'b', [0]), undefined, 'no le toca');
  for (const mal of [[], [5], [-1], [0, 0], ['0'], null]) assert.equal(L.comprar(s, 'a', mal), undefined);
}
// Cambiar: gratis, las que dejo ocupan los sitios, mínimo 2 y sin repetir especie
{
  const s = mesa();
  const t = L.cambiar(s, 'a', [3, 4], 'gm');
  assert.deepEqual([t.manos.a, t.cinta, t.hielo.a, t.mazo], ['cag', 'gmggm', 3, s.mazo]);
  assert.equal(L.cambiar(s, 'a', [3], 'g'), undefined, 'mínimo 2');
  assert.equal(L.cambiar(s, 'a', [0, 3], 'gm'), undefined, 'misma especie');
  assert.equal(L.cambiar(s, 'a', [3, 4], 'mm'), undefined, 'no las tiene');
  assert.equal(L.cambiar(s, 'a', [3, 4], 'ggm'), undefined, 'distinto número');
}
// Picar hielo
{
  const s = mesa({ hielo: { a: 4, b: 0 } });
  const t = L.picar(s, 'a');
  assert.deepEqual([t.hielo.a, t.cinta, t.ultima.hielo, t.ultima.retira], [6, 'mgcam', 2, 'g']);
  assert.equal(L.picar(mesa({ hielo: { a: 6, b: 0 } }), 'a'), undefined);
}
// Vender: precios de arriba abajo, extra por lote y cajas que ya no tienen precio
{
  const s = mesa({ manos: { a: 'gggggm', b: '' } });
  let t = L.vender(s, 'a', 'g', 2);
  assert.deepEqual([t.dinero.a, t.manos.a, L.quedan(t, 'g')], [10, 'gggm', [4, 3, 3, 2, 2, 1]]);
  t = L.vender(s, 'a', 'g', 5);
  assert.equal(t.dinero.a, 5 + 5 + 4 + 3 + 3 + 10);
  assert.equal(L.vender(s, 'a', 'g', 6), undefined); assert.equal(L.vender(s, 'a', 'c', 1), undefined); assert.equal(L.vender(s, 'a', 'g', 0), undefined);
  const casi = mesa({ manos: { a: 'ggg', b: '' }, vendido: { c: 0, a: 0, p: 0, g: 7, m: 0 } });
  t = L.vender(casi, 'a', 'g', 3);
  assert.deepEqual([t.dinero.a, L.quedan(t, 'g').length, t.phase], [1 + 3, 0, 'jugar']);
  assert.equal(L.vender({ ...t, turn: 'a', manos: { a: 'g', b: '' } }, 'a', 'g', 1), undefined, 'pizarra vacía');
}
// Encargos: precio fijo, no tocan la pizarra y llega otro
{
  const s = mesa();
  const t = L.servir(s, 'a', 0);
  assert.deepEqual([t.manos.a, t.dinero.a, t.encargos, t.porServir, t.servidos.a, t.cajas.a], ['', L.ENCARGOS[0].paga, '3,1,2', '4', 1, 3]);
  assert.deepEqual(L.quedan(t, 'g'), L.ESPECIES.g.precios);
  assert.equal(L.servir(s, 'a', 1), undefined, 'le falta el pulpo'); assert.equal(L.faltaPara(s, 'a', 1), 'p');
  assert.equal(L.servir(s, 'a', 5), undefined, 'no está a la vista');
  assert.equal(L.servir({ ...s, porServir: '' }, 'a', 0).encargos, '1,2', 'sin más encargos');
}
// Lo elegido en el móvil
{
  const s = mesa();
  const i = (sitios, cajas = '', encargo = null) => L.intencion(s, 'a', { sitios, cajas, encargo });
  assert.equal(i([]), null);
  assert.deepEqual([i([0]).tipo, i([0]).pega], ['comprar', null]);
  assert.match(i([0, 1]).pega, /distintas/);
  assert.deepEqual([i([3, 4], 'gm').tipo, i([3, 4], 'gm').pega], ['cambiar', null]);
  assert.deepEqual([i([], 'gg').tipo, i([], 'gg').total], ['vender', 10]);
  assert.deepEqual([i([], 'mgg').tipo, i([], 'mgg').id], ['servir', 0]);
  assert.match(i([], 'gm').pega, /misma especie/);
}
// Cómo se cuenta cada jugada
assert.equal(L.textoUltima({ tipo: 'vender', cajas: 'ggg', total: 17 }, 'Eva'), 'Eva vende 3 gambas por 17\u00a0€');
assert.equal(L.textoUltima({ tipo: 'cambiar', cajas: 'cg', deja: 'mm' }, 'Eva', true), 'Has cambiado 2 mejillones por 1 centollo y 1 gamba');
// Fin de la jornada: por pizarras y por mazo; premio del hielo y desempates
{
  let t = L.vender(mesa({ manos: { a: 'g', b: 'ccc' }, vendido: { c: 5, a: 0, p: 0, g: 7, m: 0 }, hielo: { a: 1, b: 4 }, dinero: { a: 20, b: 10 } }), 'a', 'g', 1);
  assert.deepEqual([t.phase, t.result.motivo, t.result.gana, t.dinero.a, t.dinero.b, t.marcador, t.turn], ['jornadaEnd', 'pizarras', 'a', 21, 10 + L.PREMIO_HIELO, '21:14', null]);
  const sig = L.siguienteJornada(t, azar);
  assert.deepEqual([sig.jornada, sig.abre, sig.ganadas.a, sig.dinero.a, sig.phase], [2, 'b', 1, 0, 'jugar']);
  t = L.comprar(mesa({ mazo: '', ganadas: { a: 0, b: 1 }, hielo: { a: 0, b: 1 }, dinero: { a: 4, b: 0 } }), 'a', [0]);
  assert.deepEqual([t.phase, t.result.motivo, t.result.por, t.winners], ['gameEnd', 'mazo', 'segundo', 'b'], 'empate en todo: quien no abrió');
  t = L.comprar(mesa({ mazo: '', hielo: { a: 1, b: 1 }, dinero: { a: 9, b: 9 }, servidos: { a: 2, b: 1 } }), 'a', [0]);
  assert.deepEqual([t.result.por, t.result.gana, t.result.masHielo], ['encargos', 'a', null]);
}
// Si se va uno, a la sala; empezar de nuevo conserva lo ganado
assert.deepEqual(L.afterPlayerLeft(mesa(), P, 'b'), { phase: 'lobby' });
assert.equal(L.afterPlayerLeft(mesa(), P, 'z'), null);
assert.deepEqual(L.repetirJornada(mesa({ ganadas: { a: 1, b: 1 }, jornada: 3 }), azar).ganadas, { a: 1, b: 1 });

// Partidas al azar: siempre hay algo que hacer, las cajas cuadran, nada se sale de sus límites y nunca hay `undefined`
const grupos = (m, n) => { const r = new Set(); const f = (p, i) => { if (p.length === n) { r.add(p); return; } for (let j = i; j < m.length; j++) f(p + m[j], j + 1); }; f('', 0); return [...r]; };
function jugadas(s, u) {
  const r = [];
  const m = L.manoDe(s, u);
  for (let k = 1; k < 32; k++) {
    const sitios = [0, 1, 2, 3, 4].filter((i) => (k >> i) & 1);
    if (!L.pegaComprar(s, u, sitios)) r.push(['comprar', sitios]);
    if (sitios.length >= 2) for (const d of grupos(m, sitios.length)) if (!L.pegaCambiar(s, u, sitios, d)) r.push(['cambiar', sitios, d]);
  }
  if (L.puedePicar(s, u)) r.push(['picar'], ['picar']);
  for (const e of L.LETRAS) for (let n = 1; n <= L.cuantas(m, e); n++) if (!L.pegaVender(s, u, e, n)) r.push(['vender', e, n], ['vender', e, n]);
  for (const id of L.encargosDe(s)) if (L.puedeServir(s, u, id)) r.push(['servir', id], ['servir', id], ['servir', id]);
  return r;
}
const sinUndefined = (x, ruta = '') => { assert.notEqual(x, undefined, ruta); if (x && typeof x === 'object') for (const [k, v] of Object.entries(x)) sinUndefined(v, `${ruta}/${k}`); };
const motivos = {};
let maximo = 0;
for (let g = 0; g < 500; g++) {
  let s = L.startGame(P, {}, azar);
  while (s.phase !== 'gameEnd') {
    if (s.phase === 'jornadaEnd') { s = L.siguienteJornada(s, azar); continue; }
    let n = 0;
    let retiradas = 0;
    while (s.phase === 'jugar') {
      const ops = jugadas(s, s.turn);
      assert(ops.length, `atascado: ${JSON.stringify(s)}`);
      const [f, ...args] = ops[azar(ops.length)];
      const t = L[f](s, s.turn, ...args);
      assert(t, `${f} ${args}`);
      if (f === 'picar') retiradas++;
      assert.equal(L[f](s, L.rivalDe(s, s.turn), ...args), undefined, 'fuera de turno');
      s = JSON.parse(JSON.stringify(t)); // como llega de la base de datos
      sinUndefined(t);
      const hay = s.mazo.length + s.cinta.length + s.manos.a.length + s.manos.b.length + s.cajas.a + s.cajas.b + retiradas;
      assert.equal(hay, TOTAL, 'no se pierden cajas');
      for (const u of ['a', 'b']) assert(L.manoDe(s, u).length <= L.CAMION && L.hieloDe(s, u) >= 0 && L.hieloDe(s, u) <= L.HIELO_MAX);
      if (s.phase === 'jugar') { assert.equal(s.cinta.length, L.CINTA); assert(L.textoUltima(s.ultima, 'Ana')); }
      assert(++n < 600, 'jornada sin fin');
    }
    maximo = Math.max(maximo, n);
    motivos[s.result.motivo] = (motivos[s.result.motivo] || 0) + 1;
  }
  assert.equal(L.ganadasDe(s, s.winners), L.JORNADAS);
  assert(s.jornada >= 2 && s.jornada <= 3);
}
assert(motivos.mazo && motivos.pizarras, JSON.stringify(motivos));
console.log(`lonja_logica: OK (500 partidas, ${JSON.stringify(motivos)}, jornada más larga: ${maximo} turnos)`);
