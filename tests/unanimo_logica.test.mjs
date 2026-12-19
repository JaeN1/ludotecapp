// Reglas de Unánimo (funciones puras). Ejecutar con: npm run test:logica
import * as L from '../src/juegos/unanimo/logica.js';
import { aviso, limpias, normal, parecidas } from '../src/juegos/unanimo/texto.js';
import { TEMAS } from '../src/juegos/unanimo/temas.js';
import ficha from '../src/juegos/unanimo/ficha.js';
import assert from 'assert';

const players = (...ns) => Object.fromEntries(ns.map((n, i) => [n, { name: n, team: 'J', joinedAt: i, online: true }]));
const no = (v, msg) => assert.equal(v, undefined, msg);
// Como Firebase: rechaza `undefined`; devuelve sin nulos ni vacíos
function fb(v, ruta = 'state') {
  if (v === undefined) assert.fail(`undefined en ${ruta}`);
  if (v === null || typeof v !== 'object') return v;
  const out = {};
  for (const [k, x] of Object.entries(v)) { const c = fb(x, `${ruta}.${k}`); if (c !== null) out[k] = c; }
  return Object.keys(out).length ? out : null;
}
const ok = (v) => { assert.notEqual(v, undefined, 'acción rechazada'); return fb(v); };

// ---------- texto ----------
assert.equal(normal('  La MALETA '), 'maleta');
assert.equal(normal('Avión'), 'avion');
assert.notEqual(normal('caña'), normal('cana'));
assert.equal(normal('CAÑA'), normal('can\u0303a'));
for (const [a, b] of [['maleta', 'Maletas'], ['coche', 'coches'], ['flor', 'flores'], ['luz', 'luces'], ['el sol', 'Sol']]) assert(parecidas(a, b) && parecidas(b, a), `${a}/${b}`);
for (const [a, b] of [['maleta', 'valija'], ['mar', 'marte'], ['patines', 'patines en línea'], ['', '']]) assert(!parecidas(a, b), `${a}/${b}`);
assert(aviso('viajero', 'Viaje')); assert(aviso('123', 'Viaje')); assert(aviso('viajes', 'Viaje')); assert(aviso('+', 'Viaje'));
for (const p of ['maleta', 'avión', '', '4 ruedas']) assert.equal(aviso(p, 'Viaje'), null, p);
assert.equal(aviso('plato', 'Playa'), null);
assert.deepEqual(limpias(['Maleta', '', 'maleta', ' hotel ', '+']), ['Maleta', 'hotel']);
assert.equal(new Set(TEMAS).size, TEMAS.length); assert(TEMAS.length >= 200);

// ---------- partida guiada ----------
const P4 = players('A', 'B', 'C', 'D');
const ini = (p = P4, o = {}) => fb(L.startGame(p, o));
const listos = (s, n) => { for (const u of L.orderOf(s)) s = ok(L.listo(s, u, n)); return s; };
assert.equal(ini(players('A', 'B')).phase, 'lobby');
let s = ini();
assert.equal(s.palabras, 8); assert.equal(s.cartas, 3); assert.equal(s.tiempo, 90); assert.equal(s.bonus, true);
no(L.listo(s, 'Z', 3)); no(L.listo(s, 'A', 9));
s = ok(L.listo(s, 'A', 2)); s = ok(L.seguirEscribiendo(s, 'A')); assert.equal(s.n, undefined);
s = listos(s, 2);
assert.equal(s.phase, 'decir'); assert.equal(s.turno, 'A');
no(L.decir(s, 'B', 0, 'x')); no(L.decir(s, 'A', 2, 'x'));
s = ok(L.decir(s, 'A', 0, 'Rojo')); no(L.decir(s, 'A', 1, 'x')); no(L.yoTambien(s, 'A', 1, 'x'));
for (const u of ['B', 'C', 'D']) s = ok(L.yoTambien(s, u, 1, 'rojo'));
s = ok(L.yoTambien(s, 'D', 0, 'rojizo')); // cambia de palabra
assert.equal(s.actual.p.D.t, 'rojizo');
s = ok(L.cerrar(s, P4));
// Ejemplo del reglamento: «Red» lo tienen 4 → 4 puntos cada uno
for (const u of 'ABCD') assert.equal(L.puntosCarta(s, u).palabras, 4);
assert.equal(s.turno, 'B');
// Reabrir, quitar a quien la mesa no acepta y volver a cerrar
s = ok(L.reabrir(s)); no(L.quitar(s, 'A')); s = ok(L.quitar(s, 'D')); s = ok(L.cerrar(s, P4));
assert.equal(L.puntosCarta(s, 'D').palabras, 0); assert.equal(L.puntosCarta(s, 'A').palabras, 3);
// D se despistó: se suma tarde y todos suben
s = ok(L.sumarse(s, 'D', 0, 0, 'rojo')); no(L.sumarse(s, 'D', 0, 1, 'rojo'));
assert.equal(L.puntosCarta(s, 'A').palabras, 4);
// Una sola: tachada, 0 puntos y sin color
s = ok(L.decir(s, 'B', 0, 'Lunares')); s = ok(L.retirar(s)); s = ok(L.decir(s, 'B', 0, 'Lunares')); s = ok(L.cerrar(s, P4));
assert.equal(L.puntosGrupo(L.gruposDe(s)[1]), 0); assert.equal(L.gruposDe(s)[1].c, undefined);
assert.equal(s.turno, 'C');
// Anulada: 0 aunque coincidan
s = ok(L.decir(s, 'C', 0, 'Mariquita')); s = ok(L.yoTambien(s, 'D', 1, 'Mariquita')); s = ok(L.cerrar(s, P4, true));
assert.equal(L.puntosCarta(s, 'C').palabras, 4);
// Solo le queda una a A: se acaba la carta
assert.equal(s.phase, 'cartaEnd');
assert.equal(L.quedanA(s, 'A'), 1);
no(L.siguiente(ini(), P4));
s = ok(L.siguiente(s, P4));
assert.equal(s.carta, 2); assert.equal(s.phase, 'escribir'); assert.equal(s.score.A, 4); assert.equal(s.grupos, undefined);
s = listos(s, 2); assert.equal(s.turno, 'B', 'abre otro');

