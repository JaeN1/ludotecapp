// Comparar palabras: sirve para SUGERIR coincidencias en el móvil. Quien decide es siempre la mesa.
const ARTICULOS = /^(el|la|los|las|un|una|unos|unas) (?=.)/;

// Sin mayúsculas, tildes ni artículo inicial (la ñ se respeta)
export function normal(s) {
  return String(s || '').toLowerCase()
    .replace(/ñ/g, '\u0001').normalize('NFD').replace(/n\u0303/g, '\u0001').replace(/[\u0300-\u036f]/g, '').replace(/\u0001/g, 'ñ')
    .replace(/[^a-z0-9ñ ]+/g, ' ').replace(/\s+/g, ' ').trim()
    .replace(ARTICULOS, '');
}

// La propia palabra y sus posibles singulares: coches → coche, flores → flor, luces → luz
function formas(p) {
  const out = [p];
  if (p.length > 3 && p.endsWith('s')) out.push(p.slice(0, -1));
  if (p.length > 4 && p.endsWith('es')) out.push(p.slice(0, -2));
  if (p.length > 4 && p.endsWith('ces')) out.push(`${p.slice(0, -3)}z`);
  return out;
}

export function parecidas(a, b) {
  const x = normal(a);
  const y = normal(b);
  return !!x && !!y && (formas(x).includes(y) || formas(y).includes(x));
}

// Aviso al escribir (no bloquea): el reglamento no admite la raíz del tema, ni números ni símbolos
export function aviso(palabra, tema) {
  if (!String(palabra || '').trim()) return null;
  const p = normal(palabra);
  if (!/[a-zñ]/.test(p)) return 'No valen números ni símbolos';
  for (const t of normal(tema).split(' ').filter((x) => x.length >= 3)) {
    for (const w of p.split(' ')) {
      if (parecidas(w, t) || (w.length >= 5 && t.length >= 4 && w.startsWith(t.slice(0, Math.max(4, t.length - 1))))) return 'Se parece demasiado al tema';
    }
  }
  return null;
}

export const recortar = (s) => String(s || '').replace(/\s+/g, ' ').trim().slice(0, 24);

// Del borrador (huecos, quizá vacíos o repetidos) a la lista definitiva
export function limpias(borrador) {
  const out = [];
  for (const b of Object.values(borrador || {})) {
    const p = recortar(b);
    if (p && normal(p) && !out.some((x) => normal(x) === normal(p))) out.push(p);
  }
  return out;
}
