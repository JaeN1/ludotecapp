"""Botón QR de la cabecera dentro de una sala: para que otros se unan (en la sala de espera y jugando).

Uso:  npm run build && npx vite preview --port 4175
      python tests/partida_qr_sala.py http://localhost:4175/ [carpeta_capturas]
"""
import sys, os
from playwright.sync_api import sync_playwright, expect

BASE = (sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:4175/') + '?demo'
SHOTS = sys.argv[2] if len(sys.argv) > 2 else 'tests/capturas'
os.makedirs(SHOTS, exist_ok=True)
errors = []

def abre_qr(p):
    b = p.locator('.top [data-act=qr-sala]')
    expect(b).to_be_in_viewport(ratio=1); b.tap()

with sync_playwright() as pw:
    br = pw.chromium.launch()
    ctx = br.new_context(viewport={'width': 393, 'height': 760}, has_touch=True, is_mobile=True)
    def entra(nombre, url=BASE):
        p = ctx.new_page(); p.on('pageerror', lambda e: errors.append(f'{nombre}: {e}'))
        p.goto(BASE); p.evaluate("localStorage.removeItem('biblioteca-nombre')"); p.goto('about:blank'); p.goto(url)
        p.fill('input[name=name]', nombre); p.click('button:has-text("Entrar")'); return p

    org = entra('Org')
    dlg = org.locator('.dialog')
    # Fuera de una sala no hay botón
    expect(org.locator('[data-act=qr-sala]')).to_have_count(0)
    org.click('text=Iniciar sesión'); org.fill('input[name=user]', 'org'); org.fill('input[name=pass]', 'demo')
    org.click('.dialog button[type=submit]'); expect(org.locator('.badge-admin')).to_be_visible()
    org.click('.game-open[data-juego="smart10"]'); org.click('[data-open="smart10"]')
    code = org.locator('.room .code').inner_text().strip()
    org.goto(BASE + f'#/sala/{code}'); expect(org.locator('.code-card .big-code')).to_have_text(code)

    # Sala de espera: el botón enseña el QR sin salir de la sala
    org.screenshot(path=f'{SHOTS}/qr-0-espera.png')
    abre_qr(org)
    expect(dlg.locator('img.qr')).to_be_in_viewport(ratio=1); expect(dlg.locator('.big-code')).to_have_text(code)
    expect(dlg.locator('[data-act=compartir]')).to_be_in_viewport(ratio=1)
    assert f'#/sala/{code}' in org.url, org.url
    org.screenshot(path=f'{SHOTS}/qr-1-sala.png')
    # El QR lleva a la sala: se lee la imagen si OpenCV está disponible
    try:
        import base64, cv2, numpy as np
        img = cv2.imdecode(np.frombuffer(base64.b64decode(dlg.locator('img.qr').get_attribute('src').split(',')[1]), np.uint8), 1)
        leido = cv2.QRCodeDetector().detectAndDecode(img)[0]
        assert leido.endswith(f'#/sala/{code}'), leido; print('QR leído:', leido)
    except ImportError: print('(sin OpenCV: no se lee el QR)')
    org.click('.dialog .close'); expect(dlg).to_have_count(0)

    # Quien abre el enlace se une; con la partida en marcha el botón sigue ahí
    otros = [entra(n, BASE + f'#/sala/{code}') for n in ('Ana', 'Beto')]
    for p in otros: p.locator('[data-sit]').first.click()
    org.locator('[data-act=launch]').click()
    ana = otros[0]; expect(ana.locator('.code-card')).to_have_count(0)
    ana.bring_to_front(); abre_qr(ana)
    expect(ana.locator('.dialog img.qr')).to_be_in_viewport(ratio=1); assert f'#/sala/{code}' in ana.url
    ana.screenshot(path=f'{SHOTS}/qr-2-partida.png')
    ana.locator('.backdrop').click(position={'x': 5, 'y': 5}); expect(ana.locator('.dialog')).to_have_count(0)

    # Móvil apaisado: el QR entero a la vista
    ana.set_viewport_size({'width': 760, 'height': 360}); abre_qr(ana)
    expect(ana.locator('.dialog img.qr')).to_be_in_viewport(ratio=1); ana.screenshot(path=f'{SHOTS}/qr-3-apaisado.png')
    ana.keyboard.press('Escape'); expect(ana.locator('.dialog')).to_have_count(0)

    # El logo lleva al inicio con un toque
    ana.set_viewport_size({'width': 360, 'height': 740});
    alto = ana.locator('.top').bounding_box()['height']; assert alto < 100, f'cabecera de {alto}px: ha pasado a tres líneas'
    ana.screenshot(path=f'{SHOTS}/qr-4-cabecera.png')
    ana.locator('.top .brand').tap(); expect(ana.locator('.room').first).to_be_visible(); assert '#/sala' not in ana.url, ana.url
    br.close()
print('ERRORES:', errors or 'ninguno'); print('OK QR de la sala')
sys.exit(1 if errors else 0)
