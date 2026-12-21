// Acciones del jugador: combinan la red con las reglas puras de logica.js
import * as L from './logica.js';
import { PREGUNTAS, preguntaDe, elegir } from './preguntas.js';

const tx = async (net, code, fn) => (await net.transaction(`rooms/${code}/state`, fn)).committed;

// Preguntas que este móvil ya ha visto en otras partidas, para no repetirlas
const CLAVE = 'smart10-vistas';
const leer = () => { try { return JSON.parse(localStorage.getItem(CLAVE)) || []; } catch { return []; } };
const guardar = (v) => { try { localStorage.setItem(CLAVE, JSON.stringify(v)); } catch { /* sin almacenamiento: da igual */ } };
export function apuntarVista(id) {
  const v = leer().filter((x) => x !== id && preguntaDe(x));
  v.push(id);
  // Vistas casi todas: se olvida la mitad más antigua
  guardar(v.length > PREGUNTAS.length * 0.9 ? v.slice(Math.floor(v.length / 2)) : v);
}

export const ponerPregunta = (net, code) =>
  tx(net, code, (s) => (s && s.phase === 'ronda' && !s.preg ? L.ponerPregunta(s, elegir(s.usadas, leer(), s.anterior)) : undefined));

export const responder = (net, code, jugada) =>
  tx(net, code, (s) => (s ? L.responder(s, preguntaDe(s.preg), { ...jugada, uid: net.uid }) : undefined));
export const pasar = (net, code, b, mov) => tx(net, code, (s) => L.pasar(s, b, mov));
export const destapar = (net, code, jugada) =>
  tx(net, code, (s) => (s ? L.destapar(s, preguntaDe(s.preg), { ...jugada, uid: net.uid }) : undefined));
export const juzgar = (net, code, ok, mov) => tx(net, code, (s) => L.juzgar(s, ok, mov));
export const corregir = (net, code, mov) => tx(net, code, (s) => (s ? L.corregir(s, preguntaDe(s.preg), mov) : undefined));
export const siguienteRonda = (net, code, room) => tx(net, code, (s) => L.siguienteRonda(s, room.players));
export const cambiarPregunta = (net, code) => tx(net, code, (s) => L.cambiarPregunta(s));
