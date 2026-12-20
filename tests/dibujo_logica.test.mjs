// Reglas de Dibujo telefónico (funciones puras). Ejecutar con: npm run test:logica
import * as L from '../src/juegos/dibujo-telefonico/logica.js';
import { PALABRAS } from '../src/juegos/dibujo-telefonico/palabras.js';
import assert from 'assert';

const no = (v, msg) => assert.equal(v, undefined, msg);
const jugadores = (n) => Object.fromEntries(Array.from({ length: n }, (_, i) => [`u${i}`, { name: `J${i}`, team: 'J', joinedAt: i }]));

assert.ok(PALABRAS.length >= 250);
assert.equal(new Set(PALABRAS.map((p) => p.toLowerCase())).size, PALABRAS.length, 'sin repetidas');
assert.deepEqual([4, 5, 6, 7, 12].map(L.paginas), [4, 4, 6, 6, 12]);
assert.equal(L.startGame(jugadores(3)).phase, 'lobby', 'mínimo 4');

// Reparto de páginas para 4–12: en cada paso cada uno trabaja en un cuaderno distinto, nunca en el suyo
// salvo la primera página con N par; los autores se alternan y la última página es texto
for (let n = 4; n <= 12; n++) {
  const s = L.startGame(jugadores(n));
  assert.equal(s.P, L.paginas(n)); assert.equal(L.tipoDe(s.P), 'texto', `N=${n}: acaba en texto`);
  for (let j = 0; j <= s.P; j++) {
    const libros = Array.from({ length: n }, (_, p) => L.libroDe(s, p, j));
    assert.equal(new Set(libros).size, n, `N=${n} paso ${j}: un cuaderno por jugador`);
    for (let p = 0; p < n; p++) {
      const b = L.libroDe(s, p, j);
      assert.equal(L.autor(s, b, j), `u${p}`, 'autor y cuaderno cuadran');
      if (j > 1 || (j === 1 && n % 2)) assert.notEqual(b, p, `N=${n} paso ${j}: no te toca tu cuaderno`);
    }
  }
  for (let b = 0; b < n; b++) {
    const autores = Array.from({ length: s.P }, (_, k) => L.autor(s, b, k + 1));
    assert.equal(new Set(autores).size, s.P, `N=${n}: cada página del cuaderno ${b} la hace alguien distinto`);
    if (n % 2 === 0) assert.equal(autores[0], `u${b}`, 'con N par, el dueño dibuja primero');
    else assert.ok(!autores.includes(`u${b}`), 'con N impar, el dueño no toca su cuaderno');
  }
}

// Palabras para elegir: tres por jugador, sin coincidir entre jugadores
const s5 = L.startGame(jugadores(5), {}, () => 0.3);
const todas = Array.from({ length: 5 }, (_, p) => L.opciones(s5, p, PALABRAS.length));
assert.equal(new Set(todas.flat()).size, 15, 'quince palabras distintas');
assert.deepEqual(L.opciones(s5, 2, PALABRAS.length), todas[2], 'siempre las mismas (con la misma semilla)');
assert.notDeepEqual(L.opciones(s5, 2, PALABRAS.length, 1), todas[2], '«Otras tres»');

// Entregar y avanzar
const pl = jugadores(4);
let s = L.startGame(pl);
assert.equal(s.phase, 'jugar'); assert.equal(s.paso, 0);
no(L.entregar(s, 'u0', 1), 'solo el paso en curso');
no(L.entregar(s, 'zz', 0), 'solo quien juega');
s = L.entregar(s, 'u0', 0); no(L.entregar(s, 'u0', 0), 'una vez');
no(L.seguirSinEsperar(s, 1), 'el paso que se ve');
for (const u of ['u1', 'u2', 'u3']) s = L.entregar(s, u, 0);
assert.equal(s.paso, 1); assert.equal(s.hechos, null);
s = L.seguirSinEsperar(L.entregar(s, 'u1', 1), 1); assert.equal(s.paso, 2, 'seguir sin esperar');
// Sale u3: sus páginas se quedan en blanco y se sigue sin esperarle
s = L.entregar(L.entregar(s, 'u0', 2), 'u1', 2);
s = L.entregar(s, 'u2', 2);
assert.equal(s.paso, 2);
const sin3 = { ...pl }; delete sin3.u3;
s = L.afterPlayerLeft(s, sin3, 'u3'); assert.equal(s.paso, 3, 'al salir el que faltaba, se pasa');
assert.deepEqual(L.activos(s), ['u0', 'u1', 'u2']);
for (const u of L.activos(s)) s = L.entregar(s, u, 3);
for (const u of L.activos(s)) s = L.entregar(s, u, 4);
assert.equal(s.phase, 'galeria'); assert.deepEqual(s.ver, { l: 0, p: 0 });

// Página anterior que hay (saltando las que faltan)
const dt = { u0: { [L.claveDe(s, 0)]: '7', [L.claveDe(s, 1)]: '0abcd' } };
assert.deepEqual(L.anteriorQueHay(dt, s, 0, 2), { j: 1, v: '0abcd', tipo: 'dibujo', salto: false });
assert.deepEqual(L.anteriorQueHay({ u0: { [L.claveDe(s, 0)]: '7' } }, s, 0, 2), { j: 0, v: '7', tipo: 'palabra', salto: true });
assert.equal(L.anteriorQueHay({}, s, 0, 2), null);

// Galería: página a página, cuaderno a cuaderno
let g = s;
let pasos = 0;
while (g.phase === 'galeria') { g = L.siguientePagina(g); pasos++; }
assert.equal(pasos, 4 * 5, '4 cuadernos de 5 páginas'); assert.equal(g.phase, 'gameEnd');
no(L.paginaAnterior(s), 'no hay antes de la primera');
assert.deepEqual(L.paginaAnterior({ ...s, ver: { l: 1, p: 0 } }).ver, { l: 0, p: 4 });
assert.equal(L.paginaAnterior(g).phase, 'galeria', 'desde el final se vuelve a la galería');
assert.deepEqual(L.mover(g, 2, 0).ver, { l: 2, p: 0 });
const otra = L.otraPartida(g, pl); assert.equal(otra.phase, 'jugar'); assert.notEqual(otra.gameId, g.gameId);

// Dibujos: codificar y decodificar
const trazos = [{ c: 0, pts: [[0, 0], [1000, 1000], [500, 3]] }, { c: 2, pts: [[10, 20]] }];
assert.deepEqual(L.decodeDibujo(L.encodeDibujo(trazos)), trazos);
assert.deepEqual(L.decodeDibujo(''), []);
assert.ok(L.MAX_PUNTOS * 4 + 400 < 40000, 'un dibujo lleno cabe en las reglas de Firebase');
assert.equal(L.limpiarTexto('  un   gato  '), 'un gato');

// Partidas al azar de 4 a 12 con despistes: siempre se llega a la galería
for (let k = 0; k < 200; k++) {
  const n = 4 + (k % 9);
  const jp = jugadores(n);
  let st = L.startGame(jp);
  for (let i = 0; i < 100 && st.phase === 'jugar'; i++) {
    const j = st.paso;
    for (const u of L.activos(st)) if (Math.random() < 0.9) st = L.entregar(st, u, j) || st;
    if (st.phase === 'jugar' && st.paso === j) st = L.seguirSinEsperar(st, j) || L.entregar(st, L.activos(st)[0], j);
  }
  assert.equal(st.phase, 'galeria', `N=${n}`);
}
console.log('Dibujo telefónico: lógica OK (reparto de 4 a 12 y 200 partidas al azar)');
