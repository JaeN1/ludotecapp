// Reglas de Perudo (funciones puras). Ejecutar con: npm run test:logica
import * as L from '../src/juegos/perudo/logica.js';
import ficha from '../src/juegos/perudo/ficha.js';
import assert from 'assert';

const players = (...ns) => Object.fromEntries(ns.map((n, i) => [n, { name: n, team: 'J', joinedAt: i }]));
const no = (v, msg) => assert.equal(v, undefined, msg);

// Firebase rechaza cualquier `undefined` en lo que se escribe…
function sinUndefined(v, ruta = 'state') {
  if (v === undefined) assert.fail(`undefined en ${ruta}`);
  if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) sinUndefined(x, `${ruta}.${k}`);
  return v;
}
// …y lo que se lee de vuelta llega sin nulos ni objetos vacíos
function limpio(v) {
  if (v === null || typeof v !== 'object') return v;
  const out = {};
  for (const [k, x] of Object.entries(v)) { const c = limpio(x); if (c !== null && c !== undefined) out[k] = c; }
  return Object.keys(out).length ? out : null;
}
const red = (s, que = 'acción rechazada') => { assert.ok(s, que); return limpio(sinUndefined(s)); };

// Azar repetible
let semilla = 11;
const azar = (n) => { semilla = (semilla * 1103515245 + 12345) % 2147483648; return Math.floor((semilla / 2147483648) * n); };
const alguno = (xs) => xs[azar(xs.length)];

// Tira por todos (o pone en la mesa los dados que se digan) y abre las apuestas. Devuelve [estado, secretos]
function tirar(s, mesa) {
  const quien = alguno(L.orderOf(s));
  s = red(L.claimDeal(s, quien));
  no(L.claimDeal(s, L.orderOf(s)[0]), 'solo tira uno');
  let sec = L.repartir(s, azar);
  if (mesa) {
    const o = L.orderOf(s);
    const partes = L.partir(o.flatMap((u) => mesa[u] || []), o.length, azar);
    sec = Object.fromEntries(o.map((u, i) => [u, { dados: (mesa[u] || []).join(','), parte: partes[i] }]));
  }
  return [red(L.startBid(s, quien)), sec];
}
const apostar = (s, ...as) => as.reduce((t, [n, v]) => red(L.apostar(t, t.turn, n, v), `${t.turn} apuesta ${n}×${v}`), s);
// Duda (o calza) `uid` y destapa con la parte de `otro`
function levantar(s, sec, uid, otro, tipo = 'dudar') {
  const k = L.apuestasDe(s).length;
  s = red(L[tipo](s, uid, sec[uid].parte, k), tipo);
  assert.equal(s.phase, 'destapar');
  no(L.destapar(s, uid, sec[uid].parte), 'la misma parte dos veces no destapa');
  return red(L.destapar(s, otro, sec[otro].parte), 'destapar');
}
// Partida con los dados que se digan
const partida = (dados, cfg = {}, extra = {}) => {
  const s = L.startGame(players(...Object.keys(dados)), cfg, () => 0);
  return red({ ...s, dados, ...extra });
};
const min = (s, v, uid = s.turn) => L.minimo(s, uid, v);

// ---------- empezar ----------
let s = L.startGame(players('a', 'b', 'c'), {}, () => 1);
assert.equal(s.phase, 'tirar'); assert.equal(s.abre, 'b', 'el primero sale al azar');
assert.deepEqual(s.dados, { a: 5, b: 5, c: 5 }); assert.equal(L.totalDados(s), 15);
assert.equal(L.startGame(players('a')).phase, 'lobby');
assert.equal(ficha.asientos.max, 6); assert.equal(ficha.asientos.min, 2);
assert.deepEqual(ficha.opciones.map((o) => o.id), ['calza', 'ocultar']);

