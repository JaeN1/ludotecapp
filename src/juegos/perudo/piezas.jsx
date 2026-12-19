// Piezas dibujadas de Perudo: el dado (con la estrella de los Pacos) y el cubilete
import { nombreValor } from './logica.js';

const PUNTOS = {
  2: [[29, 29], [71, 71]],
  3: [[27, 27], [50, 50], [73, 73]],
  4: [[29, 29], [71, 29], [29, 71], [71, 71]],
  5: [[28, 28], [72, 28], [50, 50], [28, 72], [72, 72]],
  6: [[30, 25], [70, 25], [30, 50], [70, 50], [30, 75], [70, 75]],
};
const ESTRELLA = `M${Array.from({ length: 10 }, (_, i) => {
  const r = i % 2 ? 14.5 : 33;
  const a = (Math.PI / 5) * i - Math.PI / 2;
  return `${(50 + r * Math.cos(a)).toFixed(1)} ${(52 + r * Math.sin(a)).toFixed(1)}`;
}).join(' L')} Z`;

// Colores de los dados de cada jugador, en el orden de la mesa
export const COLORES = ['#d6408f', '#f0b429', '#1fa67a', '#2f7fe0', '#8a4fd8', '#e8632b'];

// Sin `v`, el dado está tapado (solo se sabe que está)
export function Dado({ v, c, clase = '', style }) {
  return (
    <svg class={`pe-dado ${clase}${v ? '' : ' tapado'}`} viewBox="0 0 100 100" style={{ ...(c ? { '--d': c } : {}), ...style }}
      role="img" aria-label={v ? nombreValor(v) : 'dado tapado'} data-v={v || '?'}>
      <rect class="pe-cara" x="4" y="4" width="92" height="92" rx="20" />
      {v === 1 && <path class="pe-paco" d={ESTRELLA} />}
      {(PUNTOS[v] || []).map(([x, y], i) => <circle key={i} class="pe-punto" cx={x} cy={y} r="9.5" />)}
    </svg>
  );
}

// «6 × ⚃»
export function Apuesta({ n, v, clase = '' }) {
  return (
    <span class={`pe-x ${clase}`} data-apuesta={`${n}x${v}`}>
      <b>{n}</b><i>×</i><Dado v={v} />
    </span>
  );
}

// Cubilete de cuero boca abajo
export function Cubilete({ clase = '' }) {
  return (
    <svg class={`pe-cubilete ${clase}`} viewBox="0 0 120 100" aria-hidden="true">
      <path class="cuero" d="M30 8 H90 Q95 8 96 13 L110 82 Q111 90 102 90 H18 Q9 90 10 82 L24 13 Q25 8 30 8 Z" />
      <path class="luz" d="M36 14 L27 82" />
      <path class="costura" d="M22 24 H98 M14 76 H106" />
      <path class="greca" d="M19 60 l7 -14 l7 14 l7 -14 l7 14 l7 -14 l6 14 l7 -14 l7 14 l7 -14 l7 14 l7 -14 l6 14" />
    </svg>
  );
}
