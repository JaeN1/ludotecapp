// Mesa redonda para la tele: los jugadores, repartidos a la misma distancia alrededor de la mesa
// (J1, J2, J3… en el orden de juego, en el sentido de las agujas del reloj) y, delante de cada uno,
// la carta que ha bajado. Así se ve de un vistazo quién ha jugado qué.
//
// asientos: [{ id, nombre, datos?, carta?, clase? }]   centro: lo que va en medio de la mesa
export function MesaRedonda({ asientos, centro, clase = '' }) {
  const n = asientos.length || 1;
  // Con muchos jugadores, todo un poco más pequeño para que no se pisen
  const escala = n <= 4 ? 1 : Math.max(0.6, 1 - (n - 4) * 0.09);
  // Se empieza abajo, repartiendo el hueco a ambos lados (con 2, uno a cada lado; con 4, dos abajo y dos arriba…)
  const angulo = (i) => ((90 + 180 / n + (i * 360) / n) * Math.PI) / 180;
  const en = (i, rx, ry = rx) => {
    const a = angulo(i);
    return { left: `${50 + rx * 44 * Math.cos(a)}%`, top: `${50 + ry * 42 * Math.sin(a)}%` };
  };
  return (
    <div class="mr-marco">
    <div class={`mesa-redonda ${clase}`} style={{ '--n': n, '--escala': escala }}>
      <div class="mr-tapete" />
      {centro && <div class="mr-centro">{centro}</div>}
      {asientos.map((a, i) => (
        <div key={`c-${a.id}`} class={`mr-hueco${a.carta ? ' con-carta' : ''}`} style={en(i, 0.64, 0.46)} data-hueco={a.nombre}>
          {a.carta}
        </div>
      ))}
      {asientos.map((a, i) => (
        <div key={`a-${a.id}`} class={`mr-asiento ${a.clase || ''}`} style={en(i, 1)} data-asiento={a.nombre}>
          <span class="mr-j">J{i + 1}</span>
          <span class="mr-nombre">{a.nombre}</span>
          {a.datos && <span class="mr-datos">{a.datos}</span>}
        </div>
      ))}
    </div>
    </div>
  );
}
