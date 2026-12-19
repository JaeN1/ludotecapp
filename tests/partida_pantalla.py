"""Pantallas: una tele se une por URL y el admin la activa; un móvil sentado se convierte en pantalla.

Uso:  npm run build && npx vite preview --port 4175
      python tests/partida_pantalla.py http://localhost:4175/ [carpeta_capturas]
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

def write(p, clues):
    # Si el equipo tiene un solo móvil, primero sale la pantalla de paso
    p.locator('main .message-options, [data-act=soy-insider]').first.wait_for()
    if p.locator('[data-act=soy-insider]').count(): p.click('[data-act=soy-insider]')
    p.locator('.message-options .option').first.click()
    for i, c in enumerate(clues): p.locator('.clue-input input').nth(i).fill(c)
    p.get_by_role('button', name='Enviar pistas').click(); p.get_by_role('button', name='Sí, enviar').click()
    expect(p.get_by_role('button', name='Sí, enviar')).to_have_count(0)

with sync_playwright() as pw:
    br = pw.chromium.launch()
    ctx = br.new_context(viewport={'width': 390, 'height': 844})
    admin = person(ctx, 'Org')
    admin.click('text=Iniciar sesión'); admin.fill('input[name=user]', 'org'); admin.fill('input[name=pass]', 'demo')
    admin.click('.dialog button[type=submit]'); expect(admin.locator('.badge-admin')).to_be_visible()
    admin.click('.game-open[data-juego="triangulacion"]'); admin.click('[data-open="triangulacion"]')
    code = admin.locator('.room .code').inner_text().strip()

    tv = person(ctx, 'TV salón', BASE + f'#/pantalla/{code}', vp={'width': 1280, 'height': 720})
    expect(tv.get_by_text('Esperando a que el organizador active esta pantalla')).to_be_visible()
    expect(admin.locator('.room .screen-row')).to_contain_text('pendiente')
    admin.locator('.room .screen-row button', has_text='Activar').click()
    expect(tv.locator('.board-code')).to_have_text(code)

    a = person(ctx, 'Ana'); a.click('.room [data-sit=A]')
    b = person(ctx, 'Beto'); b.click('.room [data-sit=B]')
    c = person(ctx, 'iPad'); c.click('.room [data-sit=A]')
    expect(tv.locator('.board-seats')).to_contain_text('Beto')
    tv.screenshot(path=f'{SHOTS}/tv-1-espera.png')
    # El iPad sentado pasa a ser pantalla
    admin.locator('.room .seat-A li', has_text='iPad').locator('button', has_text='📺').click()
    admin.locator('.room .seat-A li', has_text='iPad').locator('button', has_text='¿Usar como pantalla?').click()
    expect(c.locator('.board-code')).to_have_text(code)
    expect(admin.locator('.room .screen-row')).to_have_count(2)

    admin.click('[data-act=launch]')
    expect(tv.get_by_text('Los Insiders están escribiendo')).to_be_visible()
    write(b, ['Rojo', 'Cuento', 'Bosque']); write(a, ['Uno', 'Dos', 'Tres'])
    expect(tv.locator('.board-clues .clue')).to_have_count(3)
    a.locator('button.clue-pick').first.click()
    expect(tv.locator('.board-clues .clue-revealed')).to_have_count(1)
    expect(c.locator('.board-clues .clue-revealed')).to_have_count(1)
    revealed = a.locator('.clue-revealed .clue-text').inner_text()
    expect(tv.locator('.board-clues .clue-revealed .clue-text')).to_have_text(revealed)
    # La pantalla no ve las pistas ocultas
    assert tv.locator('.board-clues .clue-hidden').count() == 2
    a.locator('.answer input').fill('Nada'); a.get_by_role('button', name='Bloquear respuesta').click()
    expect(tv.locator('.board-guess')).to_contain_text('Nada')
    tv.screenshot(path=f'{SHOTS}/tv-2-partida.png')
    b.get_by_role('button', name='✓ Correcta').click()
    expect(tv.get_by_text('¡Interceptado!')).to_be_visible()
    tv.screenshot(path=f'{SHOTS}/tv-3-resultado.png')
    # Quitar la tele
    admin.locator('.room .screen-row', has_text='TV salón').locator('button', has_text='Quitar').click()
    admin.locator('.room .screen-row', has_text='TV salón').locator('button', has_text='¿Quitar?').click()
    expect(tv.get_by_text('Pantalla retirada')).to_be_visible()
    br.close()
print('ERRORES:', errors or 'ninguno'); print('OK pantallas')
