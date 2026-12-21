// Dibujos propios de Lonja: las cinco especies, el hielo y las cajas
import { ESPECIES } from './logica.js';

const espejo = (x) => <>{x}<g transform="matrix(-1 0 0 1 64 0)">{x}</g></>;

const DIBUJOS = {
  // Centollo
  c: (
    <>
      {espejo(<>
        <path d="M19 35 9 31 4 38M19 41 9 42 5 50M22 46 14 50 12 58" fill="none" stroke="#a8321c" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round" />
        <path d="M21 30Q12 27 13 18" fill="none" stroke="#a8321c" stroke-width="5" stroke-linecap="round" />
        <path d="M13 21C3 20 3 7 10 4L13 11 18 4C25 9 22 21 13 21Z" fill="#ea5a35" stroke="#a8321c" stroke-width="1.6" stroke-linejoin="round" />
        <path d="M28 27V21" stroke="#a8321c" stroke-width="2.6" /><circle cx="28" cy="20" r="2.9" fill="#1b2430" /><circle cx="27.2" cy="19.2" r=".9" fill="#fff" />
      </>)}
      <path d="M32 24C44 24 50 32 49 41 48 50 40 54 32 54S16 50 15 41C14 32 20 24 32 24Z" fill="#ea5a35" stroke="#a8321c" stroke-width="2" />
      <path d="M21 34Q25 28 32 28" fill="none" stroke="#ffb08f" stroke-width="3" stroke-linecap="round" />
      <g fill="#a8321c"><circle cx="26" cy="38" r="1.8" /><circle cx="38" cy="38" r="1.8" /><circle cx="32" cy="34" r="1.8" /><circle cx="32" cy="42" r="1.8" /><circle cx="22" cy="44" r="1.5" /><circle cx="42" cy="44" r="1.5" /></g>
      <path d="M27 48Q32 51 37 48" fill="none" stroke="#a8321c" stroke-width="2" stroke-linecap="round" />
    </>
  ),
  // Atún
  a: (
    <>
      <path d="M25 21 34 8 37 22ZM27 43 32 56 37 42Z" fill="#1d4d86" />
      <path d="M4 33C13 17 36 14 49 30L60 17C57 27 57 39 60 49L49 36C36 51 13 48 4 33Z" fill="#2f74b8" />
      <path d="M4 33C16 39 36 40 49 34L49 36C36 51 13 48 4 33Z" fill="#dbe8f0" />
      <path d="M13 24Q26 15 40 23" fill="none" stroke="#7db4e6" stroke-width="2.4" stroke-linecap="round" />
      <path d="M40 21 43 17 44 23M44 24 47 21 47 27M40 44 43 48 44 42" fill="#f6c445" />
      <path d="M21 25Q25 32 21 40" fill="none" stroke="#1d4d86" stroke-width="2" stroke-linecap="round" />
      <circle cx="13" cy="30" r="3.4" fill="#fff" /><circle cx="12.6" cy="30" r="2" fill="#14202e" />
      <path d="M28 33 36 31 29 37Z" fill="#1d4d86" />
    </>
  ),
  // Pulpo
  p: (
    <>
      <g fill="none" stroke="#7a3fa3" stroke-width="6.4" stroke-linecap="round">
        <path d="M21 34C20 45 7 42 7 51 7 57 14 58 15 53M43 34C44 45 57 42 57 51 57 57 50 58 49 53" />
        <path d="M27 37C27 47 18 50 22 59M37 37C37 47 46 50 42 59M32 38V56" />
      </g>
      <path d="M32 4C18 4 12 15 16 27 17 32 18 38 24 40H40C46 38 47 32 48 27 52 15 46 4 32 4Z" fill="#9c58c7" />
      <path d="M22 17Q24 10 31 9" fill="none" stroke="#d3a6ee" stroke-width="3" stroke-linecap="round" />
      <circle cx="25" cy="28" r="4.6" fill="#fff" /><circle cx="39" cy="28" r="4.6" fill="#fff" />
      <circle cx="26" cy="29" r="2.3" fill="#1b1430" /><circle cx="38" cy="29" r="2.3" fill="#1b1430" />
      <path d="M29 36Q32 38 35 36" fill="none" stroke="#5a2a7d" stroke-width="2" stroke-linecap="round" />
      <g fill="#e4c4f5"><circle cx="9" cy="49" r="1.3" /><circle cx="14" cy="44" r="1.3" /><circle cx="55" cy="49" r="1.3" /><circle cx="50" cy="44" r="1.3" /><circle cx="32" cy="46" r="1.3" /><circle cx="32" cy="52" r="1.3" /><circle cx="22" cy="53" r="1.3" /><circle cx="42" cy="53" r="1.3" /></g>
    </>
  ),
  // Gamba
  g: (
    <>
      <path d="M48 15C60 8 62 24 59 36M47 14C54 3 64 9 63 23" fill="none" stroke="#d9596b" stroke-width="1.8" stroke-linecap="round" />
      <g fill="none" stroke="#d9596b" stroke-width="2.4" stroke-linecap="round"><path d="M27 29 32 37M33 26 38 34M39 27 43 34M23 35 29 41" /></g>
      <path d="M23 51 17 61 27 58 33 62 34 53 28 47Z" fill="#d9596b" />
      <path d="M53 21C46 7 23 4 12 18 3 30 7 46 21 54L29 47C20 41 19 34 23 29 29 21 38 23 44 28 51 31 56 27 53 21Z" fill="#ff8f94" />
      <path d="M36 9 33 23M24 11 27 25M14 18 23 29M9 29 20 35M11 42 23 42" fill="none" stroke="#d9596b" stroke-width="2.2" stroke-linecap="round" />
      <path d="M39 12Q45 13 48 17" fill="none" stroke="#ffd2d0" stroke-width="2.6" stroke-linecap="round" />
      <circle cx="46" cy="21" r="2.6" fill="#1b2430" /><circle cx="45.3" cy="20.3" r=".8" fill="#fff" />
    </>
  ),
  // Mejillón
  m: (
    <>
      <path d="M31 60C48 52 60 30 52 12 46 0 32 12 31 34Z" fill="#c9d3e2" stroke="#26364f" stroke-width="3" stroke-linejoin="round" />
      <path d="M35 50C45 42 51 28 47 18 43 11 36 21 35 34Z" fill="#f39a3d" />
      <path d="M38 42C44 35 46 27 44 21" fill="none" stroke="#ffce8a" stroke-width="2.6" stroke-linecap="round" />
      <path d="M33 60C14 53 2 32 10 13 16 1 32 11 33 34Z" fill="#33496b" stroke="#1c2a41" stroke-width="2.4" stroke-linejoin="round" />
      <path d="M30 52C18 44 12 29 16 17M31 44C23 37 20 27 22 18" fill="none" stroke="#6f8bb5" stroke-width="2.2" stroke-linecap="round" />
    </>
  ),
};

