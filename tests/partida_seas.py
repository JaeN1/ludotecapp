"""Seas of Strife: ronda completa a 4 con tele (60 cartas), fin de ronda, reparto de la siguiente y desempate.

Uso:  npm run build && npx vite preview --port 4175
      python tests/partida_seas.py http://localhost:4175/ [carpeta_capturas]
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

def mano(p):
    return [int(x) for x in p.locator('.ss-mano .ss-carta').evaluate_all('els => els.map(e => e.dataset.carta)')]

with sync_playwright() as pw:
    br = pw.chromium.launch()
    ctx = br.new_context(viewport={'width': 390, 'height': 844})
    admin = person(ctx, 'Org')
    admin.click('text=Iniciar sesión'); admin.fill('input[name=user]', 'org'); admin.fill('input[name=pass]', 'demo')
    admin.click('.dialog button[type=submit]'); expect(admin.locator('.badge-admin')).to_be_visible()
    admin.click('.game-open[data-juego="seas-of-strife"]'); admin.click('[data-open="seas-of-strife"]')
    code = admin.locator('.room .code').inner_text().strip()

    tv = person(ctx, 'TV salón', BASE + f'#/pantalla/{code}', vp={'width': 1280, 'height': 720})
    admin.locator('.room .screen-row button', has_text='Activar').click()
    expect(tv.locator('.board-code')).to_have_text(code)

    P = {}
    for n in ['Ana', 'Beto', 'Carla', 'Dani']:
        P[n] = person(ctx, n); P[n].click('.room [data-sit=J]')
        expect(P[n].locator('.room .seat-J')).to_contain_text(n)
    admin.click('[data-act=launch]')

    # ---- Reparto: 15 cartas cada uno, las 60 sin repetir; la tele no ve manos ----
    for p in P.values(): expect(p.locator('.ss-mano .ss-carta')).to_have_count(15)
    manos = {n: mano(p) for n, p in P.items()}
    todas = sorted(sum(manos.values(), []))
    assert todas == list(range(0, 11)) + list(range(11, 21)) + list(range(21, 30)) + list(range(31, 39)) + \
        list(range(41, 48)) + list(range(51, 57)) + list(range(61, 66)) + list(range(71, 75)), todas
    expect(tv.locator('.ss-mano')).to_have_count(0)
    abre = next(n for n, m in manos.items() if 0 in m)
    p = P[abre]
    expect(p.locator('.ss-mano.activa')).to_be_visible()
    expect(p.locator('.ss-mano button.ss-carta:not([disabled])')).to_have_count(1)   # solo el 0
    p.screenshot(path=f'{SHOTS}/ss-01-abre.png')

    # ---- Ronda completa: cada uno juega su primera carta válida ----
    jugadas = 0
    while jugadas < 60:
        turno = None
        for _ in range(60):
            turno = next((q for q in P.values() if q.locator('.ss-mano.activa').count()), None)
            if turno: break
            admin.wait_for_timeout(50)
        assert turno, f'nadie tiene el turno tras {jugadas} cartas'
        cartas = turno.locator('.ss-mano button.ss-carta:not([disabled])')
        # Seguir palo: todas las válidas son de algún palo de la baza (si tiene alguno)
        cartas.first.click()
        if jugadas == 6: turno.screenshot(path=f'{SHOTS}/ss-02-mano.png'); tv.screenshot(path=f'{SHOTS}/ss-03-tele.png')
        antes = turno.locator('.ss-mano .ss-carta').count()
        turno.click('[data-act=jugar]')
        if jugadas < 59: expect(turno.locator('.ss-mano .ss-carta')).to_have_count(antes - 1)
        jugadas += 1
        if jugadas == 4:
            expect(tv.locator('.ss-titular')).to_contain_text('se lleva la baza 1')
            # Mesa redonda: el 0 sale delante de quien lo jugó (el que abría la ronda)
            expect(tv.locator('.mesa-redonda .mr-asiento')).to_have_count(4)
            expect(tv.locator('.mr-hueco [data-carta="0"]')).to_have_count(1)

    # ---- Fin de ronda: 15 bazas repartidas, la tele muestra la tabla ----
    for q in P.values(): expect(q.get_by_text('Fin de la ronda 1')).to_be_visible()
    filas = P['Ana'].locator('.ss-puntos tbody tr')
    expect(filas).to_have_count(4)
    total = sum(int(t.replace('+', '')) for t in filas.locator('td:nth-child(2)').all_inner_texts())
    assert total == 15, total
    expect(tv.locator('.ss-puntos')).to_be_visible()
    P['Ana'].screenshot(path=f'{SHOTS}/ss-04-fin-ronda.png')
    tv.screenshot(path=f'{SHOTS}/ss-05-tele-fin.png')
    print('Ronda 1:', ' · '.join(filas.all_inner_texts()).replace('\t', ' '))

    # ---- Siguiente ronda: se reparte de nuevo ----
    P['Beto'].click('[data-act=siguiente]')
    for q in P.values(): expect(q.locator('.ss-mano .ss-carta')).to_have_count(15)
    assert mano(P['Ana']) != manos['Ana'], 'manos nuevas'

    # ---- Desempate: se fuerza un empate en cabeza al final de la ronda 2 ----
    P['Ana'].evaluate('''(code) => new Promise((ok) => {
      const req = indexedDB.open('biblioteca-demo', 1);
      req.onsuccess = () => {
        const db = req.result, st = db.transaction('kv', 'readwrite').objectStore('kv');
        const g = st.get('tree');
        g.onsuccess = () => {
          const tree = g.result, s = tree.rooms[code].state, o = s.order.split(',');
          s.phase = 'roundEnd'; s.desempate = o[1] + ',' + o[2];
          s.score = { [o[0]]: 15, [o[1]]: 6, [o[2]]: 6, [o[3]]: 9 };
          s.result = { rk: 'x', tricks: { [o[0]]: 5, [o[1]]: 3, [o[2]]: 3, [o[3]]: 4 } };
          st.put(tree, 'tree').onsuccess = () => { new BroadcastChannel('biblioteca-demo').postMessage(1); ok(); };
        };
      };
    })''', code)
    expect(P['Ana'].locator('[data-desempate]')).to_contain_text('Beto y Carla')
    expect(tv.locator('[data-desempate]')).to_be_visible()
    expect(P['Ana'].locator('[data-act=siguiente]')).to_have_text('Jugar la ronda de desempate')
    P['Ana'].screenshot(path=f'{SHOTS}/ss-06-empate.png')
    P['Ana'].click('[data-act=siguiente]')
    for q in P.values(): expect(q.locator('.ss-mano .ss-carta')).to_have_count(15)
    expect(P['Dani'].locator('[data-desempate]')).to_be_visible()
    tv.screenshot(path=f'{SHOTS}/ss-07-tele-desempate.png')
    print('Errores de página:', errors or 'ninguno')
    assert not errors
    br.close()
print('Seas of Strife: partida OK')
