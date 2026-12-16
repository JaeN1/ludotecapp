"""Dune: tutorial lanzado por el admin desde fuera de los asientos.
La tele y los móviles siguen el paso; un móvil mira atrás y vuelve; el admin salta de sección y termina.
Con TUT_CAPTURAS=1 guarda una captura de la tele y otra del móvil de cada paso.

Uso:  npm run build && npx vite preview --port 4175
      python tests/partida_dune_tutorial.py http://localhost:4175/ [carpeta_capturas]
"""
import sys, os
from playwright.sync_api import sync_playwright, expect

BASE = (sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:4175/') + '?demo'
SHOTS = sys.argv[2] if len(sys.argv) > 2 else 'tests/capturas'
TODAS = os.environ.get('TUT_CAPTURAS') == '1'
os.makedirs(SHOTS, exist_ok=True)
errors = []

def person(ctx, name, url=BASE, vp=None):
    p = ctx.new_page()
    if vp: p.set_viewport_size(vp)
    p.on('pageerror', lambda e: errors.append(f'{name}: {e}'))
    p.on('console', lambda m: m.type == 'error' and errors.append(f'{name} consola: {m.text}'))
    p.goto(BASE); p.evaluate("localStorage.removeItem('biblioteca-nombre')")
    p.goto(url); p.reload()
    p.fill('input[name=name]', name); p.click('button:has-text("Entrar")')
    return p

with sync_playwright() as pw:
    br = pw.chromium.launch()
    ctx = br.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2 if TODAS else 1)
    admin = person(ctx, 'Antonio')
    admin.click('text=Iniciar sesión'); admin.fill('input[name=user]', 'org'); admin.fill('input[name=pass]', 'demo')
    admin.click('.dialog button[type=submit]'); expect(admin.locator('.badge-admin')).to_be_visible()
    admin.click('.game-open[data-juego="dune"]'); admin.click('[data-open="dune"]')
    code = admin.locator('.room .code').inner_text().strip()
    # Muchas teles le dicen a la página que miden 960×540: el tutorial tiene que caber entero sin scroll
    tv = person(ctx, 'TV', BASE + f'#/pantalla/{code}', vp={'width': 960, 'height': 540} if not TODAS else {'width': 1920, 'height': 1080})
    admin.locator('.room .screen-row button', has_text='Activar').click()
    admin.goto(BASE + f'#/sala/{code}')

    ana = person(ctx, 'Ana', BASE + f'#/sala/{code}'); ana.click('[data-sit=A]')
    carla = person(ctx, 'Carla', BASE + f'#/sala/{code}'); carla.click('[data-sit=H]')

    # El admin, sin sentarse, elige el tutorial y lo lanza
    admin.select_option('[data-opt=modo]', 'tutorial')
    expect(admin.locator('[data-act=launch]')).to_have_text('Lanzar el tutorial')
    admin.click('[data-act=launch]')
    expect(tv.locator('.dn-tut-tele [data-diapo="0"]')).to_be_visible()
    expect(ana.locator('.dn-tut [data-diapo="0"]')).to_be_visible()
    expect(admin.locator('[data-panel=tutorial]')).to_be_visible()
    expect(ana.locator('[data-tut=sig]')).to_have_count(0)

    # Avanza el admin: todos le siguen
    for _ in range(3): admin.click('[data-panel=tutorial] [data-tut=sig]')
    expect(tv.locator('[data-diapo="3"]')).to_be_visible()
    expect(carla.locator('[data-diapo="3"]')).to_be_visible()
    # Ana mira atrás y vuelve
    ana.click('[data-tut=ver-ant]'); expect(ana.locator('[data-diapo="2"]')).to_be_visible()
    expect(tv.locator('[data-diapo="3"]')).to_be_visible()
    ana.click('[data-tut=volver]'); expect(ana.locator('[data-diapo="3"]')).to_be_visible()
    # Si el admin avanza mientras Ana mira atrás, Ana vuelve a seguirle
    ana.click('[data-tut=ver-ant]')
    admin.click('[data-panel=tutorial] [data-tut=sig]')
    expect(ana.locator('[data-diapo="4"]')).to_be_visible()
    # Saltar a una sección
    admin.select_option('[data-panel=tutorial] [data-tut=seccion]', 'Batallas')
    expect(tv.locator('.dn-diapo-sec')).to_have_text('Batallas')

    n = int(tv.locator('.dn-diapo-n').inner_text().split('/')[1])
    # Todos los pasos: en la tele cabe todo (sin scroll, nada cortado); con TUT_CAPTURAS=1, además, capturas
    admin.select_option('[data-panel=tutorial] [data-tut=seccion]', 'Introducción')
    letras = []
    for i in range(n):
        expect(tv.locator(f'[data-diapo="{i}"]')).to_be_visible()
        expect(ana.locator(f'[data-diapo="{i}"]')).to_be_visible()
        tv.wait_for_timeout(60)
        r = tv.evaluate('''() => {
          const d = document.scrollingElement, f = [];
          if (d.scrollHeight > innerHeight + 1 || d.scrollWidth > innerWidth + 1) f.push('scroll');
          const lz = document.querySelector('.tele-lienzo').getBoundingClientRect();
          if (lz.top < -1 || lz.left < -1 || lz.bottom > innerHeight + 1 || lz.right > innerWidth + 1) f.push('lienzo fuera');
          for (const el of document.querySelectorAll('.dn-tut-tele .dn-diapo, .dn-tut-tele .dn-diapo-texto, .dn-tut-tele .dn-diapo-cuerpo'))
            if (el.scrollHeight > el.clientHeight + 1) f.push('cortado ' + el.className);
          const h2 = document.querySelector('.dn-tut-tele h2');
          if (h2.scrollWidth > h2.clientWidth + 1) f.push('título ancho');
          return { f, tam: getComputedStyle(document.querySelector('.dn-tut-tele .dn-diapo-texto')).fontSize };
        }''')
        letras.append(r['tam'])
        if r['f']: errors.append(f'tele, paso {i + 1}: {r["f"]}')
        if TODAS:
            tv.screenshot(path=f'{SHOTS}/tut-tele-{i + 1:02d}.png')
            ana.evaluate('window.scrollTo(0, 0)')
            if i == 0: ana.add_style_tag(content='.top{position:static !important}')
            ana.screenshot(path=f'{SHOTS}/tut-movil-{i + 1:02d}.png', full_page=True)
        if i < n - 1: admin.click('[data-panel=tutorial] [data-tut=sig]')
    print('letra del texto en la tele (px del lienzo):', sorted(set(letras), key=lambda x: float(x[:-2])))
    if TODAS:
        admin.add_style_tag(content='.top{position:static !important}')  # cabecera fija fuera de la captura de página entera
        admin.screenshot(path=f'{SHOTS}/tut-admin.png', full_page=True)

    # Terminar: la sala vuelve a espera con el modo Partida
    admin.locator('[data-panel=tutorial] button', has_text='Terminar el tutorial').click()
    admin.locator('[data-panel=tutorial] button', has_text='¿Volver a la sala').click()
    expect(admin.locator('[data-opt=modo]')).to_have_value('partida')
    expect(admin.locator('[data-act=launch]')).to_have_text('Lanzar partida')
    expect(ana.locator('.room, .seats').first).to_be_visible()
    br.close()

if errors:
    print('\n'.join(errors)); sys.exit(1)
print(f'partida_dune_tutorial: OK ({n} pasos)')
