// Vista de tele sin emparejar (#/tv o …/tv): enseña un código de 4 letras en grande.
// Quien gestiona la sala lo escribe en la sala («📺 Pantallas» → «Conectar tele») y la app la lleva sola a #/pantalla/CODIGO/tele.
// Si cierran esa sala, la pantalla ofrece «Volver al inicio», que la devuelve aquí con un código nuevo.
import { useEffect, useState } from 'preact/hooks';
import { useSinReposo } from '../nucleo/sinReposo.js';
import { cleanName, nuevoPin } from '../nucleo/salas.js';
import { BotonPantallaCompleta } from '../nucleo/ui.jsx';

export function Tele({ net, name }) {
  const [pin, setPin] = useState(null);
  const [fallo, setFallo] = useState('');

  // Modo pantalla: ocupa todo el ancho y sin cabecera
  useEffect(() => { document.body.classList.add('modo-pantalla'); return () => document.body.classList.remove('modo-pantalla'); }, []);
  useSinReposo();

  // Reserva un código libre en emparejar/{PIN} (se borra solo al desconectarse).
  // Si en 6 s no se confirma, prueba otro código y enseña el motivo.
  useEffect(() => {
    let entry = null, unsub = null, timer = null, vivo = true;
    const parar = () => { clearTimeout(timer); unsub?.(); unsub = null; entry?.stop(); entry = null; };
    const empezar = () => {
      if (!vivo) return;
      const p = nuevoPin();
      const ruta = `emparejar/${p}`;
      const valor = { uid: net.uid, name: cleanName(name) || 'Tele' };
      net.set(ruta, { ...valor, at: net.stamp() }).catch((e) => vivo && setFallo(e?.code || e?.message || String(e)));
      entry = net.presenceEntry(ruta, valor);
      unsub = net.subscribe(ruta, (v) => {
        if (!vivo) return;
        if (v?.uid === net.uid) { clearTimeout(timer); setPin(p); setFallo(''); }
        else if (v?.uid) { parar(); setPin(null); empezar(); } // ese código ya lo tiene otra tele
      }, (e) => vivo && setFallo(e?.code || e?.message || String(e)));
      timer = setTimeout(() => { if (vivo) { parar(); setFallo((f) => f || 'sin respuesta de Firebase'); empezar(); } }, 6000);
    };
    empezar();
    return () => { vivo = false; parar(); };
  }, [net]);

  const dir = `${location.host}${location.pathname.replace(/index\.html$/, '').replace(/tv\/?$/i, '')}tv`;
  return (
    <main class="board board-lobby tele">
      <div class="tele-box">
        <p class="label">LudotecAPP · código de esta tele</p>
        <div class="big-code board-code" data-pin={pin || ''}>{pin || '····'}</div>
        <p class="tele-help">En el móvil del organizador: abre la sala → <b>📺 Pantallas</b> → escribe este código → <b>Conectar tele</b>.</p>
        {!pin && fallo && <p class="error" role="alert">No se pudo crear el código ({fallo}). Sigo intentándolo; si no sale, recarga la página.</p>}
        <p class="hint">Guarda <b>{dir}</b> en los favoritos de la tele y no tendrás que volver a escribirla.</p>
        <a class="link" data-act="no-es-tele" href="#/">No es una tele: ir a LudotecAPP</a>
      </div>
      <div class="flotantes"><BotonPantallaCompleta flotante /></div>
    </main>
  );
}
