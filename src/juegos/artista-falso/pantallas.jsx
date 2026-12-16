// Pantallas del móvil, una por fase de la ronda
import { useEffect, useRef, useState } from 'preact/hooks';
import { Lienzo } from './Lienzo.jsx';
import { Carta, Categoria, Cuadro, Jugador, Marcador, Resultado, Turnos, Votos, useTrazos } from './componentes.jsx';
import { allVoted, candidatesOf, colorOf, lap, nameOf, roundKey, seated, voteKey, votersOf } from './logica.js';
import { closeVotes, commitStroke, deal, judgeFake, myCard, nextRound, setLive, skipTurn, vote } from './acciones.js';
import { CATEGORIAS, sacarTitulo } from './palabras.js';

const useAct = () => {
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const act = (fn) => { setBusy(true); setError(null); return Promise.resolve().then(fn).catch((e) => setError(e.message || String(e))).finally(() => setBusy(false)); };
  return { error, busy, act };
};
const Err = ({ error }) => (error ? <p class="error" role="alert">{error}</p> : null);

function Cabecera({ s, players }) {
  return (
    <div class="af-cabecera">
      <h1 class="round">Ronda {s.round}</h1>
      <Categoria s={s} />
      {s.qm && <span class="hint">Maestro: <b>{nameOf(s, players, s.qm)}</b></span>}
      {s.complice && <span class="hint">🤝 Hay cómplice</span>}
    </div>
  );
}

// ---------- el Maestro elige categoría y título ----------

export function Titulo({ net, code, room, uid }) {
  const s = room.state;
  if (s.qm !== uid) return <Espera room={room} uid={uid} texto={`${nameOf(s, room.players, s.qm)} (Maestro) está eligiendo la categoría y el título…`} />;
  return <TituloMaestro net={net} code={code} s={s} />;
}

function TituloMaestro({ net, code, s }) {
  const [cat, setCat] = useState('');
  const [title, setTitle] = useState('');
  const [idx, setIdx] = useState(-1);
  const { error, busy, act } = useAct();
  const sacar = () => { const t = sacarTitulo(s.used, CATEGORIAS.includes(cat) ? cat : null); setCat(t.category); setTitle(t.title); setIdx(t.idx); };
  const visible = s.cfg?.mostrarCategoria !== false;
  const ok = title.trim() && (cat.trim() || !visible);
  return (
    <main class="screen">
      <h1 class="round">Ronda {s.round}</h1>
      <p class="lead">Eres el <b>Maestro</b>. Elige una categoría y un título fácil de dibujar: si es muy difícil, el falso no tiene nada que hacer. Que nadie vea tu pantalla.</p>
      <section class="card af-form">
        <label class="field"><span>{visible ? 'Categoría (la verán todos)' : 'Categoría (opcional: en esta partida está oculta y solo se verá al final)'}</span>
          <input name="categoria" value={cat} maxLength={30} autocomplete="off" placeholder="Animales, comida, lugares…"
            onInput={(e) => { setCat(e.currentTarget.value); setIdx(-1); }} /></label>
        <div class="af-chips">
          {CATEGORIAS.map((c) => <button key={c} type="button" class={`af-chip${c === cat ? ' sel' : ''}`} onClick={() => { setCat(c); setIdx(-1); }}>{c}</button>)}
        </div>
        <label class="field"><span>Título (solo lo verán los artistas)</span>
          <input name="titulo" value={title} maxLength={40} autocomplete="off" placeholder="León"
            onInput={(e) => { setTitle(e.currentTarget.value); setIdx(-1); }} /></label>
        <button class="btn" type="button" onClick={sacar}>🎲 Sacar uno del mazo{CATEGORIAS.includes(cat) ? ` (${cat})` : ''}</button>
      </section>
      <button class="btn btn-primary btn-big" disabled={!ok || busy}
        onClick={() => act(() => deal(net, code, s, { category: cat.trim(), title: title.trim(), idx }))}>
        Repartir cartas
      </button>
      <p class="hint center">La app reparte en secreto: todos los artistas reciben el título, menos uno al azar.</p>
      <Err error={error} />
    </main>
  );
}

