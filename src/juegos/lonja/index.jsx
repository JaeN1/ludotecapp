// Pantallas de Lonja una vez lanzada la partida.
// El núcleo se encarga de la sala, los asientos y el lanzamiento; aquí solo vive el juego.
import { useEffect, useRef, useState } from 'preact/hooks';
import { BotonConfirmar, Lienzo } from '../../nucleo/ui.jsx';
import { gestiona } from '../../nucleo/permisos.js';
import * as L from './logica.js';
import * as A from './acciones.js';
import { Caja, Fila, Hielo, Pieza } from './piezas.jsx';
import './lonja.css';

const { ENCARGOS, ESPECIES, LETRAS, orderOf } = L;
const NADA = { sitios: [], mios: [], encargo: null };

export default function Lonja({ net, code, room, uid, onVolverALaSala }) {
  const s = room.state || {};
  const nom = (u) => L.nameOf(s, room.players, u);
  const juego = orderOf(s).includes(uid);
  const mia = s.turn === uid;
  // En el móvil no sobra alto: al empezar se quita de en medio la cabecera de la app (sigue ahí, subiendo)
  const pantalla = useRef(null);
  useEffect(() => { pantalla.current?.scrollIntoView({ block: 'start' }); }, [s.phase, s.jornada]);
  // Un toque en el móvil cuando te llega el turno
  const antes = useRef(mia);
  useEffect(() => { if (mia && !antes.current) navigator.vibrate?.(60); antes.current = mia; }, [mia]);
  return (
    <main class="screen lo" ref={pantalla}>
      {s.phase === 'jugar' && (juego
        ? <Turno net={net} code={code} s={s} room={room} uid={uid} nom={nom} />
        : <><Jugadores s={s} room={room} uid={uid} nom={nom} /><Pizarra s={s} /><Encargos s={s} /><Cinta s={s} /></>)}
      {(s.phase === 'jornadaEnd' || s.phase === 'gameEnd') && (
        <Final net={net} code={code} s={s} uid={uid} nom={nom} onVolverALaSala={onVolverALaSala} />
      )}
      {gestiona(net, room) && s.phase === 'jugar' && (
        <div class="center">
          <BotonConfirmar class="link" label="Empezar de nuevo esta jornada" confirm="¿Empezar de nuevo la jornada?"
            onConfirm={() => A.repetir(net, code, s.jornada)} />
        </div>
      )}
    </main>
  );
}

// ---------- piezas comunes a móvil y tele ----------

const Ganadas = ({ n }) => (
  <span class="lo-ganadas" role="img" aria-label={`${n} jornadas ganadas`}>{Array.from({ length: L.JORNADAS }, (_, i) => <i key={i} class={i < n ? 'si' : ''} />)}</span>
);

// `cobra`: { e, n } marca los precios que se cobrarían con lo elegido
function Pizarra({ s, cobra }) {
  return (
    <section class="lo-pizarra" aria-label="Pizarra de precios">
      {LETRAS.map((e) => {
        const van = L.borrados(s, e);
        const vacia = !L.quedan(s, e).length;
        return (
          <div key={e} class={`lo-precios${vacia ? ' vacia' : ''}`} data-precios={e} data-quedan={L.quedan(s, e).join(',')}>
            <Pieza e={e} /><span class="lo-esp">{ESPECIES[e].nombre}</span>
            <span class="lo-nums">
              {ESPECIES[e].precios.map((p, i) => (
                <b key={i} class={i < van ? 'borrado' : cobra?.e === e && i < van + cobra.n ? 'cobra' : i === van ? 'primero' : ''}>{p}</b>
              ))}
            </span>
          </div>
        );
      })}
    </section>
  );
}

function Encargos({ s, uid, elegido, onElegir }) {
  return (
    <section class="lo-encargos" aria-label="Encargos">
      {L.encargosDe(s).map((id) => {
        const o = ENCARGOS[id];
        const listo = uid && L.puedeServir(s, uid, id);
        const Tag = onElegir ? 'button' : 'div';
        return (
          <Tag key={id} class={`lo-encargo${listo ? ' listo' : ''}${elegido === id ? ' sel' : ''}`} data-encargo={id}
            {...(onElegir ? { disabled: !listo, 'aria-pressed': elegido === id, onClick: () => onElegir(id) } : {})}>
            <span class="lo-enc-nombre">{o.nombre}</span>
            <Fila cajas={o.pide} />
            <b>{o.paga} €</b>
          </Tag>
        );
      })}
    </section>
  );
}

