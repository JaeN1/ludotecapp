"""Wavelength: partida de 2 contra 2 con tele. Dial compartido, izquierda/derecha y revelación.

Uso:  npm run build && npx vite preview --port 4175
      python tests/partida_wavelength.py http://localhost:4175/ [carpeta_capturas]
"""
import sys, os, re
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

def drag_dial(p, frac):
    """Arrastra la aguja hasta una posición del semicírculo (0 = izquierda, 1 = derecha)."""
    import math
    box = p.locator('.wl-dial.editable svg').bounding_box()
    # viewBox 0 -4 200 116: el eje está en (100, 100)
    sx, sy = box['width'] / 200, box['height'] / 116
    cx, cy = box['x'] + 100 * sx, box['y'] + 104 * sy
    a = math.pi * (1 - frac)
    p.mouse.move(cx, cy - 60 * sy); p.mouse.down()
    for k in range(1, 8):
        b = math.pi / 2 + (a - math.pi / 2) * k / 7
        p.mouse.move(cx + 70 * sx * math.cos(b), cy - 70 * sy * math.sin(b))
    p.mouse.up()

def valor(p):
    return float(p.locator('.wl-dial svg').first.get_attribute('aria-valuenow'))

with sync_playwright() as pw:
    br = pw.chromium.launch()
    ctx = br.new_context(viewport={'width': 390, 'height': 844})
    admin = person(ctx, 'Org')
    admin.click('text=Iniciar sesión'); admin.fill('input[name=user]', 'org'); admin.fill('input[name=pass]', 'demo')
    admin.click('.dialog button[type=submit]'); expect(admin.locator('.badge-admin')).to_be_visible()
    admin.click('.game-open[data-juego="wavelength"]'); admin.click('[data-open="wavelength"]')
    code = admin.locator('.room .code').inner_text().strip()

    tv = person(ctx, 'TV salón', BASE + f'#/pantalla/{code}', vp={'width': 1280, 'height': 720})
    admin.locator('.room .screen-row button', has_text='Activar').click()
    expect(tv.locator('.board-code')).to_have_text(code)

    P = {}
    for n, t in [('Ana', 'A'), ('Beto', 'A'), ('Carla', 'B'), ('Dani', 'B')]:
        P[n] = person(ctx, n); P[n].click(f'.room [data-sit={t}]')
        expect(P[n].locator(f'.room .seat-{t}')).to_contain_text(n)
    admin.click('[data-act=launch]')

    ana, beto, carla, dani = P['Ana'], P['Beto'], P['Carla'], P['Dani']
    # ---- Turno 1: Ana (A) es la Psíquica ----
    expect(ana.get_by_text('Eres el Psíquico')).to_be_visible()
    expect(beto.get_by_text('eligiendo la carta')).to_be_visible()
    expect(ana.locator('.wl-cara')).to_have_count(2)
    ana.screenshot(path=f'{SHOTS}/wl-01-carta.png')
    ana.click('[data-cara="0"]')
    expect(ana.locator('.wl-diana')).to_be_visible()
    expect(beto.locator('.wl-diana')).to_have_count(0)
    expect(tv.locator('.wl-diana')).to_have_count(0)
    ana.fill('input[name=pista]', 'Café')
    ana.screenshot(path=f'{SHOTS}/wl-02-psiquico.png')
    ana.click('[data-act=dar-pista]')

    # ---- Equipo A gira el dial; todos lo ven ----
    for p in (beto, carla, tv): expect(p.locator('.wl-pista')).to_have_text('«Café»')
    expect(ana.get_by_text('ni una palabra')).to_be_visible()
    expect(ana.locator('.wl-dial.editable')).to_have_count(0)
    expect(carla.locator('.wl-dial.editable')).to_have_count(0)
    drag_dial(beto, 0.25)
    expect(carla.locator('.wl-dial svg')).not_to_have_attribute('aria-valuenow', '50')
    beto.wait_for_timeout(300)
    v = valor(beto)
    assert v < 40, f'el dial debería estar a la izquierda: {v}'
    assert abs(valor(carla) - v) < 1.5 and abs(valor(dani) - v) < 1.5, 'todos ven el mismo dial'
    tv.screenshot(path=f'{SHOTS}/wl-03-tele-dial.png')
    beto.screenshot(path=f'{SHOTS}/wl-04-girar.png')
    beto.click('[data-act=fijar]')

    # ---- El equipo B apuesta ----
    expect(beto.get_by_text('está decidiendo')).to_be_visible()
    expect(carla.locator('[data-lado]')).to_have_count(2)
    carla.screenshot(path=f'{SHOTS}/wl-05-lado.png')
    carla.click('[data-lado="der"]')

    # ---- Revelación (la hace el móvil de Ana) ----
    for p in (ana, beto, carla, dani, tv): expect(p.locator('.wl-diana')).to_be_visible()
    expect(carla.locator('.wl-resultado h1')).to_be_visible()
    titulo = carla.locator('.wl-resultado h1').inner_text()
    carla.screenshot(path=f'{SHOTS}/wl-06-resultado.png')
    tv.screenshot(path=f'{SHOTS}/wl-07-tele-resultado.png')
    print('Turno 1:', titulo, '·', carla.locator('.wl-cabecera .score').inner_text().replace('\n', ' '))

    # ---- Turno 2: el B (Carla) o, si hay remontada, Beto ----
    carla.click('[data-act=siguiente]')
    carla.wait_for_timeout(600)
    psy = carla if carla.get_by_text('Eres el Psíquico').count() else beto
    expect(psy.get_by_text('Eres el Psíquico')).to_be_visible()
    psy.click('[data-cara="1"]')
    expect(psy.locator('.wl-diana')).to_be_visible()
    expect(tv.locator('.wl-diana')).to_have_count(0)
    print('Errores de página:', errors or 'ninguno')
    assert not errors
    br.close()
print('Wavelength: partida OK')
