// Dune: La guerra de Arrakis (compañero de mesa). Ejecutar con: npm run test:logica
import * as L from '../src/juegos/dune/logica.js';
import { FILAS_ESPECIA } from '../src/juegos/dune/datos.js';
import assert from 'assert';

const P4 = { a: { name: 'Ana', team: 'A' }, b: { name: 'Beto', team: 'A' }, c: { name: 'Carla', team: 'H' }, d: { name: 'Dani', team: 'H' } };
const P2 = { a: { name: 'Ana', team: 'A' }, c: { name: 'Carla', team: 'H' } };
const cuenta = (ds) => ds.reduce((o, d) => { const k = `${d.p}:${d.c}`; o[k] = (o[k] || 0) + 1; return o; }, {});
// Simula Firebase: sin null, sin vacíos
const fb = (s) => JSON.parse(JSON.stringify(s, (k, v) => (v === null || (v && typeof v === 'object' && !Array.isArray(v) && !Object.keys(v).length) || (Array.isArray(v) && !v.length) ? undefined : v)));
const paso = (s, fn) => { const r = fn(fb(s)); assert.ok(r, 'la acción debería valer'); return r; };

// ---------- asientos (de móviles) y personas por bando ----------
assert.equal(L.faltanFacciones(P4), null);
assert.match(L.faltanFacciones({ a: { team: 'A' }, b: { team: 'A' } }), /Harkonnen/);
assert.equal(L.faltanFacciones({ m: { team: 'M' } }), null, 'un solo móvil para todos');
assert.deepEqual(L.bandosDe(P4, 'a'), ['A']);
assert.deepEqual(L.bandosDe({ m: { team: 'M' } }, 'm'), ['A', 'H']);
assert.deepEqual(L.movilesConObjetivo({ ...P4, m: { team: 'M' } }).sort(), ['a', 'b', 'm']);
// Las reglas dependen de las personas (opción de la sala), no de los móviles
assert.deepEqual(L.startGame(P2, {}).comp, { A: true, H: true }, '4 personas con 2 móviles');
assert.deepEqual(L.startGame(P4, { jugA: 1, jugH: 2 }).comp, { A: false, H: true });

// ---------- reparto de dados (ejemplo del reglamento) ----------
// Harkonnen compartida: 3 Estrategia, 2 Despliegue, 1 Liderazgo, 2 Mentat
let ds = L.repartir('H', { est: 3, des: 2, lid: 1, men: 2 }, true);
assert.equal(ds.length, 8);
assert.deepEqual(cuenta(ds), { 'CO:est': 2, 'CO:des': 2, 'HH:lid': 1, 'HH:men': 2, 'HH:cas': 1 });
assert.equal(ds.find((d) => d.cambio).cambio, 'est', 'la tercera Estrategia se cambia a Casa');
// Atreides compartida: 1 hueco por resultado
ds = L.repartir('A', { lid: 2, est: 1, men: 1 }, true);
assert.deepEqual(cuenta(ds), { 'FR:est': 1, 'HA:men': 1, 'HA:lid': 1, 'FR:lid': 1 });
ds = L.repartir('A', { cas: 3, est: 1 }, true);
assert.equal(ds.length, 4);
assert.equal(ds.filter((d) => d.p === 'HA').length, 2, 'lo más igualado posible');
assert.equal(ds.filter((d) => d.cambio).length, 2);
// Tablero de 2 (un solo jugador): 2 huecos Atreides; el sobrante va al de más huecos libres
ds = L.repartir('A', { lid: 3, est: 1 }, false);
assert.deepEqual(cuenta(ds), { 'HA:lid': 2, 'HA:est': 1, 'HA:des': 1 });

// ---------- una ronda completa ----------
let s = L.startGame(P4, { jugA: 2, jugH: 2 });
assert.deepEqual(s.comp, { A: true, H: true });
assert.equal(L.dadosHarkonnen(s), 8 - FILAS_ESPECIA[0].dados);
s = paso(s, (x) => L.empezarRonda(x));
assert.equal(s.paso, 'inicio'); assert.equal(s.ronda, 1);
s = paso(s, L.siguientePaso); s = paso(s, L.siguientePaso);
assert.equal(s.paso, 'dados');
assert.equal(L.siguientePaso(fb(s)), undefined, 'sin dados no se avanza');
assert.equal(L.ponerTirada(fb(s), 'A', { lid: 2 }), undefined, 'tienen que ser 4');
s = paso(s, (x) => L.ponerTirada(x, 'A', { lid: 1, est: 1, des: 1, men: 1 }));
s = paso(s, (x) => L.ponerTirada(x, 'H', { lid: 2, est: 2, des: 2, men: 1, cas: 1 }));
// Token BG Atreides: al resultado con menos dados de su tablero
assert.deepEqual(L.carasBG(L.norm(s), 'HA'), ['cas']);
assert.equal(L.usarBG(fb(s), 'HA', 'lid'), undefined);
s = paso(s, (x) => L.usarBG(x, 'HA', 'cas'));
assert.equal(s.bg.A, 0); assert.equal(L.sinUsar(s, 'A'), 5);
s = paso(s, L.siguientePaso);
assert.equal(s.paso, 'acciones'); assert.equal(s.turno, 'A');
assert.equal(L.puedePoderDesierto(L.norm(s)), true, '5 < 8');

