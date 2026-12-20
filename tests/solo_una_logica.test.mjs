// Reglas de Solo una (funciones puras). Ejecutar con: npm run test:logica
import * as L from '../src/juegos/solo-una/logica.js';
import { PALABRAS } from '../src/juegos/solo-una/palabras.js';
import assert from 'assert';

const T = PALABRAS.length;
const W = PALABRAS;
const pl = {
  ana: { name: 'Ana', team: 'J', joinedAt: 1 }, beto: { name: 'Beto', team: 'J', joinedAt: 2 },
  carla: { name: 'Carla', team: 'J', joinedAt: 3 }, dani: { name: 'Dani', team: 'J', joinedAt: 4 },
};
const no = (v, msg) => assert.equal(v, undefined, msg);
let seed = 11;
const azar = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

assert.ok(T >= 400, 'al menos 400 palabras');
assert.equal(new Set(W.map((p) => p.toLowerCase())).size, T, 'sin repetidas');

// Inicio
let s = L.startGame(pl, {}, T, azar);
assert.equal(s.phase, 'elegir'); assert.equal(s.adivina, 'ana'); assert.equal(s.mazo, 12); assert.equal(s.aciertos, 0);
assert.equal(L.cartaDe(s).length, 5); assert.equal(L.pistasPor(s), 1);
no(L.elegir(s, 'beto', 0), 'solo elige quien adivina');
no(L.elegir(s, 'ana', 5), 'número 1–5');
s = L.elegir(s, 'ana', 2); assert.equal(s.phase, 'pistas'); assert.equal(L.palabraDe(s, W), W[L.cartaDe(s)[2]]);

// Otra palabra
no(L.otraPalabra(s, 'ana', T), 'quien adivina no cambia la palabra');
let o = L.otraPalabra(s, 'beto', T); assert.equal(o.elegida, 3);
for (let i = 0; i < 4; i++) o = L.otraPalabra(o, 'beto', T, azar);
assert.equal(o.vistas, 1, 'tras las 5, carta nueva'); assert.equal(o.elegida, 0);

// Pistas (con la palabra fija para poder probar)
s = { ...s, carta: `${W.indexOf('Pingüino')},1,2,3,4`, elegida: 0 };
no(L.escribir(s, 'ana', 'frío', pl, W), 'quien adivina no escribe');
no(L.escribir(s, 'beto', '   ', pl, W), 'pista vacía');
s = L.escribir(s, 'beto', 'Hielo', pl, W); assert.equal(s.phase, 'pistas');
s = L.escribir(s, 'beto', 'Frac', pl, W); assert.equal(s.pistas.beto_0, 'Frac', 'se puede cambiar');
s = L.escribir(s, 'carla', 'frac', pl, W);
s = L.escribir(s, 'dani', 'pingüinos', pl, W);
assert.equal(s.phase, 'revisar');
assert.deepEqual(s.tachadas, { beto_0: 'igual', carla_0: 'igual', dani_0: 'palabra' }, 'iguales y parecidas a la palabra');
assert.equal(L.validas(s).length, 0);

// Revisar
no(L.tachar(s, 'ana', 'beto_0'), 'quien adivina no revisa');
let r = L.tachar(s, 'beto', 'beto_0'); assert.equal(r.tachadas.beto_0, undefined, 'se recupera');
r = L.tachar(r, 'carla', 'beto_0'); assert.equal(r.tachadas.beto_0, 'mano');
assert.equal(L.ensenar(s, 'beto').result.tipo, 'sinPistas', 'sin pistas válidas, la carta se pierde');
r = L.tachar(s, 'beto', 'carla_0');
no(L.ensenar(r, 'ana'), 'no las enseña quien adivina');
r = L.ensenar(r, 'beto'); assert.equal(r.phase, 'adivinar'); assert.deepEqual(L.validas(r).map((p) => p.t), ['frac']);

// Adivinar: acierto (sin tildes ni mayúsculas, plural)
no(L.adivinar(r, 'beto', 'pingüino', W), 'solo adivina quien toca');
let a = L.adivinar(r, 'ana', '  PINGUINOS ', W);
assert.equal(a.result.tipo, 'acierto'); assert.equal(a.aciertos, 1); assert.equal(a.mazo, 12);
// Fallo: se pierde también la siguiente; darla por buena lo deshace
let f = L.adivinar(r, 'ana', 'foca', W);
assert.equal(f.result.tipo, 'fallo'); assert.equal(f.mazo, 11); assert.equal(f.result.castigo, 'carta');
no(L.darPorBuena(f, 'ana'), 'no se la da por buena quien adivina');
const b = L.darPorBuena(f, 'carla'); assert.equal(b.aciertos, 1); assert.equal(b.mazo, 12); assert.equal(b.result.tipo, 'acierto');
// Fallo en la última carta: se pierde un acierto
const u = L.adivinar({ ...r, mazo: 0, aciertos: 3 }, 'ana', 'foca', W);
assert.equal(u.aciertos, 2); assert.equal(u.result.castigo, 'acierto');
assert.equal(L.darPorBuena(u, 'beto').aciertos, 4);
// Pasar
const p = L.pasar(r, 'ana'); assert.equal(p.result.tipo, 'paso'); assert.equal(p.mazo, 12); assert.equal(p.aciertos, 0);

