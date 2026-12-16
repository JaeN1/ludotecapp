"""The Mind: extensión 5–6 en la sala, cuenta atrás, cartas en abanico, niveles, error automático, estrella, ¡Alto!, modo ciego y tele.

Uso:  npm run build && npx vite preview --port 4175
      python tests/partida_mind.py http://localhost:4175/ [carpeta_capturas]
"""
import sys, os
from playwright.sync_api import sync_playwright, expect

BASE = (sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:4175/') + '?demo'
SHOTS = sys.argv[2] if len(sys.argv) > 2 else 'tests/capturas'
os.makedirs(SHOTS, exist_ok=True)
errors = []

def person(ctx, name, url=BASE, vp=None):
    p = ctx.new_page()
    if vp: p.set_viewport_size(vp)
    p.on('pageerror', lambda e: errors.append(f'{name}: {e}'))
    p.goto(BASE); p.evaluate("localStorage.removeItem('biblioteca-nombre')")
    p.goto(url); p.reload()
    p.fill('input[name=name]', name); p.click('button:has-text("Entrar")')
    return p

def cartas(p):
    """Mis cartas, de menor a mayor."""
    m = p.locator('.tm-abanico')
    if not m.count(): return []
    return [int(x) for x in m.get_attribute('data-mano').split(',')]

def concentrar(P, quien=None):
    """Alguien pulsa «¡Vamos!» y se espera a que acabe la cuenta atrás."""
    for p in P.values(): expect(p.locator('[data-act=vamos]')).to_be_visible()
    (quien or next(iter(P.values()))).click('[data-act=vamos]')
    # La cuenta dura de verdad unos 5 s en todos los móviles (también en el 2.º nivel y siguientes)
    import time; t0 = time.time()
    for p in P.values(): expect(p.locator('.tm-pila .tm-cuenta')).to_be_visible()
    for p in P.values(): expect(p.locator('[data-act=jugar]')).to_have_count(0)
    expect(next(iter(P.values())).locator('[data-act=jugar]').or_(next(iter(P.values())).locator('.tm-vacia'))).to_be_visible(timeout=10000)
    assert time.time() - t0 > 4, f'la cuenta atrás ha durado {time.time() - t0:.1f} s'
    for p in P.values(): expect(p.locator('[data-act=jugar]').or_(p.locator('.tm-vacia'))).to_be_visible(timeout=10000)

def vidas(p): return int(p.locator('.tm-cabecera .tm-vidas').get_attribute('data-vidas'))
def estrellas(p): return int(p.locator('.tm-cabecera .tm-estrellas').get_attribute('data-estrellas'))

def jugar_en_orden(P, n):
    for _ in range(n):
        manos = {k: cartas(p) for k, p in P.items()}
        k = min((k for k in manos if manos[k]), key=lambda k: manos[k][0])
        b = P[k].locator('[data-act=jugar]')
        expect(b).to_be_enabled()
        top = manos[k][0]
        b.click()
        expect(P[k].locator(f'.tm-pila .tm-carta.grande[data-carta="{top}"]').or_(P[k].locator('.tm-fin'))).to_be_visible()

def editar_estado(p, code, js):
    p.evaluate('''([code, js]) => new Promise((ok) => {
      const req = indexedDB.open('biblioteca-demo', 1);
      req.onsuccess = () => {
        const db = req.result, st = db.transaction('kv', 'readwrite').objectStore('kv');
        const g = st.get('tree');
        g.onsuccess = () => {
          const tree = g.result, s = tree.rooms[code].state;
          new Function('s', js)(s);
          st.put(tree, 'tree').onsuccess = () => { new BroadcastChannel('biblioteca-demo').postMessage(1); ok(); };
        };
      };
    })''', [code, js])

with sync_playwright() as pw:
    br = pw.chromium.launch()
    ctx = br.new_context(viewport={'width': 390, 'height': 844})
    admin = person(ctx, 'Org')
    admin.click('text=Iniciar sesión'); admin.fill('input[name=user]', 'org'); admin.fill('input[name=pass]', 'demo')
    admin.click('.dialog button[type=submit]'); expect(admin.locator('.badge-admin')).to_be_visible()
    admin.click('.game-open[data-juego="the-mind"]'); admin.click('[data-open="the-mind"]')
    code = admin.locator('.room .code').inner_text().strip()

    # ---- Asientos: 4 sin extensión, 6 con ella ----
    expect(admin.locator('.room .seat-J h4 small')).to_have_text('0/4')
    admin.locator('.room [data-opt=extension]').check()
    expect(admin.locator('.room .seat-J h4 small')).to_have_text('0/6')
    admin.locator('.room [data-opt=extension]').uncheck()
    expect(admin.locator('.room .seat-J h4 small')).to_have_text('0/4')

    tv = person(ctx, 'TV salón', BASE + f'#/pantalla/{code}', vp={'width': 1280, 'height': 720})
    admin.locator('.room .screen-row button', has_text='Activar').click()
    expect(tv.locator('.board-code')).to_have_text(code)

    P = {}
    for n in ['Ana', 'Beto', 'Carla']:
        P[n] = person(ctx, n); P[n].click('.room [data-sit=J]')
        expect(P[n].locator('.room .seat-J')).to_contain_text(n)
    admin.screenshot(path=f'{SHOTS}/tm-00-sala.png')
    admin.click('[data-act=launch]')

    # ---- Nivel 1: cuenta atrás y jugar en orden ----
    for p in P.values(): expect(p.locator('[data-act=vamos]')).to_be_visible()
    expect(P['Ana'].locator('.tm-cabecera')).to_contain_text('Nivel 1 de 10')
    assert vidas(P['Ana']) == 3 and estrellas(P['Ana']) == 1
    expect(tv.locator('.tm-board-fase')).to_contain_text('Preparados')
    expect(tv.locator('[data-act=jugar], .tm-mi')).to_have_count(0)
    P['Ana'].screenshot(path=f'{SHOTS}/tm-01-preparados.png')
    P['Beto'].click('[data-act=vamos]')
    expect(tv.locator('.tm-cuenta.pantalla')).to_be_visible()
    expect(tv.locator('.tm-cuenta[data-cuenta="5"], .tm-cuenta[data-cuenta="4"]')).to_be_visible()
    tv.wait_for_timeout(300); tv.screenshot(path=f'{SHOTS}/tm-02-tele-cuenta.png')
    expect(P['Ana'].locator('.tm-pila .tm-cuenta')).to_be_visible()
    expect(P['Ana'].locator('[data-act=jugar]')).to_have_count(0)
    P['Ana'].screenshot(path=f'{SHOTS}/tm-02b-movil-cuenta.png')
    for p in P.values(): expect(p.locator('[data-act=jugar]')).to_be_visible(timeout=10000)
    expect(tv.locator('.tm-cuenta')).to_have_count(0)
    jugar_en_orden(P, 3)
    for p in P.values(): expect(p.get_by_text('¡Nivel superado!')).to_be_visible()
    tv.screenshot(path=f'{SHOTS}/tm-03-tele-nivel.png')

    # ---- Nivel 2: error automático (juega primero quien tiene la carta baja más alta) ----
    P['Beto'].click('[data-act=siguiente]')
    for p in P.values(): expect(p.locator('.tm-abanico')).to_be_visible()
    for p in P.values(): assert len(cartas(p)) == 2
    concentrar(P)
    P['Carla'].screenshot(path=f'{SHOTS}/tm-04-jugar.png')
    manos = {k: cartas(p) for k, p in P.items()}
    k = max(manos, key=lambda k: manos[k][0])
    P[k].locator('[data-act=jugar]').click()
    for p in P.values(): expect(p.locator('[data-fallo]')).to_be_visible()
    for p in P.values(): assert vidas(p) == 2, vidas(p)
    expect(tv.locator('[data-fallo]')).to_be_visible()
    P['Ana'].screenshot(path=f'{SHOTS}/tm-05-error.png')
    tv.screenshot(path=f'{SHOTS}/tm-06-tele-error.png')
    print('Error:', P['Ana'].locator('[data-fallo]').inner_text())

    # ---- Estrella ninja: propuesta, votos y descarte ----
    con = [n for n, p in P.items() if cartas(p)]
    if len(con) > 1:
        P[con[0]].click('[data-act=estrella]')
        expect(P[con[1]].locator('[data-voto]')).to_be_visible()
        P[con[1]].screenshot(path=f'{SHOTS}/tm-07-estrella.png')
        for n in con[1:]: P[n].click('[data-act=estrella-si]')
        a = P['Ana']
        expect(a.locator('.tm-est').or_(a.locator('.tm-fin'))).to_be_visible()
        expect(a.locator('[data-act=vamos]').or_(a.locator('.tm-vacia')).or_(a.locator('.tm-fin'))).to_be_visible()
        if a.locator('.tm-est').count(): assert estrellas(P['Ana']) == 0
        else: assert estrellas(P['Ana']) == 1   # la estrella vació las manos: nivel 2 superado y recompensa
    # Terminar el nivel
    while any(cartas(p) for p in P.values()):
        concentrar(P)
        jugar_en_orden(P, 1)
    for p in P.values(): expect(p.get_by_text('¡Nivel superado!')).to_be_visible()
    expect(P['Ana'].locator('[data-premio=estrella]')).to_be_visible()

    # ---- Nivel 3: ¡Alto! ----
    P['Carla'].click('[data-act=siguiente]')
    concentrar(P)
    P['Beto'].click('[data-act=alto]')
    for p in P.values(): expect(p.locator('[data-act=vamos]')).to_be_visible()
    expect(P['Ana'].locator('.tm-aviso')).to_contain_text('Beto')

    # ---- Nivel 8 forzado: 8 cartas en dos filas ----
    editar_estado(P['Ana'], code, "s.phase = 'deal'; s.level = 8; s.dealer = null; s.retry = 9; s.alto = null;")
    for p in P.values(): expect(p.locator('.tm-abanico .tm-carta')).to_have_count(8)
    concentrar(P)
    for p in P.values(): assert cartas(p) == sorted(cartas(p)) and len(cartas(p)) == 8
    P['Carla'].screenshot(path=f'{SHOTS}/tm-04b-ocho-cartas.png')
    tv.screenshot(path=f'{SHOTS}/tm-04c-tele-ocho.png')

    # ---- Victoria forzada y modo ciego ----
    editar_estado(P['Ana'], code, "s.phase = 'gameEnd'; s.ganado = true; s.level = 10;")
    for p in P.values(): expect(p.locator('[data-fin=ganada]')).to_be_visible()
    P['Ana'].screenshot(path=f'{SHOTS}/tm-08-victoria.png')
    P['Ana'].click('[data-act=ciego]')
    expect(P['Beto'].locator('.tm-cabecera')).to_contain_text('Modo ciego')
    concentrar(P)
    # Ciego: se juega al revés a propósito y no hay aviso hasta el final
    v0 = vidas(P['Ana'])
    orden = sorted(P, key=lambda k: -cartas(P[k])[0])
    for k in orden:
        P[k].locator('[data-act=jugar]').click()
        expect(P[k].locator('.tm-vacia').or_(P[k].locator('.tm-fin'))).to_be_visible()
    expect(P['Ana'].locator('[data-fallo]')).to_have_count(0)
    expect(P['Ana'].locator('[data-errores]')).to_be_visible()
    errores = int(P['Ana'].locator('[data-errores]').get_attribute('data-errores'))
    assert errores == 1, errores   # 3 cartas al revés: el primero ya es error y descarta las otras dos
    P['Ana'].screenshot(path=f'{SHOTS}/tm-09-ciego.png')
    tv.screenshot(path=f'{SHOTS}/tm-10-tele-ciego.png')
    print('Vidas antes/después del nivel ciego:', v0, vidas(P['Ana']) if P['Ana'].locator('.tm-cabecera').count() else '—')

    print('Errores de página:', errors or 'ninguno')
    assert not errors
    br.close()
print('The Mind: partida OK')
