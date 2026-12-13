// Figuras del tutorial de Dune: esquemas propios (no son las ilustraciones del reglamento).
// Todas usan el mismo lienzo 400×240 y unas pocas piezas: Áreas hexagonales, unidades, dados, cartas, flechas.
import { CARAS, ORDEN_CARAS, TABLERO_SUB, HUECOS_SUB, SUBS, FILAS_ESPECIA } from './datos.js';
import { repartir } from './logica.js';

const K = {
  mont: '#7d7466', mes: '#b08a5a', erg: '#cfae74', des: '#e3a85a', prof: '#c47530',
  at: '#3f9a5a', hk: '#c43a3a', tinta: '#f4f1ff', suave: '#b3acd6', fondo: '#1b1a2b', panel: '#26243a', linea: '#4a4568', oro: '#ffd166',
  bien: '#5fd38a', mal: '#ff6b6b', kh: '#3fb46a', arena: '#e3922e', yihad: '#d8433e',
};
const TERRENO = { mont: ['Montaña', K.mont], mes: ['Meseta', K.mes], erg: ['Erg menor', K.erg], des: ['Desierto', K.des], prof: ['D. profundo', K.prof] };
const S3 = Math.sqrt(3);
const fc = (f) => (f === 'A' ? K.at : K.hk);

// ---------- piezas ----------

function Fig({ children, alt }) {
  return (
    <svg class="dn-fig" viewBox="0 0 400 240" role="img" aria-label={alt}>
      <rect width="400" height="240" rx="14" fill={K.fondo} />
      {children}
    </svg>
  );
}

function T({ x, y, children, s = 11, c = K.tinta, a = 'middle', b = false }) {
  return <text x={x} y={y} font-size={s} fill={c} text-anchor={a} font-weight={b ? 700 : 400} dominant-baseline="middle">{children}</text>;
}

const hexPts = (cx, cy, r) => Array.from({ length: 6 }, (_, i) => {
  const a = (Math.PI / 3) * i;
  return `${(cx + r * Math.cos(a)).toFixed(1)},${(cy + r * Math.sin(a)).toFixed(1)}`;
}).join(' ');
// Coordenadas de rejilla hexagonal (lados planos arriba y abajo)
const hx = (q, r, R = 30, ox = 60, oy = 60) => [ox + 1.5 * R * q, oy + S3 * R * (r + q / 2)];

function Hex({ x, y, r = 30, t = 'des', label, op = 1, borde = '#1b1a2b', grosor = 1.5 }) {
  return (
    <g opacity={op}>
      <polygon points={hexPts(x, y, r)} fill={TERRENO[t][1]} stroke={borde} stroke-width={grosor} />
      {label && <T x={x} y={y + r * 0.62} s={8} c="#2a1d10" b>{label}</T>}
    </g>
  );
}

// Borde entre dos hexágonos vecinos (lado compartido), p. ej. infranqueable
function Borde({ a, b, r = 30, c = K.hk }) {
  const mx = (a[0] + b[0]) / 2; const my = (a[1] + b[1]) / 2;
  const dx = b[0] - a[0]; const dy = b[1] - a[1]; const l = Math.hypot(dx, dy);
  const px = (-dy / l) * r * 0.5; const py = (dx / l) * r * 0.5;
  return <line x1={mx - px} y1={my - py} x2={mx + px} y2={my + py} stroke={c} stroke-width="6" stroke-linecap="round" />;
}

function Unidad({ x, y, f, k = 'r', s = 6.5 }) {
  const c = fc(f);
  if (k === 'e') return <rect x={x - s} y={y - s} width={s * 2} height={s * 2} rx="1.5" fill={c} stroke="#fff" stroke-width="1.2" />;
  if (k === 's') return <polygon points={hexPts(x, y, s * 1.15)} fill={c} stroke={K.oro} stroke-width="1.6" />;
  return <circle cx={x} cy={y} r={s} fill={c} stroke="#fff" stroke-width="1.2" />;
}

function Lider({ x, y, f, s = 8, renombre = false }) {
  const pts = Array.from({ length: 10 }, (_, i) => {
    const r = i % 2 ? s * 0.45 : s; const a = -Math.PI / 2 + (Math.PI / 5) * i;
    return `${(x + r * Math.cos(a)).toFixed(1)},${(y + r * Math.sin(a)).toFixed(1)}`;
  }).join(' ');
  return (
    <g>
      {renombre && <circle cx={x} cy={y} r={s + 3} fill="none" stroke={K.oro} stroke-width="1.5" />}
      <polygon points={pts} fill={fc(f)} stroke="#fff" stroke-width="1" />
    </g>
  );
}

// Legión: hasta 6 unidades en dos filas y, si hay, un Líder
function Legion({ x, y, f, tipos = ['r', 'r', 'r'], lider = false, renombre = false }) {
  const n = tipos.length; const fila = Math.min(3, n);
  return (
    <g>
      {tipos.map((k, i) => {
        const col = i % 3; const row = Math.floor(i / 3);
        const nr = row === 0 ? fila : n - 3;
        return <Unidad key={i} x={x + (col - (nr - 1) / 2) * 15} y={y + row * 15 - (n > 3 ? 7 : 0)} f={f} k={k} />;
      })}
      {lider && <Lider x={x + (Math.min(3, n) / 2) * 15 + 6} y={y - 12} f={f} renombre={renombre} />}
    </g>
  );
}

function Gusano({ x, y, s = 1 }) {
  return (
    <g transform={`translate(${x},${y}) scale(${s})`}>
      <path d="M-16,6 C-10,-8 -4,10 2,-2 S12,-10 16,-4" fill="none" stroke="#5b3a1e" stroke-width="7" stroke-linecap="round" />
      <path d="M-16,6 C-10,-8 -4,10 2,-2 S12,-10 16,-4" fill="none" stroke="#a7724a" stroke-width="4" stroke-linecap="round" />
      <circle cx="16" cy="-4" r="5" fill="#5b3a1e" /><circle cx="17" cy="-4" r="2.4" fill="#f6d7b0" />
    </g>
  );
}

function Senal({ x, y, cara = '?', s = 11 }) {
  return (
    <g>
      <polygon points={`${x},${y - s} ${x + s},${y} ${x},${y + s} ${x - s},${y}`} fill="#3a2c1c" stroke={K.oro} stroke-width="1.5" />
      <T x={x} y={y + 0.5} s={s * 0.9} c={K.oro} b>{cara}</T>
    </g>
  );
}

function Cose({ x, y }) {
  return (
    <g>
      <rect x={x - 11} y={y - 6} width="22" height="11" rx="2" fill="#8d8f96" stroke="#222" />
      <rect x={x - 13} y={y + 4} width="26" height="4" rx="2" fill="#444" />
      <rect x={x - 4} y={y - 10} width="8" height="5" fill="#b9bcc4" stroke="#222" />
    </g>
  );
}

function Orni({ x, y, c = '#d6d9e0' }) {
  return (
    <g stroke="#222" stroke-width="0.8">
      <ellipse cx={x} cy={y} rx="11" ry="3.5" fill={c} />
      <path d={`M${x - 3},${y} l-8,-9 M${x + 3},${y} l8,-9 M${x - 3},${y} l-8,9 M${x + 3},${y} l8,9`} stroke={c} stroke-width="2.4" />
    </g>
  );
}

function Ala({ x, y }) {
  return (
    <g stroke="#222" stroke-width="0.8">
      <rect x={x - 6} y={y - 4} width="12" height="8" rx="2" fill="#c9b37a" />
      <path d={`M${x - 6},${y - 2} h-10 M${x + 6},${y - 2} h10`} stroke="#c9b37a" stroke-width="3" />
    </g>
  );
}

function Asent({ x, y, rango, nombre }) {
  return (
    <g>
      <path d={`M${x - 13},${y + 9} v-14 h4 v-4 h4 v4 h2 v-4 h4 v4 h2 v-4 h4 v4 h4 v14 z`} fill="#6b2b2b" stroke={K.hk} stroke-width="1.5" />
      {rango != null && <T x={x} y={y + 3} s={9} c="#fff" b>{rango}</T>}
      {nombre && <T x={x} y={y + 19} s={8} c={K.tinta}>{nombre}</T>}
    </g>
  );
}

function Sietch({ x, y, rango = '?' }) {
  return (
    <g>
      <circle cx={x} cy={y} r="10" fill="#2f4d38" stroke={K.at} stroke-width="2" />
      <T x={x} y={y + 0.5} s={10} c="#d8ffe4" b>{rango}</T>
    </g>
  );
}

function Ficha({ x, y, txt = '?', c = K.at }) {
  return (
    <g>
      <rect x={x - 8} y={y - 8} width="16" height="16" rx="3" fill="#1e3326" stroke={c} stroke-width="1.5" />
      <T x={x} y={y + 0.5} s={10} c="#d8ffe4" b>{txt}</T>
    </g>
  );
}

function Flecha({ x1, y1, x2, y2, ok, c, dash, ancho = 2.2, curva = 0 }) {
  const col = c || (ok === false ? K.mal : ok === true ? K.bien : K.tinta);
  const mx = (x1 + x2) / 2; const my = (y1 + y2) / 2;
  const dx = x2 - x1; const dy = y2 - y1; const l = Math.hypot(dx, dy) || 1;
  const cx = mx + (-dy / l) * curva; const cy = my + (dx / l) * curva;
  const ang = Math.atan2(y2 - cy, x2 - cx);
  const p = (a, r) => `${(x2 - r * Math.cos(ang + a)).toFixed(1)},${(y2 - r * Math.sin(ang + a)).toFixed(1)}`;
  return (
    <g>
      <path d={curva ? `M${x1},${y1} Q${cx},${cy} ${x2},${y2}` : `M${x1},${y1} L${x2},${y2}`} fill="none" stroke={col} stroke-width={ancho} stroke-dasharray={dash ? '5 4' : null} />
      <polygon points={`${x2},${y2} ${p(0.45, 9)} ${p(-0.45, 9)}`} fill={col} />
    </g>
  );
}

function Marca({ x, y, ok = true, s = 9 }) {
  return (
    <g>
      <circle cx={x} cy={y} r={s} fill={ok ? K.bien : K.mal} />
      <T x={x} y={y + 0.5} s={s * 1.3} c="#10101a" b>{ok ? '✓' : '✗'}</T>
    </g>
  );
}

function DadoA({ x, y, c, f, s = 30, nombre = true, usado = false, marca }) {
  return (
    <g opacity={usado ? 0.35 : 1}>
      <rect x={x - s / 2} y={y - s / 2} width={s} height={s} rx={s * 0.2} fill={f === 'A' ? '#1e3b28' : '#3b1b1b'} stroke={marca || fc(f)} stroke-width={marca ? 2.6 : 1.8} />
      <T x={x} y={y - (nombre ? s * 0.12 : 0)} s={s * 0.45} c="#fff">{CARAS[c].icono}</T>
      {nombre && <T x={x} y={y + s * 0.3} s={Math.max(6, s * 0.2)} c="#fff" b>{CARAS[c].nombre}</T>}
    </g>
  );
}