// ---------- bonus ----------
assert.deepEqual([3, 4, 5, 6, 7, 8, 12].map(L.umbral), [12, 15, 18, 20, 22, 24, 32]);
const conPuntos = (bonus, veces) => ({ bonus, de: 4, grupos: Array.from({ length: veces }, (_, i) => ({ q: 'A', p: { A: { i, t: 'x' }, B: { i, t: 'x' }, C: { i, t: 'x' } } })) });
assert.deepEqual(L.puntosCarta(conPuntos(true, 4), 'A'), { palabras: 12, bonus: 0, total: 12 });
assert.deepEqual(L.puntosCarta(conPuntos(true, 5), 'A'), { palabras: 15, bonus: 5, total: 20 });
assert.equal(L.puntosCarta(conPuntos(false, 5), 'A').total, 15);

// ---------- móviles dormidos y salidas ----------
s = ini(); s = ok(L.listo(s, 'A', 3)); s = ok(L.listo(s, 'B', 3));
const P4off = { ...P4, C: { ...P4.C, online: false }, B: { ...P4.B, online: false } };
s = ok(L.cerrarEscritura(s, P4)); assert.equal(s.turno, 'A');
s = ok(L.listo(s, 'C', 2)); assert.equal(L.quedanA(s, 'C'), 2); no(L.listo(s, 'C', 2));
s = ok(L.listo(s, 'D', 1));
s = ok(L.decir(s, 'A', 0, 'x')); s = ok(L.cerrar(s, P4off)); assert.equal(s.turno, 'D', 'salta a los desconectados');
s = ok(L.saltar(s, P4off)); assert.equal(s.turno, 'A');
assert.equal(L.afterPlayerLeft(s, players('A', 'B', 'C'), 'D').order, 'A,B,C');
assert.equal(L.afterPlayerLeft(s, players('B', 'C', 'D'), 'A').turno, 'B');
const s3 = ini(players('A', 'B', 'C')); assert.equal(L.afterPlayerLeft(s3, players('A', 'B'), 'C').phase, 'lobby');
assert.equal(L.afterPlayerLeft(s3, players('A', 'B', 'C'), 'Z'), null);
// Quien llega tarde entra en la carta siguiente
s = ok(L.terminarCarta(s)); s = ok(L.siguiente(s, players('A', 'B', 'C', 'D', 'E'))); assert.equal(s.de, 5); assert.equal(s.score.E, undefined);

// ---------- partidas al azar ----------
const azar = (n) => Math.floor(Math.random() * n);
let desempates = 0;
for (let g = 0; g < 400; g++) {
  const N = 3 + azar(10);
  const P = players(...Array.from({ length: N }, (_, i) => `j${i}`));
  let vivos = P;
  let t = ini(P, { palabras: azar(2) ? 8 : 6, cartas: azar(2) ? 3 : 5 });
  for (let pasos = 0; t.phase !== 'gameEnd' && t.phase !== 'lobby'; pasos++) {
    assert(pasos < 20000, 'no acaba');
    ficha.resumenEstado(t);
    if (N > 5 && Object.keys(vivos).length > 3 && Math.random() < 0.001) {
      const u = L.orderOf(t)[azar(L.orderOf(t).length)];
      const r = { ...vivos }; delete r[u]; vivos = r;
      t = fb(L.afterPlayerLeft(t, r, u)); continue;
    }
    if (t.phase === 'escribir') { for (const u of L.orderOf(t)) t = ok(L.listo(t, u, azar(10) ? t.palabras : azar(t.palabras + 1))); continue; }
    if (t.phase === 'cartaEnd') {
      assert(L.orderOf(t).filter((u) => L.quedanA(t, u) > 0).length < 2);
      const suma = L.gruposDe(t).reduce((a, x) => a + L.puntosGrupo(x) * Object.keys(x.p).filter((u) => L.orderOf(t).includes(u)).length, 0);
      assert.equal(L.orderOf(t).reduce((a, u) => a + L.puntosCarta(t, u).palabras, 0), suma);
      if (L.esUltima(t) && L.enCabeza(t).length > 1) desempates++;
      t = ok(L.siguiente(t, vivos)); continue;
    }
    const libres = (u) => Array.from({ length: t.n?.[u] || 0 }, (_, i) => i).filter((i) => !L.usadasDe(t, u).includes(i));
    if (!t.actual) {
      assert(libres(t.turno).length, 'turno sin palabras');
      t = ok(L.decir(t, t.turno, libres(t.turno)[0], 'p')); continue;
    }
    for (const u of L.orderOf(t)) if (u !== t.actual.q && libres(u).length && Math.random() < 0.35) t = ok(L.yoTambien(t, u, libres(u)[0], 'p'));
    t = ok(L.cerrar(t, vivos, Math.random() < 0.03));
    if (Math.random() < 0.05) t = ok(L.cerrar(ok(L.reabrir(t)), vivos));
  }
  if (t.phase === 'gameEnd') assert.deepEqual(L.enCabeza(t), L.winnersOf(t));
}
console.log(`Unánimo: reglas OK (400 partidas al azar, ${desempates} desempates)`);
