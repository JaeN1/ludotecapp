// Reglas de The Mind (funciones puras). Ejecutar con: npm run test:logica
import * as L from '../src/juegos/the-mind/logica.js';
import assert from 'assert';

const no = (v, msg) => assert.equal(v, undefined, msg);
const jug = (n) => Object.fromEntries(Array.from({ length: n }, (_, i) => [`u${i}`, { name: `J${i}`, team: 'J', joinedAt: i }]));

// ---------- preparación según jugadores ----------
for (const [n, niveles, vidas] of [[2, 12, 2], [3, 10, 3], [4, 8, 4]]) {
  const s = L.startGame(jug(n), {});
  assert.equal(s.niveles, niveles); assert.equal(s.lives, vidas); assert.equal(s.stars, 1); assert.equal(s.level, 1);
}
no(L.startGame(jug(5), {}), '5 sin extensión no');
no(L.startGame(jug(1), {}), '1 no');
assert.equal(L.startGame(jug(5), { extension: true }).niveles, 7);
assert.equal(L.startGame(jug(6), { extension: true }).niveles, 6);
assert.equal(L.startGame(jug(6), { extension: true }).lives, 4);
no(L.startGame(jug(7), { extension: true }));
assert.equal(L.maxJugadores({}), 4); assert.equal(L.maxJugadores({ extension: true }), 6);

// ---------- reparto ----------
let s = L.startGame(jug(3), {});
s = { ...s, level: 8 };
const manos = L.repartir(s);
const todas = Object.values(manos).flat();
assert.equal(todas.length, 24); assert.equal(new Set(todas).size, 24);
assert.ok(todas.every((n) => n >= 1 && n <= 100));

// Partida preparada a mano: nivel 2, 3 jugadores
function nivel(level, m, extra = {}) {
  let st = L.startGame(jug(3), {});
  st = { ...st, level, ...extra };
  st = L.claimDeal(st, 'u0');
  st = L.startLevel(st, 'u0');
  return { st, m };
}
let { st, m } = nivel(2, { u0: [10, 60], u1: [20, 30], u2: [5, 90] });
assert.equal(st.phase, 'concentrar');
no(L.jugar(st, 'u2', m.u2), 'no se juega concentrando');
// Concentración: hacen falta todos
// Cuenta atrás: cualquiera la lanza; solo la última cuenta da paso al juego
no(L.empezarCuenta(st, 'nadie'), 'solo jugadores');
st = L.empezarCuenta(st, 'u0'); assert.equal(st.phase, 'cuenta'); assert.equal(st.cuenta, 1);
no(L.empezarCuenta(st, 'u1'), 'ya hay una');
no(L.jugar(st, 'u2', m.u2), 'no se juega durante la cuenta');
let pa = L.alto(st, 'u2'); assert.equal(pa.phase, 'concentrar', '¡Alto! también para la cuenta');
no(L.finCuenta(pa, 'u0', 1), 'cuenta parada');
pa = L.empezarCuenta(pa, 'u1'); no(L.finCuenta(pa, 'u0', 1), 'cuenta vieja'); assert.equal(L.finCuenta(pa, 'u0', 2).phase, 'play');
st = L.finCuenta(st, 'u1', 1); assert.equal(st.phase, 'play');
no(L.finCuenta(st, 'u2', 1), 'una sola vez');

// Solo se juega la carta más baja
st = L.jugar(st, 'u2', m.u2); assert.equal(L.cima(st).n, 5);
assert.deepEqual(L.manoRestante(m.u2, st, 'u2'), [90]);
assert.equal(L.quedan(st, 'u2'), 1);
st = L.jugar(st, 'u0', m.u0); assert.equal(L.cima(st).n, 10);
// u1 se adelanta con el 20… bien. Luego u0 juega el 60 cuando u1 aún tiene el 30: error
st = L.jugar(st, 'u1', m.u1);
st = L.jugar(st, 'u0', m.u0); assert.equal(L.cima(st).n, 60);
let f = L.fallo(st, 'u1', m.u1);
assert.equal(f.lives, 2); assert.equal(f.phase, 'concentrar'); assert.equal(f.fallo.n, 60); assert.equal(f.fallo.por, 'u0');
assert.deepEqual(L.manoRestante(m.u1, f, 'u1'), []);
no(L.fallo(f, 'u1', m.u1), 'no se repite');
no(L.fallo(f, 'u2', m.u2), 'el 90 no es más bajo');
// Queda el 90 de u2: concentrar y jugar → nivel superado con recompensa (nivel 2: estrella)
st = L.finCuenta(L.empezarCuenta(f, 'u0'), 'u2', f.cuenta + 1); assert.equal(st.phase, 'play');
st = L.jugar(st, 'u2', m.u2);
assert.equal(st.phase, 'nivel'); assert.equal(st.stars, 2); assert.equal(st.premio, 'estrella');

