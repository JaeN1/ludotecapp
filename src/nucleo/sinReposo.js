// Pantallas (tele, tablet): que no se apaguen ni entren en reposo mientras están en la sala.
// 1) Screen Wake Lock: pide al navegador que no apague la pantalla (Chrome/Edge, Android, Safari 16.4+;
//    solo con https y con la pestaña visible; al volver a verse se pide otra vez).
// 2) Contra el «salvapantallas» de algunas teles que detectan una imagen fija, el fondo se mueve muy
//    despacio (body.modo-pantalla::before en estilos.css). Eso no lo puede evitar el navegador.
import { useEffect } from 'preact/hooks';

export function useSinReposo() {
  useEffect(() => {
    let lock = null;
    let vivo = true;
    const pedir = async () => {
      if (!vivo || document.visibilityState !== 'visible' || !('wakeLock' in navigator)) return;
      try {
        lock = await navigator.wakeLock.request('screen');
        lock.addEventListener?.('release', () => { lock = null; });
      } catch (e) { console.info('[pantalla] sin bloqueo de reposo:', e?.message || e); }
    };
    const alVolver = () => { if (!lock) pedir(); };
    pedir();
    document.addEventListener('visibilitychange', alVolver);
    // Algunos navegadores solo lo conceden tras tocar la pantalla
    document.addEventListener('pointerdown', alVolver);
    return () => {
      vivo = false;
      document.removeEventListener('visibilitychange', alVolver);
      document.removeEventListener('pointerdown', alVolver);
      lock?.release?.().catch(() => {});
    };
  }, []);
}
