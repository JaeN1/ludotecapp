// Biblioteca: conectados, salas y catálogo de juegos
import { useState } from 'preact/hooks';
import { fichaDe, fichasPara } from '../juegos/catalogo.js';
import { sePuedeLanzar, faltan } from '../nucleo/asientos.js';
import {
  abrirSala, sentarse, levantarse, lanzar, cerrarSalas, expulsar, aprobarPantalla, emparejarTele, quitarPantalla, convertirEnPantalla, volverALaSala, cambiarOpcion, cambiarJuego, phaseOf, haceCuanto,
} from '../nucleo/salas.js';
import { esAdmin, gestiona, puedeAbrir } from '../nucleo/permisos.js';
import { Carrusel } from './Carrusel.jsx';
import { CambiarJuego } from '../sala/CambiarJuego.jsx';
import { Asientos, Pantallas, BotonConfirmar, Modal, Opciones } from '../nucleo/ui.jsx';

const statusText = (s) => {
  if (!s || s === 'espera') return 'en espera';
  if (s.startsWith('viendo:')) return `mirando ${fichaDe(s.slice(7))?.titulo || 'un juego'}`;
  if (s.startsWith('sala:')) return `sentado en ${s.slice(5)}`;
  if (s.startsWith('jugando:')) return `jugando en ${s.slice(8)}`;
  if (s === 'tele') return '📺 tele esperando código';
  if (s.startsWith('pantalla:')) return `📺 pantalla de ${s.slice(9)}`;
  return s;
};

export function Biblioteca({ net, name, online, rooms, onViewing }) {
  const [info, setInfo] = useState(null);
  const [error, setError] = useState('');
  const abre = puedeAbrir(net); // owner, admin o usuario; gestionar cada sala va aparte (gestiona)
  const act = (p) => Promise.resolve(p).then(() => setError('')).catch((e) => setError(e.message || String(e)));

  const list = Object.entries(rooms || {})
    .filter(([, r]) => r?.host && (gestiona(net, r) || phaseOf(r) !== 'gameEnd' || r.players?.[net.uid]))
    .sort(([, a], [, b]) => (phaseOf(a) === 'lobby' ? 0 : 1) - (phaseOf(b) === 'lobby' ? 0 : 1) || (b.createdAt || 0) - (a.createdAt || 0));
  const idle = Object.entries(rooms || {}).filter(([, r]) => r?.host && gestiona(net, r) && !Object.values(r.players || {}).some((p) => p.online !== false)).map(([c]) => c);
  const people = Object.entries(online || {}).filter(([, p]) => p?.name).sort(([, a], [, b]) => (a.at || 0) - (b.at || 0));

  const showInfo = (f) => { setInfo(f); onViewing(f?.id || null); };

  return (
    <main class="screen">
      <section class="card online">
        <h2>Conectados <small>{people.length}</small></h2>
        <ul class="online-list">
          {people.map(([uid, p]) => (
            <li key={uid} class={uid === net.uid ? 'me' : ''}>
              <span class="dot" /><b>{p.name}</b>{uid === net.uid && <em>(tú)</em>}
              <span class="status">{statusText(p.status)}</span>
            </li>
          ))}
          {!people.length && <li class="hint">Nadie por aquí todavía.</li>}
        </ul>
      </section>

      <section>
        <div class="section-head"><h2>Salas</h2>
          {idle.length > 0 && (
            <BotonConfirmar label={idle.length === 1 ? 'Cerrar la sala sin nadie conectado' : `Cerrar las ${idle.length} salas sin nadie conectado`}
              confirm={`¿Cerrar ${idle.length === 1 ? '1 sala' : `${idle.length} salas`}?`} onConfirm={() => act(cerrarSalas(net, idle))} />
          )}
        </div>
        {error && <p class="error" role="alert">{error}</p>}
        <div class="rooms">
          {list.map(([code, r]) => (
            <SalaCard key={code} net={net} code={code} room={r} rooms={rooms} name={name} act={act} online={online} />
          ))}
          {!list.length && <p class="hint">{abre ? 'No hay salas abiertas. Abre una desde la lista de juegos.' : 'No hay salas abiertas. Cuando el organizador abra una, aparecerá aquí.'}</p>}
        </div>
      </section>

      <section>
        <div class="section-head"><h2>Juegos</h2></div>
        <Carrusel fichas={fichasPara(esAdmin(net))} admin={abre} onInfo={showInfo} onOpen={(f) => act(abrirSala(net, f))} />
      </section>

      {info && (
        <Modal onClose={() => showInfo(null)}>
          <h2 style={{ color: info.color }}>{info.titulo}</h2>
          <p>{info.resumen}</p>
          <p class="meta"><span>👥 {info.jugadores} jugadores</span><span>⏱ {info.duracion}</span></p>
          <h3>Cómo se juega</h3>
          <ol class="rules-list">{info.reglas.map((x, i) => <li key={i}>{x}</li>)}</ol>
          {abre && <button class="btn btn-primary" onClick={() => { showInfo(null); act(abrirSala(net, info)); }}>Abrir sala de {info.titulo}</button>}
        </Modal>
      )}
    </main>
  );
}