// ---------- destapar con dos partes cualesquiera ----------
for (let n = 2; n <= 6; n++) {
  const dados = Array.from({ length: n * 5 }, () => 1 + azar(6));
  const partes = L.partir(dados, n, azar);
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (i !== j) assert.deepEqual(L.juntar(i, partes[i], j, partes[j]), dados, `${i} y ${j} de ${n}`);
}
// Con una parte sola no se sabe nada: cada cifra sale igual de a menudo sea cual sea el dado
for (let x = 0; x < 6; x++) {
  for (let d = 1; d <= 6; d++) {
    const cifras = Array.from({ length: 7 }, (_, p) => L.partir([d], 6, () => p)[x]);
    assert.equal(new Set(cifras).size, 7, `jugador ${x}, dado ${d}`);
  }
}
// El azar de verdad no está sesgado (6 caras, 60.000 tiradas)
const caras = Array(6).fill(0);
for (let i = 0; i < 60000; i++) caras[L.azarSeguro(6)]++;
assert.ok(caras.every((c) => Math.abs(c - 10000) < 500), `caras ${caras}`);

// ---------- apostar: subir cantidad o valor ----------
s = partida({ a: 5, b: 5, c: 5, d: 5 });
[s] = tirar(s);
assert.equal(s.phase, 'apostar'); assert.equal(s.turn, 'a');
no(L.apostar(s, 'b', 5, 4), 'no es su turno');
no(L.apostar(s, 'a', 3, 1), 'no se abre con Pacos');
no(L.apostar(s, 'a', 0, 4)); no(L.apostar(s, 'a', 2.5, 4)); no(L.apostar(s, 'a', 2, 7));
no(L.apostar(s, 'a', 21, 4), 'no hay tantos dados');
no(L.dudar(s, 'a', '0'.repeat(20), 0), 'no se puede dudar sin apuesta');
// Reglamento: tras «cinco 4» valen «cinco 5» o «seis 3»
s = apostar(s, [5, 4]);
assert.equal(s.turn, 'b');
assert.deepEqual([2, 3, 4, 5, 6, 1].map((v) => min(s, v)), [6, 6, 6, 5, 5, 3]);
no(L.apostar(s, 'b', 5, 4), 'hay que subir'); no(L.apostar(s, 'b', 5, 3)); no(L.apostar(s, 'b', 4, 6), 'nunca menos dados');
assert.ok(L.apostar(s, 'b', 5, 5)); assert.ok(L.apostar(s, 'b', 6, 3)); assert.ok(L.apostar(s, 'b', 9, 2), 'se puede subir de golpe');

// ---------- Pacos ----------
const tras = (n, v) => ({ ...s, apuestas: `a:${n}:${v}`, dados: { a: 5, b: 5, c: 5, d: 5 } });
assert.equal(min(tras(7, 4), 1), 4, 'siete 4 → 4 Pacos (7/2 = 3,5)');
assert.equal(min(tras(9, 4), 1), 5, 'nueve 4 → 5 Pacos');
assert.equal(min(tras(8, 6), 1), 4, 'ocho 6 → 4 Pacos');
assert.equal(min(tras(11, 3), 1), 6, 'once 3 → 6 Pacos');
assert.equal(min(tras(1, 3), 1), 1);
assert.equal(min(tras(4, 1), 5), 9, 'cuatro Pacos → nueve de otro valor (4 × 2 + 1)');
assert.equal(min(tras(3, 1), 2), 7, 'tres Pacos → siete');
assert.equal(min(tras(4, 1), 1), 5, 'cuatro Pacos → cinco Pacos');
// Cuando ya no se puede subir más, solo queda dudar
assert.ok(L.opciones(tras(20, 1), 'b').every((o) => o.min === null));
assert.deepEqual(L.opciones(tras(20, 6), 'b').filter((o) => o.min !== null), [{ v: 1, min: 10 }]);

