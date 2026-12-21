// Smart10: reglas, corrección de respuestas y mazo. Ejecutar con: npm run test:logica
import assert from 'assert';
import * as L from '../src/juegos/smart10/logica.js';
import { PREGUNTAS, TIPOS, COLORES, opcionesDe, preguntaDe, tambienVale, textoValor, elegir } from '../src/juegos/smart10/preguntas.js';
import ficha from '../src/juegos/smart10/ficha.js';
import { grupos, recolocar, sePuedeLanzar } from '../src/nucleo/asientos.js';

// Como la base de datos: nada de undefined, fuera los null y los objetos vacíos, y sin garantía de que una lista vuelva como lista
function firebase(v, ruta = 'state') {
  assert.notStrictEqual(v, undefined, `undefined en ${ruta}`);
  if (v === null || typeof v !== 'object') return v;
  const e = Object.entries(v).map(([k, x]) => [k, firebase(x, `${ruta}/${k}`)]).filter(([, x]) => x !== null);
  if (!e.length) return null;
  return Object.fromEntries(e);
}
const mesa = (n, team = () => 'J') => Object.fromEntries(Array.from({ length: n }, (_, i) => [`u${i}`, { name: `J${i}`, team: team(i), joinedAt: i, online: true }]));
const IND = { modo: 'individual', meta: 30 };