const SIMBOLO = { hit: ['✸', '#ffb347'], esc: ['⛨', '#9fd0ff'], esp: ['✦', '#e9a8ff'], nada: ['', '#888'] };
function DadoC({ x, y, r = 'hit', f = 'H', s = 24, tachado = false }) {
  const [sym, col] = SIMBOLO[r];
  return (
    <g>
      <rect x={x - s / 2} y={y - s / 2} width={s} height={s} rx={s * 0.18} fill={f === 'A' ? '#e9efe6' : '#efe6e6'} stroke={fc(f)} stroke-width="2" />
      <T x={x} y={y + 1} s={s * 0.62} c={col === '#888' ? '#888' : '#222'} b>{sym}</T>
      {tachado && <line x1={x - s / 2} y1={y + s / 2} x2={x + s / 2} y2={y - s / 2} stroke={K.mal} stroke-width="3" />}
    </g>
  );
}

function Carta({ x, y, w = 44, h = 62, c = K.at, t, sub, gastada = false, dorso = false }) {
  return (
    <g>
      <rect x={x - w / 2} y={y - h / 2} width={w} height={h} rx="5" fill={gastada || dorso ? '#2a2838' : '#f3ead7'} stroke={c} stroke-width="2" />
      {dorso ? <T x={x} y={y} s={16} c={c} b>?</T> : (
        <>
          <rect x={x - w / 2 + 3} y={y - h / 2 + 3} width={w - 6} height={h * 0.28} rx="3" fill={c} opacity={gastada ? 0.4 : 1} />
          {t && <T x={x} y={y - h / 2 + 3 + h * 0.14} s={7} c="#fff" b>{t}</T>}
          {sub && <T x={x} y={y + h * 0.16} s={7} c={gastada ? K.suave : '#333'}>{sub}</T>}
        </>
      )}
    </g>
  );
}

function Pista({ x, y, w = 330, n = 11, valor, hitos = {}, c = K.hk, h = 18, objetivo }) {
  const paso = w / n;
  return (
    <g>
      {Array.from({ length: n }, (_, i) => (
        <g key={i}>
          <rect x={x + i * paso + 1} y={y} width={paso - 2} height={h} rx="3"
            fill={i === valor ? c : i < valor ? `${c}66` : '#2e2b45'} stroke={hitos[i] ? K.oro : 'none'} stroke-width="1.6" />
          <T x={x + i * paso + paso / 2} y={y + h / 2 + 0.5} s={8} c={i === valor ? '#fff' : K.suave} b={i === valor}>{i}</T>
          {hitos[i] && <T x={x + i * paso + paso / 2} y={y - 8} s={8} c={K.oro}>{hitos[i]}</T>}
          {objetivo === i && <rect x={x + i * paso + 1} y={y + h + 2} width={paso - 2} height="3" fill="#fff" />}
        </g>
      ))}
    </g>
  );
}

function Caja({ x, y, w, h, c = K.linea, t, tc, children }) {
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx="10" fill={K.panel} stroke={c} stroke-width="1.6" />
      {t && <T x={x + w / 2} y={y + 13} s={10} c={tc || K.tinta} b>{t}</T>}
      {children}
    </g>
  );
}

// ---------- figuras ----------