// ---------- ejemplo del reglamento: 4 × 4, 6 × 4, 4 Pacos, 9 × 5… ¡Dudo! Hay nueve: pierde quien duda ----------
let sec;
const mesa = { alejandra: [5, 1, 2, 3, 4], cristobal: [5, 1, 6, 6, 2], fran: [1, 1, 3, 4, 4], raquel: [5, 5, 2, 3, 6], raul: [1, 4, 6, 2, 2] };
[s, sec] = tirar(partida({ alejandra: 5, cristobal: 5, fran: 5, raquel: 5, raul: 5 }), mesa);
s = apostar(s, [4, 4], [6, 4], [4, 1], [9, 5]);
assert.equal(s.turn, 'raul');
no(L.dudar(s, 'fran', sec.fran.parte, 4), 'solo duda a quien le toca');
no(L.dudar(s, 'raul', sec.raul.parte, 3), 'la apuesta ha cambiado mientras pulsaba');
no(L.dudar(s, 'raul', '123', 4), 'parte que no es de esta mesa');
s = levantar(s, sec, 'raul', 'alejandra');
assert.equal(s.phase, 'resultado');
assert.deepEqual([s.result.hay, s.result.iguales, s.result.pacos], [9, 4, 5]);
assert.equal(s.result.pierde, 'raul'); assert.equal(s.dados.raul, 4); assert.equal(s.dados.raquel, 5);
for (const [u, ds] of Object.entries(mesa)) assert.equal(s.result.mesa[u], ds.join(','), `dados de ${u}`);
assert.deepEqual(L.ordenDestape(s), ['raul', 'alejandra', 'cristobal', 'fran', 'raquel'], 'empieza quien duda y acaba quien apostó');
assert.equal(L.textoHay(s.result), 'Hay 9 cincos (4 + 5 Pacos): la apuesta era buena.');
assert.equal(L.textoVeredicto(s.result, (u) => u), 'raul pierde un dado');
s = red(L.siguienteRonda(s));
assert.equal(s.round, 2); assert.equal(s.abre, 'raul', 'abre quien perdió el dado'); assert.equal(s.result, undefined); assert.equal(s.apuestas, undefined);

// Por uno menos: pierde quien apostó y abre él
[s, sec] = tirar(partida({ a: 5, b: 5, c: 5 }), { a: [4, 4, 2, 2, 3], b: [1, 1, 6, 6, 5], c: [2, 3, 3, 5, 6] });
s = levantar(apostar(s, [3, 3], [5, 4]), sec, 'c', 'a');
assert.equal(s.result.hay, 4); assert.equal(s.result.pierde, 'b'); assert.equal(s.dados.b, 4); assert.equal(s.result.abre, 'b');
// Apuesta de Pacos: solo cuentan los Pacos
[s, sec] = tirar(partida({ a: 5, b: 5, c: 5 }), { a: [4, 4, 2, 2, 3], b: [1, 1, 6, 6, 5], c: [2, 3, 3, 5, 6] });
s = levantar(apostar(s, [5, 4], [3, 1]), sec, 'c', 'b');
assert.deepEqual([s.result.hay, s.result.pacos], [2, 0]); assert.equal(s.result.pierde, 'b');
assert.equal(L.textoHay(s.result), 'Hay 2 Pacos: la apuesta no llegaba.');

// ---------- quedarse sin dados: fuera, y abre el de su izquierda ----------
[s, sec] = tirar(partida({ a: 1, b: 1, c: 3, d: 2 }, {}, { fue: { a: true, b: true }, abre: 'd' }), { a: [2], b: [3], c: [4, 5, 6], d: [2, 6] });
s = levantar(apostar(s, [1, 2], [3, 2]), sec, 'b', 'c'); // a apuesta tres 2: hay dos
assert.equal(s.result.pierde, 'a'); assert.ok(s.result.fuera); assert.equal(s.caidos, 'a');
assert.equal(s.result.abre, 'b'); assert.equal(s.result.palifico, false);
s = red(L.siguienteRonda(s));
assert.equal(s.abre, 'b'); assert.deepEqual(L.vivos(s), ['b', 'c', 'd']);
assert.equal(L.siguienteVivo(s, 'd'), 'b', 'se salta a los eliminados');
// Un eliminado sigue ayudando a destapar (tiene parte), pero ni apuesta ni duda
[s, sec] = tirar(s);
assert.equal(sec.a.dados, ''); no(L.apostar(s, 'a', 1, 2));
s = levantar(apostar(s, [1, 2]), sec, 'c', 'a');
assert.ok(s.result);

