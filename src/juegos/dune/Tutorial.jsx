// Tutorial de Dune: el admin pasa los pasos (sentado o desde la sala) y la tele y los móviles los siguen.
// Cada móvil puede mirar pasos anteriores por su cuenta; cuando el admin avanza, vuelve a seguirle.
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { BotonConfirmar, Lienzo } from '../../nucleo/ui.jsx';
import { volverALaSala, cambiarOpcion } from '../../nucleo/salas.js';
import * as L from './logica.js';
import { PASOS_TUTORIAL, SECCIONES, REGLAMENTO } from './tutorial.js';
import { Figura } from './figuras.jsx';

const N = PASOS_TUTORIAL.length;
const ir = (net, code, n) => net.transaction(`rooms/${code}/state`, (s) => L.irTutorial(s, n, N));
// Al terminar, la sala vuelve a espera con el modo «Partida» ya elegido
async function terminar(net, code) {
  await volverALaSala(net, code);
  await cambiarOpcion(net, code, 'modo', 'partida');
}
const organiza = (net, room) => !!(net.member || (room?.host && room.host === net.uid));

// En la tele, la letra del texto baja de 34 a 22 px hasta que cabe entero (los pasos largos)
function useCabe(ref, activo, paso) {
  useLayoutEffect(() => {
    const el = ref.current;
    if (!activo || !el) return;
    let t = 34;
    el.style.setProperty('--tam', `${t}px`);
    while (t > 22 && el.scrollHeight > el.clientHeight + 1) { t -= 2; el.style.setProperty('--tam', `${t}px`); }
  }, [activo, paso]);
}

export function Diapo({ i, grande = false }) {
  const p = PASOS_TUTORIAL[Math.max(0, Math.min(N - 1, i))];
  const texto = useRef(null);
  useCabe(texto, grande, i);
  return (
    <article class={`dn-diapo${grande ? ' grande' : ''}`} data-diapo={i}>
      <header class="dn-diapo-cab">
        <span class="dn-diapo-sec">{p.sec}</span>
        <span class="dn-diapo-n">{i + 1} / {N}</span>
      </header>
      <div class="dn-diapo-barra"><span style={{ width: `${((i + 1) / N) * 100}%` }} /></div>
      <h2>{p.titulo}</h2>
      <div class="dn-diapo-cuerpo">
        <div class="dn-diapo-fig"><Figura id={p.fig} /></div>
        <div class="dn-diapo-texto" ref={texto}>
          <ul>{p.puntos.map((t, k) => <li key={k}>{t}</li>)}</ul>
          {p.app && <p class="dn-diapo-app">📱 {p.app}</p>}
          {p.pag && !grande && (
            <a class="dn-diapo-pag" href={`${REGLAMENTO}#page=${p.pag}`} target="_blank" rel="noopener noreferrer">📖 Reglamento oficial, p. {p.pag} (inglés)</a>
          )}
          {p.pag && grande && <p class="dn-diapo-pag">📖 Reglamento oficial, p. {p.pag}</p>}
        </div>
      </div>
    </article>
  );
}

// Botones del admin: anterior / siguiente, saltar a una sección y terminar
export function ControlesTutorial({ net, code, tut }) {
  const [error, setError] = useState('');
  const go = (n) => ir(net, code, n).catch((e) => setError(e.message || String(e)));
  const inicioSec = (sec) => PASOS_TUTORIAL.findIndex((p) => p.sec === sec);
  const secActual = PASOS_TUTORIAL[tut]?.sec;
  return (
    <div class="dn-tut-controles">
      <div class="dn-tut-botones">
        <button class="btn" data-tut="ant" disabled={tut <= 0} onClick={() => go(tut - 1)}>◀ Anterior</button>
        <button class="btn btn-primary" data-tut="sig" disabled={tut >= N - 1} onClick={() => go(tut + 1)}>Siguiente ▶</button>
      </div>
      <label class="dn-tut-saltar">Ir a{' '}
        <select data-tut="seccion" value={secActual} onChange={(e) => go(inicioSec(e.currentTarget.value))}>
          {SECCIONES.map((sec) => <option key={sec} value={sec}>{sec}</option>)}
        </select>
      </label>
      <BotonConfirmar class="btn btn-small" label="Terminar el tutorial" confirm="¿Volver a la sala para jugar?" onConfirm={() => terminar(net, code)} />
      {error && <p class="dn-error">{error}</p>}
    </div>
  );
}

// Móvil de un jugador sentado (o del admin sentado)
export function TutorialMovil({ net, code, room }) {
  const tut = room.state?.tut || 0;
  const admin = organiza(net, room);
  const [local, setLocal] = useState(null);
  useEffect(() => { setLocal(null); }, [tut]);
  const i = admin || local === null ? tut : local;
  return (
    <main class="screen dn dn-tut">
      <Diapo i={i} />
      {admin ? <ControlesTutorial net={net} code={code} tut={tut} /> : (
        <nav class="dn-tut-nav">
          <button class="btn btn-small" data-tut="ver-ant" disabled={i <= 0} onClick={() => setLocal(i - 1)}>◀</button>
          {i !== tut
            ? <button class="btn btn-small btn-primary" data-tut="volver" onClick={() => setLocal(null)}>Volver al paso de la tele ({tut + 1})</button>
            : <span class="hint">Sigues al organizador</span>}
          <button class="btn btn-small" data-tut="ver-sig" disabled={i >= tut} onClick={() => setLocal(i + 1 >= tut ? null : i + 1)}>▶</button>
        </nav>
      )}
    </main>
  );
}

// Tele
export function TutorialTele({ room }) {
  return (
    <Lienzo class="dn-tut-tele">
      <Diapo i={room.state?.tut || 0} grande />
    </Lienzo>
  );
}

// Panel en la vista de sala para el admin que no está sentado
export function PanelSala({ net, code, room }) {
  if (room.state?.phase !== 'tutorial' || !organiza(net, room)) return null;
  const tut = room.state.tut || 0;
  return (
    <section class="card dn dn-tut-panel" data-panel="tutorial">
      <h2>📖 Tutorial en marcha</h2>
      <p class="hint">La tele y los móviles sentados siguen este paso.</p>
      <Diapo i={tut} />
      <ControlesTutorial net={net} code={code} tut={tut} />
    </section>
  );
}
