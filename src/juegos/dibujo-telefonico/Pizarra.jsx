// Pizarra para dibujar con el dedo (varios trazos, deshacer, goma) y dibujo de solo lectura.
import { useEffect, useRef, useState } from 'preact/hooks';
import { decodeDibujo, encodeDibujo, puntosDe, MAX_PUNTOS } from './logica.js';

const MIN_STEP = 4; // en unidades de 0 a 1000: ignora movimientos diminutos
const GROSOR = [0.011, 0.028, 0.06]; // fino, grueso, goma (fracción del ancho)
const TINTA = '#1d1b2e';
const PAPEL = '#fffdf6';

function pintar(canvas, trazos) {
  const ctx = canvas.getContext('2d');
  const size = canvas.width;
  ctx.fillStyle = PAPEL;
  ctx.fillRect(0, 0, size, size);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const k = size / 1000;
  for (const st of trazos) {
    if (!st?.pts?.length) continue;
    const color = st.c === 2 ? PAPEL : TINTA;
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = Math.max(1.5, size * (GROSOR[st.c] || GROSOR[0]));
    const [x0, y0] = st.pts[0];
    if (st.pts.length === 1) {
      ctx.beginPath(); ctx.arc(x0 * k, y0 * k, ctx.lineWidth / 2, 0, Math.PI * 2); ctx.fill();
      continue;
    }
    ctx.beginPath();
    ctx.moveTo(x0 * k, y0 * k);
    for (const [x, y] of st.pts.slice(1)) ctx.lineTo(x * k, y * k);
    ctx.stroke();
  }
}

// Ajusta el tamaño real del canvas al que ocupa en pantalla (nítido en pantallas de alta densidad)
function useLado(ref) {
  const [px, setPx] = useState(0);
  useEffect(() => {
    const c = ref.current;
    const ro = new ResizeObserver(([e]) => setPx(Math.round(e.contentRect.width * (window.devicePixelRatio || 1))));
    ro.observe(c);
    return () => ro.disconnect();
  }, []);
  return px;
}

// Dibujo ya hecho (texto codificado)
export function Dibujo({ valor, label = 'Dibujo' }) {
  const ref = useRef(null);
  const px = useLado(ref);
  useEffect(() => {
    const c = ref.current;
    if (!px) return;
    if (c.width !== px) { c.width = px; c.height = px; }
    pintar(c, decodeDibujo(valor));
  }, [px, valor]);
  return <div class="dt-dibujo"><canvas ref={ref} role="img" aria-label={label} /></div>;
}

// Pizarra editable. `valor`: texto codificado (borrador); `onChange(texto)` en cada trazo terminado.
export function Pizarra({ valor, onChange }) {
  const ref = useRef(null);
  const px = useLado(ref);
  const trazos = useRef(decodeDibujo(valor));
  const cur = useRef(null);
  const frame = useRef(0);
  const [herr, setHerr] = useState(0);
  const [, tic] = useState(0);
  const lleno = puntosDe(trazos.current) >= MAX_PUNTOS;

  const redibujar = () => {
    const c = ref.current;
    if (c?.width) pintar(c, cur.current ? [...trazos.current, cur.current] : trazos.current);
  };
  useEffect(() => {
    const c = ref.current;
    if (px && c.width !== px) { c.width = px; c.height = px; }
    redibujar();
  }, [px]);
  useEffect(() => () => cancelAnimationFrame(frame.current), []);
  const pronto = () => { cancelAnimationFrame(frame.current); frame.current = requestAnimationFrame(redibujar); };
  const guardar = () => { onChange?.(encodeDibujo(trazos.current)); tic((n) => n + 1); };

  const punto = (e) => {
    const r = ref.current.getBoundingClientRect();
    return [Math.round(((e.clientX - r.left) / r.width) * 1000), Math.round(((e.clientY - r.top) / r.height) * 1000)]
      .map((v) => Math.max(0, Math.min(1000, v)));
  };
  const down = (e) => {
    if (cur.current || lleno) return;
    e.preventDefault();
    ref.current.setPointerCapture?.(e.pointerId);
    cur.current = { c: herr, pts: [punto(e)], id: e.pointerId };
    pronto();
  };
  const move = (e) => {
    const st = cur.current;
    if (!st || st.id !== e.pointerId) return;
    if (puntosDe(trazos.current) + st.pts.length >= MAX_PUNTOS) return;
    const p = punto(e);
    const [lx, ly] = st.pts[st.pts.length - 1];
    if (Math.hypot(p[0] - lx, p[1] - ly) < MIN_STEP) return;
    st.pts.push(p);
    pronto();
  };
  const up = (e) => {
    const st = cur.current;
    if (!st || st.id !== e.pointerId) return;
    cur.current = null;
    trazos.current = [...trazos.current, { c: st.c, pts: st.pts }];
    redibujar();
    guardar();
  };
  const deshacer = () => { trazos.current = trazos.current.slice(0, -1); redibujar(); guardar(); };
  const borrar = () => { trazos.current = []; redibujar(); guardar(); };

  const H = [['✏️', 'Fino'], ['🖍️', 'Grueso'], ['🧽', 'Goma']];
  return (
    <div class="dt-pizarra">
      <div class="dt-dibujo dt-activo">
        <canvas ref={ref} role="img" aria-label="Tu dibujo" data-trazos={trazos.current.length}
          onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} />
      </div>
      <div class="dt-herramientas">
        {H.map(([ic, t], k) => (
          <button key={k} type="button" class={`dt-herr${herr === k ? ' on' : ''}`} data-herr={k} aria-pressed={herr === k} onClick={() => setHerr(k)}>{ic} {t}</button>
        ))}
        <button type="button" class="dt-herr" data-act="deshacer" disabled={!trazos.current.length} onClick={deshacer}>↶ Deshacer</button>
        <button type="button" class="dt-herr" data-act="borrar-todo" disabled={!trazos.current.length} onClick={borrar}>🗑️ Borrar</button>
      </div>
      {lleno && <p class="hint center">¡Ya no cabe más! Entrégalo así.</p>}
    </div>
  );
}