// ---------- Palífico ----------
[s, sec] = tirar(partida({ a: 2, b: 4, c: 4 }, { calza: true }), { a: [4, 4], b: [2, 3, 5, 6], c: [2, 3, 5, 6] });
s = levantar(apostar(s, [5, 4]), sec, 'b', 'c');
assert.equal(s.dados.a, 1); assert.ok(s.result.palifico); assert.equal(s.result.abre, 'a');
s = red(L.siguienteRonda(s));
assert.equal(s.palifico, 'a'); assert.equal(s.abre, 'a'); assert.deepEqual(s.fue, { a: true });
[s, sec] = tirar(s, { a: [3], b: [3, 1, 1, 2], c: [3, 1, 5, 5] });
assert.equal(min(s, 1), 1, 'se puede abrir con Pacos');
s = apostar(s, [2, 3]);
assert.deepEqual([2, 3, 4, 5, 6, 1].map((v) => min(s, v)), [null, 3, null, null, null, null], 'el valor no se cambia');
no(L.apostar(s, 'b', 3, 4)); no(L.calzar(s, 'c', sec.c.parte, 1), 'sin calza en Palífico');
s = levantar(apostar(s, [4, 3]), sec, 'c', 'a');
assert.deepEqual([s.result.hay, s.result.pacos], [3, 0], 'los Pacos no son comodín'); assert.equal(s.result.pierde, 'b');
s = red(L.siguienteRonda(s));
assert.equal(s.palifico, undefined, 'la ronda siguiente es normal');
// Quien ya fue Palífico puede cambiar de valor en la de otro (y los Pacos son el valor más bajo)
[s] = tirar(partida({ a: 1, b: 1, c: 4 }, {}, { fue: { a: true, b: true }, palifico: 'a' }));
s = apostar(s, [2, 3]);
assert.deepEqual([2, 3, 4, 5, 6, 1].map((v) => min(s, v)), [3, 3, 2, 2, 2, 3]);
s = apostar(s, [2, 5]);
assert.deepEqual([2, 3, 4, 5, 6, 1].map((v) => min(s, v)), [null, null, null, 3, null, null], 'c no ha sido Palífico: sigue el valor nuevo');
s = apostar(s, [3, 5]);
assert.equal(s.turn, 'a'); assert.equal(min(s, 6), null, 'quien es Palífico en esta ronda tampoco cambia');
// Solo una vez por persona
[s, sec] = tirar(partida({ a: 2, b: 4, c: 4 }, {}, { fue: { a: true } }), { a: [4, 4], b: [2, 3, 5, 6], c: [2, 3, 5, 6] });
s = levantar(apostar(s, [5, 4]), sec, 'b', 'c');
assert.equal(s.dados.a, 1); assert.equal(s.result.palifico, false);
// Con 2 jugadores no hay Palífico
[s, sec] = tirar(partida({ a: 2, b: 4 }), { a: [4, 4], b: [2, 3, 5, 6] });
s = levantar(apostar(s, [5, 4]), sec, 'b', 'a');
assert.equal(s.dados.a, 1); assert.equal(s.result.palifico, false); assert.equal(red(L.siguienteRonda(s)).palifico, undefined);
// …tampoco si al caer alguien quedan 2
assert.equal(L.repetirRonda({ ...partida({ a: 1, b: 2, c: 0 }), palifico: 'a', phase: 'apostar' }).palifico, null);