function SalaCard({ net, code, room: r, rooms, name, act, online }) {
  const ficha = fichaDe(r.game);
  if (!ficha) return null;
  const phase = phaseOf(r);
  const lobby = phase === 'lobby';
  const playing = !lobby && phase !== 'gameEnd';
  const seated = r.players?.[net.uid];
  const resumen = ficha.resumenEstado?.(r.state);
  const isHost = r.host === net.uid;
  const admin = gestiona(net, r);
  const opener = r.players?.[r.host]?.name || online?.[r.host]?.name || (isHost ? name : 'el organizador');

  return (
    <article class={`card room${lobby ? ' room-open' : ''}`} style={{ '--game': ficha.color }}>
      <header>
        <a class="code" href={`#/sala/${code}`}>{code}</a>
        <span class="phase">{ficha.titulo} · {lobby ? 'Esperando jugadores' : resumen?.texto}</span>
        {resumen?.marcador && <span class="score">{resumen.marcador}</span>}
      </header>
      <p class="hint">Abierta {haceCuanto(r.createdAt)} por {opener}</p>
      {r.banned?.[net.uid] && <p class="hint">Te han expulsado de esta sala.</p>}
      <Asientos room={r} ficha={ficha} uid={net.uid} admin={admin} playing={playing}
        destacados={resumen?.destacados} etiquetaDestacado={resumen?.etiquetaDestacado}
        onSit={lobby ? (g) => act(sentarse(net, rooms, code, ficha, g, name)) : null}
        onKick={(uid) => act(expulsar(net, code, r, ficha, uid))}
        onScreen={(uid) => act(convertirEnPantalla(net, code, r, ficha, uid))} />
      <Pantallas room={r} code={code} admin={admin}
        onPair={(pin) => act(emparejarTele(net, code, pin))}
        onApprove={(uid) => act(aprobarPantalla(net, code, uid))} onRemove={(uid) => act(quitarPantalla(net, code, uid))} />
      {lobby && admin && (
        <Opciones ficha={ficha} settings={r.settings} editable={admin} onChange={(k, v) => act(cambiarOpcion(net, code, k, v))} />
      )}
      {admin && <CambiarJuego compacto net={net} ficha={ficha} room={r} onChange={(f) => act(cambiarJuego(net, code, r, f))} />}
      <div class="row actions">
        {lobby && seated && <button class="btn btn-small" data-act="stand" onClick={() => act(levantarse(net, code))}>Levantarme</button>}
        {!lobby && seated && <a class="btn btn-small btn-primary" href={`#/sala/${code}`}>Volver a la partida</a>}
        {lobby && admin && (
          <button class="btn btn-small btn-primary" data-act="launch" disabled={!sePuedeLanzar(r.players, ficha, r.settings)}
            onClick={() => act(lanzar(net, code, r, ficha))}>
            {sePuedeLanzar(r.players, ficha, r.settings) ? 'Lanzar partida' : faltan(r.players, ficha, r.settings)}
          </button>
        )}
        {phase === 'gameEnd' && admin && <button class="btn btn-small" onClick={() => act(volverALaSala(net, code))}>Otra partida en esta sala</button>}
        {admin && <BotonConfirmar label="Cerrar sala" confirm="¿Cerrar para todos?" onConfirm={() => act(cerrarSalas(net, [code]))} />}
      </div>
    </article>
  );
}