export function Espera({ room, uid, texto }) {
  const s = room.state;
  return (
    <main class="screen">
      <Cabecera s={s} players={room.players} />
      <p class="lead">{texto}</p>
      <div class="card"><h2>Orden de dibujo</h2><Turnos s={s} players={room.players} uid={uid} /></div>
    </main>
  );
}

// ---------- dibujo ----------

export function Dibujo({ net, code, room, uid, secret }) {
  const s = room.state;
  const card = myCard(secret, s);
  const mine = s.turn === uid;
  const turnName = nameOf(s, room.players, s.turn);
  const off = room.players?.[s.turn]?.online === false;
  const { error, busy, act } = useAct();
  return (
    <main class="screen af-dibujo">
      <Cabecera s={s} players={room.players} />
      <Carta card={card} s={s} players={room.players} />
      {mine ? <MiTurno net={net} code={code} s={s} uid={uid} /> : <Cuadro net={net} code={code} s={s} />}
      {!mine && (
        <p class="af-turno">
          Vuelta {lap(s)} de {s.cfg?.vueltas || 2} · dibuja <Jugador s={s} players={room.players} uid={s.turn} />
          {off && <> · parece desconectado <button class="link" onClick={() => act(() => skipTurn(net, code, s.turnIdx))}>Saltar su turno</button></>}
        </p>
      )}
      <div class="card"><h2>Orden de dibujo</h2><Turnos s={s} players={room.players} uid={uid} /></div>
      {!mine && !busy && <p class="hint center">{s.qm === uid ? 'Tú no dibujas: mira y no digas nada.' : `Mira bien el trazo de ${turnName}.`}</p>}
      <Err error={error} />
    </main>
  );
}

function MiTurno({ net, code, s, uid }) {
  const trazos = useTrazos(net, code, roundKey(s));
  const [pending, setPending] = useState(null);
  const { error, busy, act } = useAct();
  const last = useRef(0);
  const timer = useRef(null);
  useEffect(() => { setPending(null); }, [s.turnIdx]);
  useEffect(() => () => clearTimeout(timer.current), []);

  // Los demás ven el trazo en directo (como mucho ~7 envíos por segundo)
  const vivo = (st) => {
    clearTimeout(timer.current);
    const wait = 150 - (Date.now() - last.current);
    const send = () => { last.current = Date.now(); setLive(net, code, s, st).catch(() => {}); };
    if (wait <= 0) send(); else timer.current = setTimeout(send, wait);
  };
  const terminar = (st) => { clearTimeout(timer.current); setPending(st); setLive(net, code, s, st).catch(() => {}); };
  const borrar = () => { clearTimeout(timer.current); setPending(null); setLive(net, code, s, null).catch(() => {}); };
  const c = colorOf(s, uid);
  return (
    <>
      <p class="prompt af-tuturno">¡Te toca! Haz <b>un solo trazo</b> sin levantar el dedo · vuelta {lap(s)} de {s.cfg?.vueltas || 2}</p>
      <Lienzo trazos={trazos} extra={pending ? [pending] : []} editable={!pending && !busy} color={s.colors?.[uid] ?? 0}
        onTrazo={terminar} onVivo={vivo} label="Lienzo: dibuja tu trazo" />
      <p class="hint center">Tu rotulador: <span class="af-punto" style={{ background: c.hex }} /> {c.nombre}</p>
      <div class="row">
        <button class="btn" disabled={!pending || busy} onClick={borrar}>Borrar y repetir</button>
        <button class="btn btn-primary" data-act="trazo-hecho" disabled={!pending || busy} onClick={() => act(() => commitStroke(net, code, s, pending))}>✓ Hecho</button>
      </div>
      <Err error={error} />
    </>
  );
}

// ---------- votación ----------

