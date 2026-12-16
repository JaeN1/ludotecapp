"""Cambiar de juego sin cerrar la sala: mismos jugadores, mismo código y la misma tele.
Secret Hitler (individual) → Triangulación (equipos, se reparten solos) → lanzar → con la partida en marcha,
terminarla y cambiar a The Mind desde la portada (máx. 4: sobran 2).

Uso:  npm run build && npx vite preview --port 4175
      python tests/partida_cambiar_juego.py http://localhost:4175/ [carpeta_capturas]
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

def sala(p, code):
    return p.evaluate('''(code) => new Promise((ok) => {
      const req = indexedDB.open('biblioteca-demo', 1);
      req.onsuccess = () => { const g = req.result.transaction('kv').objectStore('kv').get('tree'); g.onsuccess = () => ok(g.result.rooms[code]); };
    })''', code)

with sync_playwright() as pw:
    br = pw.chromium.launch()
    ctx = br.new_context(viewport={'width': 390, 'height': 844})
    admin = person(ctx, 'Org')
    admin.click('text=Iniciar sesión'); admin.fill('input[name=user]', 'org'); admin.fill('input[name=pass]', 'demo')
    admin.click('.dialog button[type=submit]'); expect(admin.locator('.badge-admin')).to_be_visible()
    admin.click('.game-open[data-juego="secret-hitler"]'); admin.click('[data-open="secret-hitler"]')
    code = admin.locator('.room .code').inner_text().strip()

    tv = person(ctx, 'TV salón', BASE + f'#/pantalla/{code}', vp={'width': 1280, 'height': 720})
    admin.locator('.room .screen-row button', has_text='Activar').click()
    expect(tv.locator('.board-code')).to_have_text(code)
    expect(tv.locator('.board-lobby .label')).to_contain_text('Secret Hitler')

    P = {}
    for n in ['Ana', 'Beto', 'Carla', 'Dani', 'Eva', 'Fede']:
        P[n] = person(ctx, n); P[n].click('.room [data-sit=J]')
        expect(P[n].locator('.room .seat-J')).to_contain_text(n)
    # Uno se queda en la vista de la sala (no en la portada)
    P['Fede'].goto(BASE + f'#/sala/{code}')

    # ---- Cambio desde la vista de sala: Secret Hitler → Triangulación ----
    admin.goto(BASE + f'#/sala/{code}')
    admin.click('[data-act=cambiar-juego]')
    admin.screenshot(path=f'{SHOTS}/cj-01-elegir.png')
    admin.click('[data-juego-sala=triangulacion]')
    expect(admin.locator('.code-card .label')).to_contain_text('Triangulación')
    expect(tv.locator('.board-lobby .label')).to_contain_text('Triangulación')
    expect(admin.locator('.seat-A li')).to_have_count(3)
    expect(admin.locator('.seat-B li')).to_have_count(3)
    r = sala(admin, code)
    assert sorted(p['team'] for p in r['players'].values()) == ['A', 'A', 'A', 'B', 'B', 'B'], r['players']
    admin.screenshot(path=f'{SHOTS}/cj-02-equipos.png')
    tv.screenshot(path=f'{SHOTS}/cj-03-tele.png')

    # Lanzar directamente
    admin.click('[data-act=launch]')
    for p in P.values(): expect(p.locator('.room')).to_have_count(0)
    assert sala(admin, code)['state']['phase'] != 'lobby'
    expect(tv.locator('.board-lobby')).to_have_count(0)
    tv.screenshot(path=f'{SHOTS}/cj-04-tele-triangulacion.png')

    # ---- Con la partida en marcha, desde la portada: terminarla y cambiar a The Mind (máx. 4) ----
    admin.goto(BASE + '#/')
    admin.locator('.room [data-act=cambiar-juego]').click()
    expect(admin.locator('.room .cambiar-juego')).to_contain_text('Se termina la partida de Triangulación en curso')
    admin.locator('.room [data-juego-sala=the-mind]').click()
    assert sala(admin, code)['state']['phase'] != 'lobby', 'elegir no basta: hay que confirmar'
    admin.screenshot(path=f'{SHOTS}/cj-05-terminar.png')
    admin.click('.room [data-act=terminar-y-cambiar]')
    expect(admin.locator('.room .phase')).to_contain_text('The Mind')
    expect(admin.locator('.room .seat-J li')).to_have_count(4)
    r = sala(admin, code)
    sentados = sorted(p['name'] for p in r['players'].values())
    assert sentados == ['Ana', 'Beto', 'Carla', 'Dani'], sentados   # los dos últimos en llegar se levantan
    assert r['screens'], 'la tele sigue en la sala'
    expect(admin.locator('.room [data-act=launch]')).to_be_enabled()
    admin.screenshot(path=f'{SHOTS}/cj-06-portada.png')
    expect(tv.locator('.board-lobby .label')).to_contain_text('The Mind')
    for n in ['Ana', 'Beto', 'Carla', 'Dani']: expect(P[n].locator('.room').or_(P[n].locator('.code-card'))).to_be_visible()

    print('Errores de página:', errors or 'ninguno')
    assert not errors
    br.close()
print('Cambiar de juego: OK')
