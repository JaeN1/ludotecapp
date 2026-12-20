// Acciones del jugador: combinan la red con las reglas puras de logica.js
import * as L from './logica.js';
import { PALABRAS } from './palabras.js';

// Todas comprueban que seguimos en la misma ronda que ve el jugador
const tx = async (net, code, s, fn) => (await net.transaction(`rooms/${code}/state`,
  (cur) => (cur?.gameId && L.rondaKey(cur) === L.rondaKey(s) ? fn(cur) : undefined))).committed;

export const palabra = (i) => PALABRAS[i] || '¿?';

// La clave de esta ronda, si este móvil es el de un jefe y la ha recibido de quien reparte ahora
export const miClave = (secret, s) => (secret && s?.gameId && secret.key === L.rondaKey(s) && secret.por === s.dealer
  && L.claveValida(secret.clave, s.empieza) ? secret.clave : null);

// El móvil que reparte genera la clave y la escribe en los dos jefes; luego abre la ronda
export async function repartir(net, code, s) {
  const clave = L.generarClave(s.empieza);
  const dato = { key: L.rondaKey(s), clave, por: net.uid };
  await net.update(Object.fromEntries(Object.values(s.jefes).map((u) => [`secrets/${code}/${u}`, dato])));
  return tx(net, code, s, (c) => L.claveLista(c, net.uid));
}
export const tomarReparto = (net, code, s) => tx(net, code, s, (c) => L.tomarReparto(c, net.uid));

export const darPista = (net, code, s, texto, n) => tx(net, code, s, (c) => L.darPista(c, net.uid, texto, n));
export const tocar = (net, code, s, team, i, players) => tx(net, code, s, (c) => L.tocar(c, net.uid, team, i, players));
export const destapar = (net, code, s, clave) => tx(net, code, s, (c) => L.destapar(c, net.uid, clave));
export const pasar = (net, code, s, team, players) => tx(net, code, s, (c) => L.pasar(c, net.uid, team, players));

export const otraRonda = (net, code, s, room) => tx(net, code, s, (c) => L.otraRonda(c, room.players, PALABRAS.length));
export const repetirRonda = (net, code, s, room) => tx(net, code, s, (c) => L.repetirRonda(c, room.players, PALABRAS.length));
export const saltarTurno = (net, code, s) => tx(net, code, s, (c) => L.saltarTurno(c));
