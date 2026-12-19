// Franja para el tablero de la tele: QR y código para que se una quien llegue tarde,
// y quién juega en cada grupo, con un punto verde (conectado) o gris (desconectado).
// `marcas` = { uid: texto } para destacar a alguien (p. ej. «🎯 su palabra»).
import { useEffect, useState } from 'preact/hooks';
import QRCode from 'qrcode';
import { enGrupo, grupos } from './asientos.js';

export function PieSala({ room, ficha, code, marcas = {} }) {
  const [qr, setQr] = useState(null);
  const link = `${location.origin}${location.pathname}#/sala/${code}`;
  useEffect(() => {
    if (!code) return;
    QRCode.toDataURL(link, { margin: 1, width: 240, color: { dark: '#1d1b2e', light: '#ffffff' } }).then(setQr).catch(() => {});
  }, [link]);
  const gs = ficha ? grupos(ficha, room.settings) : [];
  return (
    <footer class="pie-sala">
      {code && (
        <div class="pie-unirse">
          {qr && <img class="pie-qr" src={qr} alt={`QR de la sala ${code}`} />}
          <div>
            <span class="label">¿Llegas tarde? Únete</span>
            <div class="pie-code">{code}</div>
          </div>
        </div>
      )}
      {gs.map((g) => {
        const lista = enGrupo(room.players, g.id);
        return (
          <div class={`pie-grupo seat-${g.id}`} key={g.id}>
            <span class={`team-tag team-${g.id}`}>{g.label}</span>
            <ul>
              {lista.map((p) => (
                <li key={p.uid} class={`${p.online === false ? 'offline' : ''}${marcas[p.uid] ? ' marcado' : ''}`}
                  title={p.online === false ? 'Desconectado' : 'Conectado'}>
                  <span class="dot" aria-label={p.online === false ? 'desconectado' : 'conectado'} />
                  {p.name || 'Sin nombre'}
                  {marcas[p.uid] && <span class="pie-marca">{marcas[p.uid]}</span>}
                </li>
              ))}
              {!lista.length && <li class="empty">Nadie todavía</li>}
            </ul>
          </div>
        );
      })}
    </footer>
  );
}
