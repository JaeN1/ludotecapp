// Reglas de Código Secreto (funciones puras). Ejecutar con: npm run test:logica
import * as L from '../src/juegos/codigo-secreto/logica.js';
import { PALABRAS } from '../src/juegos/codigo-secreto/palabras.js';
import assert from 'assert';

const T = PALABRAS.length;
const pl = {
  ana: { name: 'Ana', team: 'A', joinedAt: 1 }, beto: { name: 'Beto', team: 'A', joinedAt: 2 },
  carla: { name: 'Carla', team: 'B', joinedAt: 3 }, dani: { name: 'Dani', team: 'B', joinedAt: 4 },
};
const no = (v, msg) => assert.equal(v, undefined, msg);
let seed = 7;
const azar = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

assert.ok(T >= 400, 'al menos 400 palabras');
assert.equal(new Set(PALABRAS.map((p) => p.toLowerCase())).size, T, 'sin repetidas');

// Clave
for (const e of ['A', 'B']) {
  const c = L.generarClave(e, azar);
  assert.ok(L.claveValida(c, e), 'clave 9/8/7/1');
  assert.ok(!L.claveValida(c, L.other(e)), 'la clave es del equipo que empieza');
}

// Inicio
let s = L.startGame(pl, { pistaEscrita: true }, T, () => 0.1);
assert.equal(s.phase, 'clave'); assert.equal(s.empieza, 'A'); assert.equal(s.equipo, 'A');
assert.deepEqual(s.jefes, { A: 'ana', B: 'carla' }); assert.equal(s.dealer, 'ana');
assert.equal(L.palabrasDe(s).length, 25); assert.equal(new Set(L.palabrasDe(s)).size, 25);
assert.equal(L.quedan(s, 'A'), 9); assert.equal(L.quedan(s, 'B'), 8);
no(L.claveLista(s, 'carla'), 'solo reparte el dealer');
no(L.tomarReparto(s, 'beto'), 'un agente no reparte');
assert.equal(L.tomarReparto(s, 'carla').dealer, 'carla', 'el otro jefe se queda el reparto');
s = L.claveLista(s, 'ana'); assert.equal(s.phase, 'pista');

// Clave a mano: A en 0–8, B en 9–16, civiles 17–23, asesino 24
const clave = 'AAAAAAAAABBBBBBBBNNNNNNNX';
assert.ok(L.claveValida(clave, 'A'));

// Pista
no(L.darPista(s, 'carla', 'Mar', 2), 'no es el jefe en turno');
no(L.darPista(s, 'beto', 'Mar', 2), 'un agente no da pista');
no(L.darPista(s, 'ana', '', 2), 'con pista escrita hace falta texto');
no(L.darPista(s, 'ana', 'Mar', 10), 'número 0–9 o ∞');
s = L.darPista(s, 'ana', '  Mar  ', 2);
assert.equal(s.phase, 'adivinar'); assert.deepEqual(s.pista, { t: 'Mar', n: 2 }); assert.equal(L.intentosQuedan(s), 3);
assert.equal(L.darPista({ ...s, phase: 'pista', cfg: { pistaEscrita: false } }, 'ana', '', 0).pista.t, null, 'en voz alta');

// Tocar
no(L.tocar(s, 'carla', 'B', 0, pl), 'el rival no toca');
no(L.tocar(s, 'ana', 'A', 0, pl), 'el jefe no toca si tiene compañeros');
assert.ok(L.tocar(s, 'ana', 'A', 0, { ana: pl.ana, carla: pl.carla }), 'el jefe solo sí');
no(L.tocar(s, 'beto', 'A', 25, pl), 'índice válido');
no(L.pasar(s, 'beto', 'A', pl), 'no se pasa sin acertar una');
s = L.tocar(s, 'beto', 'A', 0, pl); assert.deepEqual(s.toque, { i: 0, por: 'beto' });
no(L.tocar(s, 'beto', 'A', 1, pl), 'una a la vez');
no(L.destapar(s, 'beto', clave), 'solo destapa un jefe');
no(L.destapar(s, 'ana', 'AAAA'), 'clave válida');
s = L.destapar(s, 'carla', clave); // también el otro jefe
assert.equal(L.destapadas(s)[0], 'A'); assert.equal(s.hechas, 1); assert.equal(s.phase, 'adivinar'); assert.equal(L.historial(s)[0].a, 1);
assert.ok(L.puedePasar(s));

// Acierta 2 más: con «2» se puede tocar hasta 3; a la tercera acaba el turno
s = L.destapar(L.tocar(s, 'beto', 'A', 1, pl), 'ana', clave);
s = L.destapar(L.tocar(s, 'beto', 'A', 2, pl), 'ana', clave);
assert.equal(s.phase, 'pista'); assert.equal(s.equipo, 'B', 'tras número+1 aciertos, turno del rival');
assert.equal(L.quedan(s, 'A'), 6);

// B toca civil: se acaba el turno
s = L.darPista(s, 'carla', 'Sol', 1);
s = L.destapar(L.tocar(s, 'dani', 'B', 20, pl), 'carla', clave);
assert.equal(s.phase, 'pista'); assert.equal(s.equipo, 'A'); assert.equal(L.destapadas(s)[20], 'N');