export function Votacion({ net, code, room, uid, secret, admin }) {
  const s = room.state;
  const card = myCard(secret, s);
  const segunda = s.phase === 'vote2';
  const voters = votersOf(s);
  const votos = s[voteKey(s)] || {};
  const voter = voters.includes(uid);
  const mine = votos[uid];
  const n = Object.keys(votos).filter((u) => voters.includes(u)).length;
  const missingOff = voters.some((u) => !votos[u] && room.players?.[u]?.online === false);
  const canClose = n > 0 && (s.qm === uid || admin || missingOff);
  const f = nameOf(s, room.players, s.fake);
  const { error, busy, act } = useAct();
  return (
    <main class="screen">
      <Cabecera s={s} players={room.players} />
      {segunda && (
        <section class="card result af-pillado-card">
          <h1>¡Ha acertado!</h1>
          <p>{f} ha adivinado el título «{s.saidTitle}». Si descubrís a su cómplice, pierden los dos.</p>
        </section>
      )}
      <Cuadro net={net} code={code} s={s} />
      {voter ? (
        <section class="card action">
          <p class="prompt">{segunda ? '¿Quién es el cómplice?' : '¿Quién es el artista falso?'}</p>
          <div class="af-votar">
            {candidatesOf(s, uid).map((u) => (
              <button key={u} class={`btn${mine === u ? ' btn-primary' : ''}`} data-vote={nameOf(s, room.players, u)} disabled={busy}
                onClick={() => act(() => vote(net, code, u))}>
                <Jugador s={s} players={room.players} uid={u} />
              </button>
            ))}
          </div>
          <p class="hint">{mine ? `Has señalado a ${nameOf(s, room.players, mine)}. Puedes cambiar hasta que votéis todos.` : 'Pensadlo a la vez: los votos no se ven hasta el final.'}</p>
        </section>
      ) : (
        <p class="lead center">{s.fake === uid ? 'Los demás buscan a tu cómplice. ¡Cara de póquer!' : s.qm === uid ? 'Los artistas están votando. ¡Ni una pista!' : 'Los artistas están votando.'}</p>
      )}
      {!segunda && card?.role === 'fake' && <p class="hint center">🤫 Tú también votas: señala a otro para despistar.</p>}
      {!segunda && card?.role === 'accomplice' && <p class="hint center">🤝 Vota a otro para apartar las sospechas de {nameOf(s, room.players, card.fake)}.</p>}
      {segunda && card?.role === 'accomplice' && <p class="hint center">🤝 Tú también votas: señala a otro para que no te descubran.</p>}
      <div class="card"><h2>Votos: {n} de {voters.length}</h2><Turnos s={s} players={room.players} uid={uid} /></div>
      {canClose && !allVoted(s) && (
        <button class="btn" disabled={busy} onClick={() => act(() => closeVotes(net, code))}>Contar ya los votos ({n} de {voters.length})</button>
      )}
      <Err error={error} />
    </main>
  );
}

// ---------- recuento y adivinanza del falso ----------

export function Recuento({ room }) {
  const s = room.state;
  const texto = s.phase === 'settle' ? 'Desvelando al cómplice…' : s.phase === 'reveal2' ? 'Desvelando al cómplice…' : 'Desvelando al artista falso…';
  return (
    <main class="screen">
      <Cabecera s={s} players={room.players} />
      <section class="card center">
        <Votos s={s} players={room.players} titulo="Votos" />
        {s.phase === 'reveal2' && <Votos s={s} players={room.players} clave="votes2" titulo="Votos para cómplice" />}
        <p class="hint">{texto}</p>
      </section>
    </main>
  );
}

export function Adivina({ net, code, room, uid, secret }) {
  const s = room.state;
  const card = myCard(secret, s);
  const f = nameOf(s, room.players, s.fake);
  const { error, busy, act } = useAct();
  return (
    <main class="screen">
      <Cabecera s={s} players={room.players} />
      <section class="card result af-pillado-card">
        <h1>¡Pillado!</h1>
        <p><Jugador s={s} players={room.players} uid={s.fake} yo={uid} /> era el artista falso.</p>
        <Votos s={s} players={room.players} />
      </section>
      {s.fake === uid ? (
        <section class="card verdict">
          <p class="prompt">Di en voz alta cuál crees que es el título.</p>
          <p class="hint">Solo tienes un intento. Si aciertas, ganas 2 puntos{s.qm ? ' (y el Maestro también)' : ''}{s.complice ? ', salvo que luego descubran a tu cómplice' : ''}. Los demás dirán si es correcto.</p>
        </section>
      ) : card?.title ? (
        <section class="card verdict">
          <p>{f} dice el título en voz alta. El título es <b>«{card.title}»</b>. ¿Lo ha acertado?</p>
          <p class="hint">Vale si es lo mismo dicho de otra forma. Responde quien pulse primero.</p>
          <div class="row">
            <button class="btn btn-bad" disabled={busy} onClick={() => act(() => judgeFake(net, code, false, card))}>✗ No</button>
            <button class="btn btn-good" disabled={busy} onClick={() => act(() => judgeFake(net, code, true, card))}>✓ Sí, acertado</button>
          </div>
        </section>
      ) : (
        <p class="hint center">{f} va a decir el título en voz alta…</p>
      )}
      <Cuadro net={net} code={code} s={s} />
      <Err error={error} />
    </main>
  );
}

