// Triangulación: cuándo le toca a cada uno ser Insider («Preparar mi próxima carta»)
import assert from 'assert';
import * as L from '../src/juegos/triangulacion/logica.js';

const pl = {
  ana: { team: 'A', joinedAt: 1 }, carla: { team: 'A', joinedAt: 2 }, eli: { team: 'A', joinedAt: 3 },
  beto: { team: 'B', joinedAt: 1 },
};
const s = { phase: 'write', round: 1, insiders: L.pickInsiders(pl, 1) };
assert.equal(s.insiders.A, 'ana');
assert.equal(L.proximaRondaInsider(s, pl, 'carla'), 2);
assert.equal(L.proximaRondaInsider(s, pl, 'eli'), 3);
assert.equal(L.proximaRondaInsider(s, pl, 'ana'), 4, 'quien es Insider ahora: su siguiente vez');
assert.equal(L.proximaRondaInsider(s, pl, 'beto'), 2, 'equipo de uno: todas las rondas');
assert.equal(L.proximaRondaInsider({ ...s, round: 2 }, pl, 'carla'), 5);
assert.equal(L.proximaRondaInsider(s, pl, 'nadie'), null);
console.log('Triangulación: lógica OK');
