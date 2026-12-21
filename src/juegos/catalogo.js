// Catálogo de juegos. Para añadir uno: crea su carpeta con ficha.js e index.jsx y regístralo aquí.
import triangulacion from './triangulacion/ficha.js';
import artistaFalso from './artista-falso/ficha.js';
import wavelength from './wavelength/ficha.js';
import seasOfStrife from './seas-of-strife/ficha.js';
import theMind from './the-mind/ficha.js';
import secretHitler from './secret-hitler/ficha.js';
import skullKing from './skull-king/ficha.js';
import preyAnotherDay from './prey-another-day/ficha.js';
import schadenfreude from './schadenfreude/ficha.js';
import dune from './dune/ficha.js';
import smart10 from './smart10/ficha.js';
import unanimo from './unanimo/ficha.js';
import perudo from './perudo/ficha.js';
import musiquilla from './musiquilla/ficha.js';
import codigoSecreto from './codigo-secreto/ficha.js';
import soloUna from './solo-una/ficha.js';
import dibujoTelefonico from './dibujo-telefonico/ficha.js';
import lonja from './lonja/ficha.js';
export const FICHAS = [triangulacion, artistaFalso, wavelength, seasOfStrife, theMind, secretHitler, skullKing, preyAnotherDay, schadenfreude, dune, smart10, unanimo, perudo, musiquilla, codigoSecreto, soloUna, dibujoTelefonico, lonja];

// Juegos que puede abrir quien tiene ese rol: los de `soloAdmin` (p. ej. Musiquilla, de uso privado) solo los ven owner y admins.
// A sus salas se puede sentar cualquiera, como siempre.
export const fichasPara = (admin) => FICHAS.filter((f) => admin || !f.soloAdmin);

// Las pantallas de cada juego se cargan solo al entrar en una partida suya
const CARGADORES = {
  triangulacion: () => import('./triangulacion/index.jsx'),
  'artista-falso': () => import('./artista-falso/index.jsx'),
  wavelength: () => import('./wavelength/index.jsx'),
  'seas-of-strife': () => import('./seas-of-strife/index.jsx'),
  'the-mind': () => import('./the-mind/index.jsx'),
  'secret-hitler': () => import('./secret-hitler/index.jsx'),
  'skull-king': () => import('./skull-king/index.jsx'),
  'prey-another-day': () => import('./prey-another-day/index.jsx'),
  schadenfreude: () => import('./schadenfreude/index.jsx'),
  dune: () => import('./dune/index.jsx'),
  smart10: () => import('./smart10/index.jsx'),
  unanimo: () => import('./unanimo/index.jsx'),
  perudo: () => import('./perudo/index.jsx'),
  musiquilla: () => import('./musiquilla/index.jsx'),
  'codigo-secreto': () => import('./codigo-secreto/index.jsx'),
  'solo-una': () => import('./solo-una/index.jsx'),
  'dibujo-telefonico': () => import('./dibujo-telefonico/index.jsx'),
  lonja: () => import('./lonja/index.jsx'),
};

// Portadas para el carrusel: basta con dejar `portada.jpg` (o .png / .webp) en la carpeta del juego
const PORTADAS = import.meta.glob('./*/portada.{jpg,jpeg,png,webp}', { eager: true, query: '?url', import: 'default' });
export const portadaDe = (id) => Object.entries(PORTADAS).find(([ruta]) => ruta.startsWith(`./${id}/`))?.[1] || null;

// Las salas antiguas no guardaban `game`: eran todas de Triangulación
export const fichaDe = (id) => FICHAS.find((f) => f.id === (id || 'triangulacion'));
export const cargarJuego = (id) => CARGADORES[id || 'triangulacion']().then((m) => m.default);

// Tablero para las pantallas (tele, iPad…). Si el juego no tiene, se usa uno genérico.
export const cargarTablero = (id) => CARGADORES[id || 'triangulacion']().then((m) => m.Tablero || null);

// Panel opcional para los organizadores que ven la partida desde fuera de los asientos (p. ej. el tutorial de Dune)
export const cargarPanelSala = (id) => CARGADORES[id || 'triangulacion']().then((m) => m.PanelSala || null);
