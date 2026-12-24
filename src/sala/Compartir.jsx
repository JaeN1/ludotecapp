// Invitar a una sala: enlace, código y QR. En la sala de espera va en la tarjeta del código;
// en cualquier momento (también jugando) se abre con doble toque en el logo.
import { useEffect, useState } from 'preact/hooks';
import QRCode from 'qrcode';
import { Modal } from '../nucleo/ui.jsx';

const enlaceSala = (code) => `${location.origin}${location.pathname}#/sala/${code}`;

function QR({ code, ancho = 240, class: cls = 'qr' }) {
  const [qr, setQr] = useState(null);
  const link = enlaceSala(code);
  useEffect(() => {
    QRCode.toDataURL(link, { margin: 1, width: ancho, color: { dark: '#1d1b2e', light: '#ffffff' } }).then(setQr).catch(() => {});
  }, [link]);
  return qr && <img class={cls} src={qr} alt={`Código QR para unirse a la sala ${code}`} />;
}

function BotonEnlace({ code, titulo }) {
  const [copied, setCopied] = useState(false);
  const link = enlaceSala(code);
  const share = async () => {
    if (navigator.share) {
      try { await navigator.share({ title: titulo, text: `Únete a la partida de ${titulo} con el código ${code}`, url: link }); return; } catch { /* cancelado */ }
    }
    await navigator.clipboard?.writeText(link).catch(() => {});
    setCopied(true); setTimeout(() => setCopied(false), 1800);
  };
  return <button class="btn" data-act="compartir" onClick={share}>{copied ? '¡Enlace copiado!' : 'Compartir enlace'}</button>;
}

export function Compartir({ code, titulo }) {
  const [show, setShow] = useState(false);
  return (
    <>
      <div class="row">
        <BotonEnlace code={code} titulo={titulo} />
        <button class="btn btn-ghost" onClick={() => setShow(!show)}>{show ? 'Ocultar QR' : 'Ver QR'}</button>
      </div>
      {show && <QR code={code} />}
    </>
  );
}

export function CompartirModal({ code, titulo, onClose }) {
  return (
    <Modal onClose={onClose}>
      <div class="compartir-sala">
        <h2>Únete a la sala</h2>
        <p class="hint">Escanea el QR con la cámara del móvil</p>
        <QR code={code} ancho={600} class="qr qr-grande" />
        <span class="label">{titulo} · código de la sala</span>
        <div class="big-code">{code}</div>
        <BotonEnlace code={code} titulo={titulo} />
      </div>
    </Modal>
  );
}