// Paul al Tanque (3-4 jugadores: 4 casillas) y Jessica empuja
s = paso(s, (x) => L.alTanque(x, 'paul'));
assert.equal(s.lideres.paul.t, 4);
s = paso(s, (x) => L.alTanque(x, 'jessica'));
assert.deepEqual([s.lideres.jessica.t, s.lideres.paul.t], [4, 3]);
assert.equal(L.alTanque(fb(s), 'stilgar').lideres.stilgar.t, 4, 'Fremen tiene su propio Tanque');

// Turnos: no se puede gastar fuera de turno
const dH = L.listaDados(L.norm(s), 'H')[0].k;
assert.equal(L.gastar(fb(s), 'H', dH), undefined);
const dA = L.listaDados(L.norm(s), 'A')[0].k;
s = paso(s, (x) => L.gastar(x, 'A', dA, { lider: 'stilgar' }));
assert.equal(s.turno, 'H'); assert.equal(s.lideres.stilgar.g, true);
assert.deepEqual([s.lideres.jessica.t, s.lideres.paul.t], [3, 2], 'el Tanque avanza al gastar un dado Atreides');
// Los Harkonnen gastan: el Tanque Atreides no se mueve
s = paso(s, (x) => L.gastar(x, 'H', dH, { motivo: 'carta' }));
assert.deepEqual([s.lideres.jessica.t, s.lideres.paul.t], [3, 2]);
// Poder del desierto: no gasta dado ni avanza el Tanque
s = paso(s, L.poderDesierto);
assert.equal(s.turno, 'H'); assert.deepEqual([s.lideres.jessica.t, s.lideres.paul.t], [3, 2]);
// Agotamos dados: H 7 sin usar, A 4
for (let i = 0; i < 30 && s.paso === 'acciones'; i++) {
  const n = L.norm(s);
  const f = n.turno;
  const libre = L.listaDados(n, f).find((d) => !d.u);
  s = libre ? paso(s, (x) => L.gastar(x, f, libre.k)) : paso(s, L.pasar);
}
assert.equal(s.paso, 'peligros');
assert.equal(s.lideres.paul.e, 'activo', 'Paul ha salido del Tanque');
assert.equal(L.sinUsar(L.norm(s), 'H'), 0);

// Deshacer
const antes = L.norm(s);
s = paso(s, L.siguientePaso);
assert.equal(s.paso, 'cosecha');
s = paso(s, L.deshacer);
assert.equal(s.paso, antes.paso);

// ---------- cosecha y vetos ----------
s = paso(s, L.siguientePaso);
let c = L.calcularCosecha(s, { desierto: 2, profundo: 1, dec: { choam: 'm', guild: 'b', land: 'b' } });
assert.equal(c.total, 4); assert.equal(c.sobra, 2); assert.deepEqual(c.errores, []);
assert.ok(L.calcularCosecha(s, { desierto: 1, dec: { choam: 's' } }).errores.length, 'no se puede subir más');
assert.ok(L.calcularCosecha(s, { desierto: 1, dec: { choam: 'm' } }).errores.length, 'falta especia');
s = paso(s, (x) => L.cosechar(x, { desierto: 2, profundo: 1, dec: { choam: 'm', guild: 'b', land: 'b' }, acopio: false, guardar: true }));
assert.deepEqual(s.imp, { choam: 0, guild: 1, land: 1 });
assert.deepEqual(s.vetos, { choam: false, guild: true, land: true }, 'FAQ 3.1: todos los vetos de los que bajan');
assert.equal(s.reserva, 1);
assert.equal(s.paso, 'final');
assert.equal(L.dadosHarkonnen(L.norm(s)), 8 - FILAS_ESPECIA[1].dados);
s = paso(s, L.empezarRonda);
assert.equal(s.ronda, 2); assert.equal(s.lideres.stilgar.g, false, 'se refrescan las cartas');
// Acopio: +1 Supremacía y entra Thufir (paso 1)
s = paso(s, (x) => L.irAPaso(x, 'cosecha'));
c = L.calcularCosecha(s, { desierto: 4, dec: {}, acopio: true });
assert.equal(c.total, 5, 'cuenta la Reserva');
s = paso(s, (x) => L.cosechar(x, { desierto: 4, dec: {}, acopio: true }));
assert.equal(s.sup, 1); assert.equal(s.lideres.thufir.e, 'activo'); assert.equal(s.reserva, 0);
assert.deepEqual(s.imp, { choam: 1, guild: 2, land: 2 });

