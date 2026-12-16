"""Schadenfreude: ronda completa a 4 con tele (12 cartas cada uno), fin de ronda, siguiente ronda y fin de partida.

Uso:  npm run build && npx vite preview --port 4175
      python tests/partida_schaden.py http://localhost:4175/ [carpeta_capturas]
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
    return p.locator('.sf-mano .sf-carta').evaluate_all('els => els.map(e => e.dataset.carta)')

def forzar(p, code, js):
    p.evaluate('''([code, js]) => new Promise((ok) => {
      const req = indexedDB.open('biblioteca-demo', 1);
      req.onsuccess = () => {
        const db = req.result, st = db.transaction('kv', 'readwrite').objectStore('kv');
        const g = st.get('tree');
        g.onsuccess = () => {
          const tree = g.result, s = tree.rooms[code].state, o = s.order.split(',');
          new Function('s', 'o', js)(s, o);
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
    admin.click('.game-open[data-juego="schadenfreude"]'); admin.click('[data-open="schadenfreude"]')
    code = admin.locator('.room .code').inner_text().strip()

    tv = person(ctx, 'TV salón', BASE + f'#/pantalla/{code}', vp={'width': 1280, 'height': 720})
    admin.locator('.room .screen-row button', has_text='Activar').click()
    expect(tv.locator('.board-code')).to_have_text(code)

    P = {}
    for n in ['Ana', 'Beto', 'Carla', 'Dani']:
        P[n] = person(ctx, n); P[n].click('.room [data-sit=J]')
        expect(P[n].locator('.room .seat-J')).to_contain_text(n)
    admin.click('[data-act=launch]')

    # ---- Reparto: 12 cartas cada uno, sin repetir; la tele no ve manos ----
    for p in P.values(): expect(p.locator('.sf-mano .sf-carta')).to_have_count(12)
    manos = {n: mano(p) for n, p in P.items()}
    todas = sum(manos.values(), [])
    assert len(set(todas)) == 48, todas
    expect(tv.locator('.sf-mano')).to_have_count(0)
    P['Ana'].screenshot(path=f'{SHOTS}/sf-01-mano.png', full_page=True)

    # ---- Ronda completa: cada uno juega su primera carta válida ----
    jugadas = 0
    while jugadas < 48:
        turno = None
        for _ in range(60):
            turno = next((q for q in P.values() if q.locator('.sf-mano.activa').count()), None)
            if turno: break
            admin.wait_for_timeout(50)
        assert turno, f'nadie tiene el turno tras {jugadas} cartas'
        turno.locator('.sf-mano button.sf-carta:not([disabled])').first.click()
        if jugadas == 7:
            turno.screenshot(path=f'{SHOTS}/sf-02-jugando.png', full_page=True); tv.screenshot(path=f'{SHOTS}/sf-03-tele.png')
        antes = turno.locator('.sf-mano .sf-carta').count()
        turno.click('[data-act=jugar]')
        if jugadas < 47: expect(turno.locator('.sf-mano .sf-carta')).to_have_count(antes - 1)
        jugadas += 1
        if jugadas == 4:
            expect(tv.locator('.sf-titular')).to_contain_text('se lleva la baza 1')
            expect(tv.locator('.mesa-redonda .mr-asiento')).to_have_count(4)
            expect(tv.locator('.mr-hueco .sf-carta')).to_have_count(4)
            # La pila del ganador se ve en todos los móviles
            expect(P['Dani'].locator('.sf-mesa .sf-ficha').first).to_be_visible()

    # ---- Fin de ronda (o de partida, si alguien se pasa en la primera) ----
    fin = P['Ana'].get_by_text('Fin de la ronda 1')
    expect(fin.or_(P['Ana'].get_by_text('Fin de la partida'))).to_be_visible()
    expect(P['Ana'].locator('.sf-puntos tbody tr')).to_have_count(4)
    expect(tv.locator('.sf-puntos')).to_be_visible()
    P['Ana'].screenshot(path=f'{SHOTS}/sf-04-fin-ronda.png', full_page=True)
    tv.screenshot(path=f'{SHOTS}/sf-05-tele-fin.png')
    print('Ronda 1:', ' · '.join(P['Ana'].locator('.sf-puntos tbody tr').all_inner_texts()).replace('\t', ' '))

    if fin.count():
        # ---- Siguiente ronda: abre el de menos puntos ----
        forzar(P['Ana'], code, "s.score = { [o[0]]: 30, [o[1]]: 12, [o[2]]: 12, [o[3]]: 20 };")
        expect(P['Ana'].locator('.sf-baza ~ .card .hint, .card .hint').filter(has_text='abre')).to_contain_text('Dani')
        P['Beto'].click('[data-act=siguiente]')
        for q in P.values(): expect(q.locator('.sf-mano .sf-carta')).to_have_count(12)
        expect(P['Dani'].locator('.sf-mano.activa')).to_be_visible()

        # ---- Fin de partida: se fuerza que Ana pase de 40 ----
        forzar(P['Ana'], code, """s.phase = 'gameEnd'; s.score = { [o[0]]: 44, [o[1]]: 38, [o[2]]: 38, [o[3]]: 20 };
          s.winners = o[3]; s.result = { rk: 'x', ronda: { [o[0]]: 14, [o[1]]: 26, [o[2]]: 26, [o[3]]: 0 } };""")
        expect(P['Ana'].locator('.sf-gana')).to_have_text('¡Gana Dani!')
        expect(tv.locator('.sf-gana')).to_have_text('¡Gana Dani!')
        P['Ana'].screenshot(path=f'{SHOTS}/sf-06-fin-partida.png', full_page=True)
        tv.screenshot(path=f'{SHOTS}/sf-07-tele-fin-partida.png')
    print('Errores de página:', errors or 'ninguno')
    assert not errors
    br.close()
print('Schadenfreude: partida OK')