function Cinta({ s, elegidos = [], onElegir }) {
  const nuevas = s.ultima?.nuevas || 0;
  return (
    <section class="lo-cinta" aria-label="Cinta">
      <div class="lo-goma">
        {[...(s.cinta || '')].map((e, i) => (
          <Caja key={`${s.mov}-${i}`} e={e} data-sitio={i} style={{ '--i': i }}
            clase={`${elegidos.includes(i) ? 'sel' : ''}${i >= L.CINTA - nuevas ? ' nueva' : ''}`}
            {...(onElegir ? { 'aria-pressed': elegidos.includes(i), onClick: () => onElegir(i) } : {})} />
        ))}
      </div>
      <div class="lo-costes">
        {L.COSTE.map((c, i) => <span key={i}>{c ? <>{c}<Hielo /></> : 'gratis'}</span>)}
      </div>
    </section>
  );
}

// ---------- móvil ----------

function Jugadores({ s, room, uid, nom }) {
  const yo = orderOf(s).includes(uid) ? uid : null;
  const o = yo ? [L.rivalDe(s, uid), uid] : orderOf(s);
  return (
    <header class="lo-jugadores">
      {o.map((u) => {
        const ver = u === yo || s.cfg?.verRival;
        return (
          <div key={u} class={`lo-jugador${s.turn === u ? ' turno' : ''}${room.players?.[u]?.online === false ? ' off' : ''}`} data-jugador={nom(u)}>
            <span class="lo-nombre">{u === yo ? 'Tú' : nom(u)}</span><Ganadas n={L.ganadasDe(s, u)} />
            <span class="lo-datos">
              {ver ? <><b data-dinero>{L.dineroDe(s, u)} €</b><span data-hielo>{L.hieloDe(s, u)}<Hielo /></span></> : <><span title="oculto">? €</span><span title="oculto">?<Hielo /></span></>}
              <span>{L.manoDe(s, u).length}/{L.CAMION} cajas</span>
            </span>
          </div>
        );
      })}
    </header>
  );
}

function Turno({ net, code, s, room, uid, nom }) {
  const [sel, setSel] = useState(NADA);
  const [busy, setBusy] = useState(false);
  // Al cambiar la mesa, lo elegido ya no vale
  useEffect(() => { setSel(NADA); setBusy(false); }, [s.mov]);
  const mia = s.turn === uid;
  const mano = L.manoDe(s, uid);
  const cajas = sel.mios.map((i) => mano[i]).join('');
  const it = L.intencion(s, uid, { sitios: sel.sitios, cajas, encargo: sel.encargo });
  const alternar = (xs, x) => (xs.includes(x) ? xs.filter((y) => y !== x) : [...xs, x]);
  // Elige del camión las cajas pedidas (para los atajos)
  const coger = (pide) => { const libres = [...mano]; return [...pide].map((e) => { const i = libres.indexOf(e); libres[i] = null; return i; }); };
  const run = (p) => { setBusy(true); p.catch((e) => console.error('[lonja]', e)).finally(() => setBusy(false)); };
  const hacer = () => {
    if (it.tipo === 'comprar') run(A.comprar(net, code, s.mov, sel.sitios));
    if (it.tipo === 'cambiar') run(A.cambiar(net, code, s.mov, sel.sitios, cajas));
    if (it.tipo === 'vender') run(A.vender(net, code, s.mov, it.e, it.n));
    if (it.tipo === 'servir') run(A.servir(net, code, s.mov, it.id));
  };
  const ventas = LETRAS.filter((e) => mano.includes(e) && L.quedan(s, e).length).map((e) => ({ e, n: L.cuantas(mano, e) }));
  return (
    <>
      <Jugadores s={s} room={room} uid={uid} nom={nom} />
      <p class="lo-ultima" aria-live="polite">{L.textoUltima(s.ultima, nom(s.ultima?.uid), s.ultima?.uid === uid) || `Jornada ${s.jornada}. Abre ${s.abre === uid ? 'tú' : nom(s.abre)}.`}</p>
      <Pizarra s={s} cobra={it?.tipo === 'vender' && !it.pega ? it : null} />
      <Encargos s={s} uid={uid} elegido={it?.tipo === 'servir' ? it.id : null}
        onElegir={(id) => setSel(sel.encargo === id ? NADA : { sitios: [], mios: coger(ENCARGOS[id].pide), encargo: id })} />
      <Cinta s={s} elegidos={sel.sitios} onElegir={(i) => setSel({ ...sel, encargo: null, sitios: alternar(sel.sitios, i) })} />
      <section class="lo-camion" aria-label="Tu camión">
        {Array.from({ length: L.CAMION }, (_, i) => (mano[i]
          ? <Caja key={i} e={mano[i]} data-mia={i} aria-pressed={sel.mios.includes(i)} clase={sel.mios.includes(i) ? 'sel' : ''}
              onClick={() => setSel({ ...sel, encargo: null, mios: alternar(sel.mios, i) })} />
          : <span key={i} class="lo-hueco" />))}
      </section>
      <section class={`lo-accion${mia ? ' activa' : ''}`} data-turno={mia ? 'mio' : 'rival'}>
        {it
          ? <Explica s={s} it={it} />
          : (
            <div class="lo-atajos">
              <span class="lo-toca">{mia ? '¡Te toca!' : <>Le toca a {nom(s.turn)}</>}</span>
              {ventas.map(({ e, n }) => (
                <button key={e} data-atajo={e} onClick={() => setSel({ sitios: [], mios: coger(e.repeat(n)), encargo: null })}
                  aria-label={`Elegir ${L.llamar(n, e)} para vender por ${L.cobro(s, e, n).total} euros`}>{n}<Pieza e={e} /><b>{L.cobro(s, e, n).total} €</b></button>
              ))}
            </div>
          )}
        <div class="lo-botones">
          {it ? (
            <>
              <button class="btn" data-act="quitar" onClick={() => setSel(NADA)}>Quitar</button>
              <button class="btn btn-primary" data-act="hacer" disabled={!mia || busy || !!it.pega} onClick={hacer}>{mia ? VERBO[it.tipo] : 'Espera tu turno'}{mia && !it.pega && <Precio it={it} />}</button>
            </>
          ) : (
            <button class="btn" data-act="picar" disabled={busy || !L.puedePicar(s, uid)} onClick={() => run(A.picar(net, code, s.mov))}>
              {mia && L.hieloDe(s, uid) >= L.HIELO_MAX ? 'Tienes todo el hielo que cabe' : <>Picar hielo <span class="lo-mas">+{Math.min(L.PICAR, L.HIELO_MAX - L.hieloDe(s, uid)) || L.PICAR}<Hielo /></span></>}
            </button>
          )}
        </div>
      </section>
    </>
  );
}