export const Pieza = ({ e, clase = '' }) => (
  <svg class={`lo-pieza ${clase}`} viewBox="0 0 64 64" role="img" aria-label={ESPECIES[e].nombre} data-e={e}>{DIBUJOS[e]}</svg>
);

export const Hielo = () => (
  <svg class="lo-cubito" viewBox="0 0 24 24" role="img" aria-label="hielo">
    <path d="M12 2 21 7V17L12 22 3 17V7Z" fill="#9adcf5" /><path d="M12 2 21 7 12 12 3 7Z" fill="#e6f9ff" /><path d="M12 12 21 7V17L12 22Z" fill="#5fb9de" />
  </svg>
);

// Caja de corcho blanco con hielo y la etiqueta de la especie. Sin `e`, cerrada (las del rival)
export function Caja({ e, clase = '', ...resto }) {
  const Tag = resto.onClick ? 'button' : 'span';
  if (!e) return <Tag class={`lo-caja cerrada ${clase}`} {...resto} />;
  return (
    <Tag class={`lo-caja e-${e} ${clase}`} data-caja={e} {...resto}>
      <Pieza e={e} /><small>{ESPECIES[e].nombre}</small>
    </Tag>
  );
}

export const Fila = ({ cajas }) => <span class={`lo-fila${cajas.length > 3 ? ' larga' : ''}`}>{[...cajas].map((e, i) => <Pieza key={i} e={e} />)}</span>;