// ---------- final de ronda y de partida ----------

export function FinRonda({ net, code, room, uid }) {
  const s = room.state;
  const { busy, error, act } = useAct();
  const list = seated(room.players);
  const nextQm = !s.cfg?.autoTitulo && list.length ? list[(s.round || 1) % list.length] : null;
  return (
    <main class="screen">
      <Resultado s={s} players={room.players} />
      <Cuadro net={net} code={code} s={s} />
      <section class="card"><h2>Votos</h2><Votos s={s} players={room.players} />
        {s.result?.tally2 && <Votos s={s} players={room.players} clave="votes2" titulo="Votos para cómplice" />}</section>
      <section class="card"><h2>Marcador</h2><Marcador s={s} players={room.players} uid={uid} target={s.cfg?.target} /></section>
      <button class="btn btn-primary btn-big" data-act="siguiente" disabled={busy} onClick={() => act(() => nextRound(net, code, room))}>Siguiente ronda</button>
      <p class="hint center">{nextQm ? `Próximo Maestro: ${nextQm.name}. ` : ''}Cualquiera puede pulsar cuando estéis listos.</p>
      <Err error={error} />
    </main>
  );
}

export function FinPartida({ net, code, room, uid, onVolverALaSala }) {
  const s = room.state;
  const winners = (s.winners || '').split(',').filter(Boolean);
  return (
    <main class="screen">
      <section class="card winner af-ganadores">
        <span class="label">Fin de la partida</span>
        <h1>¡{winners.length > 1 ? 'Ganan' : 'Gana'} {winners.map((u) => nameOf(s, room.players, u)).join(' y ')}!</h1>
      </section>
      <section class="card"><h2>Marcador final</h2><Marcador s={s} players={room.players} uid={uid} /></section>
      <Resultado s={s} players={room.players} />
      <Galeria net={net} code={code} s={s} players={room.players} />
      <button class="btn btn-primary btn-big" onClick={onVolverALaSala}>Volver a la sala para otra partida</button>
    </main>
  );
}

// Todos los cuadros de la partida, con su título (como en el reglamento: ¡ponedles nombre!)
export function Galeria({ net, code, s, players }) {
  const rounds = Object.entries(s.history || {}).sort(([, a], [, b]) => (a.round || 0) - (b.round || 0));
  if (!rounds.length) return null;
  return (
    <section class="af-galeria">
      <h2>Galería de la partida</h2>
      <div class="af-galeria-grid">
        {rounds.map(([rk, h]) => <ObraGaleria key={rk} net={net} code={code} rk={rk} h={h} s={s} players={players} />)}
      </div>
    </section>
  );
}

function ObraGaleria({ net, code, rk, h, s, players }) {
  const trazos = useTrazos(net, code, rk);
  return (
    <figure class="af-obra">
      <Lienzo trazos={trazos} label={`Cuadro: ${h.title || h.category}`} />
      <figcaption><b>{h.title || '?'}</b> <small>({h.category || '?'}) · falso: {nameOf(s, players, h.fake)}</small></figcaption>
    </figure>
  );
}

// Sentado con la ronda empezada: entra en la siguiente
export function Espectador({ net, code, room }) {
  const s = room.state;
  return (
    <main class="screen">
      <Cabecera s={s} players={room.players} />
      <p class="lead">Te has sentado con la ronda empezada: entras en la próxima. Mientras, mira el cuadro.</p>
      {!['title', 'deal'].includes(s.phase) && <Cuadro net={net} code={code} s={s} />}
    </main>
  );
}