const VERBO = { comprar: 'Comprar', cambiar: 'Cambiar', vender: 'Vender', servir: 'Servir' };

function Precio({ it }) {
  if (it.tipo === 'comprar') return it.hielo ? <> por {it.hielo}<Hielo /></> : <> gratis</>;
  if (it.tipo === 'vender') return <> por {it.total} €</>;
  if (it.tipo === 'servir') return <> por {ENCARGOS[it.id].paga} €</>;
  return null;
}

// Qué va a pasar con lo elegido, o por qué no se puede
function Explica({ s, it }) {
  if (it.pega) return <p class="lo-explica pega" data-pega>{it.pega}</p>;
  let txt = null;
  if (it.tipo === 'comprar') txt = `Te llevas ${L.contar(it.cojo)}.`;
  if (it.tipo === 'cambiar') txt = `Dejas ${L.contar(it.dejo)} y te llevas ${L.contar(it.cojo)}.`;
  if (it.tipo === 'servir') txt = `«${ENCARGOS[it.id].nombre}»: entregas ${L.contar(ENCARGOS[it.id].pide)}.`;
  if (it.tipo === 'vender') {
    const p = L.quedan(s, it.e).slice(0, it.n);
    const sobran = it.n - p.length;
    txt = `${L.llamar(it.n, it.e)}: ${p.join(' + ')} €${it.extra ? `, y ${it.extra} € de lote` : ''}.${sobran ? ` ${sobran === 1 ? 'Una caja ya no tiene' : `${sobran} cajas ya no tienen`} precio.` : ''}`;
  }
  return <p class="lo-explica">{txt}</p>;
}

function Resumen({ s, uid, nom }) {
  const r = s.result;
  const o = orderOf(s);
  const filas = [
    ['Euros', (u) => <b>{L.dineroDe(s, u)} €</b>],
    ['Encargos servidos', (u) => s.servidos?.[u] || 0],
    ['Cajas vendidas', (u) => s.cajas?.[u] || 0],
    ['Hielo', (u) => <>{L.hieloDe(s, u)}{r.masHielo === u && <em> +{L.PREMIO_HIELO} €</em>}</>],
    ['Sin vender', (u) => (L.manoDe(s, u) ? <Fila cajas={L.manoDe(s, u)} /> : '–')],
  ];
  return (
    <table class="lo-resumen">
      <thead><tr><td />{o.map((u) => <th key={u} class={r.gana === u ? 'gana' : ''}><span>{u === uid ? 'Tú' : nom(u)}</span><Ganadas n={L.ganadasDe(s, u)} /></th>)}</tr></thead>
      <tbody>{filas.map(([t, f]) => <tr key={t}><th>{t}</th>{o.map((u) => <td key={u} class={r.gana === u ? 'gana' : ''}>{f(u)}</td>)}</tr>)}</tbody>
    </table>
  );
}

