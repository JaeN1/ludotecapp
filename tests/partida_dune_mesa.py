"""Dune: 4 personas con UN solo móvil para todos (más la tele).
El objetivo se apunta y queda oculto; el móvil de la mesa apunta las dos tiradas y sigue el turno.

Uso:  npm run build && npx vite preview --port 4175
      python tests/partida_dune_mesa.py http://localhost:4175/ [carpeta_capturas]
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

with sync_playwright() as pw:
    br = pw.chromium.launch()
    ctx = br.new_context(viewport={'width': 390, 'height': 844})
    m = person(ctx, 'Mesa')
    m.click('text=Iniciar sesión'); m.fill('input[name=user]', 'org'); m.fill('input[name=pass]', 'demo')
    m.click('.dialog button[type=submit]'); expect(m.locator('.badge-admin')).to_be_visible()
    m.click('.game-open[data-juego="dune"]'); m.click('[data-open="dune"]')
    code = m.locator('.room .code').inner_text().strip()
    tv = person(ctx, 'TV', BASE + f'#/pantalla/{code}', vp={'width': 1600, 'height': 900})
    m.locator('.room .screen-row button', has_text='Activar').click()
    m.click('.room [data-sit=M]')
    m.click('[data-act=launch]')

    # Objetivo apuntado en el móvil de la mesa: luego queda oculto
    for _ in range(3): m.click('[data-mas=obj-k]')
    m.click('[data-act=objetivo]')
    expect(m.locator('[data-objetivo]')).to_contain_text('Objetivo secreto guardado')
    expect(m.locator('[data-objetivo]')).not_to_contain_text('/3')
    m.click('[data-act=ronda]'); m.click('[data-act=siguiente]'); m.click('[data-act=siguiente]')

    # Las dos tiradas desde el mismo móvil
    expect(m.locator('[data-act=tirada]')).to_have_count(2)
    for c in ['lid', 'est', 'des', 'men']: m.locator('.dn-tirada-A [data-sumar=%s]' % c).click()
    m.locator('.dn-tirada-A [data-act=tirada]').click()
    for c in ['lid', 'lid', 'est', 'est', 'des', 'des', 'men', 'cas']: m.locator('.dn-tirada-H [data-sumar=%s]' % c).click()
    m.locator('.dn-tirada-H [data-act=tirada]').click()
    m.click('[data-act=siguiente]')

    # El móvil sigue al turno: Atreides y luego Harkonnen
    expect(m.locator('.dn-aviso')).to_contain_text('Turno Atreides')
    m.locator('.dn-acciones .dn-dado:not([disabled])').first.click(); m.click('[data-gastar=accion]')
    expect(m.locator('.dn-aviso')).to_contain_text('Turno Harkonnen')
    expect(m.locator('.dn-acciones .dn-dado-H:not([disabled])')).to_have_count(8)
    m.screenshot(path=f'{SHOTS}/dn-mesa-acciones.png', full_page=True)
    m.locator('.dn-acciones .dn-dado:not([disabled])').first.click(); m.click('[data-gastar=accion]')
    expect(tv.locator('.dn-tele-top .dn-turno')).to_contain_text('Atreides')
    expect(tv.locator('.dn-tele-fac-A .dn-tele-moviles')).to_contain_text('Mesa')

    # Ver el objetivo exige confirmar
    m.click('[data-tab=marcadores]')
    m.locator('[data-objetivo] button', has_text='Ver el objetivo').click()
    m.locator('[data-objetivo] button', has_text='¿No miran').click()
    expect(m.locator('[data-objetivo]')).to_contain_text('0/3')
    br.close()

if errors:
    print('\n'.join(errors)); sys.exit(1)
print('partida_dune_mesa: OK')