const FIG = {
  portada: () => (
    <Fig alt="Desierto de Arrakis con un gusano de arena">
      <defs>
        <linearGradient id="dn-cielo" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2b2040" /><stop offset="1" stop-color="#e59f5a" /></linearGradient>
      </defs>
      <rect width="400" height="240" rx="14" fill="url(#dn-cielo)" />
      <circle cx="300" cy="74" r="30" fill="#ffe1b0" opacity=".9" /><circle cx="252" cy="52" r="11" fill="#ffe9cc" opacity=".7" />
      <path d="M0,160 Q70,120 150,150 T300,140 T400,130 V240 H0Z" fill="#c47530" />
      <path d="M0,190 Q90,150 190,182 T400,168 V240 H0Z" fill="#e3a85a" />
      <path d="M150,182 C160,120 205,110 222,150" fill="none" stroke="#5b3a1e" stroke-width="16" stroke-linecap="round" />
      <path d="M150,182 C160,120 205,110 222,150" fill="none" stroke="#a7724a" stroke-width="10" stroke-linecap="round" />
      <path d="M0,214 Q120,186 260,210 T400,200 V240 H0Z" fill="#b5662a" />
      <T x={200} y={30} s={20} c="#fff" b>La guerra de Arrakis</T>
      <rect x="22" y="196" width="104" height="26" rx="13" fill={K.at} /><T x={74} y={209.5} s={11} c="#fff" b>ATREIDES</T>
      <rect x="274" y="196" width="104" height="26" rx="13" fill={K.hk} /><T x={326} y={209.5} s={11} c="#fff" b>HARKONNEN</T>
      <T x={200} y={209} s={12} c="#fff" b>2 contra 2</T>
    </Fig>
  ),

  bandos: () => (
    <Fig alt="Los dos bandos y cómo gana cada uno">
      <Caja x={10} y={10} w={185} h={220} c={K.at} t="ATREIDES" tc="#9fe6b4">
        <T x={102} y={40} s={9} c={K.suave}>Casa Atreides + Aliados Fremen</T>
        {[['KH', K.kh, 5, 6], ['Arena', K.arena, 4, 4], ['Yihad', K.yihad, 6, 3]].map(([n, c, obj, v], i) => (
          <g key={n}>
            <T x={22} y={70 + i * 34} s={9} a="start" c={c} b>{n}</T>
            <Pista x={22} y={78 + i * 34} w={160} valor={v} c={c} h={12} objetivo={obj} />
          </g>
        ))}
        <T x={102} y={186} s={9}>Objetivo secreto: llegar a</T>
        <T x={102} y={200} s={9}>las 3 marcas ▬ al final de ronda</T>
        <T x={102} y={218} s={9} c={K.oro} b>o al tomar Arrakeen</T>
      </Caja>
      <Caja x={205} y={10} w={185} h={220} c={K.hk} t="HARKONNEN" tc="#ffb0a8">
        <T x={297} y={40} s={9} c={K.suave}>Casa Harkonnen + Aliados Corrino</T>
        <T x={297} y={70} s={10} b>Supremacía</T>
        <Pista x={215} y={82} w={165} valor={8} c={K.hk} hitos={{ 10: '🏆' }} />
        <Sietch x={240} y={140} rango={2} /><T x={270} y={140} s={9} a="start">Sietch destruido: +rango</T>
        <T x={240} y={170} s={15}>⛁</T><T x={270} y={170} s={9} a="start">Acopio de especia: +1</T>
        <T x={297} y={208} s={10} c={K.oro} b>10 = victoria al momento</T>
      </Caja>
    </Fig>
  ),

  componentes: () => (
    <Fig alt="Componentes de la caja">
      {[
        [55, 62, 'Tablero de Arrakis', <g>{[0, 1, 2].map((q) => [0, 1].map((r) => { const [x, y] = hx(q, r, 9, 37, 48); return <Hex key={`${q}${r}`} x={x} y={y} r={9} t={['des', 'mes', 'prof'][(q + r) % 3]} />; }))}</g>],
        [150, 62, 'La especia debe manar', <g>{[0, 1, 2, 3].map((i) => <rect key={i} x={128} y={42 + i * 9} width="44" height="7" rx="2" fill={i === 1 ? K.arena : '#3a3656'} />)}</g>],
        [250, 62, 'Tableros de jugador', <g>{[K.at, K.at, K.hk, K.hk].map((c, i) => <rect key={i} x={222 + i * 15} y={44} width="12" height="30" rx="2" fill={c} />)}</g>],
        [345, 62, 'Dados de acción', <g>{[0, 1, 2, 3].map((i) => <rect key={i} x={318 + i * 14} y={42} width="11" height="11" rx="2" fill={K.at} />)}{[0, 1, 2, 3, 4, 5, 6, 7].map((i) => <rect key={`h${i}`} x={318 + (i % 4) * 14} y={57 + Math.floor(i / 4) * 13} width="11" height="11" rx="2" fill={K.hk} />)}</g>],
        [55, 172, 'Cartas', <g><Carta x={42} y={160} w={26} h={36} c={K.at} /><Carta x={58} y={156} w={26} h={36} c={K.hk} /><Carta x={72} y={160} w={26} h={36} c={K.oro} dorso /></g>],
        [150, 172, 'Unidades y Líderes', <g><Unidad x={126} y={156} f="A" /><Unidad x={142} y={156} f="A" k="e" /><Unidad x={158} y={156} f="A" k="s" /><Lider x={174} y={156} f="A" renombre /><Unidad x={126} y={174} f="H" /><Unidad x={142} y={174} f="H" k="e" /><Unidad x={158} y={174} f="H" k="s" /><Lider x={174} y={174} f="H" /></g>],
        [250, 172, 'Vehículos y gusanos', <g><Cose x={228} y={158} /><Orni x={256} y={158} /><Ala x={280} y={160} /><Gusano x={250} y={180} s={0.8} /></g>],
        [345, 172, 'Fichas', <g><Sietch x={322} y={160} /><Ficha x={346} y={160} /><Senal x={370} y={160} s={9} /><circle cx={334} cy={182} r="7" fill="#e9e0ff" stroke="#9a7cff" /><polygon points="352,188 360,172 368,188" fill="#8fd3ff" /></g>],
      ].map(([x, y, t, dib]) => (
        <g key={t}>
          <rect x={x - 45} y={y - 35} width="90" height="96" rx="10" fill={K.panel} stroke={K.linea} />
          {dib}
          <T x={x} y={y + 45} s={8.5} b>{t}</T>
        </g>
      ))}
    </Fig>
  ),

  mapa: () => {
    const cx = 200; const cy = 122; const W = [20, 380]; const H = [10, 232];
    const esq = [[W[0], H[0]], [W[1], H[0]], [W[1], H[1]], [W[0], H[1]]];
    const ang = esq.map(([x, y]) => Math.atan2(y - cy, x - cx));
    const arco = (r1, r2, a1, a2) => {
      let b = a2; if (b < a1) b += Math.PI * 2;
      const p = (r, a) => `${(cx + r * Math.cos(a)).toFixed(1)},${(cy + r * Math.sin(a)).toFixed(1)}`;
      return `M${p(r1, a1)} L${p(r2, a1)} A${r2},${r2} 0 0 1 ${p(r2, b)} L${p(r1, b)} A${r1},${r1} 0 0 0 ${p(r1, a1)} Z`;
    };
    const tonos = ['#d39a52', '#c98a45', '#d39a52', '#c98a45'];
    return (
      <Fig alt="Esquema de los 8 Sectores alrededor del Polo Norte">
        {esq.map((e, i) => {
          const s = esq[(i + 1) % 4];
          return <polygon key={i} points={`${cx},${cy} ${e[0]},${e[1]} ${s[0]},${s[1]}`} fill={tonos[i]} stroke="#3a2a18" stroke-width="2" />;
        })}
        {ang.map((a, i) => <path key={i} d={arco(34, 82, a, ang[(i + 1) % 4])} fill={['#b08a5a', '#a07a4c', '#b08a5a', '#a07a4c'][i]} stroke="#3a2a18" stroke-width="2" />)}
        <circle cx={cx} cy={cy} r="34" fill={K.mont} stroke="#3a2a18" stroke-width="2" />
        <T x={cx} y={cy - 4} s={9} c="#fff" b>Polo</T><T x={cx} y={cy + 8} s={9} c="#fff" b>Norte</T>
        <T x={cx} y={cy - 58} s={8.5} c="#2a1d10" b>Sector central</T>
        <T x={cx} y={20} s={9} c="#2a1d10" b>Sector exterior</T>
        <T x={cx} y={225} s={9} c="#2a1d10" b>Sector exterior</T>
        {[[cx, cy - 82], [cx + 82, cy], [cx, cy + 82], [cx - 82, cy], ...ang.map((a) => [cx + 120 * Math.cos(a), cy + 120 * Math.sin(a)])].map(([x, y], i) => (
          <g key={i}><circle cx={x} cy={y} r="11" fill="#1d3d5c" stroke="#8fd3ff" stroke-width="2" /><Orni x={x} y={y} c="#8fd3ff" /></g>
        ))}
        <Asent x={330} y={122} rango={2} /><Sietch x={70} y={122} /><Sietch x={150} y={182} />
        <rect x={26} y={16} width="118" height="20" rx="8" fill="#1d3d5c" /><circle cx={37} cy={26} r="5" fill="none" stroke="#8fd3ff" stroke-width="2" />
        <T x={46} y={26.5} s={8} a="start">Zona aérea (8 en total)</T>
        <T x={330} y={26} s={8} c="#2a1d10" b>esquema, no a escala</T>
      </Fig>
    );
  },

  terrenos: () => (
    <Fig alt="Los cinco tipos de terreno y un borde infranqueable">
      {['mont', 'mes', 'erg', 'des', 'prof'].map((t, i) => (
        <g key={t}>
          <Hex x={48 + i * 76} y={64} r={32} t={t} />
          <T x={48 + i * 76} y={110} s={9.5} b>{TERRENO[t][0]}</T>
        </g>
      ))}
      <Gusano x={48} y={60} s={0.7} /><Marca x={66} y={42} ok={false} s={7} />
      <Cose x={276} y={64} /><Cose x={352} y={64} /><T x={352} y={82} s={8} c="#2a1d10" b>×2 especia</T>
      <T x={124} y={128} s={8.5} c={K.suave}>Meseta y Erg: ✦ = 0</T>
      <T x={314} y={128} s={8.5} c={K.suave}>Desierto ✦ = 1 · Profundo ✦ = 2</T>
      <Hex x={140} y={190} r={30} t="mes" />
      {(() => { const a = [140, 190]; const b = [185, 207.3]; return (
        <g>
          <Hex x={b[0]} y={b[1]} r={30} t="des" />
          <Borde a={a} b={b} />
          <Flecha x1={128} y1={196} x2={196} y2={212} ok={false} />
        </g>
      ); })()}
      <T x={300} y={180} s={10} b>Borde rojo o blanco grueso:</T>
      <T x={300} y={196} s={10}>infranqueable por tierra</T>
      <T x={300} y={212} s={9} c={K.suave}>(sí con Transporte de tropas)</T>
    </Fig>
  ),

  zonas: () => {
    const izq = [[0, 0], [0, 1], [1, 0], [1, 1]]; const der = [[2, 0], [2, 1], [3, 0], [3, 1]];
    const zona = [hx(1.5, 0.15, 30, 70, 62)[0] + 3, 84];
    return (
      <Fig alt="Una Zona aérea conectada con todas las Áreas de dos Sectores">
        {izq.map(([q, r]) => { const [x, y] = hx(q, r, 30, 70, 62); return <Hex key={`a${q}${r}`} x={x} y={y} t={(q + r) % 2 ? 'des' : 'mes'} />; })}
        {der.map(([q, r]) => { const [x, y] = hx(q, r, 30, 70, 62); return <Hex key={`b${q}${r}`} x={x} y={y} t={(q + r) % 2 ? 'prof' : 'des'} />; })}
        {[...izq, ...der].map(([q, r]) => { const [x, y] = hx(q, r, 30, 70, 62); return <line key={`l${q}${r}`} x1={zona[0]} y1={zona[1]} x2={x} y2={y} stroke="#8fd3ff" stroke-width="1.4" stroke-dasharray="4 3" />; })}
        <circle cx={zona[0]} cy={zona[1]} r="15" fill="#1d3d5c" stroke="#8fd3ff" stroke-width="2.5" />
        <Orni x={zona[0]} y={zona[1]} />
        <T x={95} y={200} s={10} b>Sector 1</T><T x={230} y={200} s={10} b>Sector 2</T>
        <Hex x={345} y={92} t="des" op={0.5} /><T x={345} y={140} s={9} c={K.suave}>Sector 3:</T><T x={345} y={152} s={9} c={K.suave}>no conectada</T>
        <T x={200} y={224} s={10} c="#8fd3ff">1 vehículo por Zona · conectada con los 2 Sectores que toca</T>
      </Fig>
    );
  },

  marcadores: () => (
    <Fig alt="Tracks de Supremacía y de Presciencia">
      <T x={20} y={22} s={11} a="start" b c="#ffb0a8">Supremacía (Harkonnen)</T>
      <Pista x={20} y={46} w={360} valor={3} c={K.hk} hitos={{ 1: 'Thufir', 4: 'BG', 6: 'Feyd', 7: 'BG', 10: '🏆' }} />
      <T x={20} y={88} s={11} a="start" b c="#9fe6b4">Presciencia (Atreides)</T>
      {[['Kwisatz Haderach', K.kh, 2], ['Moradores de la arena', K.arena, 4], ['Yihad', K.yihad, 1]].map(([n, c, v], i) => (
        <g key={n}>
          <T x={20} y={110 + i * 40} s={9} a="start" c={c} b>{n}</T>
          <Pista x={20} y={118 + i * 40} w={360} valor={v} c={c} hitos={i === 0 ? { 3: 'Líder', 6: 'Alia', 8: '☢' } : {}} />
        </g>
      ))}
      <T x={200} y={232} s={9} c={K.suave}>Paso 3: un Líder por marcador · 6: Alia · 8: Atómicas</T>
    </Fig>
  ),

  especia: () => {
    const marcas = { choam: 0, guild: 2, land: 1 }; const activa = 2;
    const cols = ['Dados', 'Cosech.', 'Ornit.', 'Alas', 'CHOAM', 'Cofradía', 'Landsraad'];
    return (
      <Fig alt="Tablero La especia debe manar con la fila activa">
        {cols.map((c, i) => <T key={c} x={42 + i * 52} y={22} s={9} b c={i > 3 ? K.oro : K.suave}>{c}</T>)}
        {FILAS_ESPECIA.map((f, r) => (
          <g key={r}>
            <rect x={14} y={34 + r * 34} width="372" height="30" rx="6" fill={r === activa ? '#5a3c1a' : '#2a2840'} stroke={r === activa ? K.arena : 'none'} stroke-width="2" />
            {[f.dados, f.cosechadoras, f.ornitopteros, f.alas].map((v, i) => <T key={i} x={42 + i * 52} y={49.5 + r * 34} s={12} b>{v}</T>)}
            {['choam', 'guild', 'land'].map((m, i) => marcas[m] === r && <polygon key={m} points={`${250 + i * 52},${40 + r * 34} ${260 + i * 52},${49 + r * 34} ${250 + i * 52},${58 + r * 34} ${240 + i * 52},${49 + r * 34}`} fill={K.oro} />)}
          </g>
        ))}
        <T x={200} y={210} s={10} c={K.arena} b>Fila activa = la del marcador más bajo</T>
        <T x={200} y={226} s={9} c={K.suave}>Aquí: 2 dados Harkonnen apartados, 5 Cosechadoras, 2 Ornitópteros y 1 Ala</T>
      </Fig>
    );
  },

  piezas: () => (
    <Fig alt="Tipos de unidades, Líderes, fichas y una Legión">
      <T x={70} y={20} s={10} b>Unidades</T>
      {[['Regular', 'r'], ['Élite', 'e'], ['Especial', 's']].map(([n, k], i) => (
        <g key={k}>
          <Unidad x={40} y={44 + i * 28} f="A" k={k} s={8} /><Unidad x={62} y={44 + i * 28} f="H" k={k} s={8} />
          <T x={78} y={44 + i * 28} s={9} a="start">{n}</T>
        </g>
      ))}
      <T x={70} y={130} s={8.5} c={K.suave}>Especiales: Fedaykin</T><T x={70} y={142} s={8.5} c={K.suave}>y Sardaukar</T>
      <T x={200} y={20} s={10} b>Líderes</T>
      <Lider x={170} y={48} f="A" s={9} /><Lider x={190} y={48} f="H" s={9} /><T x={206} y={48} s={9} a="start">genéricos</T>
      <T x={206} y={60} s={8} a="start" c={K.suave}>Naib · Bashar</T>
      <Lider x={170} y={88} f="A" s={9} renombre /><Lider x={194} y={88} f="H" s={9} renombre /><T x={210} y={88} s={9} a="start">de renombre</T>
      <Ficha x={178} y={126} /><T x={192} y={126} s={9} a="start">Despliegue = 1 unidad</T>
      <T x={330} y={20} s={10} b>Una Legión</T>
      <Hex x={330} y={78} r={46} t="des" />
      <Legion x={326} y={80} f="H" tipos={['r', 'e', 's', 'r', 'r']} lider />
      <T x={330} y={138} s={9}>todas las figuras de un</T><T x={330} y={150} s={9}>bando en una misma Área</T>
      <rect x={20} y={172} width="360" height="56" rx="10" fill={K.panel} />
      <Cose x={60} y={200} /><T x={60} y={220} s={8}>Cosechadora</T>
      <Orni x={130} y={200} /><T x={130} y={220} s={8}>Ornitóptero</T>
      <Ala x={200} y={200} /><T x={200} y={220} s={8}>Ala de acarreo</T>
      <Gusano x={300} y={198} s={0.9} /><T x={300} y={220} s={8}>Gusano (lo mueven los Atreides)</T>
    </Fig>
  ),

  prep: () => (
    <Fig alt="Preparación del tablero">
      <Hex x={70} y={80} r={46} t="mes" /><Sietch x={58} y={70} /><Ficha x={84} y={70} /><Lider x={70} y={96} f="A" s={8} />
      <T x={70} y={142} s={9}>Sietch: ficha de</T><T x={70} y={154} s={9}>Despliegue + Naib</T>
      <Hex x={190} y={80} r={46} t="des" /><Asent x={190} y={66} rango={1} /><Legion x={190} y={96} f="H" tipos={['r', 'e']} />
      <T x={190} y={142} s={9}>Asentamiento: 1 ficha</T><T x={190} y={154} s={9}>inicial de cada tipo</T>
      <Hex x={310} y={80} r={46} t="erg" /><circle cx={310} cy={80} r="11" fill="#e8f5ff" stroke="#5aa9d6" stroke-width="2" /><T x={310} y={80.5} s={10} c="#245" b>?</T>
      <T x={310} y={142} s={9}>Estación ecológica</T><T x={310} y={154} s={9}>bocabajo</T>
      <rect x={20} y={172} width="360" height="56" rx="10" fill={K.panel} />
      {[0, 1, 2].map((i) => <Senal key={i} x={48 + i * 6} y={200 - i * 3} s={10} />)}
      <T x={110} y={200} s={9}>16 Señales</T>
      <T x={250} y={192} s={9}>Supremacía y Presciencia a 0</T>
      <T x={250} y={210} s={9}>Marcadores del Imperio arriba del todo</T>
    </Fig>
  ),

  'prep-jugadores': () => {
    const tab = [['HA', ['Paul', 'Lady Jessica']], ['FR', ['Stilgar']], ['HH', ['Barón', 'Bestia Rabban']], ['CO', ['Cap. Aramsham']]];
    return (
      <Fig alt="Tableros de las cuatro subfacciones con sus Líderes iniciales">
        {tab.map(([sub, lid], i) => {
          const x = 12 + i * 96; const f = SUBS[sub].fac;
          return (
            <Caja key={sub} x={x} y={12} w={88} h={150} c={fc(f)} t={SUBS[sub].corto}>
              {lid.map((n, j) => <Carta key={n} x={x + 44} y={62 + j * 64} w={60} h={54} c={fc(f)} t={n} sub="especial" />)}
            </Caja>
          );
        })}
        <Carta x={50} y={202} w={40} h={52} c={K.at} dorso /><T x={80} y={196} s={9} a="start">Objetivo secreto</T><T x={80} y={210} s={9} a="start">(solo Atreides)</T>
        <circle cx={212} cy={202} r="12" fill="#e9e0ff" stroke="#9a7cff" stroke-width="2" /><T x={230} y={202} s={9} a="start">1 token BG Atreides</T>
        {[0, 1, 2].map((i) => <polygon key={i} points={`${318 + i * 18},212 ${326 + i * 18},192 ${334 + i * 18},212`} fill="#8fd3ff" />)}
        <T x={342} y={226} s={8.5}>3 Conos por bando</T>
      </Fig>
    );
  },

  ronda: () => {
    const nodos = ['Inicio', '1 · Vehículos', '2 · Acciones', '3 · Peligros', '4 · Cosecha', 'Final'];
    const P = nodos.map((_, i) => { const a = -Math.PI / 2 + (i * 2 * Math.PI) / nodos.length; return [200 + 150 * Math.cos(a), 122 + 88 * Math.sin(a)]; });
    return (
      <Fig alt="Las fases de una ronda en círculo">
        {P.map(([x, y], i) => { const [x2, y2] = P[(i + 1) % P.length]; return <Flecha key={i} x1={x + (x2 - x) * 0.3} y1={y + (y2 - y) * 0.3} x2={x + (x2 - x) * 0.7} y2={y + (y2 - y) * 0.7} c={K.suave} curva={-8} />; })}
        {P.map(([x, y], i) => (
          <g key={i}>
            <rect x={x - 52} y={y - 15} width="104" height="30" rx="15" fill={i === 2 ? K.arena : K.panel} stroke={K.arena} stroke-width="1.5" />
            <T x={x} y={y + 0.5} s={10} b c={i === 2 ? '#1b1a2b' : K.tinta}>{nodos[i]}</T>
          </g>
        ))}
        <T x={200} y={116} s={13} b>Ronda</T><T x={200} y={134} s={9} c={K.suave}>se repite hasta que alguien gana</T>
      </Fig>
    );
  },

  vehiculos: () => (
    <Fig alt="Colocar vehículos según la fila activa">
      <Caja x={12} y={12} w={150} h={120} c={K.arena} t="Fila activa: 2">
        <T x={87} y={44} s={9} c={K.suave}>dados apartados</T>
        {[0, 1].map((i) => <rect key={i} x={62 + i * 28} y={54} width="22" height="22" rx="4" fill="#3b1b1b" stroke={K.hk} stroke-width="2" />)}
        <T x={87} y={94} s={9}>5 Cosechadoras · 2 Ornit.</T><T x={87} y={110} s={9}>1 Ala de acarreo</T>
      </Caja>
      <Flecha x1={168} y1={72} x2={196} y2={72} c={K.arena} />
      {[[0, 0, 'prof'], [1, 0, 'des'], [2, 0, 'des'], [0, 1, 'des'], [1, 1, 'mes'], [2, 1, 'prof']].map(([q, r, t]) => {
        const [x, y] = hx(q, r, 30, 236, 50);
        return <g key={`${q}${r}`}><Hex x={x} y={y} t={t} />{t !== 'mes' && <Cose x={x} y={y - 2} />}</g>;
      })}
      <circle cx={340} cy={150} r="15" fill="#1d3d5c" stroke="#8fd3ff" stroke-width="2" /><Orni x={340} y={150} />
      <circle cx={236} cy={160} r="15" fill="#1d3d5c" stroke="#8fd3ff" stroke-width="2" /><Ala x={236} y={160} />
      <T x={200} y={200} s={10}>Cosechadoras: en Desiertos libres, 1 por Área</T>
      <T x={200} y={218} s={10}>Ornitópteros y Alas: en Zonas aéreas, 1 por Zona</T>
    </Fig>
  ),

  dados: () => (
    <Fig alt="Caras de los dados de acción">
      <T x={200} y={22} s={11} b c="#9fe6b4">Atreides: 4 dados</T>
      {ORDEN_CARAS.map((c, i) => <DadoA key={c} x={60 + i * 70} y={64} c={c} f="A" s={52} />)}
      <T x={200} y={122} s={11} b c="#ffb0a8">Harkonnen: 8 dados − los apartados</T>
      {ORDEN_CARAS.map((c, i) => <DadoA key={c} x={60 + i * 70} y={164} c={c} f="H" s={52} />)}
      <T x={200} y={222} s={9} c={K.suave}>Cada dado va a la casilla de su resultado en un tablero de jugador</T>
    </Fig>
  ),

  tableros: () => (
    <Fig alt="Los cuatro tableros de 2 contra 2 con sus casillas">
      {['HA', 'FR', 'HH', 'CO'].map((sub, i) => {
        const f = SUBS[sub].fac; const x = 10 + (i % 2) * 195; const y = 8 + Math.floor(i / 2) * 116;
        return (
          <Caja key={sub} x={x} y={y} w={185} h={108} c={fc(f)} t={SUBS[sub].nombre}>
            {TABLERO_SUB[sub].map((c, j) => (
              <g key={c}>
                <DadoA x={x + 26} y={y + 38 + j * 26} c={c} f={f} s={22} nombre={false} />
                <T x={x + 44} y={y + 38 + j * 26} s={9} a="start">{CARAS[c].nombre}</T>
                {Array.from({ length: HUECOS_SUB[f] }, (_, k) => <rect key={k} x={x + 130 + k * 24} y={y + 28 + j * 26} width="20" height="20" rx="4" fill="none" stroke={K.suave} stroke-dasharray="3 2" />)}
              </g>
            ))}
          </Caja>
        );
      })}
    </Fig>
  ),

  reparto: () => {
    const tirada = { est: 3, des: 2, lid: 1, men: 2 };
    const dados = repartir('H', tirada, true);
    const caras = ORDEN_CARAS.flatMap((c) => Array(tirada[c] || 0).fill(c));
    return (
      <Fig alt="Ejemplo de reparto de 8 dados Harkonnen entre dos compañeros">
        <T x={200} y={16} s={10} b>Tirada: 8 dados Harkonnen</T>
        {caras.map((c, i) => <DadoA key={i} x={60 + i * 40} y={46} c={c} f="H" s={32} />)}
        <Flecha x1={200} y1={68} x2={200} y2={88} c={K.suave} />
        {['HH', 'CO'].map((sub, i) => {
          const x = 14 + i * 190; const mios = dados.filter((d) => d.p === sub);
          return (
            <Caja key={sub} x={x} y={92} w={182} h={136} c={K.hk} t={`${SUBS[sub].nombre} · ${mios.length} dados`}>
              {TABLERO_SUB[sub].map((c, j) => (
                <g key={c}>
                  <T x={x + 12} y={y0(j)} s={9} a="start" c={K.suave}>{CARAS[c].nombre}</T>
                  {mios.filter((d) => d.c === c).map((d, k) => <DadoA key={k} x={x + 102 + k * 34} y={y0(j)} c={c} f="H" s={28} nombre={false} marca={d.cambio ? K.oro : null} />)}
                </g>
              ))}
              {sub === 'HH' && <T x={x + 91} y={220} s={8.5} c={K.oro}>borde dorado: era Estrategia (apartado)</T>}
            </Caja>
          );
          function y0(j) { return 126 + j * 32; }
        })}
      </Fig>
    );
  },

  turnos: () => {
    const sec = [['A', 'dado'], ['H', 'dado'], ['A', 'Poder del desierto'], ['H', 'dado'], ['A', 'carta'], ['H', 'último dado']];
    return (
      <Fig alt="Turnos alternos entre Atreides y Harkonnen">
        {sec.map(([f, t], i) => {
          const x = 36 + i * 66;
          return (
            <g key={i}>
              <rect x={x - 30} y={40} width="60" height="60" rx="10" fill={f === 'A' ? '#1e3b28' : '#3b1b1b'} stroke={fc(f)} stroke-width="2" />
              <T x={x} y={58} s={10} b>{f === 'A' ? 'Atreides' : 'Harkonn.'}</T>
              <T x={x} y={78} s={8.5} c={K.suave}>{t === 'Poder del desierto' ? 'Poder del' : t}</T>
              {t === 'Poder del desierto' && <T x={x} y={89} s={8.5} c={K.suave}>desierto</T>}
              {i < sec.length - 1 && <Flecha x1={x + 30} y1={70} x2={x + 36} y2={70} c={K.suave} ancho={2} />}
            </g>
          );
        })}
        <T x={200} y={128} s={11} b c={K.oro}>Fin: cuando los Harkonnen gastan su último dado</T>
        <rect x={30} y={150} width="340" height="72" rx="10" fill={K.panel} />
        <T x={200} y={168} s={10}>En cada turno: 1 dado → su acción</T>
        <T x={200} y={186} s={10}>o cualquier dado → 1 carta de Planificación</T>
        <T x={200} y={206} s={9} c={K.suave}>En 2 contra 2 actúa cualquiera de los dos compañeros</T>
      </Fig>
    );
  },

  'acciones-A': () => accionesFig('A', [
    ['lid', 'Mover 2 Legiones con Líder · o ataque sorpresa'],
    ['est', 'Mover 2 Legiones distintas · o atacar con 1'],
    ['des', 'Ficha de Despliegue bocabajo + Líder en un Sietch'],
    ['men', 'Robar 2 cartas de Planificación'],
    ['cas', 'Vale como cualquier otro resultado'],
  ]),
  'acciones-H': () => accionesFig('H', [
    ['lid', 'Mover 2 Legiones con Líder · o ataque sorpresa'],
    ['est', 'Mover 2 Legiones distintas · o atacar con 1'],
    ['des', '3 Regulares + 1 Líder en Asentamientos'],
    ['men', 'Robar 2 cartas de Planificación'],
    ['cas', '2 Regulares → 2 Élite · o colocar 2 vehículos'],
  ]),

  poder: () => (
    <Fig alt="Condición y opciones del Poder del desierto">
      <Caja x={12} y={12} w={176} h={100} c={K.linea} t="¿Se puede?">
        <T x={100} y={46} s={10} c="#9fe6b4">Atreides: 1 dado sin usar</T>
        <T x={100} y={66} s={10} c="#ffb0a8">Harkonnen: 3 dados sin usar</T>
        <T x={86} y={92} s={13} b>1 &lt; 3</T><Marca x={124} y={92} />
      </Caja>
      <Caja x={200} y={12} w={188} h={100} c={K.linea} t="Sin gastar dado">
        <T x={294} y={46} s={9.5}>No avanza el Tanque</T>
        <T x={294} y={66} s={9.5}>Cuenta todo el bando</T>
        <T x={294} y={86} s={9.5}>(los 2 compañeros)</T>
      </Caja>
      {[['2 Señales de gusano', <g><Senal x={52} y={160} /><Senal x={82} y={160} /></g>],
        ['Mover 2 gusanos', <g><Gusano x={180} y={156} s={0.7} /><Flecha x1={195} y1={150} x2={225} y2={150} c={K.arena} /><Gusano x={180} y={172} s={0.7} /><Flecha x1={195} y1={168} x2={225} y2={168} c={K.arena} /></g>],
        ['Atacar con 1 gusano', <g><Gusano x={300} y={162} s={0.8} /><Flecha x1={316} y1={160} x2={346} y2={160} ok={false} c={K.mal} /><Legion x={366} y={160} f="H" tipos={['r']} /></g>],
      ].map(([t, d], i) => (
        <g key={t}>
          <rect x={14 + i * 126} y={128} width="120" height="100" rx="10" fill={K.panel} stroke={K.arena} />
          {d}
          <T x={74 + i * 126} y={210} s={9} b>{t}</T>
        </g>
      ))}
    </Fig>
  ),

  especiales: () => (
    <Fig alt="La carta de un Líder de renombre se gasta al usar su especial">
      <Caja x={12} y={12} w={160} h={130} c={K.at} t="Casilla de Liderazgo">
        <DadoA x={50} y={80} c="lid" f="A" s={40} />
        <Carta x={124} y={82} w={56} h={76} c={K.at} t="Líder" sub="especial" />
      </Caja>
      <Flecha x1={180} y1={78} x2={226} y2={78} c={K.oro} />
      <T x={204} y={62} s={9} c={K.oro}>usa la</T><T x={204} y={98} s={9} c={K.oro}>especial</T>
      <Caja x={232} y={12} w={156} h={130} c={K.linea} t="Carta gastada">
        <Carta x={310} y={82} w={56} h={76} c={K.at} gastada t="Líder" sub="bocabajo" />
      </Caja>
      <rect x={12} y={156} width="376" height="72" rx="10" fill={K.panel} />
      <T x={200} y={176} s={10}>O la acción normal, o la especial del Líder</T>
      <T x={200} y={194} s={10}>Vuelve boca arriba al empezar la ronda siguiente</T>
      <T x={200} y={214} s={9} c={K.suave}>En el Tanque de regeneración no da acción especial</T>
    </Fig>
  ),

  libres: () => (
    <Fig alt="Entrenamiento de guerrilla y Exploración">
      <Caja x={10} y={10} w={185} h={220} c={K.at} t="Entrenamiento de guerrilla">
        <Hex x={60} y={100} r={34} t="mes" /><Ficha x={60} y={100} />
        <Flecha x1={98} y1={100} x2={126} y2={100} c={K.bien} />
        <Hex x={156} y={100} r={34} t="mes" /><Legion x={156} y={100} f="A" tipos={['r', 'e', 's']} />
        <T x={102} y={164} s={9}>Revela fichas de Despliegue</T><T x={102} y={178} s={9}>y pon sus unidades</T>
        <T x={102} y={204} s={9} c={K.suave}>Atreides · sin gastar dado</T>
      </Caja>
      <Caja x={205} y={10} w={185} h={220} c={K.hk} t="Exploración">
        <circle cx={240} cy={64} r="15" fill="#1d3d5c" stroke="#8fd3ff" stroke-width="2" /><Orni x={240} y={64} /><line x1={226} y1={78} x2={254} y2={50} stroke={K.mal} stroke-width="3" />
        <Flecha x1={258} y1={74} x2={300} y2={96} c="#8fd3ff" dash />
        <Hex x={330} y={110} r={34} t="mes" /><Sietch x={320} y={104} rango={2} /><Legion x={342} y={118} f="A" tipos={['r', 'r']} />
        <T x={297} y={164} s={9}>Quita 1 Ornitóptero y revela</T><T x={297} y={178} s={9}>el Sietch y las fichas de un</T><T x={297} y={192} s={9}>Área de un Sector conectado</T>
        <T x={297} y={212} s={9} c={K.suave}>Harkonnen · sin gastar dado</T>
      </Caja>
    </Fig>
  ),

  movimiento: () => {
    const c = hx(1, 1, 34, 80, 50);
    const vec = { nl: hx(0, 1, 34, 80, 50), ne: hx(2, 0, 34, 80, 50), se: hx(2, 1, 34, 80, 50), s: hx(1, 2, 34, 80, 50), n: hx(1, 0, 34, 80, 50) };
    return (
      <Fig alt="Movimientos permitidos y prohibidos">
        <Hex x={c[0]} y={c[1]} r={34} t="mes" /><Legion x={c[0]} y={c[1]} f="A" tipos={['r', 'r', 'e']} lider />
        <Hex x={vec.nl[0]} y={vec.nl[1]} r={34} t="des" />
        <Hex x={vec.n[0]} y={vec.n[1]} r={34} t="mes" />
        <Hex x={vec.ne[0]} y={vec.ne[1]} r={34} t="des" /><Gusano x={vec.ne[0]} y={vec.ne[1] - 4} s={0.7} />
        <Hex x={vec.se[0]} y={vec.se[1]} r={34} t="des" /><Legion x={vec.se[0]} y={vec.se[1]} f="H" tipos={['r', 'r']} />
        <Hex x={vec.s[0]} y={vec.s[1]} r={34} t="erg" /><Borde a={c} b={vec.s} r={34} />
        <Flecha x1={c[0] - 14} y1={c[1]} x2={vec.nl[0] + 8} y2={vec.nl[1]} ok />
        <Flecha x1={c[0]} y1={c[1] - 16} x2={vec.n[0]} y2={vec.n[1] + 10} ok />
        <Flecha x1={c[0] + 14} y1={c[1] - 10} x2={vec.ne[0] - 12} y2={vec.ne[1] + 6} ok={false} />
        <Flecha x1={c[0] + 14} y1={c[1] + 8} x2={vec.se[0] - 16} y2={vec.se[1]} ok={false} />
        <Flecha x1={c[0]} y1={c[1] + 16} x2={vec.s[0]} y2={vec.s[1] - 8} ok={false} />
        <g>
          <T x={246} y={40} s={10} a="start" c={K.bien} b>✓ Área libre adyacente</T>
          <T x={246} y={64} s={10} a="start" c={K.mal} b>✗ Gusano</T>
          <T x={246} y={84} s={10} a="start" c={K.mal} b>✗ Unidades enemigas</T>
          <T x={246} y={104} s={10} a="start" c={K.mal} b>✗ Borde infranqueable</T>
          <T x={246} y={124} s={10} a="start" c={K.mal} b>✗ Asentamiento enemigo</T>
          <T x={246} y={156} s={9} a="start" c={K.suave}>Puedes dividir la Legión,</T>
          <T x={246} y={170} s={9} a="start" c={K.suave}>pero un Líder nunca va</T>
          <T x={246} y={184} s={9} a="start" c={K.suave}>ni se queda solo</T>
        </g>
      </Fig>
    );
  },

  apilar: () => (
    <Fig alt="Límite de 6 unidades por Área">
      <Hex x={90} y={100} r={60} t="des" /><Legion x={84} y={104} f="H" tipos={['r', 'r', 'e', 'e', 's', 'r']} lider />
      <Marca x={90} y={180} /><T x={90} y={204} s={10}>6 unidades + Líderes</T><T x={90} y={218} s={9} c={K.suave}>(los Líderes no cuentan)</T>
      <Hex x={250} y={100} r={60} t="des" /><Legion x={250} y={104} f="H" tipos={['r', 'r', 'e', 'e', 's', 'r']} /><Unidad x={290} y={76} f="H" />
      <Marca x={250} y={180} ok={false} /><T x={250} y={204} s={10}>7 unidades: quita 1</T>
      <rect x={322} y={46} width="70" height="92" rx="10" fill={K.panel} stroke={K.hk} />
      <T x={357} y={66} s={9} b c="#ffb0a8">Veto</T><T x={357} y={80} s={9} b c="#ffb0a8">CHOAM</T>
      <T x={357} y={104} s={16} b>5</T><T x={357} y={124} s={8.5} c={K.suave}>Harkonnen</T>
    </Fig>
  ),

  cabalgar: () => {
    const fila = [0, 1, 2, 3, 4, 5].map((q) => [36 + q * 66, 70]);
    const fila2 = [0, 1, 2, 3, 4, 5].map((q) => [36 + q * 66, 176]);
    return (
      <Fig alt="Cabalgar gusanos a través de Señales y gusanos">
        {fila.map(([x, y], i) => <Hex key={i} x={x} y={y} r={33} t={i === 0 ? 'mes' : 'des'} />)}
        <Legion x={fila[0][0]} y={fila[0][1]} f="A" tipos={['r', 'e']} />
        <Senal x={fila[1][0]} y={fila[1][1]} /><Gusano x={fila[2][0]} y={fila[2][1]} s={0.7} /><Senal x={fila[3][0]} y={fila[3][1]} />
        <Flecha x1={fila[0][0] + 14} y1={44} x2={fila[4][0]} y2={52} ok curva={-34} />
        <Legion x={fila[5][0]} y={fila[5][1]} f="H" tipos={['r']} />
        <T x={fila[4][0]} y={108} s={9} c={K.bien} b>destino</T><T x={fila[5][0]} y={108} s={9} c={K.suave}>o atacar aquí</T>
        {fila2.map(([x, y], i) => <Hex key={i} x={x} y={y} r={33} t={i === 0 ? 'mes' : 'des'} />)}
        <Legion x={fila2[0][0]} y={fila2[0][1]} f="A" tipos={['r', 'e']} />
        <Senal x={fila2[1][0]} y={fila2[1][1]} /><Legion x={fila2[2][0]} y={fila2[2][1]} f="H" tipos={['r', 'r']} /><Senal x={fila2[3][0]} y={fila2[3][1]} />
        <Flecha x1={fila2[0][0] + 14} y1={150} x2={fila2[4][0]} y2={158} ok={false} curva={-34} />
        <T x={200} y={226} s={9} c={K.mal} b>✗ no se cruzan Áreas con Legiones enemigas</T>
      </Fig>
    );
  },

  transporte: () => {
    const A = [70, 120]; const B = [150, 120 + 0]; const C = [230, 120];
    return (
      <Fig alt="Transporte de tropas con un Ornitóptero">
        <rect x={20} y={40} width="100" height="150" rx="12" fill="none" stroke={K.suave} stroke-dasharray="4 3" /><T x={70} y={30} s={9} c={K.suave}>Sector de salida</T>
        <Hex x={A[0]} y={A[1]} r={38} t="mes" /><Legion x={A[0]} y={A[1]} f="H" tipos={['r', 'e', 's']} lider />
        <Hex x={B[0]} y={B[1]} r={38} t="des" /><Legion x={B[0]} y={B[1]} f="A" tipos={['r']} />
        <Hex x={C[0]} y={C[1]} r={38} t="des" />
        <line x1={110} y1={94} x2={110} y2={146} stroke={K.hk} stroke-width="6" stroke-linecap="round" />
        <Flecha x1={A[0] + 12} y1={A[1] - 20} x2={C[0] - 8} y2={C[1] - 18} ok curva={-36} />
        <circle cx={70} cy={210} r="15" fill="#1d3d5c" stroke="#8fd3ff" stroke-width="2" /><Orni x={70} y={210} /><line x1={56} y1={224} x2={84} y2={196} stroke={K.mal} stroke-width="3" />
        <T x={92} y={210} s={9} a="start" c="#8fd3ff">se quita el Ornitóptero</T>
        <T x={340} y={60} s={10} b>+1 Área</T>
        <T x={340} y={84} s={9}>ignora bordes</T><T x={340} y={98} s={9}>infranqueables,</T><T x={340} y={112} s={9}>Legiones enemigas</T><T x={340} y={126} s={9}>y gusanos</T>
        <T x={340} y={160} s={9} c={K.suave}>1 por Legión</T><T x={340} y={174} s={9} c={K.suave}>y turno</T>
      </Fig>
    );
  },

  batalla: () => (
    <Fig alt="Un ataque contra un Sietch: se revelan el Sietch y las fichas">
      <Hex x={90} y={100} r={56} t="des" /><Legion x={90} y={104} f="H" tipos={['r', 'e', 's', 'r']} lider />
      <T x={90} y={176} s={10} b c="#ffb0a8">Atacante</T><T x={90} y={192} s={9} c={K.suave}>no se mueve durante la batalla</T>
      <Flecha x1={150} y1={100} x2={226} y2={100} c={K.mal} ancho={3} />
      <Hex x={290} y={100} r={56} t="mes" />
      <Sietch x={270} y={80} rango={2} /><Ficha x={300} y={80} txt="!" />
      <Flecha x1={300} y1={92} x2={300} y2={108} c={K.bien} ancho={1.6} />
      <Legion x={296} y={124} f="A" tipos={['r', 'e']} lider />
      <T x={290} y={176} s={10} b c="#9fe6b4">Defensor</T><T x={290} y={192} s={9} c={K.suave}>se gira el Sietch (rango 2)</T><T x={290} y={206} s={9} c={K.suave}>y se revelan las fichas</T>
    </Fig>
  ),

  combate: () => (
    <Fig alt="Cuántos dados de combate tira cada bando">
      <Caja x={10} y={10} w={185} h={120} c={K.hk} t="Atacante">
        <Legion x={60} y={56} f="H" tipos={['r', 'e', 'r']} /><T x={112} y={56} s={14} b>+</T><Carta x={142} y={58} w={28} h={38} c={K.hk} />
        <T x={102} y={100} s={11} b>3 unidades + 1 carta = 4</T>
        <T x={102} y={118} s={9} c={K.oro}>sorpresa: +1 ✸ en la 1.ª ronda</T>
      </Caja>
      <Caja x={205} y={10} w={185} h={120} c={K.at} t="Defensor">
        <Legion x={250} y={56} f="A" tipos={['r', 'e']} /><T x={290} y={56} s={14} b>+</T><Sietch x={320} y={58} rango={2} />
        <T x={297} y={100} s={11} b>2 unidades + rango 2 = 4</T>
        <T x={297} y={118} s={9} c={K.suave}>máximo 6 dados</T>
      </Caja>
      {[['hit', 'Impacto'], ['esc', 'Escudo: anula 1 ✸'], ['esp', 'Especial de Líder'], ['nada', 'Fallo']].map(([r, t], i) => (
        <g key={r}>
          <DadoC x={46 + i * 96} y={170} r={r} f={i % 2 ? 'A' : 'H'} s={32} />
          <T x={46 + i * 96} y={204} s={9} b>{t}</T>
        </g>
      ))}
    </Fig>
  ),

  'lideres-combate': () => (
    <Fig alt="Cómo se usan los ✦ y qué anulan Sardaukar y Fedaykin">
      <T x={200} y={18} s={10} b>Tirada Harkonnen con un Bashar y un Líder de renombre</T>
      {['esp', 'esp', 'esp', 'hit'].map((r, i) => <DadoC key={i} x={70 + i * 38} y={52} r={r} s={30} />)}
      <Flecha x1={70} y1={70} x2={70} y2={100} c={K.suave} /><DadoC x={70} y={118} r="hit" s={26} /><T x={70} y={142} s={8.5}>Bashar: ✸</T>
      <Flecha x1={108} y1={70} x2={140} y2={100} c={K.suave} /><Carta x={152} y={120} w={40} h={42} c={K.hk} t="Líder" sub="✸ ⛨" /><T x={152} y={152} s={8.5}>según su carta</T>
      <Flecha x1={146} y1={70} x2={218} y2={104} c={K.suave} /><T x={232} y={112} s={9} a="start" c={K.mal}>✦ que sobra = fallo</T>
      <rect x={12} y={168} width="376" height="62" rx="10" fill={K.panel} stroke={K.oro} />
      <Unidad x={40} y={199} f="A" k="s" s={10} /><T x={58} y={199} s={10} a="start">Cada Fedaykin o Sardaukar anula</T>
      <T x={58} y={215} s={10} a="start">1 ⛨ rival, antes de quitar bajas</T>
      <DadoC x={340} y={199} r="esc" f="H" s={30} tachado />
    </Fig>
  ),

  bajas: () => (
    <Fig alt="Formas de encajar los impactos">
      <T x={200} y={18} s={11} b>Por cada impacto, elige una:</T>
      {[
        ['Quitar 1 Regular', <g><Unidad x={70} y={74} f="A" s={11} /><line x1={58} y1={86} x2={82} y2={62} stroke={K.mal} stroke-width="3" /></g>],
        ['Élite → Regular', <g><Unidad x={180} y={74} f="A" k="e" s={11} /><Flecha x1={196} y1={74} x2={216} y2={74} c={K.suave} /><Unidad x={232} y={74} f="A" s={11} /></g>],
        ['Quitar 1 Líder', <g><Lider x={320} y={74} f="A" s={12} renombre /><Flecha x1={334} y1={74} x2={350} y2={74} c={K.suave} /><rect x={352} y={64} width="34" height="20" rx="5" fill={K.panel} stroke={K.at} /><T x={369} y={74.5} s={7.5} b>Tanque</T></g>],
      ].map(([t, d], i) => (
        <g key={t}>
          <rect x={14 + i * 126} y={36} width="120" height="88" rx="10" fill={K.panel} />
          {d}
          <T x={74 + i * 126} y={110} s={9.5} b>{t}</T>
        </g>
      ))}
      <rect x={14} y={138} width="372" height="90" rx="10" fill={K.panel} />
      <T x={200} y={158} s={10}>Empieza el atacante</T>
      <T x={200} y={176} s={10}>Sin unidades, los Líderes también se retiran</T>
      <T x={200} y={194} s={10}>Los de renombre van al Tanque de regeneración</T>
      <T x={200} y={214} s={9} c={K.suave}>Los ✸ y ⛨ que sobran se pierden</T>
    </Fig>
  ),

  seguir: () => {
    const B = (x, y, w, t, c = K.linea, t2) => (
      <g>
        <rect x={x - w / 2} y={y - 16} width={w} height="32" rx="10" fill={K.panel} stroke={c} stroke-width="1.6" />
        <T x={x} y={y - (t2 ? 5 : 0)} s={9.5} b>{t}</T>{t2 && <T x={x} y={y + 8} s={8} c={K.suave}>{t2}</T>}
      </g>
    );
    return (
      <Fig alt="Diagrama: seguir, retirarse o avanzar">
        {B(80, 34, 130, 'Ronda de combate', K.oro)}
        <Flecha x1={145} y1={34} x2={176} y2={34} c={K.suave} />
        {B(255, 34, 150, '¿El atacante sigue?', K.linea, 'contra Asentamiento: encaja 1 ✸')}
        <Flecha x1={255} y1={50} x2={255} y2={82} c={K.mal} /><T x={268} y={66} s={8.5} a="start" c={K.mal}>no</T>
        {B(255, 98, 150, 'Fin: nadie se mueve', K.mal)}
        <Flecha x1={180} y1={46} x2={120} y2={150} c={K.bien} /><T x={142} y={92} s={8.5} c={K.bien}>sí</T>
        {B(100, 166, 150, '¿El defensor se retira?')}
        <Flecha x1={70} y1={150} x2={70} y2={52} c={K.suave} dash /><T x={58} y={110} s={8.5} a="end" c={K.suave}>no</T>
        <Flecha x1={175} y1={166} x2={214} y2={166} c={K.bien} /><T x={194} y={156} s={8.5} c={K.bien}>sí</T>
        {B(300, 166, 166, 'Gana el atacante', K.bien, 'puede avanzar o quedarse')}
        <T x={200} y={214} s={9} c={K.suave}>Retirada: el rival la mueve a un Área adyacente vacía o libre</T>
        <T x={200} y={228} s={9} c={K.suave}>(los Harkonnen, nunca a una con Señal de gusano)</T>
      </Fig>
    );
  },

  destruir: () => (
    <Fig alt="Qué pasa al destruir Asentamientos y Sietch">
      <Caja x={10} y={10} w={185} h={220} c={K.at} t="Los Atreides destruyen">
        <Asent x={60} y={64} rango={3} nombre="Arrakeen" /><Asent x={102} y={64} rango={2} nombre="Carthag" /><Asent x={144} y={64} rango={1} nombre="Poblado" />
        <T x={102} y={110} s={10} b>Las 3 Presciencias</T><T x={102} y={126} s={10} b>avanzan el rango</T>
        {[K.kh, K.arena, K.yihad].map((c, i) => <rect key={i} x={40 + i * 44} y={144} width="36" height="16" rx="4" fill={c} />)}
        {[0, 1, 2].map((i) => <T key={i} x={58 + i * 44} y={152.5} s={9} b>+3</T>)}
        <T x={102} y={184} s={9} c={K.oro}>Arrakeen: si ya cumplen</T><T x={102} y={198} s={9} c={K.oro}>el Objetivo, ganan</T>
      </Caja>
      <Caja x={205} y={10} w={185} h={220} c={K.hk} t="Los Harkonnen destruyen">
        <Sietch x={297} y={70} rango={2} /><line x1={284} y1={84} x2={310} y2={56} stroke={K.mal} stroke-width="3" />
        <T x={297} y={110} s={10} b>Supremacía + rango</T>
        <Pista x={222} y={136} w={150} n={11} valor={6} c={K.hk} h={14} />
        <T x={297} y={184} s={9} c={K.suave}>Gusanos, tormentas y cartas</T><T x={297} y={198} s={9} c={K.suave}>no destruyen nada</T>
      </Caja>
    </Fig>
  ),

  tanque: () => (
    <Fig alt="Tanque de regeneración de 4 casillas">
      <T x={200} y={20} s={10} b>Tanque de un tablero de 2 contra 2</T>
      {['entra', '3', '2', '1'].map((t, i) => (
        <g key={t}>
          <rect x={40 + i * 82} y={40} width="70" height="56" rx="10" fill={K.panel} stroke={K.at} stroke-width="1.6" />
          <T x={75 + i * 82} y={84} s={9} c={K.suave}>{t}</T>
        </g>
      ))}
      <Lider x={75} y={62} f="A" s={11} renombre /><Lider x={157} y={62} f="A" s={11} renombre />
      <Flecha x1={364} y1={68} x2={392} y2={68} c={K.bien} /><T x={378} y={108} s={8.5} c={K.bien}>vuelve</T>
      <Flecha x1={90} y1={112} x2={150} y2={112} c={K.oro} curva={10} /><T x={120} y={134} s={8.5} c={K.oro}>empuja si está ocupada</T>
      <rect x={14} y={150} width="372" height="78" rx="10" fill={K.panel} />
      <DadoA x={50} y={180} c="est" f="A" s={34} usado />
      <T x={78} y={172} s={10} a="start">Cada dado (o token BG) que gasta su bando:</T>
      <T x={78} y={190} s={10} a="start">todos los del Tanque avanzan 1</T>
      <T x={78} y={212} s={9} a="start" c={K.suave}>El Poder del desierto no cuenta</T>
    </Fig>
  ),

  senales: () => (
    <Fig alt="Las tres caras de las Señales de gusano">
      {[['Arena', 'falsa alarma', '·'], ['Gusano', 'aparece un gusano', 'G'], ['Excavador', 'solo en D. profundo', 'E']].map(([t, d, c], i) => (
        <g key={t}>
          <rect x={14 + i * 126} y={12} width="120" height="110" rx="10" fill={K.panel} />
          <Senal x={74 + i * 126} y={46} cara={c} s={18} />
          {i > 0 && <Gusano x={74 + i * 126} y={84} s={0.7} />}
          <T x={74 + i * 126} y={i ? 104 : 86} s={10} b>{t}</T><T x={74 + i * 126} y={i ? 116 : 100} s={8.5} c={K.suave}>{d}</T>
        </g>
      ))}
      <Hex x={70} y={182} r={36} t="des" /><Senal x={70} y={170} /><Legion x={70} y={194} f="H" tipos={['r', 'r']} />
      <Flecha x1={0 + 10} y1={182} x2={30} y2={182} c={K.mal} />
      <T x={170} y={172} s={10} a="start" c="#ffb0a8" b>Entra una Legión Harkonnen:</T>
      <T x={170} y={188} s={10} a="start">la Señal se revela y se resuelve</T>
      <T x={170} y={210} s={9} a="start" c={K.suave}>Las Legiones Atreides nunca las revelan</T>
    </Fig>
  ),

  gusanos: () => {
    const f = [0, 1, 2, 3, 4].map((q) => [44 + q * 78, 70]);
    const g = [0, 1, 2, 3].map((q) => [44 + q * 78, 178]);
    return (
      <Fig alt="Mover y atacar con gusanos">
        <T x={14} y={18} s={10} a="start" b>Mover: hasta 2 Desiertos (destino vacío)</T>
        {f.map(([x, y], i) => <Hex key={i} x={x} y={y} r={36} t={i === 3 ? 'mont' : 'des'} />)}
        <Gusano x={f[0][0]} y={f[0][1]} s={0.75} />
        <Flecha x1={f[0][0] + 16} y1={50} x2={f[2][0]} y2={54} ok curva={-26} />
        <Ficha x={f[1][0]} y={f[1][1]} txt="?" c={K.hk} />
        <T x={f[3][0]} y={f[3][1] + 22} s={8.5} c="#fff">nunca Montaña</T>
        <T x={14} y={124} s={10} a="start" b>Atacar: a 1 o 2 Áreas (la 1.ª, Desierto)</T>
        {g.map(([x, y], i) => <Hex key={i} x={x} y={y} r={36} t={i === 2 ? 'prof' : i === 3 ? 'mes' : 'des'} />)}
        <Gusano x={g[0][0]} y={g[0][1]} s={0.75} />
        <Legion x={g[2][0]} y={g[2][1]} f="H" tipos={['r', 'e']} />
        <Flecha x1={g[0][0] + 16} y1={158} x2={g[2][0] - 8} y2={162} c={K.mal} curva={-24} />
        <T x={352} y={160} s={10} b>4 dados</T><T x={352} y={176} s={8.5} c={K.suave}>6 el Hacedor</T>
        <T x={352} y={196} s={8.5} c={K.suave}>✦ = 2 en</T><T x={352} y={208} s={8.5} c={K.suave}>D. profundo</T>
      </Fig>
    );
  },

  peligros: () => {
    const H = [[0, 0, 'des'], [1, 0, 'prof'], [2, 0, 'des'], [3, 0, 'des']].map(([q, , t]) => [44 + q * 74, 62, t]);
    return (
      <Fig alt="Peligros del desierto paso a paso">
        {H.map(([x, y, t], i) => <Hex key={i} x={x} y={y} r={34} t={t} />)}
        <Legion x={H[0][0]} y={H[0][1] + 8} f="H" tipos={['r', 'r']} /><Senal x={H[0][0]} y={H[0][1] - 16} s={9} />
        <Cose x={H[1][0]} y={H[1][1] + 8} /><Senal x={H[1][0]} y={H[1][1] - 16} s={9} />
        <Legion x={H[2][0]} y={H[2][1] + 8} f="A" tipos={['r']} /><Senal x={H[2][0]} y={H[2][1] - 16} s={9} /><line x1={H[2][0] - 10} y1={H[2][1] - 6} x2={H[2][0] + 10} y2={H[2][1] - 26} stroke={K.mal} stroke-width="2.5" />
        <Senal x={H[3][0]} y={H[3][1]} s={9} />
        <T x={H[0][0] + 37} y={112} s={8.5} c={K.suave}>+ Señal (sin mirar)</T>
        <T x={H[2][0]} y={112} s={8.5} c={K.suave}>se descarta</T>
        <rect x={290} y={20} width="100" height="84" rx="10" fill={K.panel} />
        <T x={340} y={40} s={9} b>Se giran todas</T><T x={340} y={58} s={8.5} c={K.suave}>máx. 4 gusanos</T><T x={340} y={72} s={8.5} c={K.suave}>(5 con Hacedor)</T>
        <rect x={10} y={130} width="185" height="98" rx="10" fill={K.panel} />
        <Gusano x={50} y={162} s={0.7} /><Cose x={90} y={164} /><line x1={78} y1={174} x2={102} y2={152} stroke={K.mal} stroke-width="3" />
        <T x={102} y={194} s={9}>Gusano + Cosechadora:</T><T x={102} y={208} s={9}>se quita la Cosechadora,</T><T x={102} y={222} s={9} c={K.oro}>salvo Ala de acarreo</T>
        <rect x={205} y={130} width="185" height="98" rx="10" fill={K.panel} />
        <Gusano x={244} y={162} s={0.7} /><Legion x={300} y={164} f="H" tipos={['r', 'r']} /><Flecha x1={318} y1={164} x2={350} y2={164} c={K.suave} />
        <T x={297} y={194} s={9}>Gusano + Legión Harkonnen:</T><T x={297} y={208} s={9}>se retira; si no puede,</T><T x={297} y={222} s={9}>el gusano la ataca</T>
      </Fig>
    );
  },

  coriolis: () => (
    <Fig alt="Tormentas de coriolis sobre Legiones Harkonnen">
      {[['mes', 'Meseta central', '0', true], ['erg', 'Erg menor', '✦=0'], ['des', 'Desierto', '✦=1'], ['prof', 'D. profundo', '✦=2']].map(([t, n, d, salvo], i) => (
        <g key={t}>
          <Hex x={54 + i * 98} y={76} r={42} t={t} />
          <Legion x={54 + i * 98} y={80} f="H" tipos={['r', 'e']} />
          <T x={54 + i * 98} y={136} s={9.5} b>{n}</T>
          {salvo ? <T x={54 + i * 98} y={152} s={9} c={K.bien} b>a salvo</T> : <T x={54 + i * 98} y={152} s={9} c={K.oro}>{d}</T>}
          {!salvo && <g><DadoC x={40 + i * 98} y={28} r="hit" s={18} /><DadoC x={66 + i * 98} y={28} r="esp" s={18} /></g>}
        </g>
      ))}
      <rect x={14} y={170} width="372" height="58" rx="10" fill={K.panel} />
      <T x={200} y={188} s={10}>2 dados por Legión Harkonnen expuesta · ✸ = 1 impacto</T>
      <T x={200} y={208} s={9} c={K.suave}>Las 5 Mesetas centrales están a salvo · las Legiones Atreides no sufren</T>
    </Fig>
  ),

  cosecha: () => (
    <Fig alt="Ejemplo de cosecha de especia">
      <Hex x={50} y={56} r={34} t="des" /><Cose x={50} y={54} /><T x={50} y={98} s={9} b>+1</T>
      <Hex x={120} y={56} r={34} t="des" /><Cose x={120} y={54} /><T x={120} y={98} s={9} b>+1</T>
      <Hex x={190} y={56} r={34} t="prof" /><Cose x={190} y={54} /><T x={190} y={98} s={9} b>+2</T>
      <T x={300} y={50} s={22} b c={K.arena}>= 4</T><T x={300} y={74} s={9} c={K.suave}>de especia</T>
      {[['CHOAM', 'mantener', '2', K.bien], ['Cofradía', 'no se paga: baja', '0', K.mal], ['Landsraad', 'mantener', '2', K.bien]].map(([n, d, p, c], i) => (
        <g key={n}>
          <rect x={14 + i * 126} y={118} width="120" height="64" rx="10" fill={K.panel} stroke={c} />
          <T x={74 + i * 126} y={136} s={10} b>{n}</T><T x={74 + i * 126} y={154} s={9} c={K.suave}>{d}</T><T x={74 + i * 126} y={170} s={10} b c={c}>{p}</T>
        </g>
      ))}
      <T x={200} y={204} s={10}>3 de especia: subir un escalón · Acopio: 3 = +1 Supremacía</T>
      <T x={200} y={222} s={9} c={K.suave}>Aquí baja la Cofradía y se activa su veto</T>
    </Fig>
  ),

  vetos: () => (
    <Fig alt="Las tres cartas de veto del Imperio">
      {[['CHOAM', 'Límite de 5 unidades', 'por Área Harkonnen'], ['Cofradía', 'Sin Exploración', 'con Ornitópteros'], ['Landsraad', 'Sin descartar cartas', 'para dados de combate']].map(([n, a, b], i) => (
        <g key={n}>
          <rect x={18 + i * 126} y={16} width="112" height="150" rx="10" fill="#f3ead7" stroke={K.hk} stroke-width="3" />
          <rect x={24 + i * 126} y={22} width="100" height="34" rx="6" fill={K.hk} />
          <T x={74 + i * 126} y={39.5} s={11} c="#fff" b>⛔ {n}</T>
          <T x={74 + i * 126} y={92} s={9} c="#333" b>{a}</T><T x={74 + i * 126} y={108} s={8.5} c="#333">{b}</T>
        </g>
      ))}
      <T x={200} y={190} s={10}>Activos: los marcadores que bajan y los de abajo del todo</T>
      <T x={200} y={210} s={9} c={K.suave}>Hasta la cosecha siguiente · resumen: el texto exacto está en cada carta</T>
    </Fig>
  ),

  presciencia: () => (
    <Fig alt="Tres cartas de Presciencia y el máximo de dos por ronda">
      {[['Durante las acciones', true, K.kh], ['Final de la ronda', true, K.yihad], ['Final de la ronda', false, K.arena]].map(([t, ok, c], i) => (
        <g key={i}>
          <rect x={36 + i * 118} y={16} width="92" height="130" rx="10" fill="#f3ead7" stroke={c} stroke-width="3" />
          <rect x={42 + i * 118} y={22} width="80" height="26" rx="6" fill={c} />
          <T x={82 + i * 118} y={35.5} s={9} c="#fff" b>{i === 0 ? '+2 KH' : i === 1 ? '+1 Yihad' : '+2 Arena'}</T>
          <T x={82 + i * 118} y={78} s={8} c="#333">requisito</T><T x={82 + i * 118} y={92} s={8} c="#333">de la carta</T>
          <T x={82 + i * 118} y={130} s={7.5} c="#555">{t}</T>
          <Marca x={82 + i * 118} y={162} ok={ok} s={11} />
        </g>
      ))}
      <T x={200} y={198} s={10} b c={K.oro}>Máximo 2 reclamadas por ronda</T>
      <T x={200} y={216} s={9} c={K.suave}>«Gastar 1 dado» = ese dado es vuestra acción del turno</T>
    </Fig>
  ),

  hitos: () => (
    <Fig alt="Pasos 3, 6 y 8 de la Presciencia">
      {[['KH', K.kh, 'Paul-Muad’Dib'], ['Arena', K.arena, 'R. M. Jessica'], ['Yihad', K.yihad, 'Chani']].map(([n, c, l], i) => (
        <g key={n}>
          <T x={14} y={34 + i * 50} s={9} a="start" c={c} b>{n}</T>
          <Pista x={60} y={26 + i * 50} w={326} valor={[3, 1, 4][i]} c={c} h={16} hitos={{ 3: l }} />
        </g>
      ))}
      {[[3, 'Líderes del desierto'], [6, 'Alia'], [8, '☢ Atómicas']].map(([p, t], i) => {
        const x = 60 + p * (326 / 11) + 326 / 22;
        return (
          <g key={p}>
            <line x1={x} y1={22} x2={x} y2={178} stroke={K.oro} stroke-dasharray="3 3" />
            <rect x={x - 46} y={186 + (i % 2) * 22} width="92" height="20" rx="8" fill={K.panel} stroke={K.oro} />
            <T x={x} y={196.5 + (i % 2) * 22} s={8.5} b>{p}: {t}</T>
          </g>
        );
      })}
    </Fig>
  ),

  atomicas: () => (
    <Fig alt="Las Atómicas convierten una Montaña en Desierto">
      <Hex x={80} y={100} r={56} t="mont" /><Legion x={80} y={104} f="H" tipos={['r', 'e', 'r']} />
      <T x={80} y={176} s={10} b>Montaña</T>
      <Flecha x1={146} y1={100} x2={216} y2={100} c={K.oro} ancho={3} /><T x={181} y={84} s={18}>☢</T>
      <Hex x={290} y={100} r={56} t="des" />
      <Legion x={360} y={40} f="H" tipos={['r', 'e', 'r']} /><Flecha x1={300} y1={92} x2={350} y2={52} c={K.suave} dash />
      <T x={290} y={176} s={10} b>pasa a ser Desierto</T>
      <T x={200} y={204} s={10}>La Legión que había va a un Área libre que elige el rival</T>
      <T x={200} y={222} s={9} c={K.suave}>Una sola vez · desde el paso 8 · acción libre Atreides</T>
    </Fig>
  ),

  lideres: () => (
    <Fig alt="Líderes que entran y se sustituyen">
      <T x={386} y={12} s={9} a="end" b c="#ffb0a8">Supremacía</T>
      <Pista x={14} y={30} w={372} valor={6} c={K.hk} h={16} hitos={{ 1: 'Thufir', 6: 'Feyd' }} />
      {[[['Bestia', 'Rabban'], ['Feyd', 'Rautha'], K.hk], [['Paul', 'Atreides'], ['Paul', 'Muad’Dib'], K.at], [['Lady', 'Jessica'], ['R. M.', 'Jessica'], K.at]].map(([a, b, c], i) => (
        <g key={a[1] + i}>
          <Carta x={40 + i * 130} y={108} w={52} h={64} c={c} t={a[0]} sub={a[1]} gastada />
          <Flecha x1={68 + i * 130} y1={108} x2={82 + i * 130} y2={108} c={K.oro} ancho={2} />
          <Carta x={110 + i * 130} y={108} w={52} h={64} c={c} t={b[0]} sub={b[1]} />
        </g>
      ))}
      <T x={200} y={162} s={10}>El sustituto ocupa el mismo sitio:</T>
      <T x={200} y={178} s={10}>en el tablero, en el Tanque o fuera, y con la carta igual</T>
      <T x={200} y={204} s={9} c={K.suave}>Thufir se retira con 2-3 «Planes de Hawat» → entra Gaius Helen Mohiam</T>
      <T x={200} y={222} s={9} c={K.suave}>Gurney: directo al tablero, sin especial · Hacedor Salvaje: gusano gigante</T>
    </Fig>
  ),

  bg: () => (
    <Fig alt="Un token Bene Gesserit como dado temporal">
      <Caja x={14} y={12} w={230} h={150} c={K.hk} t="Tablero Corrino tras la tirada">
        {[['est', 2], ['des', 1], ['men', 0]].map(([c, n], j) => (
          <g key={c}>
            <T x={30} y={50 + j * 36} s={9.5} a="start">{CARAS[c].nombre}</T>
            {Array.from({ length: n }, (_, k) => <DadoA key={k} x={140 + k * 34} y={50 + j * 36} c={c} f="H" s={28} nombre={false} />)}
            {c === 'men' && <g><circle cx={140} cy={122} r="14" fill="#e9e0ff" stroke="#9a7cff" stroke-width="2.5" /><T x={140} y={122.5} s={11} c="#5a3fb0" b>BG</T></g>}
          </g>
        ))}
      </Caja>
      <T x={316} y={50} s={10} b>Va al resultado</T><T x={316} y={66} s={10} b>con menos dados</T>
      <T x={316} y={92} s={9} c={K.suave}>(si hay empate, eliges)</T>
      <T x={316} y={128} s={9}>1 por bando y ronda</T>
      <rect x={14} y={176} width="372" height="52" rx="10" fill={K.panel} />
      <T x={200} y={194} s={9.5}>Atreides: 1 al empezar · +1 con la Supremacía en 4 y 7</T>
      <T x={200} y={212} s={9.5}>Harkonnen: al entrar Mohiam · carta Programa de cría</T>
    </Fig>
  ),

  conos: () => (
    <Fig alt="Compañeros hablando en voz alta y un Cono de silencio">
      {[60, 150].map((x, i) => (
        <g key={x}><circle cx={x} cy={70} r="18" fill={K.at} /><rect x={x - 22} y={92} width="44" height="40" rx="14" fill={K.at} /></g>
      ))}
      <path d="M60,40 Q105,10 150,40" fill="none" stroke={K.tinta} stroke-width="2" stroke-dasharray="4 3" />
      <rect x={66} y={8} width="78" height="22" rx="10" fill={K.panel} /><T x={105} y={19.5} s={9}>¡en voz alta!</T>
      <T x={105} y={150} s={9.5} c={K.suave}>sin enseñar las cartas</T>
      <polygon points="270,120 300,40 330,120" fill="#8fd3ff" opacity=".85" /><circle cx={300} cy={40} r="6" fill="#8fd3ff" />
      <T x={300} y={140} s={16} b>3:00</T>
      <rect x={14} y={168} width="372" height="60" rx="10" fill={K.panel} />
      <T x={200} y={186} s={10}>3 Conos por bando: 3 minutos para hablar en secreto</T>
      <T x={200} y={206} s={9} c={K.suave}>Cada uno roba y juega de su mazo · máximo 4 cartas en la mano</T>
    </Fig>
  ),

  final: () => (
    <Fig alt="Lista del final de la ronda">
      {['Presciencias de final de ronda y victoria Atreides', 'Fuera Ornitópteros y Alas de acarreo', 'Harkonnen y luego Atreides: renombre → genérico', 'Cartas de Líder gastadas, boca arriba', 'Descartar hasta 4 cartas por jugador', 'Atreides: retirar o barajar Presciencias', 'Recuperar los dados y otra ronda'].map((t, i) => (
        <g key={t}>
          <rect x={20} y={12 + i * 31} width="360" height="26" rx="8" fill={K.panel} />
          <circle cx={38} cy={25 + i * 31} r="9" fill={K.arena} /><T x={38} y={25.5 + i * 31} s={9} c="#1b1a2b" b>{i + 1}</T>
          <T x={56} y={25.5 + i * 31} s={10} a="start">{t}</T>
        </g>
      ))}
    </Fig>
  ),

  app: () => (
    <Fig alt="La tele y los móviles durante la partida">
      <rect x={16} y={20} width="236" height="150" rx="10" fill="#0e0d18" stroke={K.linea} stroke-width="3" />
      <rect x={110} y={170} width="48" height="10" fill={K.linea} />
      <T x={134} y={36} s={9} b c={K.arena}>Ronda 3 · Resolución de acciones</T>
      {[0, 1, 2, 3].map((i) => <rect key={i} x={30 + i * 22} y={52} width="18" height="18" rx="4" fill={K.at} opacity={i < 2 ? 1 : 0.35} />)}
      {[0, 1, 2, 3, 4, 5].map((i) => <rect key={i} x={30 + i * 22} y={80} width="18" height="18" rx="4" fill={K.hk} opacity={i < 4 ? 1 : 0.35} />)}
      <Pista x={168} y={56} w={74} n={11} valor={4} c={K.hk} h={10} />
      {[K.kh, K.arena, K.yihad].map((c, i) => <Pista key={i} x={168} y={84 + i * 16} w={74} n={11} valor={[3, 2, 5][i]} c={c} h={10} />)}
      <T x={134} y={154} s={8.5} c={K.mal}>⛔ Veto Cofradía</T>
      {[290, 352].map((x, i) => (
        <g key={x}>
          <rect x={x - 26} y={30} width="52" height="96" rx="9" fill="#0e0d18" stroke={K.linea} stroke-width="2.5" />
          <rect x={x - 18} y={44} width="36" height="12" rx="4" fill={i ? K.hk : K.at} />
          {[0, 1].map((k) => <rect key={k} x={x - 18 + k * 20} y={64} width="16" height="16" rx="3" fill={i ? K.hk : K.at} />)}
          <rect x={x - 18} y={90} width="36" height="10" rx="4" fill={K.arena} />
        </g>
      ))}
      <T x={320} y={146} s={9} b>un móvil por bando</T><T x={320} y={160} s={9} b>o por persona</T>
      <T x={200} y={206} s={11} b c={K.oro}>¡Que fluya la especia!</T>
    </Fig>
  ),
};

function accionesFig(f, filas) {
  return (
    <Fig alt={`Acciones de los ${f === 'A' ? 'Atreides' : 'Harkonnen'}`}>
      {filas.map(([c, t], i) => (
        <g key={c}>
          <rect x={14} y={10 + i * 45} width="372" height="40" rx="10" fill={K.panel} />
          <DadoA x={44} y={30 + i * 45} c={c} f={f} s={32} nombre={false} />
          <T x={70} y={23 + i * 45} s={10} a="start" b c={f === 'A' ? '#9fe6b4' : '#ffb0a8'}>{CARAS[c].nombre}</T>
          <T x={70} y={39 + i * 45} s={9.5} a="start">{t}</T>
        </g>
      ))}
    </Fig>
  );
}

export function Figura({ id }) {
  const F = FIG[id];
  return F ? F() : null;
}

export const FIGURAS = Object.keys(FIG);
