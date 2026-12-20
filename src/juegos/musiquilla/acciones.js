// Acciones del jugador: combinan la red con las reglas puras de logica.js
import * as L from './logica.js';
import { CANCIONES, cancionDe, sacar } from './canciones.js';

const tx = async (net, code, fn) => (await net.transaction(`rooms/${code}/state`, (s) => (s ? fn(s) : undefined))).committed;
export const anioDe = (id) => cancionDe(id)?.anio ?? 0;

// Canciones que este móvil ya ha visto en otras partidas, para no repetirlas
const CLAVE = 'musiquilla-vistas';
const leer = () => { try { return JSON.parse(localStorage.getItem(CLAVE)) || []; } catch { return []; } };
export function apuntarVistas(ids) {
  const antes = leer().filter((x) => cancionDe(x));
  const v = [...antes, ...ids.filter((x) => x && !antes.includes(x))];
  if (v.length === antes.length) return;
  // Vistas casi todas: se olvida la mitad más antigua
  try { localStorage.setItem(CLAVE, JSON.stringify(v.length > CANCIONES.length * 0.8 ? v.slice(Math.floor(v.length / 2)) : v)); } catch { /* sin almacenamiento: da igual */ }
}
// Saca del mazo que se eligió en la sala al lanzar
const sacaDe = (s) => (usadas) => sacar(usadas, leer(), Math.random, s.cfg?.canciones);

export const repartir = (net, code, room) => tx(net, code, (s) => L.repartir(s, room.players, sacaDe(s), anioDe));
export const reanudar = (net, code, room) => tx(net, code, (s) => L.reanudar(s, room.players, sacaDe(s)));
export const saltar = (net, code, b, mov) => tx(net, code, (s) => L.saltar(s, b, mov, sacaDe(s)));
export const otraCancion = (net, code, mov) => tx(net, code, (s) => L.otraCancion(s, mov, sacaDe(s)));
export const cambiarDj = (net, code, room, mov, noPuede) => tx(net, code, (s) => L.cambiarDj(s, room.players, mov, sacaDe(s), noPuede));
export const colocar = (net, code, b, i, mov) => tx(net, code, (s) => L.colocar(s, b, i, mov));
export const recolocar = (net, code, b, mov) => tx(net, code, (s) => L.recolocar(s, b, mov));
export const robar = (net, code, b, i, mov) => tx(net, code, (s) => L.robar(s, b, i, mov));
export const noRobar = (net, code, b, mov) => tx(net, code, (s) => L.noRobar(s, b, mov));
export const destapar = (net, code, sabe, mov) => tx(net, code, (s) => L.destapar(s, sabe, mov, anioDe));
export const corregirFicha = (net, code, mov) => tx(net, code, (s) => L.corregirFicha(s, mov));
export const siguiente = (net, code, room, mov) => tx(net, code, (s) => L.siguiente(s, room.players, mov, sacaDe(s)));
export const comprar = (net, code, b, mov) => tx(net, code, (s) => L.comprar(s, b, mov, sacaDe(s), anioDe));
export const pasarTurno = (net, code, room, mov) => tx(net, code, (s) => L.pasarTurno(s, room.players, mov, sacaDe(s)));
// La propia pantalla se apunta (o deja de serlo): solo cambia su nombre
export const serAparatoMusica = (net, code, si) => net.set(`rooms/${code}/screens/${net.uid}/name`, si ? L.NOMBRE_MUSICA : 'Pantalla');