// ---------- marcadores e hitos ----------
s = paso(s, (x) => L.sumarSup(x, 3));
assert.equal(s.bg.A, 1, 'Supremacía 4: +1 BG Atreides');
s = paso(s, (x) => L.sietchDestruido(x, 2));
assert.equal(s.sup, 6); assert.equal(s.lideres.feyd.e, 'activo'); assert.equal(s.lideres.rabban.e, 'fuera');
s = paso(s, (x) => L.reclamar(x, { k: 2, j: 1 }));
s = paso(s, (x) => L.reclamar(x, { k: 1 }));
assert.equal(L.reclamar(fb(s), { k: 1 }), undefined, 'máx. 2 por ronda');
assert.equal(s.lideres.muaddib.e, 'activo'); assert.equal(s.lideres.paul.e, 'fuera');
s = paso(s, (x) => L.estacion(x, 's'));
s = paso(s, (x) => L.asentamientoDestruido(x, 'carthag'));
assert.deepEqual(s.pres, { k: 5, s: 3, j: 3 });
assert.equal(s.lideres.chani.e, 'activo'); assert.equal(s.lideres.rmjessica.e, 'activo'); assert.equal(s.lideres.jessica.e, 'fuera');
assert.equal(L.asentamientoDestruido(fb(s), 'carthag'), undefined, 'no dos veces');
assert.equal(L.puedeAtomicas(L.norm(s)), false);
s = paso(s, (x) => L.asentamientoDestruido(x, 'arrakeen'));
assert.equal(s.pres.k, 8); assert.equal(s.arrakeen, true); assert.equal(s.lideres.alia.e, 'activo');
assert.ok(L.cumpleObjetivo({ k: 7, s: 6, j: 5 }, s.pres)); assert.ok(!L.cumpleObjetivo({ k: 7, s: 7, j: 5 }, s.pres));
s = paso(s, (x) => L.detonarAtomicas(x, 'roca'));
assert.equal(L.detonarAtomicas(fb(s), 'muralla'), undefined, 'una sola vez');
// Thufir → Mohiam (+1 BG Harkonnen)
s = paso(s, L.retirarThufir);
assert.equal(s.lideres.mohiam.e, 'activo'); assert.equal(s.bg.H, 1);
// Conos de silencio
s = paso(s, (x) => L.usarCono(x, 'A', 1000));
assert.equal(s.conos.A, 2); assert.equal(L.usarCono(fb(s), 'H', 2000), undefined, 'ya hay uno en marcha');
s = paso(s, L.acabarCono);
// Victoria Harkonnen al llegar a 10
s = paso(s, (x) => L.sumarSup(x, 5));
assert.equal(s.phase, 'gameEnd'); assert.equal(s.fin.f, 'H');
s = paso(s, L.deshacer);
assert.equal(s.phase, 'juego', 'se puede deshacer una victoria por error');
// Quién conoce el Objetivo
s = paso(s, (x) => L.marcarObjetivo(x, 'a', true));
s = paso(s, (x) => L.anotarConocen(x, ['a', 'b']));
assert.deepEqual(Object.keys(s.conocen).sort(), ['a', 'b']); assert.equal(s.dealer, 'a');
s = paso(s, (x) => L.marcarObjetivo(x, 'b', false));
assert.equal(s.dealer, 'b'); assert.equal(Object.keys(s.conocen).length, 2, 'pasarlo no borra quién lo conoce');
s = paso(s, (x) => L.anotarConocen(x, ['a'], false));
assert.deepEqual(Object.keys(s.conocen), ['b']);
s = paso(s, (x) => L.declararVictoria(x, 'A', 'Objetivo cumplido'));
assert.equal(L.revelarObjetivo(fb(s), { k: 7, s: 6, j: 5 }).objRevelado.k, 7);

// ---------- partida a 2: tableros de 2 y Tanques de 3 y 5 ----------
let t = L.startGame(P2, { jugA: 1, jugH: 1 });
assert.deepEqual(t.comp, { A: false, H: false });
t = paso(t, L.empezarRonda); t = paso(t, (x) => L.irAPaso(x, 'dados'));
t = paso(t, (x) => L.ponerTirada(x, 'A', { cas: 4 }));
assert.deepEqual(cuenta(L.listaDados(L.norm(t), 'A')), { 'HA:cas': 2, 'HA:lid': 1, 'HA:est': 1 });
t = paso(t, (x) => L.alTanque(x, 'stilgar'));
t = paso(t, (x) => L.alTanque(x, 'paul'));
assert.deepEqual([t.lideres.paul.t, t.lideres.stilgar.t], [3, 2], 'un solo Tanque Atreides de 3');
t = paso(t, (x) => L.alTanque(x, 'baron'));
assert.equal(t.lideres.baron.t, 5);

console.log('dune_logica: OK');