// Varios con cartas más bajas: una sola vida
({ st, m } = nivel(2, { u0: [50, 60], u1: [20, 30], u2: [5, 90] }));
st = { ...st, phase: 'play' };
st = L.jugar(st, 'u0', m.u0);
st = L.fallo(st, 'u1', m.u1); assert.equal(st.lives, 2);
st = L.fallo(st, 'u2', m.u2); assert.equal(st.lives, 2, 'mismo error, misma vida');
assert.deepEqual(Object.keys(st.fallo.quien).sort(), ['u1', 'u2']);
assert.deepEqual(L.manoRestante(m.u2, st, 'u2'), [90]);
// Jugar tarde una carta más baja que la de arriba = error
({ st, m } = nivel(1, { u0: [50], u1: [20], u2: [90] }));
st = { ...st, phase: 'play' };
st = L.jugar(st, 'u0', m.u0);
st = L.jugar(st, 'u1', m.u1);
assert.equal(st.lives, 2); assert.equal(L.cima(st).n, 50, 'el 20 no entra en la pila');
// Sin vidas: se pierde
({ st, m } = nivel(1, { u0: [50], u1: [20], u2: [90] }, { lives: 1 }));
st = L.jugar({ ...st, phase: 'play' }, 'u0', m.u0);
st = L.fallo(st, 'u1', m.u1); assert.equal(st.phase, 'gameEnd'); assert.equal(st.ganado, false);

// ¡Alto!
({ st, m } = nivel(2, { u0: [10, 60], u1: [20, 30], u2: [5, 90] }));
st = L.alto({ ...st, phase: 'play' }, 'u1'); assert.equal(st.phase, 'concentrar'); assert.equal(st.alto, 'u1');
no(L.alto(st, 'u1'), 'solo jugando');

// ---------- estrella ninja ----------
({ st, m } = nivel(2, { u0: [10, 60], u1: [20, 30], u2: [5, 90] }));
st = { ...st, phase: 'play' };
st = L.proponerEstrella(st, 'u0'); assert.ok(st.prop); assert.equal(st.phase, 'play');
no(L.proponerEstrella(st, 'u1'), 'ya hay una propuesta');
let r = L.votarEstrella(st, 'u1', false); assert.equal(r.prop, null); assert.equal(r.stars, 1);
st = L.votarEstrella(st, 'u1', true); assert.equal(st.phase, 'play');
st = L.votarEstrella(st, 'u2', true); assert.equal(st.phase, 'estrella'); assert.equal(st.stars, 0);
st = L.descartarEstrella(st, 'u0', m.u0); assert.equal(st.phase, 'estrella');
no(L.descartarEstrella(st, 'u0', m.u0), 'una vez');
st = L.descartarEstrella(st, 'u1', m.u1);
st = L.descartarEstrella(st, 'u2', m.u2); assert.equal(st.phase, 'concentrar');
assert.deepEqual(L.cartasEstrella(st).map((c) => c.n), [5, 10, 20]);
assert.deepEqual(L.manoRestante(m.u1, st, 'u1'), [30]);
no(L.proponerEstrella(st, 'u0'), 'sin estrellas');
// Estrella en el nivel 1: se vacían las manos y el nivel termina
({ st, m } = nivel(1, { u0: [50], u1: [20], u2: [90] }));
st = L.proponerEstrella({ ...st, phase: 'play' }, 'u0'); st = L.votarEstrella(st, 'u1', true); st = L.votarEstrella(st, 'u2', true);
for (const u of ['u0', 'u1', 'u2']) st = L.descartarEstrella(st, u, m[u]);
assert.equal(st.phase, 'nivel');

