"""Dune en la tele: todo cabe en pantalla, sin scroll, a cualquier resolución.
Monta una partida cargada (dados de los dos bandos, 3 vetos, Líderes en el Tanque, cartas gastadas, registro largo)
y mira la tele a 960×540 (lo que dicen muchas teles), 1280×720, 1366×768, 1600×900, 1920×1080, 1920×1200 y 1024×768.
También el Cono de silencio y el fin de partida.

Uso:  npm run build && npx vite preview --port 4175
      python tests/partida_dune_tele.py http://localhost:4175/ [carpeta_capturas]
"""
import sys, os
from playwright.sync_api import sync_playwright, expect

BASE = (sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:4175/') + '?demo'
SHOTS = sys.argv[2] if len(sys.argv) > 2 else 'tests/capturas'
os.makedirs(SHOTS, exist_ok=True)
errors = []
TAMANOS = [(960, 540), (1280, 720), (1366, 768), (1600, 900), (1920, 1080), (1920, 1200), (1024, 768)]

# Lo que no cabe: scroll en la página, lienzo fuera de la pantalla o un recuadro con contenido cortado
# (el registro sí puede cortar las jugadas antiguas)
MEDIR = """() => {
  const d = document.scrollingElement, r = [];
  if (d.scrollHeight > innerHeight + 1 || d.scrollWidth > innerWidth + 1) r.push(`scroll ${d.scrollWidth}x${d.scrollHeight}`);
  const lz = document.querySelector('.tele-lienzo');
  if (!lz) return ['sin lienzo'];
  const b = lz.getBoundingClientRect();
  if (b.left < -1 || b.top < -1 || b.right > innerWidth + 1 || b.bottom > innerHeight + 1) r.push(`lienzo fuera ${JSON.stringify(b)}`);
  for (const el of lz.querySelectorAll('.dn-tele-panel:not(.dn-tele-log), .dn-tele-fac, .dn-diapo-texto, .dn-tele-main, .dn-tele-col')) {
    if (el.scrollHeight > el.clientHeight + 1) r.push(`cortado ${el.className} ${el.scrollHeight}>${el.clientHeight}`);
  }
  for (const el of lz.querySelectorAll('.dn-tele-especia th, .dn-tele-paso, .dn-tele-turno')) {
    if (el.scrollWidth > el.clientWidth + 1) r.push(`texto ancho ${el.className || el.tagName} ${el.textContent}`);
  }
  return r;
}"""

def person(ctx, name, url=BASE, vp=None):
    p = ctx.new_page()
    if vp: p.set_viewport_size(vp)
    p.on('pageerror', lambda e: errors.append(f'{name}: {e}'))
    p.goto(BASE); p.evaluate("localStorage.removeItem('biblioteca-nombre')")
    p.goto(url); p.reload()
    p.fill('input[name=name]', name); p.click('button:has-text("Entrar")')
    return p

def mirar(tv, nombre):
    for w, h in TAMANOS:
        tv.set_viewport_size({'width': w, 'height': h}); tv.wait_for_timeout(150)
        fallos = tv.evaluate(MEDIR)
        if fallos: errors.append(f'{nombre} {w}x{h}: {fallos}')
        tv.screenshot(path=f'{SHOTS}/dn-tele-{nombre}-{w}x{h}.png')

with sync_playwright() as pw:
    br = pw.chromium.launch()
    ctx = br.new_context(viewport={'width': 390, 'height': 844})
    m = person(ctx, 'Mesa')
    m.click('text=Iniciar sesión'); m.fill('input[name=user]', 'org'); m.fill('input[name=pass]', 'demo')
    m.click('.dialog button[type=submit]'); expect(m.locator('.badge-admin')).to_be_visible()
    m.click('.game-open[data-juego="dune"]'); m.click('[data-open="dune"]')
    code = m.locator('.room .code').inner_text().strip()
    tv = person(ctx, 'Tele del salón', BASE + f'#/pantalla/{code}', vp={'width': 960, 'height': 540})
    m.locator('.room .screen-row button', has_text='Activar').click()
    m.click('.room [data-sit=M]')
    # La sala de espera en la tele (código, QR y asientos) también cabe sin scroll
    expect(tv.locator('.board-seats')).to_contain_text('Mesa')
    for w, h in TAMANOS:
        tv.set_viewport_size({'width': w, 'height': h}); tv.wait_for_timeout(100)
        d = tv.evaluate('[document.scrollingElement.scrollWidth, document.scrollingElement.scrollHeight, innerWidth, innerHeight]')
        if d[0] > d[2] + 1 or d[1] > d[3] + 1: errors.append(f'sala de espera {w}x{h}: scroll {d}')
    tv.screenshot(path=f'{SHOTS}/dn-tele-espera-1024x768.png')
    tv.set_viewport_size({'width': 960, 'height': 540})
    m.click('[data-act=launch]')

    # Preparación (sin dados todavía)
    for _ in range(3): m.click('[data-mas=obj-k]')
    m.click('[data-act=objetivo]')
    expect(tv.locator('.dn-tele-ronda')).to_have_text('Preparación')
    mirar(tv, 'prep')

    m.click('[data-act=ronda]'); m.click('[data-act=siguiente]'); m.click('[data-act=siguiente]')
    for c in ['lid', 'est', 'des', 'men']: m.locator('.dn-tirada-A [data-sumar=%s]' % c).click()
    m.locator('.dn-tirada-A [data-act=tirada]').click()
    for c in ['lid', 'lid', 'est', 'est', 'des', 'des', 'men', 'cas']: m.locator('.dn-tirada-H [data-sumar=%s]' % c).click()
    m.locator('.dn-tirada-H [data-act=tirada]').click()
    m.click('[data-act=siguiente]')
    expect(m.locator('.dn-aviso')).to_contain_text('Turno Atreides')
    m.locator('.dn-acciones .dn-dado:not([disabled])').first.click(); m.click('[data-gastar=accion]')
    expect(m.locator('.dn-aviso')).to_contain_text('Turno Harkonnen')
    m.locator('.dn-acciones .dn-dado:not([disabled])').first.click(); m.click('[data-gastar=accion]')
    expect(tv.locator('.dn-tele-top .dn-turno')).to_contain_text('Atreides')

    # Todo lo que puede salir a la vez: vetos, reserva, Supremacía, Presciencia, Líderes en el Tanque y gastados
    m.click('[data-tab=marcadores]')
    m.click('summary:has-text("Correcciones")')
    for n in ['CHOAM', 'Cofradía Espacial', 'Landsraad']:
        m.locator('.dn-correccion .dn-botonera', has_text=n).locator('button', has_text='Veto').click()
    m.locator('.dn-correccion button', has_text='Reserva de especia').click()
    for _ in range(2): m.locator('.dn-correccion button', has_text='Supremacía +1').click()
    for _ in range(3): m.locator('.dn-correccion button', has_text='KH +1').click()
    m.click('[data-tab=lideres]')
    for lid in ['jessica', 'stilgar', 'rabban']:
        b = m.locator(f'[data-lider={lid}] button', has_text='Al Tanque'); b.click(); m.locator(f'[data-lider={lid}] button', has_text='¿Eliminado?').click()
    for lid in ['paul', 'baron', 'aramsham']:
        b = m.locator(f'[data-lider={lid}] button', has_text='Gastar carta')
        if b.count(): b.click()
    expect(tv.locator('.dn-tele-vetos p')).to_have_count(3)
    expect(tv.locator('.dn-tele-lideres')).to_contain_text('en el Tanque')
    mirar(tv, 'acciones')

    # Cono de silencio a pantalla completa
    m.locator('.dn-pie button', has_text='Cono Atreides').click()
    m.locator('.dn-pie button', has_text='¿Gastar un Cono').click()
    expect(tv.locator('.dn-tele-cono')).to_be_visible()
    tv.set_viewport_size({'width': 960, 'height': 540}); tv.wait_for_timeout(150)
    tv.screenshot(path=f'{SHOTS}/dn-tele-cono-960x540.png')
    br.close()

if errors:
    print('\n'.join(errors)); sys.exit(1)
print('partida_dune_tele: OK')
