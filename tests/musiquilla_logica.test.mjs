// Musiquilla: reglas, reparto de DJ y mazo. Ejecutar con: npm run test:logica
import assert from 'assert';
import * as L from '../src/juegos/musiquilla/logica.js';
import { CANCIONES, cancionDe, enlaceSpotify, sacar } from '../src/juegos/musiquilla/canciones.js';
import { MAZOS } from '../src/juegos/musiquilla/mazos.js';
import ficha from '../src/juegos/musiquilla/ficha.js';
import { grupos, sePuedeLanzar, recolocar } from '../src/nucleo/asientos.js';

// Como la base de datos: nada de undefined, fuera los null y los objetos vacíos
function firebase(v, ruta = 'state') {
  assert.notStrictEqual(v, undefined, `undefined en ${ruta}`);
  if (v === null || typeof v !== 'object') return v;
  const e = Object.entries(v).map(([k, x]) => { assert.ok(!/[.#$/[\]]/.test(k) && k, `clave «${k}»`); return [k, firebase(x, `${ruta}/${k}`)]; }).filter(([, x]) => x !== null);
  return e.length ? Object.fromEntries(e) : null;
}
const mesa = (n, team = () => 'J') => Object.fromEntries(Array.from({ length: n }, (_, i) => [`u${i}`, { name: `J${i}`, team: team(i), joinedAt: i, online: true }]));

// ---------- mazo ----------
assert.equal(new Set(CANCIONES.map((c) => c.id)).size, CANCIONES.length, 'ids únicos');
assert.ok(CANCIONES.length >= 200 && CANCIONES.length <= 300, `${CANCIONES.length} canciones`);
for (const c of CANCIONES) {
  assert.ok(c.titulo && c.artista && c.anio >= 1940 && c.anio <= 2026, c.id);
  assert.match(c.id, /^[a-z0-9-]+$/);
  assert.match(enlaceSpotify(c), /^https:\/\/open\.spotify\.com\/search\/[^/\s?#]+$/, c.id);
}
{ const u = {}; for (let i = 0; i < CANCIONES.length; i++) { const id = sacar(u); assert.ok(!u[id]); u[id] = true; } }
assert.equal(sacar({}, CANCIONES.slice(1).map((c) => c.id)), CANCIONES[0].id, 'primero las no vistas');

// Mazos por época: totales al día, solo salen las elegidas y, si se acaban, el resto sin repetir
for (const m of MAZOS) {
  const suyas = CANCIONES.filter(m.vale); assert.equal(m.n, suyas.length, `total de «${m.t}» en mazos.js: son ${suyas.length}`); assert.ok(m.n >= 40, m.t);
  const u = {}; for (let i = 0; i < CANCIONES.length; i++) { const id = sacar(u, [], Math.random, m.v); assert.ok(!u[id]); assert.equal(m.vale(cancionDe(id)), i < m.n, `${m.v} ${id}`); u[id] = true; }
}
assert.ok(MAZOS.find((m) => m.v === 'a80').vale(CANCIONES.find((c) => c.anio === 1989)) && !MAZOS.find((m) => m.v === 'a80').vale(CANCIONES.find((c) => c.anio === 1990)));
{ const vistas = CANCIONES.filter((c) => c.anio >= 1980 && c.anio < 1990).map((c) => c.id); assert.match(String(cancionDe(sacar({}, vistas, Math.random, 'a80')).anio), /^198/, 'aunque estén vistas, antes las de la época'); }

// ---------- huecos ----------
const A = (id) => Number(id.slice(1, 5)); // ids de prueba: «c1980», «c1980b»
assert.deepEqual(L.huecosBuenos(['c1970', 'c1980', 'c1990'], 1985, A), [2]);
assert.deepEqual(L.huecosBuenos(['c1970', 'c1980', 'c1990'], 1980, A), [1, 2], 'mismo año: a los dos lados');
assert.deepEqual(L.huecosBuenos(['c1970', 'c1970b'], 1960, A), [0]);
assert.deepEqual(L.huecosBuenos(['c1970', 'c1970b'], 1970, A), [0, 1, 2]);

// ---------- partida paso a paso (individual, 3) ----------
const mazo = (...ids) => { const cola = [...ids]; return () => { assert.ok(cola.length, 'mazo vacío'); return cola.shift(); }; };
const P = mesa(3);
const IND = { modo: 'individual', dj: 'rota', meta: 10 };
const empieza = (...ids) => firebase(L.repartir(firebase(L.startGame(P, IND)), P, mazo(...ids), A));
let s = empieza('c1990', 'c1970', 'c2000', 'c1980');
assert.equal(s.turno, 'u1', 'empieza la más antigua'); assert.equal(s.dj, 'u0', 'DJ: quien va justo antes'); assert.equal(s.carta, 'c1980');
assert.deepEqual(s.fichas, { u0: 2, u1: 2, u2: 2 });
assert.equal(L.colocar(s, 'u2', 0, s.mov), undefined, 'no le toca'); assert.equal(L.colocar(s, 'u1', 2, s.mov), undefined, 'hueco imposible');
// Coloca mal (antes de 1970); u2 roba en el hueco bueno; u0 es el DJ y no puede
let r = firebase(L.colocar(s, 'u1', 0, s.mov));
assert.deepEqual(L.pendientes(r, P), ['u2']); assert.ok(L.djFuera(r, P, 'u0'));
assert.equal(L.robar(r, 'u2', 0, r.mov), undefined, 'ese hueco ya está puesto');
assert.equal(L.robar(r, 'u1', 1, r.mov), undefined, 'no se roba a sí mismo');
assert.equal(firebase(L.recolocar(r, 'u1', r.mov)).phase, 'sonando');
r = firebase(L.robar(r, 'u2', 1, r.mov));
assert.equal(L.recolocar(r, 'u1', r.mov), undefined, 'con una ficha puesta ya no se mueve');
assert.equal(L.robar(r, 'u2', 1, r.mov), undefined, 'una ficha por turno');
assert.deepEqual(L.pendientes(r, P), []);
let d = firebase(L.destapar(r, true, r.mov, A));
assert.deepEqual(d.result, { bien: false, ladron: 'u2', sabe: true, suma: true });
assert.deepEqual(d.lineas, { u0: 'c1990', u1: 'c1970', u2: 'c1980,c2000' }, 'va a la línea de quien la roba, en su sitio');
assert.deepEqual(d.fichas, { u0: 2, u1: 3, u2: 1 });
let k = firebase(L.corregirFicha(d, d.mov)); assert.equal(k.fichas.u1, 2); k = firebase(L.corregirFicha(k, k.mov)); assert.equal(k.fichas.u1, 3);
d = firebase(L.siguiente(d, P, d.mov, mazo('c2010')));
assert.equal(d.turno, 'u2'); assert.equal(d.dj, 'u1'); assert.equal(d.ronda, 2);
for (const c of ['robos', 'pasan', 'result', 'hueco', 'antes']) assert.equal(d[c], undefined, `${c} se limpia`);
// Si acierta, quien quiso robar pierde la ficha, aunque su hueco también valga (mismo año)
s = { ...empieza('c1990', 'c1970', 'c2000', 'c1970b') };
r = firebase(L.robar(firebase(L.colocar(s, 'u1', 0, s.mov)), 'u2', 1, s.mov + 1));
d = firebase(L.destapar(r, false, r.mov, A)); assert.ok(d.result.bien); assert.equal(d.lineas.u1, 'c1970b,c1970'); assert.equal(d.fichas.u2, 1); assert.equal(d.fichas.u1, 2);
// Dos huecos buenos para robar: gana quien puso antes
const P4 = mesa(4);
s = firebase(L.repartir(firebase(L.startGame(P4, IND)), P4, mazo('c1960', 'c1990', 'c1991', 'c1992', 'c1980b'), A)); assert.equal(s.turno, 'u0'); assert.equal(s.dj, 'u3');
s.lineas.u0 = 'c1960,c1980,c2000'; r = firebase(L.colocar(s, 'u0', 0, s.mov));
r = firebase(L.robar(r, 'u2', 2, r.mov)); r = firebase(L.robar(r, 'u1', 1, r.mov)); d = firebase(L.destapar(r, false, r.mov, A)); assert.equal(d.result.ladron, 'u2');
// Nadie acierta: se descarta
r = firebase(L.colocar(s, 'u0', 0, s.mov)); r = firebase(L.noRobar(r, 'u1', r.mov)); d = firebase(L.destapar(r, false, r.mov, A));
assert.equal(d.result.ladron, undefined); assert.deepEqual(d.lineas, s.lineas);

// ---------- saltar, comprar y tope de fichas ----------
s = empieza('c1990', 'c1970', 'c2000', 'c1980');
k = firebase(L.saltar(s, 'u1', s.mov, mazo('c1985'))); assert.equal(k.carta, 'c1985'); assert.equal(k.fichas.u1, 1); assert.equal(k.dj, s.dj);
assert.equal(L.saltar({ ...s, fichas: { u1: 0 } }, 'u1', s.mov, mazo('c1985')), undefined);
assert.equal(L.comprar(s, 'u2', s.mov, mazo('c1995'), A), undefined, 'con 2 fichas no llega');
k = firebase(L.comprar({ ...s, fichas: { u0: 1, u1: 1, u2: 3 } }, 'u2', s.mov, mazo('c1995'), A)); assert.equal(k.lineas.u2, 'c1995,c2000'); assert.equal(k.fichas.u2, 0); assert.equal(k.phase, 'sonando'); assert.equal(k.carta, 'c1980');
r = firebase(L.colocar({ ...s, fichas: { u0: 5, u1: 5, u2: 5 } }, 'u1', 1, s.mov)); assert.equal(L.comprar(r, 'u0', r.mov, mazo('c1995'), A), undefined, 'no mientras se roba');
d = firebase(L.destapar(r, true, r.mov, A)); assert.equal(d.fichas.u1, 5, 'máximo 5'); k = firebase(L.corregirFicha(d, d.mov)); assert.equal(k.fichas.u1, 5, 'la corrección no quita la que no entró');
// Ganar colocando y comprando
const casi = { ...s, cfg: { ...IND, meta: 5 }, lineas: { ...s.lineas, u1: 'c1950,c1960,c1970,c1975', u2: 'c1950,c1960,c1970,c1975' }, fichas: { u0: 2, u1: 2, u2: 4 } };
r = firebase(L.colocar(casi, 'u1', 4, s.mov)); d = firebase(L.destapar(r, true, r.mov, A)); assert.equal(d.phase, 'gameEnd'); assert.equal(d.winner, 'u1'); assert.equal(d.fichas.u1, 3);
assert.equal(L.comprar(casi, 'u2', s.mov, mazo('c1999'), A).winner, 'u2');

// ---------- DJ ----------
k = firebase(L.cambiarDj(s, P, s.mov, mazo('c2005'), true)); assert.equal(k.dj, 'u2'); assert.equal(k.carta, 'c2005', 'otra canción: la anterior ya la ha visto'); assert.equal(k.turno, 'u1'); assert.equal(k.ronda, s.ronda); assert.ok(k.sinMusica.u0);
assert.equal(L.elegirDj(k, P, 'u2'), 'u1', 'se salta a quien no puede poner música'); assert.ok(L.elegirDj({ ...k, sinMusica: { u0: true, u2: true } }, P, 'u1'), 'si nadie puede, alguien lo es igualmente');
assert.equal(L.elegirDj(s, { ...P, u0: { ...P.u0, online: false } }, 'u1'), 'u2', 'mejor alguien conectado');
// Solo dos huecos: si el DJ era el único posible, sigue él
assert.equal(L.elegirDj({ ...s, orden: 'u0,u1' }, mesa(2), 'u1', 'u0'), 'u0');

k = firebase(L.pasarTurno(s, P, s.mov, mazo('c2006'))); assert.equal(k.turno, 'u2'); assert.deepEqual(k.lineas, s.lineas); assert.deepEqual(k.fichas, s.fichas);

// ---------- asientos ----------
const ids = (o) => grupos(ficha, o).map((g) => g.id);
assert.deepEqual(ids({}), ['J']); assert.deepEqual(ids({ modo: 'equipos3' }), ['A', 'B', 'C']);
assert.deepEqual(ids({ dj: 'fijo' }), ['DJ', 'J']); assert.deepEqual(ids({ dj: 'fijo', modo: 'equipos2' }), ['DJ', 'A', 'B']);
assert.ok(!sePuedeLanzar(mesa(2), ficha, {})); assert.ok(sePuedeLanzar(mesa(3), ficha, {}));
assert.ok(!sePuedeLanzar(mesa(3), ficha, { dj: 'fijo' })); const F = mesa(3, (i) => (i ? 'J' : 'DJ')); assert.ok(sePuedeLanzar(F, ficha, { dj: 'fijo' }));
assert.equal(recolocar(mesa(3), ficha, { modo: 'equipos2' }, 'u0'), 'A');
s = firebase(L.repartir(firebase(L.startGame(F, { ...IND, dj: 'fijo' })), F, mazo('c1990', 'c1970', 'c1980'), A));
assert.equal(s.orden, 'u1,u2'); assert.equal(s.dj, 'u0'); assert.equal(L.bandoDe(s, F, 'u0'), null);

// ---------- equipos con un solo móvil: el DJ puede pulsar el robo de su equipo ----------
const E2 = mesa(2, (i) => 'AB'[i]);
s = firebase(L.repartir(firebase(L.startGame(E2, { ...IND, modo: 'equipos2' })), E2, mazo('c1970', 'c1990', 'c1980'), A));
assert.equal(s.turno, 'A'); assert.equal(s.dj, 'u1'); r = firebase(L.colocar(s, 'A', 0, s.mov)); assert.deepEqual(L.pendientes(r, E2), ['B']); assert.ok(!L.djFuera(r, E2, 'u1'));
const E4 = mesa(4, (i) => 'AB'[i % 2]); assert.ok(L.djFuera(r, E4, 'u1')); assert.deepEqual(L.pendientes(r, E4), ['B'], 'roba su compañero');

// ---------- salir y llegar tarde ----------
const sin = (pl, u) => { const p = { ...pl }; delete p[u]; return p; };
s = firebase(L.repartir(firebase(L.startGame(P4, IND)), P4, mazo('c1960', 'c1990', 'c1991', 'c1992', 'c1980'), A)); // juega u0, DJ u3
k = firebase(L.afterPlayerLeft(s, sin(P4, 'u0'), 'u0')); assert.equal(k.phase, 'pausa'); assert.equal(k.turno, 'u1'); k = firebase(L.reanudar(k, sin(P4, 'u0'), mazo('c2001'))); assert.equal(k.phase, 'sonando'); assert.ok(['u2', 'u3'].includes(k.dj)); assert.equal(k.lineas.u0, undefined);
k = firebase(L.afterPlayerLeft(s, sin(P4, 'u3'), 'u3')); assert.equal(k.phase, 'pausa', 'se va el DJ'); assert.equal(k.turno, 'u0');
k = firebase(L.afterPlayerLeft(s, sin(P4, 'u2'), 'u2')); assert.equal(k.phase, 'sonando'); assert.equal(k.orden, 'u0,u1,u3');
assert.deepEqual(L.afterPlayerLeft({ ...s, orden: 'u0,u1' }, {}, 'u1'), { phase: 'lobby' });
r = firebase(L.colocar(s, 'u0', 1, s.mov)); d = firebase(L.destapar(r, false, r.mov, A)); k = firebase(L.siguiente(d, mesa(5), d.mov, mazo('c1977', 'c1999')));
assert.equal(k.orden, 'u0,u1,u2,u3,u4'); assert.equal(k.lineas.u4, 'c1977'); assert.equal(k.fichas.u4, 2); assert.equal(k.carta, 'c1999'); assert.equal(k.turno, 'u1');

// ---------- partidas al azar con el mazo real ----------
const sacarDe = sacar; const gastadas = {};
const anio = (id) => cancionDe(id).anio; const az = (n) => Math.floor(Math.random() * n); let canciones = 0, robadas = 0;
for (let g = 0; g < 500; g++) {
  const modo = ['individual', 'equipos2', 'equipos3', 'equipos4'][g % 4]; const dj = g % 3 ? 'rota' : 'fijo'; const letras = L.EQUIPOS[modo] || ['J'];
  const n = 4 + (g % 7); const players = mesa(n + 1, (i) => (i === n && dj === 'fijo' ? 'DJ' : letras[i % letras.length]));
  const mazo = MAZOS[g % MAZOS.length]; const sacar = (u) => sacarDe(u, [], Math.random, mazo.v);
  const cfg = { modo, dj, canciones: mazo.v, meta: [5, 7, 10][g % 3] };
  let st = firebase(L.repartir(firebase(L.startGame(players, cfg)), players, sacar, anio));
  const veces = {};
  for (let paso = 0; st.phase !== 'gameEnd'; paso++) {
    assert.ok(paso < 5000, 'no termina');
    for (const b of L.ordenDe(st)) { const a = L.lineaDe(st, b).map(anio); assert.deepEqual(a, [...a].sort((x, y) => x - y), 'línea en orden'); assert.ok(L.fichasDe(st, b) >= 0 && L.fichasDe(st, b) <= 5); }
    const todas = L.ordenDe(st).flatMap((b) => L.lineaDe(st, b)); assert.equal(new Set(todas).size, todas.length, 'nadie comparte canción');
    const rico = L.ordenDe(st).find((b) => L.puedeComprar(st, b)); if (rico && Math.random() < 0.3) { st = firebase(L.comprar(st, rico, st.mov, sacar, anio)); continue; }
    if (st.phase === 'sonando') {
      assert.ok(players[st.dj]); assert.notEqual(L.bandoDe(st, players, st.dj), st.turno, 'el DJ no juega su turno'); if (dj === 'fijo') assert.equal(st.dj, `u${n}`);
      if (L.fichasDe(st, st.turno) && Math.random() < 0.1) { st = firebase(L.saltar(st, st.turno, st.mov, sacar)); continue; }
      veces[st.dj] = (veces[st.dj] || 0) + 1;
      const l = L.lineaDe(st, st.turno); st = firebase(L.colocar(st, st.turno, Math.random() < 0.6 ? L.huecosBuenos(l, anio(st.carta), anio)[0] : az(l.length + 1), st.mov));
    } else if (st.phase === 'robos') {
      for (const b of L.pendientes(st, players)) { const x = Math.random() < 0.5 ? L.robar(st, b, az(L.lineaDe(st, st.turno).length + 1), st.mov) : L.noRobar(st, b, st.mov); if (x) st = firebase(x); }
      st = firebase(L.destapar(st, Math.random() < 0.4, st.mov, anio)); canciones++; if (st.result.ladron) robadas++;
    } else st = firebase(L.siguiente(st, players, st.mov, sacar));
  }
  assert.equal(L.lineaDe(st, st.winner).length, cfg.meta);
  if (modo === 'individual' && players.u4 && !players.u7) (gastadas[`${mazo.v}/${cfg.meta}`] ||= []).push(Object.keys(st.usadas).length);
  if (dj === 'rota' && modo === 'individual') assert.ok(Math.max(...Object.values(veces)) - Math.min(...Object.keys(players).map((u) => veces[u] || 0)) <= 2, 'el DJ se reparte');
}
console.log(`Musiquilla: reglas OK · ${CANCIONES.length} canciones · 500 partidas, ${canciones} canciones jugadas, ${robadas} robadas`);
if (process.env.GASTO) for (const [k, v] of Object.entries(gastadas).sort()) console.log(k, 'media', Math.round(v.reduce((a, b) => a + b) / v.length), 'máx', Math.max(...v));