const Jornadas = ({ s }) => (L.marcadorDe(s).length > 1
  ? <p class="lo-jornadas">{L.marcadorDe(s).map((x, i) => <span key={i}>Jornada {i + 1}: <b>{x[0]}–{x[1]}</b></span>)}</p> : null);

function Final({ net, code, s, uid, nom, onVolverALaSala }) {
  const [busy, setBusy] = useState(false);
  const r = s.result;
  const fin = s.phase === 'gameEnd';
  const yo = r.gana === uid;
  return (
    <>
      <section class="card lo-final" data-gana={nom(r.gana)}>
        <span class="label">{fin ? 'Fin de la partida' : `Fin de la jornada ${s.jornada}`}</span>
        <h1>{fin ? (yo ? '¡Has ganado!' : `¡Gana ${nom(r.gana)}!`) : (yo ? '¡Jornada para ti!' : `Jornada para ${nom(r.gana)}`)}</h1>
        <p class="hint">{L.textoMotivo(r)}.{L.textoPor(r) && ` ${L.textoPor(r)}.`}</p>
        <Resumen s={s} uid={uid} nom={nom} />
        <Jornadas s={s} />
      </section>
      {fin
        ? <button class="btn btn-primary btn-big" data-act="volver" onClick={onVolverALaSala}>Volver a la sala para otra partida</button>
        : (
          <>
            <button class="btn btn-primary btn-big" data-act="siguiente" disabled={busy || !orderOf(s).includes(uid)}
              onClick={() => { setBusy(true); A.siguiente(net, code, s.jornada).catch((e) => console.error('[lonja]', e)).finally(() => setBusy(false)); }}>Empezar la jornada {s.jornada + 1}</button>
            <p class="hint center">La abre {L.rivalDe(s, r.gana) === uid ? 'quien ha perdido: tú' : nom(L.rivalDe(s, r.gana))}.</p>
          </>
        )}
    </>
  );
}

// ---------- Tablero para pantallas (tele, tablet en la mesa) ----------
// Solo información pública. Todo en un lienzo de 1920×1080 que se escala a la tele: nunca hay scroll.
export function Tablero({ room }) {
  const s = room.state || {};
  const nom = (u) => L.nameOf(s, room.players, u);
  const fin = s.phase === 'jornadaEnd' || s.phase === 'gameEnd';
  return (
    <Lienzo class="lo lo-tele">
      <header class="lo-tele-top">
        <span class="lo-tele-titulo">{fin && s.phase === 'gameEnd' ? 'Fin de la partida' : `Jornada ${s.jornada}`}</span>
        <span class="lo-tele-ultima">{!fin && (L.textoUltima(s.ultima, nom(s.ultima?.uid)) || `Abre ${nom(s.abre)}`)}</span>
        <span>{fin ? '' : `${(s.mazo || '').length} cajas por llegar`}</span>
      </header>
      {fin ? (
        <section class="lo-tele-fin" data-gana={nom(s.result.gana)}>
          <h1>{s.phase === 'gameEnd' ? `¡Gana ${nom(s.result.gana)}!` : `Jornada para ${nom(s.result.gana)}`}</h1>
          <p>{L.textoMotivo(s.result)}.{L.textoPor(s.result) && ` ${L.textoPor(s.result)}.`}</p>
          <Resumen s={s} nom={nom} />
          <Jornadas s={s} />
        </section>
      ) : (
        <>
          <Pizarra s={s} />
          <div class="lo-tele-centro"><Cinta s={s} /><Encargos s={s} /></div>
          <div class="lo-tele-camiones">
            {orderOf(s).map((u) => (
              <section key={u} class={`lo-puesto${s.turn === u ? ' turno' : ''}${room.players?.[u]?.online === false ? ' off' : ''}`} data-puesto={nom(u)}>
                <h2><span>{nom(u)}</span><Ganadas n={L.ganadasDe(s, u)} />
                  {s.cfg?.verRival && <><b class="lo-tele-euros">{L.dineroDe(s, u)} €</b><b class="lo-tele-hielo">{L.hieloDe(s, u)}<Hielo /></b></>}
                </h2>
                <div class="lo-tele-carga">{Array.from({ length: L.CAMION }, (_, i) => (i < L.manoDe(s, u).length ? <Caja key={i} /> : <span key={i} class="lo-hueco" />))}</div>
              </section>
            ))}
          </div>
        </>
      )}
    </Lienzo>
  );
}
