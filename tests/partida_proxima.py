"""Triangulación: «Preparar mi próxima carta», unirse con la partida empezada y franja de la tele
(QR, jugadores con punto verde/gris y de quién es el mensaje que se adivina).

Uso:  npm run build && npx vite preview --port 4175
      python tests/partida_proxima.py http://localhost:4175/ [carpeta_capturas]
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
    p.locator('main .message-options .option').first.click()
    for i, c in enumerate(clues): p.locator('main .clue-input input').nth(i).fill(c)
    p.get_by_role('button', name='Enviar pistas').click(); p.get_by_role('button', name='Sí, enviar').click()
    expect(p.get_by_role('button', name='Sí, enviar')).to_have_count(0)

def reveal(p): p.locator('button.clue-pick').first.click()
def guess(p, text):
    inp = p.locator('.answer input'); expect(inp).to_be_visible(); inp.fill(text)
    p.get_by_role('button', name='Bloquear respuesta').click()
def verdict(p, ok): p.get_by_role('button', name='✓ Correcta' if ok else '✗ Incorrecta').click()

with sync_playwright() as pw:
    br = pw.chromium.launch()
    ctx = br.new_context(viewport={'width': 390, 'height': 844})
    admin = person(ctx, 'Org')
    admin.click('text=Iniciar sesión'); admin.fill('input[name=user]', 'org'); admin.fill('input[name=pass]', 'demo')
    admin.click('.dialog button[type=submit]'); expect(admin.locator('.badge-admin')).to_be_visible()
    admin.click('.game-open[data-juego="triangulacion"]'); admin.click('[data-open="triangulacion"]')
    code = admin.locator('.room .code').inner_text().strip()

    tv = person(ctx, 'TV salón', BASE + f'#/pantalla/{code}', vp={'width': 1920, 'height': 1080})
    admin.locator('.room .screen-row button', has_text='Activar').click()
    expect(tv.locator('.board-code')).to_have_text(code)

    P = {}
    for n, t in [('Ana', 'A'), ('Beto', 'B'), ('Carla', 'A'), ('Dani', 'B')]:
        P[n] = person(ctx, n); P[n].click(f'.room [data-sit={t}]')
        expect(P[n].locator(f'.room .seat-{t}')).to_contain_text(n)
    ana, beto, carla, dani = P['Ana'], P['Beto'], P['Carla'], P['Dani']
    admin.click('[data-act=launch]')
    expect(ana.get_by_text('Eres el Insider')).to_be_visible()

    # ---- La tele: QR, código y jugadores con su punto ----
    expect(tv.locator('.pie-sala .pie-code')).to_have_text(code)
    expect(tv.locator('.pie-sala .pie-qr')).to_be_visible()
    expect(tv.locator('.pie-grupo.seat-A li')).to_have_count(2)
    expect(tv.locator('.pie-grupo.seat-A li.marcado')).to_contain_text('Ana')

    # ---- Carla (A) prepara su carta mientras Ana escribe ----
    expect(carla.locator('.prox-carta')).to_contain_text('ronda 2')
    carla.locator('.prox-carta').scroll_into_view_if_needed(); carla.wait_for_timeout(300)
    carla.screenshot(path=f'{SHOTS}/prox-0-cerrada.png')
    expect(ana.locator('.prox-carta')).to_have_count(0)  # quien escribe ahora no la ve
    carla.click('[data-act=prox-abrir]')
    expect(carla.locator('.prox-carta .message-options .option')).to_have_count(6)
    carla.locator('.prox-carta .option').nth(2).click()
    expect(carla.locator('.prox-carta .option.selected')).to_have_count(1)
    elegida = carla.locator('.prox-carta .option.selected span').first.inner_text()
    for i, c in enumerate(['Pista uno', 'Pista dos', 'Pista tres']):
        carla.locator('.prox-carta .clue-input input').nth(i).fill(c)
    carla.locator('.prox-carta').scroll_into_view_if_needed(); carla.wait_for_timeout(300)
    carla.screenshot(path=f'{SHOTS}/prox-1-carla.png')
    carla.locator('.prox-carta').screenshot(path=f'{SHOTS}/prox-1b-tarjeta.png')
    carla.click('[data-act=prox-cerrar]')
    expect(carla.locator('.prox-carta .option')).to_have_count(0)
    # Nadie más la ve (la tele tampoco)
    expect(tv.locator('.message-options')).to_have_count(0)

    # ---- Llega Eva tarde: escanea el QR (abre la sala) y se sienta en el B ----
    eva = person(ctx, 'Eva', BASE + f'#/sala/{code}')
    eva.click(f'[data-sit=B]')
    expect(tv.locator('.pie-grupo.seat-B li', has_text='Eva')).to_be_visible()
    expect(tv.locator('.pie-grupo.seat-B li.offline')).to_have_count(0)

    write(beto, ['Siete', 'Ocho', 'Nueve'])
    write(ana, ['Diez', 'Once', 'Doce'])
    # Mensaje de Beto: la tele lo dice y lo marca abajo
    expect(tv.locator('.board-who')).to_contain_text('Beto')
    expect(tv.locator('.pie-grupo.seat-B li.marcado')).to_contain_text('Beto')
    expect(tv.locator('.pie-grupo.seat-B li.marcado')).to_contain_text('adivinamos su mensaje')
    tv.screenshot(path=f'{SHOTS}/prox-2-tele.png')
    assert tv.evaluate('document.documentElement.scrollHeight <= innerHeight + 2'), 'la tele no debe hacer scroll'
    # Eva cierra el móvil → punto gris (en la demo se simula el «pagehide»; en Firebase lo hace onDisconnect)
    eva.evaluate("dispatchEvent(new Event('pagehide'))"); eva.wait_for_timeout(500); eva.goto('about:blank')
    expect(tv.locator('.pie-grupo.seat-B li.offline')).to_contain_text('Eva')
    tv.screenshot(path=f'{SHOTS}/prox-3-tele-offline.png')

    reveal(carla); guess(carla, 'Nada'); verdict(beto, False)
    reveal(ana); guess(ana, 'Tampoco'); verdict(beto, False)
    reveal(dani); guess(dani, 'Algo'); verdict(beto, True)
    dani.get_by_role('button', name='Siguiente mensaje').click()
    reveal(beto); guess(beto, 'Nada'); verdict(ana, False)
    reveal(dani); guess(dani, 'Nada'); verdict(ana, False)
    reveal(carla); guess(carla, 'Algo'); verdict(ana, True)
    carla.get_by_role('button', name='Siguiente').first.click()

    # ---- Ronda 2: Carla empieza con su carta y sus pistas ----
    expect(carla.get_by_text('Eres el Insider')).to_be_visible()
    expect(carla.locator('main .option.selected span').first).to_have_text(elegida)
    expect(carla.locator('main .clue-input input').nth(1)).to_have_value('Pista dos')
    carla.screenshot(path=f'{SHOTS}/prox-4-ronda2.png')
    print('Errores:', errors or 'ninguno')
    assert not errors
    br.close()
print('OK próxima carta, unirse tarde y franja de la tele')