// A toca una de B: se acaba el turno y B tiene una menos
s = L.darPista(s, 'ana', 'Luna', 0);
assert.equal(L.intentosQuedan(s), Infinity);
s = L.destapar(L.tocar(s, 'beto', 'A', 9, pl), 'ana', clave);
assert.equal(s.equipo, 'B'); assert.equal(L.quedan(s, 'B'), 7);

// B pasa tras una
s = L.darPista(s, 'carla', 'Río', 3);
s = L.destapar(L.tocar(s, 'dani', 'B', 10, pl), 'carla', clave);
s = L.pasar(s, 'dani', 'B', pl); assert.equal(s.phase, 'pista'); assert.equal(s.equipo, 'A');

// Asesino: pierde quien lo toca
let x = L.destapar(L.tocar(L.darPista(s, 'ana', 'Muerte', 1), 'beto', 'A', 24, pl), 'ana', clave);
assert.equal(x.phase, 'rondaEnd'); assert.equal(x.ganador, 'B'); assert.equal(x.motivo, 'asesino'); assert.equal(x.final, clave);
assert.deepEqual(x.score, { A: 0, B: 1 });

// Regalo: A destapa la última de B
let r = { ...s, destapadas: '...AAA...BBBBBBB.........'.replace(/\./g, '.') };
r = { ...r, destapadas: 'AAA......BBBBBBB.N.......' };
assert.equal(L.quedan(r, 'B'), 1);
r = L.destapar(L.tocar(L.darPista(r, 'ana', 'Pez', 1), 'beto', 'A', 16, pl), 'ana', clave);
assert.equal(r.ganador, 'B'); assert.equal(r.motivo, 'regalo');

// Otra ronda: cambian los jefes y las palabras
const o = L.otraRonda(x, pl, T, () => 0.9);
assert.equal(o.phase, 'clave'); assert.equal(o.ronda, 2); assert.deepEqual(o.jefes, { A: 'beto', B: 'dani' });
assert.equal(o.empieza, 'B'); assert.equal(o.dealer, 'dani'); assert.deepEqual(o.score, { A: 0, B: 1 });
assert.ok(L.palabrasDe(o).every((p) => !L.palabrasDe(x).includes(p)), 'palabras nuevas');
assert.notEqual(L.rondaKey(o), L.rondaKey(x));

// Gestión: repetir ronda (misma ronda, sin puntos), saltar turno, salida de un jefe
const rep = L.repetirRonda(s, pl, T);
assert.equal(rep.ronda, s.ronda); assert.notEqual(L.rondaKey(rep), L.rondaKey(s)); assert.deepEqual(rep.score, s.score);
assert.equal(L.saltarTurno(s).equipo, 'B');
const sin = { ...pl }; delete sin.ana;
assert.equal(L.afterPlayerLeft(s, sin, 'ana', T).jefes.A, 'beto', 'si se va un jefe, ronda nueva con otro');
const sinB = { ...pl }; delete sinB.beto;
assert.equal(L.afterPlayerLeft(s, sinB, 'beto', T), null, 'si se va un agente, se sigue');
assert.equal(L.afterPlayerLeft(s, { ana: pl.ana, beto: pl.beto }, 'carla', T).phase, 'lobby', 'equipo vacío');

// Partidas al azar: siempre acaban con un ganador y las cuentas cuadran
let partidas = 0;
for (let g = 0; g < 400; g++) {
  let st = L.claveLista(L.startGame(pl, { pistaEscrita: g % 2 === 0 }, T, azar), null);
  st = L.startGame(pl, { pistaEscrita: g % 2 === 0 }, T, azar);
  const k = L.generarClave(st.empieza, azar);
  st = L.claveLista(st, st.dealer);
  for (let paso = 0; paso < 200 && st.phase !== 'rondaEnd'; paso++) {
    const e = st.equipo;
    const ag = e === 'A' ? 'beto' : 'dani';
    if (st.phase === 'pista') { st = L.darPista(st, st.jefes[e], 'pista', Math.floor(azar() * 4)); assert.ok(st); continue; }
    if (L.puedePasar(st) && azar() < 0.2) { st = L.pasar(st, ag, e, pl); continue; }
    const libres = L.destapadas(st).map((c, i) => (c === '.' ? i : -1)).filter((i) => i >= 0);
    st = L.tocar(st, ag, e, libres[Math.floor(azar() * libres.length)], pl); assert.ok(st);
    st = L.destapar(st, st.jefes[azar() < 0.5 ? 'A' : 'B'], k); assert.ok(st);
    const d = L.destapadas(st);
    d.forEach((c, i) => { if (c !== '.') assert.equal(c, k[i]); });
  }
  assert.equal(st.phase, 'rondaEnd', 'la ronda acaba');
  const g2 = st.ganador;
  if (st.motivo !== 'asesino') assert.equal(L.quedan(st, g2), 0, 'el ganador tiene todo destapado');
  partidas++;
}
console.log(`Código Secreto: lógica OK (${partidas} rondas al azar)`);