// ---------- recompensas y topes ----------
({ st, m } = nivel(3, { u0: [1, 2, 3], u1: [4, 5, 6], u2: [7, 8, 9] }, { lives: 5 }));
st = { ...st, phase: 'play' };
for (const u of ['u0', 'u0', 'u0', 'u1', 'u1', 'u1', 'u2', 'u2', 'u2']) st = L.jugar(st, u, m[u]);
assert.equal(st.phase, 'nivel'); assert.equal(st.lives, 5, 'máximo 5 vidas'); assert.equal(st.premio, null);
// Último nivel: victoria; y modo ciego
({ st, m } = nivel(10, {}, {}));
let fin = { ...st, phase: 'gameEnd', ganado: true, lives: 2, stars: 1 };
let c = L.empezarCiego(fin, jug(3));
assert.equal(c.ciego, true); assert.equal(c.level, 1); assert.equal(c.lives, 2); assert.equal(c.phase, 'deal');
no(L.empezarCiego({ ...fin, ganado: false }, jug(3)));

// ---------- modo ciego ----------
assert.equal(L.fallosCiego([{ n: 10 }, { n: 20 }, { n: 30 }]).vidas, 0);
assert.equal(L.fallosCiego([{ n: 10 }, { n: 50 }, { n: 20 }, { n: 30 }]).vidas, 1, '50 antes de 20 y 30: un error');
assert.equal(L.fallosCiego([{ n: 50 }, { n: 20 }, { n: 60 }, { n: 55 }]).vidas, 2);
assert.deepEqual(L.fallosCiego([{ n: 50 }, { n: 20 }, { n: 60 }, { n: 55 }]).malas, [0, 2]);
({ st, m } = nivel(2, { u0: [10, 60], u1: [20, 30], u2: [5, 90] }, { ciego: true, lives: 3 }));
st = { ...st, phase: 'play' };
for (const u of ['u2', 'u0', 'u0', 'u1']) st = L.jugar(st, u, m[u]); // 5, 10, 60, 20 → sin aviso
assert.equal(st.lives, 3); no(L.fallo(st, 'u1', m.u1), 'en ciego no hay aviso');
st = L.jugar(st, 'u1', m.u1); st = L.jugar(st, 'u2', m.u2); // 30, 90
assert.equal(st.phase, 'nivel'); assert.equal(st.resultado.vidas, 1); assert.equal(st.lives, 2);
assert.equal(st.stars, 2); assert.equal(st.ciegoSuperados, 1);
// Ciego sin vidas: fin
({ st, m } = nivel(1, { u0: [50], u1: [20], u2: [90] }, { ciego: true, lives: 1 }));
st = { ...st, phase: 'play' };
for (const u of ['u0', 'u1', 'u2']) st = L.jugar(st, u, m[u]);
assert.equal(st.phase, 'gameEnd'); assert.equal(st.ciego, true); assert.equal(st.ganado, true); assert.equal(st.ciegoSuperados || 0, 0);

// ---------- siguiente nivel y salidas ----------
({ st, m } = nivel(1, { u0: [10], u1: [20], u2: [30] }));
st = { ...st, phase: 'play' };
for (const u of ['u0', 'u1', 'u2']) st = L.jugar(st, u, m[u]);
let sig = L.siguienteNivel(st, jug(3)); assert.equal(sig.level, 2); assert.equal(sig.phase, 'deal'); assert.equal(sig.pila, undefined);
const sinU2 = jug(3); delete sinU2.u2;
let rep = L.afterPlayerLeft({ ...st, phase: 'play' }, sinU2, 'u2'); assert.equal(L.orderOf(rep).length, 2); assert.equal(rep.retry, 1);
const solo = { u0: jug(1).u0 };
assert.equal(L.afterPlayerLeft({ ...st, phase: 'play' }, solo, 'u1').phase, 'lobby');

// Un error durante la cuenta atrás (alguien con la conexión lenta) también cuenta
({ st, m } = nivel(1, { u0: [50], u1: [20], u2: [90] }));
st = L.jugar({ ...st, phase: 'play' }, 'u0', m.u0);
st = { ...st, phase: 'cuenta', cuenta: 3 };
st = L.fallo(st, 'u1', m.u1); assert.equal(st.phase, 'concentrar'); assert.equal(st.lives, 2);

// El número de cuenta no vuelve a empezar al pasar de nivel
assert.equal(L.siguienteNivel({ ...L.startGame(jug(3), {}), phase: 'nivel', cuenta: 4 }, jug(3)).cuenta, 4);

console.log('The Mind: lógica OK');