// ---------- Calza ----------
const conCalza = { a: [4, 4, 2, 2, 3], b: [1, 1, 6, 6, 5], c: [2, 3, 3, 5], d: [5, 5, 6] };
const nueva = (cfg) => tirar(partida({ a: 5, b: 5, c: 4, d: 3 }, cfg, { abre: 'a' }), conCalza);
[s, sec] = nueva({});
no(L.calzar(apostar(s, [4, 4]), 'c', sec.c.parte, 1), 'sin la opción de sala no hay calza');
[s, sec] = nueva({ calza: true });
no(L.calzar(s, 'c', sec.c.parte, 0), 'sin apuesta no hay calza');
s = apostar(s, [4, 4]);
no(L.calzar(s, 'a', sec.a.parte, 1), 'quien apuesta no puede decir calza');
assert.ok(L.puedeCalzar(s, 'b') && L.puedeCalzar(s, 'c') && L.puedeCalzar(s, 'd'), 'cualquiera, aunque no le toque');
no(L.calzar(s, 'c', sec.c.parte, 0), 'la apuesta ha cambiado');
s = levantar(s, sec, 'c', 'd', 'calzar'); // dos 4 + dos Pacos = 4: exacto
assert.ok(s.result.acierta && s.result.gana); assert.equal(s.dados.c, 5); assert.equal(s.result.pierde, undefined);
assert.equal(s.result.abre, 'a', 'nadie pierde: vuelve a abrir el mismo');
// Acertar con 5 dados: no se pasa de 5
[s, sec] = nueva({ calza: true });
s = levantar(apostar(s, [4, 4]), sec, 'b', 'd', 'calzar');
assert.ok(s.result.acierta && !s.result.gana); assert.equal(s.dados.b, 5);
// Fallar: se pierde un dado y se abre
[s, sec] = nueva({ calza: true });
s = levantar(apostar(s, [3, 4]), sec, 'd', 'b', 'calzar');
assert.equal(s.result.pierde, 'd'); assert.equal(s.dados.d, 2); assert.equal(s.result.abre, 'd');
// Ni con 2 jugadores ni los eliminados
assert.ok(!L.puedeCalzar({ ...partida({ a: 3, b: 3 }, { calza: true }), phase: 'apostar', apuestas: 'a:2:4' }, 'b'));
assert.ok(!L.puedeCalzar({ ...partida({ a: 3, b: 3, c: 3, d: 0 }, { calza: true }), phase: 'apostar', apuestas: 'a:2:4' }, 'd'));

// ---------- dados restantes ocultos: el tope no da pistas ----------
s = { ...partida({ a: 1, b: 2, c: 1 }, { ocultar: true }), phase: 'apostar', turn: 'a' };
assert.equal(L.maximo(s), 15); assert.equal(L.maximo({ ...s, cfg: {} }), 4);
assert.equal(ficha.resumenEstado(s).marcador, null, 'tampoco en la lista de salas');

// ---------- se va alguien ----------
const sin = (s0, u) => L.afterPlayerLeft(s0, {}, u);
[s, sec] = tirar(partida({ a: 3, b: 2, c: 4 }, {}, { abre: 'b' }));
s = apostar(s, [2, 3]);
let r = red(sin(s, 'b'));
assert.equal(r.phase, 'tirar'); assert.equal(r.retry, 1); assert.equal(r.abre, 'c'); assert.equal(r.order, 'a,c'); assert.deepEqual(r.dados, { a: 3, c: 4 });
assert.equal(red(sin(s, 'a')).abre, 'b', 'si se va otro, abre el mismo');
assert.equal(sin(s, 'zoe'), null);
assert.equal(sin({ ...s, dados: { a: 0, b: 2, c: 4 } }, 'a'), null, 'si ya estaba eliminado no pasa nada');
r = red(sin(red({ ...s, dados: { a: 0, b: 2, c: 4 } }), 'b'));
assert.equal(r.phase, 'gameEnd'); assert.equal(r.winners, 'c', 'solo queda uno: gana');
assert.equal(sin(tirar(partida({ a: 3, b: 2 }))[0], 'b').phase, 'lobby');
// …viendo el resultado: se pasa a la ronda siguiente sin él
[s, sec] = tirar(partida({ a: 2, b: 4, c: 4, d: 1 }, {}, { fue: { d: true } }), { a: [4, 4], b: [2, 3, 5, 6], c: [2, 3, 5, 6], d: [2] });
s = levantar(apostar(s, [5, 4]), sec, 'b', 'c');
r = red(sin(s, 'c')); assert.equal(r.phase, 'tirar'); assert.equal(r.round, 2); assert.equal(r.palifico, 'a'); assert.equal(r.abre, 'a');
r = red(sin(s, 'a')); assert.equal(r.abre, 'b'); assert.equal(r.palifico, undefined);