// Siguiente carta: rota quien adivina
let n = L.siguiente(a, pl, T, azar);
assert.equal(n.phase, 'elegir'); assert.equal(n.adivina, 'beto'); assert.equal(n.n, 2); assert.equal(n.mazo, 11);
assert.equal(n.hist.c1.r, 'acierto');
assert.equal(L.siguiente({ ...a, mazo: 0 }, pl, T).phase, 'gameEnd');

// Tres jugadores: dos pistas cada uno
const tres = { ana: pl.ana, beto: pl.beto, carla: pl.carla };
let t3 = L.elegir(L.startGame(tres, {}, T, azar), 'ana', 0);
assert.equal(L.pistasPor(t3), 2);
no(L.escribir(t3, 'beto', 'una', tres, W), 'hacen falta dos');
t3 = L.escribir(t3, 'beto', ['uno', 'dos'], tres, W);
t3 = L.escribir(t3, 'carla', ['dos', 'tres'], tres, W);
assert.equal(t3.phase, 'revisar'); assert.equal(L.validas(t3).length, 2);

// Seguir sin esperar y salidas
let e = L.escribir(L.elegir(L.startGame(pl, {}, T, azar), 'ana', 0), 'beto', 'x', pl, W);
assert.equal(L.seguirSinEsperar(e, W).phase, 'revisar');
const sinDani = { ana: pl.ana, beto: pl.beto, carla: pl.carla };
const e2 = L.escribir(e, 'carla', 'y', pl, W);
assert.equal(L.afterPlayerLeft(e2, sinDani, 'dani', T, W).phase, 'revisar', 'si se va el que faltaba, se sigue');
const sinAna = { beto: pl.beto, carla: pl.carla, dani: pl.dani };
const re = L.afterPlayerLeft(e, sinAna, 'ana', T, W);
assert.equal(re.phase, 'elegir'); assert.notEqual(re.adivina, 'ana'); assert.equal(re.n, e.n);
assert.equal(L.afterPlayerLeft(e, { ana: pl.ana, beto: pl.beto }, 'carla', T, W).phase, 'lobby');

assert.equal(L.valoracion(13), '¡Puntuación perfecta! ¿Podéis repetirlo?');
assert.equal(L.valoracion(5), 'Es un buen comienzo. ¡Volved a intentarlo!');

// Partidas al azar: siempre se juegan exactamente las 13 cartas (contando las perdidas por fallo)
for (let g = 0; g < 300; g++) {
  const jug = Object.fromEntries(Object.entries({ ...pl, eva: { name: 'Eva', team: 'J', joinedAt: 5 } }).slice(0, 3 + (g % 3)));
  let st = L.startGame(jug, {}, T, azar);
  let jugadas = 0; let perdidas = 0;
  for (let paso = 0; paso < 400 && st.phase !== 'gameEnd'; paso++) {
    if (st.phase === 'elegir') st = L.elegir(st, st.adivina, Math.floor(azar() * 5));
    else if (st.phase === 'pistas') {
      for (const u of L.escritores(st)) st = L.escribir(st, u, L.clavesDe(st, u).map(() => ['sol', 'mar', 'luz', 'pan'][Math.floor(azar() * 4)]), jug, W) || st;
    } else if (st.phase === 'revisar') st = L.ensenar(st, L.escritores(st)[0]);
    else if (st.phase === 'adivinar') {
      const x = azar();
      st = x < 0.4 ? L.adivinar(st, st.adivina, L.palabraDe(st, W), W) : x < 0.8 ? L.adivinar(st, st.adivina, 'nada', W) : L.pasar(st, st.adivina);
    } else if (st.phase === 'resultado') {
      jugadas++; if (st.result.castigo === 'carta') perdidas++;
      st = L.siguiente(st, jug, T, azar);
    }
    assert.ok(st, `paso ${paso} sin estado`);
  }
  assert.equal(st.phase, 'gameEnd');
  assert.equal(jugadas + perdidas, 13, 'se gastan las 13 cartas');
  assert.ok(st.aciertos >= 0 && st.aciertos <= 13);
}
console.log('Solo una: lógica OK (300 partidas al azar)');
