"""Dibujo telefónico: partida completa a 4 con tele (elegir palabra, dibujar con el dedo, deshacer, recargar con el
borrador, adivinar, entregar en blanco) y galería entera; luego el reparto a 5 (impar: el dueño no dibuja).

Uso:  npm run build && npx vite preview --port 4175
      python tests/partida_dibujo.py http://localhost:4175/ [carpeta_capturas]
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
    p.on('console', lambda m: errors.append(f'{name}: {m.text}') if m.type == 'error' and 'dibujo' in m.text else None)
    p.goto(BASE); p.evaluate("localStorage.removeItem('biblioteca-nombre')")
    p.goto(url); p.reload()
    p.fill('input[name=name]', name); p.click('button:has-text("Entrar")')
    return p

def sala(br, nombres):
    ctx = br.new_context(viewport={'width': 390, 'height': 844})
    admin = person(ctx, 'Org')
    admin.click('text=Iniciar sesión'); admin.fill('input[name=user]', 'org'); admin.fill('input[name=pass]', 'demo')
    admin.click('.dialog button[type=submit]'); expect(admin.locator('.badge-admin')).to_be_visible()
    admin.click('.game-open[data-juego="dibujo-telefonico"]'); admin.click('[data-open="dibujo-telefonico"]')
    code = admin.locator('.room .code').inner_text().strip()
    tv = person(ctx, 'TV', BASE + f'#/pantalla/{code}', vp={'width': 1280, 'height': 720})
    admin.locator('.room .screen-row button', has_text='Activar').click()
    expect(tv.locator('.board-code')).to_have_text(code)
    P = {}
    for n in nombres:
        P[n] = person(ctx, n); P[n].click('.room [data-sit=J]')
        expect(P[n].locator('.room .seat-J')).to_contain_text(n)
    admin.click('[data-act=launch]')
    for p in P.values(): expect(p.locator('.dt-opcion')).to_have_count(3)
    return ctx, admin, tv, P

def trazo(p, pts):
    box = p.locator('.dt-activo canvas').bounding_box()
    x0, y0, w = box['x'], box['y'], box['width']
    p.mouse.move(x0 + pts[0][0] * w, y0 + pts[0][1] * w); p.mouse.down()
    for x, y in pts[1:]: p.mouse.move(x0 + x * w, y0 + y * w, steps=6)
    p.mouse.up()

def dibujar(p, k=0):
    trazo(p, [(.2, .2), (.8, .2), (.8, .8), (.2, .8), (.2, .2)])
    trazo(p, [(.3 + .05 * k, .5), (.5, .3), (.7, .5)])
    expect(p.locator('.dt-activo canvas')).to_have_attribute('data-trazos', '2')

def paso(tv, n):
    expect(tv.locator('[data-fase]')).to_have_attribute('data-fase', f'p{n}')

def sin_scroll(tv):
    malo = tv.evaluate("""() => {
      const W = innerWidth, H = innerHeight, out = [];
      for (const e of document.querySelectorAll('.dt-tele *')) { const r = e.getBoundingClientRect();
        if (r.width && (r.left < -1 || r.top < -1 || r.right > W + 1 || r.bottom > H + 1)) out.push('fuera ' + e.className + ' ' + e.textContent.slice(0, 30)); }
      return out; }""")
    assert not malo, malo

with sync_playwright() as pw:
    br = pw.chromium.launch()
    N = ['Ana', 'Beto', 'Carla', 'Dani']
    ctx, admin, tv, P = sala(br, N)
    paso(tv, 0)
    P['Ana'].screenshot(path=f'{SHOTS}/dt-01-elegir.png', full_page=True)
    elegida = {}
    for n, p in P.items():
        if n == 'Beto': p.click('[data-act=otras]')
        o = p.locator('.dt-opcion').first; elegida[n] = o.inner_text(); o.click(); p.click('[data-act=listo]')
    assert len(set(elegida.values())) == 4, elegida

    # Página 1 (par): cada uno dibuja su palabra
    paso(tv, 1)
    for n, p in P.items(): expect(p.locator('[data-te-llega]')).to_have_text(elegida[n])
    dibujar(P['Ana'])
    P['Ana'].click('[data-act=deshacer]'); expect(P['Ana'].locator('.dt-activo canvas')).to_have_attribute('data-trazos', '1')
    P['Ana'].reload(); expect(P['Ana'].locator('.dt-activo canvas')).to_have_attribute('data-trazos', '1')  # el borrador sigue
    trazo(P['Ana'], [(.1, .9), (.9, .1)])
    P['Ana'].screenshot(path=f'{SHOTS}/dt-02-dibujar.png', full_page=True)
    for k, n in enumerate(N):
        if n != 'Ana': dibujar(P[n], k)
    for n in N: P[n].click('[data-act=listo]')
    tv.screenshot(path=f'{SHOTS}/dt-03-tele-jugar.png')

    # Página 2: adivinar el dibujo del anterior
    paso(tv, 2)
    expect(P['Beto'].locator('.dt-paso .dt-dibujo canvas')).to_be_visible()
    assert elegida['Ana'] not in P['Beto'].locator('main').inner_text(), 'no se ve la palabra de antes'
    for n in N: P[n].fill('input[name=respuesta]', f'Cosa de {n}'); P[n].click('[data-act=listo]')
    P['Beto'].screenshot(path=f'{SHOTS}/dt-04-adivinar.png', full_page=True)

    # Página 3: dibujar lo que escribió el anterior (en el mismo cuaderno). Carla entrega en blanco.
    paso(tv, 3)
    textos = {n: P[n].locator('[data-te-llega]').inner_text() for n in N}
    assert sorted(textos.values()) == sorted(f'Cosa de {n}' for n in N), textos
    for n in N:
        if n == 'Carla':
            P[n].locator('button', has_text='Entregar en blanco').click(); P[n].locator('button.danger').click()
        else:
            dibujar(P[n]); P[n].click('[data-act=listo]')

    # Página 4: el último escribe. A Dani le llega la página en blanco de Carla: ve la de antes
    paso(tv, 4)
    blanco = [n for n in N if P[n].locator('text=se quedó en blanco').count() or P[n].locator('[data-te-llega]').count()]
    assert len(blanco) == 1, blanco
    for n in N: P[n].fill('input[name=respuesta]', f'Final de {n}'); P[n].click('[data-act=listo]')

    # Galería
    expect(tv.locator('.dt-tele-cab h1')).to_have_text('El cuaderno de Ana')
    expect(tv.locator('.dt-hoja.tele')).to_have_count(1); expect(tv.locator('.dt-hoja.tele .dt-texto')).to_have_text(elegida['Ana'])
    for i in range(4): P['Dani'].click('[data-act=siguiente]'); expect(tv.locator('.dt-hoja.tele')).to_have_count(i + 2)
    expect(tv.locator('.dt-hoja.tele canvas')).to_have_count(1); expect(tv.locator('.dt-blanco')).to_have_count(1)  # la de Carla
    tv.wait_for_timeout(300); tv.screenshot(path=f'{SHOTS}/dt-05-tele-galeria.png'); sin_scroll(tv)
    P['Ana'].screenshot(path=f'{SHOTS}/dt-06-galeria.png', full_page=True)
    P['Ana'].click('[data-act=anterior]'); expect(tv.locator('.dt-hoja.tele')).to_have_count(4)
    P['Ana'].click('[data-act=siguiente]')
    for _ in range(15): P['Beto'].click('[data-act=siguiente]'); P['Beto'].wait_for_timeout(80)
    expect(tv.locator('.dt-tele-cab h1')).to_have_text('El cuaderno de Dani')
    expect(tv.locator('.dt-blanco')).to_have_count(0)
    P['Beto'].click('[data-act=siguiente]')
    expect(tv.locator('.dt-resumen li')).to_have_count(4)
    expect(tv.locator('.dt-resumen')).to_contain_text(elegida['Ana'])
    tv.screenshot(path=f'{SHOTS}/dt-07-tele-fin.png'); sin_scroll(tv)
    P['Ana'].click('[data-act=otra]'); paso(tv, 0)
    ctx.close(); print('A 4: partida OK')

    # ---- A 5 (impar): la palabra la dibuja el siguiente; 4 páginas ----
    N = ['Ana', 'Beto', 'Carla', 'Dani', 'Eva']
    ctx, admin, tv, P = sala(br, N)
    elegida = {}
    for n, p in P.items():
        o = p.locator('.dt-opcion').first; elegida[n] = o.inner_text(); o.click(); p.click('[data-act=listo]')
    paso(tv, 1)
    for i, n in enumerate(N): expect(P[n].locator('[data-te-llega]')).to_have_text(elegida[N[i - 1]])
    ctx.close(); print('A 5: reparto OK')
    br.close()

assert not errors, errors
print('Dibujo telefónico: todo OK')