// ---------- partidas al azar: invariantes ----------
const visto = { palifico: 0, calza: 0, recupera: 0, cambia: 0, pacos: 0, rondas: 0 };
for (let p = 0; p < 600; p++) {
  const n = 2 + (p % 5);
  s = red(L.startGame(players(...'abcdef'.slice(0, n)), { calza: p % 2 === 0, ocultar: p % 3 === 0 }, azar));
  let rondas = 0;
  while (s.phase !== 'gameEnd') {
    assert.ok(++rondas < 400, 'la partida no acaba');
    const antes = { ...s.dados };
    [s, sec] = tirar(s);
    const reales = Object.fromEntries(Object.entries(sec).map(([u, x]) => [u, L.numeros(x.dados)]));
    if (s.palifico) { visto.palifico++; assert.equal(s.dados[s.palifico], 1); assert.equal(s.turn, s.palifico); assert.ok(L.vivos(s).length > 2); }
    // Apuestas al azar hasta que alguien duda o dice calza
    for (;;) {
      const u = s.turn;
      const ops = L.opciones(s, u).filter((o) => o.min !== null);
      const k = L.apuestasDe(s).length;
      const calzan = L.orderOf(s).filter((x) => L.puedeCalzar(s, x));
      if (calzan.length && azar(12) === 0) { const c = alguno(calzan); s = levantar(s, sec, c, alguno(L.orderOf(s).filter((x) => x !== c)), 'calzar'); visto.calza++; break; }
      if (k && (!ops.length || azar(3) === 0)) { s = levantar(s, sec, u, alguno(L.orderOf(s).filter((x) => x !== u))); break; }
      const previa = L.ultima(s);
      const o = alguno(ops);
      const max = L.maximo(s);
      const cant = Math.min(max, o.min + (azar(4) === 0 ? 1 + azar(2) : 0));
      if (o.min > 1) no(L.apostar(s, u, o.min - 1, o.v), 'por debajo del mínimo');
      no(L.apostar(s, u, max + 1, o.v));
      s = red(L.apostar(s, u, cant, o.v));
      if (s.palifico && previa && previa.v !== o.v) { visto.cambia++; assert.ok(s.fue[u] && u !== s.palifico); }
      if (o.v === 1) visto.pacos++;
    }
    const res = s.result;
    visto.rondas++;
    // Lo destapado es lo que cada uno tenía en su móvil, y la cuenta sale
    for (const u of L.orderOf(s)) assert.deepEqual(L.numeros(res.mesa[u]), reales[u], 'dados destapados');
    const todos = Object.values(reales).flat();
    const hay = todos.filter((d) => d === res.bid.v || (d === 1 && !s.palifico)).length;
    assert.equal(res.hay, hay); assert.equal((res.iguales || 0) + (res.pacos || 0), hay);
    // Cambia como mucho un dado de una persona
    const dif = L.orderOf(s).map((u) => (s.dados[u] || 0) - antes[u]).filter(Boolean);
    if (res.tipo === 'dudo') { assert.deepEqual(dif, [-1]); assert.equal(res.pierde, hay >= res.bid.n ? res.uid : res.bid.uid); }
    else { assert.ok(dif.length <= 1); assert.equal(!!res.acierta, hay === res.bid.n); if (res.gana) visto.recupera++; }
    assert.ok(Object.values(s.dados).every((d) => d >= 0 && d <= 5));
    if (s.phase === 'resultado') {
      assert.ok(L.vivos(s).includes(res.abre), 'abre alguien con dados');
      s = red(L.siguienteRonda(s));
      no(L.siguienteRonda(s), 'dos móviles pulsan «Siguiente ronda» a la vez: solo cuenta una');
    }
  }
  assert.deepEqual(L.vivos(s), L.winnersOf(s));
  const c = L.clasificacion(s);
  assert.equal(c.length, n); assert.equal(c[0].uid, s.winners); assert.equal(c.at(-1).uid, s.caidos.split(',')[0]);
}
assert.ok(Object.values(visto).every((x) => x > 20), JSON.stringify(visto));
console.log('Perudo: lógica OK', visto);