// ---------- mazo ----------
assert.equal(new Set(PREGUNTAS.map((p) => p.id)).size, PREGUNTAS.length, 'ids únicos');
for (const p of PREGUNTAS) {
  assert.match(p.id, /^[a-z0-9-]{1,40}$/, p.id);
  assert.ok(TIPOS[p.tipo], p.id);
  assert.equal(p.respuestas.length, 10, `${p.id}: 10 respuestas`);
  assert.equal(new Set(p.respuestas.map((r) => r.t)).size, 10, `${p.id}: respuestas distintas`);
  for (const [i, r] of p.respuestas.entries()) {
    assert.ok(r.t && r.v !== undefined && !Number.isNaN(r.v), `${p.id}: ${r.t}`);
    const ops = opcionesDe(p);
    if (ops) assert.ok(ops.includes(r.v), `${p.id}: ${r.t} → ${r.v} no se puede elegir`);
    if (p.tipo === 'color') assert.ok(COLORES[r.v]);
    if (p.tipo !== 'vf') assert.ok(L.acierta(p, i, r.v), `${p.id}: ${r.t}`);
    else assert.equal(L.acierta(p, i, true), r.v);
    assert.ok(textoValor(p, r.v));
  }
  if (p.tipo === 'vf') { const n = p.respuestas.filter((r) => r.v).length; assert.ok(n >= 3 && n <= 8, `${p.id}: ${n} verdaderas`); }
  if (p.tipo === 'orden') assert.deepEqual(p.respuestas.map((r) => r.v).sort((a, b) => a - b), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
}

// ---------- otras respuestas válidas ----------
assert.deepEqual(tambienVale({ v: 'Pablo Picasso', alt: ['Picasso'] }), []);
assert.deepEqual(tambienVale({ v: 'Ternero', alt: ['Becerro'] }), ['Becerro']);

// ---------- una pregunta paso a paso (3 jugadores) ----------
const V = preguntaDe('capitales');
const si = V.respuestas.flatMap((r, i) => (r.v ? [i] : []));
const no = V.respuestas.flatMap((r, i) => (r.v ? [] : [i]));
const nueva = (n = 3, cfg = IND, azar = () => 0, team) => firebase(L.ponerPregunta(firebase(L.startGame(mesa(n, team), cfg, azar)), 'capitales'));
const di = (s, i, b = s.turno, preg = V) => firebase(L.responder(s, preg, { b, uid: b, i, valor: true, dicho: 'sí', mov: s.mov }));
const pasa = (s, b = s.turno) => firebase(L.pasar(s, b, s.mov));
let s = nueva();
assert.equal(s.turno, 'u0');
assert.equal(L.responder(s, V, { b: 'u1', uid: 'u1', i: si[0], valor: true, mov: s.mov }), undefined, 'fuera de turno');
const antes = s;
s = di(s, si[0]);
assert.equal(s.turno, 'u1'); assert.equal(L.ganadas(s, 'u0'), 1);
assert.equal(L.responder(s, V, { b: 'u1', uid: 'u1', i: si[0], valor: true, mov: s.mov }), undefined, 'ya destapada');
assert.equal(L.responder(s, V, { b: 'u1', uid: 'u1', i: si[1], valor: true, mov: antes.mov }), undefined, 'doble pulsación');
s = di(s, si[1]); s = di(s, si[2]); s = di(s, si[3]);
assert.equal(L.ganadas(s, 'u0'), 2);
s = pasa(s); // u1 se planta con 1
s = di(s, no[0]); // u2 falla y pierde la suya
assert.equal(L.ganadas(s, 'u2'), 0);
assert.equal(s.turno, 'u0', 'queda uno y sigue solo');
s = di(s, si[4]); assert.equal(s.turno, 'u0');
s = di(s, no[1]); // u0 falla: pierde las 3 y la pregunta termina
assert.equal(s.phase, 'fin');
assert.deepEqual(s.puntos, { u0: 0, u1: 1, u2: 0 });
// Siguiente: abre el que va después del que abrió; entra quien se ha sentado tarde
let s2 = firebase(L.siguienteRonda(s, mesa(4)));
assert.equal(s2.turno, 'u1'); assert.equal(s2.orden, 'u0,u1,u2,u3'); assert.equal(s2.puntos.u3, 0); assert.equal(s2.ronda, 2);
assert.equal(s2.preg, undefined); assert.equal(s2.anterior, 'capitales');
// Las 10 destapadas: también termina (orden, sin fallos)
const Op = preguntaDe('poker');
s = firebase(L.ponerPregunta(firebase(L.startGame(mesa(2), IND, () => 0)), 'poker'));
for (let i = 0; i < 10; i++) s = firebase(L.responder(s, Op, { b: s.turno, uid: s.turno, i, valor: Op.respuestas[i].v, mov: s.mov }));
assert.equal(s.phase, 'fin'); assert.deepEqual(s.puntos, { u0: 5, u1: 5 });

// ---------- final y empate ----------
s = nueva(2, { modo: 'individual', meta: 15 }); s = { ...s, puntos: { u0: 14, u1: 3 } };
s = pasa(di(pasa({ ...s }, 'u0'), si[0]));
assert.equal(s.phase, 'fin', 'u0 se planta sin ganar: 14, no acaba');
s = { ...nueva(2, { modo: 'individual', meta: 15 }), puntos: { u0: 14, u1: 13 } };
s = di(s, si[0]); s = di(s, si[1]); s = pasa(s); s = di(s, si[2]); s = pasa(s);
assert.deepEqual(s.puntos, { u0: 15, u1: 15 }); assert.equal(s.phase, 'fin'); assert.ok(s.result.empate, 'empate en cabeza: otra pregunta');
s = { ...nueva(2, { modo: 'individual', meta: 15 }), puntos: { u0: 14, u1: 14 } };
s = di(s, si[0]); s = di(s, si[1]); s = pasa(s); s = di(s, si[2]); s = pasa(s);
assert.equal(s.phase, 'gameEnd'); assert.equal(s.winner, 'u1');

// ---------- en voz alta: destapar, juzgar y corregir ----------
const Ab = preguntaDe('refranes');
const abre = (n) => firebase(L.ponerPregunta(firebase(L.startGame(mesa(n), IND, () => 0)), 'refranes'));
const destapa = (x, i) => firebase(L.destapar(x, Ab, { b: x.turno, uid: x.turno, i, mov: x.mov }));
const dice = (x, i, ok) => { const y = destapa(x, i); return firebase(L.juzgar(y, ok, y.mov)); };
s = abre(2);
assert.equal(L.responder(s, Ab, { b: 'u0', uid: 'u0', i: 0, valor: Ab.respuestas[0].v, mov: s.mov }), undefined, 'no se escribe');
assert.equal(L.juzgar(s, true, s.mov), undefined, 'nada que juzgar');
assert.equal(L.destapar(nueva(), V, { b: 'u0', uid: 'u0', i: 0, mov: nueva().mov }), undefined, 'las demás no se dicen');
let d = destapa(s, 0);
assert.equal(d.turno, 'u0'); assert.deepEqual(d.voz, { b: 'u0', i: 0, uid: 'u0' });
assert.equal(L.pasar(d, 'u0', d.mov), undefined, 'con la respuesta vista no se puede pasar');
assert.equal(L.destapar(d, Ab, { b: 'u0', uid: 'u0', i: 1, mov: d.mov }), undefined, 'ni destapar otra');
const jz = firebase(L.juzgar(d, true, d.mov));
assert.equal(jz.voz, undefined); assert.equal(jz.turno, 'u1'); assert.equal(L.juzgar(jz, false, d.mov), undefined, 'vale el primero');
s = dice(dice(dice(s, 0, true), 1, true), 2, false);
assert.equal(L.ganadas(s, 'u0'), 0); assert.equal(s.turno, 'u1');
let b = firebase(L.corregir(s, Ab, s.mov));
assert.equal(L.ganadas(b, 'u0'), 2); assert.equal(b.turno, 'u1'); assert.equal(L.activos(b).length, 2);
b = firebase(L.corregir(b, Ab, b.mov)); assert.equal(L.ganadas(b, 'u0'), 0, 'y se puede volver atrás');
s = pasa(s); assert.equal(s.phase, 'fin');
assert.equal(L.corregir(s, Ab, s.mov), undefined, 'lo último ya es un pase');
s = abre(2); s = dice(s, 0, true); s = pasa(s); s = dice(s, 2, false);
assert.equal(s.phase, 'fin'); assert.equal(s.puntos.u0, 0);
b = firebase(L.corregir(s, Ab, s.mov)); assert.equal(b.phase, 'fin'); assert.equal(b.puntos.u0, 2, 'se rehace la cuenta');
s = dice(pasa(dice(abre(2), 0, true)), 1, true); // solo queda u0, y su última en realidad era un fallo
b = firebase(L.corregir(s, Ab, s.mov)); assert.equal(b.phase, 'fin'); assert.equal(b.puntos.u0, 0);
// Una partida ganada por error se deshace
s = pasa(dice({ ...abre(2), cfg: { modo: 'individual', meta: 15 }, puntos: { u0: 3, u1: 3 } }, 0, true)); s = { ...s, puntos: { u0: 14, u1: 3 }, abiertas: Object.fromEntries(Array.from({ length: 9 }, (_, i) => ['r' + i, { b: 'u1', ok: false }])) };
s = dice(s, 9, true); assert.equal(s.phase, 'gameEnd'); assert.equal(s.winner, 'u0');
b = firebase(L.corregir(s, Ab, s.mov)); assert.equal(b.phase, 'fin'); assert.equal(b.winner, undefined); assert.equal(b.puntos.u0, 14);

// ---------- salir y llegar tarde ----------
const sin = (n, u) => { const p = mesa(n); delete p[u]; return p; };
s = nueva(3); let f = firebase(L.afterPlayerLeft(s, sin(3, 'u0'), 'u0'));
assert.equal(f.turno, 'u1'); assert.equal(f.orden, 'u1,u2');
s = destapa(abre(3), 0); f = firebase(L.afterPlayerLeft(s, sin(3, 'u0'), 'u0'));
assert.equal(f.voz, undefined, 'se va sin que lo juzguen'); assert.equal(f.turno, 'u1'); assert.ok(L.abierta(f, 0));
f = firebase(L.afterPlayerLeft(s, sin(3, 'u2'), 'u2')); assert.equal(f.voz.b, 'u0'); assert.ok(L.juzgar(f, true, f.mov));
s = pasa(pasa(nueva(3))); f = firebase(L.afterPlayerLeft(s, sin(3, 'u2'), 'u2')); assert.equal(f.phase, 'fin', 'se va el único que quedaba');
assert.deepEqual(L.afterPlayerLeft(nueva(2), sin(2, 'u1'), 'u1'), { phase: 'lobby' });
f = firebase(L.cambiarPregunta(di(nueva(3), si[0]))); assert.equal(f.ronda, 1); assert.equal(f.turno, 'u0'); assert.equal(f.abiertas, undefined); assert.ok(f.usadas.capitales);

// ---------- equipos ----------
const EQ = { modo: 'equipos3', meta: 30 };
const eq = mesa(5, (i) => 'ABC'[i % 3]);
assert.deepEqual(grupos(ficha, EQ).map((g) => g.id), ['A', 'B', 'C']);
assert.deepEqual(grupos(ficha, {}).map((g) => g.id), ['J']);
assert.ok(sePuedeLanzar(eq, ficha, EQ) && !sePuedeLanzar(mesa(2, () => 'A'), ficha, { modo: 'equipos2' }));
assert.ok(['A', 'B'].includes(recolocar(eq, ficha, { modo: 'equipos2' }, 'u2')), 'de 3 a 2 equipos, el C se recoloca');
s = nueva(5, EQ, () => 0, (i) => 'ABC'[i % 3]);
assert.equal(s.turno, 'A'); assert.equal(L.bandoDe(s, eq, 'u3'), 'A'); assert.equal(L.movilesDe(s, eq, 'A').length, 2);
assert.equal(di(s, si[0], 'A').turno, 'B');
assert.equal(L.afterPlayerLeft(s, eq, 'u0'), null, 'el equipo sigue');
assert.ok(L.ausente(s, { u2: { ...eq.u2, online: false } }, 'C') && !L.ausente(s, eq, 'C'));

// ---------- partidas al azar ----------
let rondas = 0;
for (let k = 0; k < 400; k++) {
  const modo = ['individual', 'equipos2', 'equipos3', 'equipos4'][k % 4];
  const n = modo === 'individual' ? 2 + (k % 7) : 4 + (k % 5);
  const letras = L.EQUIPOS[modo] || ['J'];
  const players = mesa(n, (i) => letras[i % letras.length]);
  let st = firebase(L.startGame(players, { modo, meta: [15, 20, 30][k % 3] }));
  const salidas = new Set();
  for (let paso = 0; st.phase !== 'gameEnd'; paso++) {
    assert.ok(paso < 5000, 'no termina');
    if (st.phase === 'fin') { st = firebase(L.siguienteRonda(st, players)); rondas++; continue; }
    if (!st.preg) { const id = elegir(st.usadas, [], st.anterior); if (salidas.size < PREGUNTAS.length) assert.ok(!salidas.has(id), 'repetida'); salidas.add(id); st = firebase(L.ponerPregunta(st, id)); continue; }
    const p = preguntaDe(st.preg);
    const total = Object.values(st.puntos).reduce((a, c) => a + c, 0);
    const libres = p.respuestas.map((_, i) => i).filter((i) => !L.abierta(st, i));
    const i = libres[Math.floor(Math.random() * libres.length)];
    const sabe = p.tipo !== 'vf' || p.respuestas[i].v;
    if (st.voz) { st = firebase(L.juzgar(st, Math.random() < 0.8, st.mov)); }
    else if (L.enVozAlta(p) && Math.random() < 0.75) st = firebase(L.destapar(st, p, { b: st.turno, uid: 'u0', i, mov: st.mov }));
    else if (L.enVozAlta(p)) st = firebase(L.pasar(st, st.turno, st.mov));
    else st = Math.random() < 0.25 ? firebase(L.pasar(st, st.turno, st.mov))
      : firebase(L.responder(st, p, { b: st.turno, uid: 'u0', i, valor: Math.random() < 0.8 && sabe ? p.respuestas[i].v : p.tipo === 'vf' ? true : 'nada', mov: st.mov }));
    if (st.phase !== 'ronda') assert.equal(Object.values(st.puntos).reduce((a, c) => a + c, 0), total + Object.values(st.result.suma).reduce((a, c) => a + c, 0));
  }
  const max = Math.max(...Object.values(st.puntos));
  assert.equal(st.puntos[st.winner], max); assert.ok(max >= st.cfg.meta);
  assert.equal(Object.values(st.puntos).filter((x) => x === max).length, 1);
}
const cuenta = Object.keys(TIPOS).map((t) => `${t} ${PREGUNTAS.filter((p) => p.tipo === t).length}`).join(', ');
console.log(`Smart10: reglas OK · ${PREGUNTAS.length} preguntas (${cuenta}) · 400 partidas, ${rondas + 400} preguntas jugadas`);
