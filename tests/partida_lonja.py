"""Lonja: partida entera a dos móviles con tele, y otra con «Ver lo del rival» en la que uno abandona.
Comprueba que ni la tele ni el rival ven cajas, hielo o euros ajenos si van ocultos, que los botones hacen lo que dicen,
que el móvil cabe a lo ancho y que en la tele nunca hay scroll.

Uso:  npm run build && npx vite preview --port 4175
      python tests/partida_lonja.py http://localhost:4175/ [carpeta_capturas]      (LO_SEED=n para variar)
"""
import sys, os, random, re
from playwright.sync_api import sync_playwright, expect

BASE = (sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:4175/') + '?demo'
SHOTS = sys.argv[2] if len(sys.argv) > 2 else 'tests/capturas'
os.makedirs(SHOTS, exist_ok=True)
random.seed(int(os.environ.get('LO_SEED', 4)))
errors = []
visto = {'comprar': 0, 'cambiar': 0, 'picar': 0, 'vender': 0, 'servir': 0, 'jornadas': 0, 'turnos': 0}
TAMANOS = [(960, 540), (1280, 720), (1920, 1080), (1920, 1200), (1024, 768)]

MEDIR = """() => {
  const d = document.scrollingElement, r = [];
  if (d.scrollHeight > innerHeight + 1 || d.scrollWidth > innerWidth + 1) r.push(`scroll ${d.scrollWidth}x${d.scrollHeight}`);
  const b = document.querySelector('.tele-lienzo').getBoundingClientRect();
  if (b.left < -1 || b.top < -1 || b.right > innerWidth + 1 || b.bottom > innerHeight + 1) r.push('lienzo fuera');
  for (const el of document.querySelectorAll('.lo-tele-top, .lo-tele-top > span, .lo-pizarra, .lo-precios, .lo-cinta, .lo-encargos, .lo-encargo, .lo-enc-nombre, .lo-tele-centro, .lo-puesto, .lo-tele-carga, .lo-tele-fin')) {
    if (el.scrollHeight > el.clientHeight + 3 || el.scrollWidth > el.clientWidth + 3) r.push(`cortado ${el.className || el.textContent} ${el.scrollWidth}x${el.scrollHeight} > ${el.clientWidth}x${el.clientHeight}`);
  }
  return r;
}"""
ANCHO = """() => {
  const r = [];
  if (document.scrollingElement.scrollWidth > innerWidth) r.push(`scroll a lo ancho ${document.scrollingElement.scrollWidth}`);
  for (const el of document.querySelectorAll('.lo-caja small, .lo-encargo, .lo-enc-nombre, .lo-datos, .lo-nums, .lo-botones .btn'))
    if (el.scrollWidth > el.clientWidth + 1 && el.clientWidth) r.push(`cortado ${el.className} «${el.textContent}» ${el.scrollWidth} > ${el.clientWidth}`);
  // Al bajar del todo se ve la mesa entera: de los jugadores a los botones
  const m = document.querySelector('main.lo .lo-jugadores'), a = document.querySelector('.lo-accion');
  if (m && a) { const alto = a.getBoundingClientRect().height, c = document.querySelector('.lo-camion').getBoundingClientRect();
    const falta = c.bottom - m.getBoundingClientRect().top + alto + 6 - innerHeight; if (falta > 0) r.push(`no cabe de alto por ${falta.toFixed(0)}px`); }
  return r;
}"""

def mirar(tv, nombre, captura=False):
    for w, h in TAMANOS:
        tv.set_viewport_size({'width': w, 'height': h})
        tv.evaluate('() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(r, 30))))')
        fallos = tv.evaluate(MEDIR)
        if fallos: errors.append(f'tele {nombre} {w}x{h}: {fallos}')
    if captura:
        tv.set_viewport_size({'width': 1920, 'height': 1080}); tv.wait_for_timeout(600); tv.screenshot(path=f'{SHOTS}/lo-tele-{nombre}.png')
    tv.set_viewport_size({'width': 1280, 'height': 720}); tv.wait_for_timeout(40)

def movil(p, nombre, captura=False):
    for w, h in [(360, 640), (390, 664), (390, 844)]:
        p.set_viewport_size({'width': w, 'height': h}); p.wait_for_timeout(40)
        fallos = p.evaluate(ANCHO)
        if fallos: errors.append(f'móvil {nombre} {w}: {fallos}')
        if captura: p.wait_for_timeout(500); p.screenshot(path=f'{SHOTS}/lo-movil-{nombre}-{w}.png')

def person(ctx, name, url=BASE, vp={'width': 390, 'height': 844}):
    p = ctx.new_page(); p.set_viewport_size(vp)
    p.on('pageerror', lambda e: errors.append(f'{name}: {e}'))
    p.on('console', lambda m: errors.append(f'{name} (consola): {m.text}') if m.type == 'error' else None)
    p.goto(BASE); p.evaluate("localStorage.removeItem('biblioteca-nombre')")
    p.goto(url); p.reload()
    p.fill('input[name=name]', name); p.click('button:has-text("Entrar")')
    return p

def abrir(ctx, admin, opciones, nombres):
    admin.goto(BASE)
    admin.click('.game-open[data-juego="lonja"]')
    antes = admin.locator('.room.room-open').count()
    admin.click('[data-open="lonja"]')
    expect(admin.locator('.room.room-open')).to_have_count(antes + 1)
    sala = admin.locator('.room.room-open').first  # en espera y la más nueva, arriba
    code = sala.locator('.code').inner_text().strip()
    for o in opciones: sala.locator(f'[data-opt={o}]').click()
    tv = person(ctx, 'TV', BASE + f'#/pantalla/{code}', vp={'width': 1280, 'height': 720})
    sala.locator('.screen-row button', has_text='Activar').click()
    expect(tv.locator('.board-code')).to_have_text(code)
    P = {}
    for n in nombres:
        P[n] = person(ctx, n, BASE + f'#/sala/{code}'); P[n].click('[data-sit=J]')
        expect(P[n].locator('.seat-J')).to_contain_text(n)
    admin.goto(BASE + f'#/sala/{code}'); admin.click('[data-act=launch]')
    expect(tv.locator('.lo-puesto.turno')).to_have_count(1)
    return code, tv, P

turno = lambda tv: tv.locator('.lo-puesto.turno').get_attribute('data-puesto')
letras = lambda loc: loc.evaluate_all('els => els.map((e) => e.dataset.caja)')
euros = lambda p: int(re.sub(r'\D', '', p.locator('.lo-jugador[data-jugador] [data-dinero]').last.inner_text()))
hielo = lambda p: int(re.sub(r'\D', '', p.locator('[data-hielo]').last.inner_text()))
pega = lambda p: p.locator('[data-pega]').count() > 0

def jugar(p, tv, quien):
    """Una jugada razonable con los botones de verdad. Comprueba el efecto."""
    antes = (letras(p.locator('.lo-camion .lo-caja')), letras(p.locator('.lo-goma .lo-caja')), euros(p), hielo(p))
    mano, cinta, e0, h0 = antes
    hecho = None
    listos = p.locator('button.lo-encargo.listo')
    if listos.count():
        listos.first.click(); hecho = 'servir'
        paga = int(re.sub(r'\D', '', listos.first.locator('b').inner_text()))
    if not hecho and (len(mano) >= 7 or random.random() < .25):
        at = p.locator('[data-atajo]')
        if at.count():
            i = max(range(at.count()), key=lambda k: int(re.sub(r'\D', '', at.nth(k).locator('b').inner_text())))
            paga = int(re.sub(r'\D', '', at.nth(i).locator('b').inner_text())); at.nth(i).click(); hecho = 'vender'
    if not hecho and len(mano) >= 4 and random.random() < .3:
        fuera = [i for i, c in enumerate(cinta) if c not in mano[-2:]][:2]
        if len(fuera) == 2:
            for i in fuera: p.click(f'[data-sitio="{i}"]')
            for i in (len(mano) - 1, len(mano) - 2): p.click(f'[data-mia="{i}"]')
            hecho = 'cambiar'
    if not hecho and len(mano) < 8:
        for i in random.sample(range(5), 5):
            p.click(f'[data-sitio="{i}"]')
            if not pega(p): hecho = 'comprar'; break
            p.click('[data-act=quitar]')
    if not hecho: hecho = 'picar'
    if hecho == 'picar':
        if p.locator('[data-act=picar]').is_disabled():
            p.locator('[data-atajo]').first.click(); paga = None; hecho = 'vender'; p.click('[data-act=hacer]')
        else: p.click('[data-act=picar]')
    else: p.click('[data-act=hacer]')
    visto[hecho] += 1; visto['turnos'] += 1
    expect(p.locator('.lo-accion[data-turno=rival], .lo-final')).to_have_count(1)
    if p.locator('.lo-final').count(): return
    mano2, e1, h1 = letras(p.locator('.lo-camion .lo-caja')), euros(p), hielo(p)
    if hecho in ('vender', 'servir') and paga is not None: assert e1 == e0 + paga, (hecho, e0, paga, e1)
    if hecho == 'comprar': assert len(mano2) == len(mano) + 1 and h1 <= h0
    if hecho == 'cambiar': assert len(mano2) == len(mano) and mano2 != mano and h1 == h0
    if hecho == 'picar': assert h1 == min(6, h0 + 3) and mano2 == mano
    expect(tv.locator(f'[data-puesto="{quien}"] .lo-caja')).to_have_count(len(mano2))

def ocultos(tv, P):
    """Nada de las cajas del rival, ni su hielo ni sus euros"""
    assert tv.locator('.lo-tele-carga [data-caja]').count() == 0, 'la tele no enseña las cajas'
    for p in P.values(): assert p.locator('[data-dinero]').count() == 1 and p.locator('[data-hielo]').count() == 1, 'solo lo mío'
    assert tv.locator('.lo-tele-euros').count() == 0

with sync_playwright() as pw:
    br = pw.chromium.launch(); ctx = br.new_context()
    admin = person(ctx, 'Admin', vp={'width': 1100, 'height': 900})
    admin.click('text=Iniciar sesión'); admin.fill('input[name=user]', 'org'); admin.fill('input[name=pass]', 'demo')
    admin.click('form button[type=submit]')
    expect(admin.locator('text=Iniciar sesión')).to_have_count(0)

    # ---- 1. Partida entera, con lo del rival oculto ----
    code, tv, P = abrir(ctx, admin, [], ['Francisco José Rguez', 'Eva'])
    n = 0
    while tv.locator('.lo-tele-fin h1', has_text='¡Gana').count() == 0:
        if tv.locator('.lo-tele-fin').count():
            visto['jornadas'] += 1
            mirar(tv, 'jornada', visto['jornadas'] == 1)
            for k, p in P.items(): expect(p.locator('.lo-final')).to_be_visible(); movil(p, f'jornada-{k[:3]}', visto['jornadas'] == 1)
            random.choice(list(P.values())).click('[data-act=siguiente]')
            expect(tv.locator('.lo-puesto.turno')).to_have_count(1); continue
        q = turno(tv); p = P[q]
        expect(p.locator('.lo-accion[data-turno=mio]')).to_have_count(1)
        n += 1
        if n in (1, 12): ocultos(tv, P)
        if n % 9 == 1: mirar(tv, f'turno{n}', n in (1, 19)); movil(p, f'turno{n}', n in (1, 19))
        jugar(p, tv, q)
        assert n < 400
    visto['jornadas'] += 1
    mirar(tv, 'fin', True)
    gana = tv.locator('.lo-tele-fin').get_attribute('data-gana')
    for k, p in P.items(): expect(p.locator('.lo-final h1')).to_have_text('¡Has ganado!' if k == gana else f'¡Gana {gana}!')
    movil(P[gana], 'fin', True)

    # ---- 2. Otra en la misma sala: elegir y arrepentirse, avisos, empezar de nuevo la jornada ----
    P['Eva'].click('[data-act=volver]')
    admin.goto(BASE + f'#/sala/{code}'); admin.click('[data-act=launch]')
    expect(tv.locator('.lo-puesto.turno')).to_have_count(1)
    otro = P[[k for k in P if k != turno(tv)][0]]; yo = P[turno(tv)]
    otro.click('[data-sitio="0"]'); expect(otro.locator('[data-act=hacer]')).to_be_disabled(); expect(otro.locator('[data-act=hacer]')).to_have_text('Espera tu turno')
    cinta = letras(yo.locator('.lo-goma .lo-caja'))
    j = next((i for i in range(1, 5) if cinta[i] != cinta[0]), None)
    if j:
        yo.click('[data-sitio="0"]'); yo.click(f'[data-sitio="{j}"]')
        expect(yo.locator('[data-pega]')).to_contain_text('distintas'); expect(yo.locator('[data-act=hacer]')).to_be_disabled()
        yo.screenshot(path=f'{SHOTS}/lo-movil-aviso.png')
        yo.click('[data-act=quitar]')
    expect(yo.locator('.lo-caja.sel')).to_have_count(0)
    admin.reload()
    admin.locator('.seat-J li', has_text='Eva').locator('button', has_text='Expulsar').click()
    admin.locator('.seat-J li', has_text='Eva').locator('button', has_text='¿Expulsar').click()
    expect(tv.locator('.board-code')).to_have_text(code)
    for q in [tv, *P.values()]: q.close()

    # ---- 3. Con «Ver lo del rival» ----
    code, tv, P = abrir(ctx, admin, ['verRival'], ['Hugo', 'Gema'])
    for _ in range(14):
        q = turno(tv); expect(P[q].locator('.lo-accion[data-turno=mio]')).to_have_count(1); jugar(P[q], tv, q)
    assert tv.locator('.lo-tele-euros').count() == 2 and P['Hugo'].locator('[data-dinero]').count() == 2
    assert tv.locator('.lo-tele-carga [data-caja]').count() == 0
    mirar(tv, 'visible', True); movil(P['Hugo'], 'visible', True)
    # El organizador también juega y puede empezar de nuevo la jornada
    for q in [tv, *P.values()]: q.close()
    admin.goto(BASE); admin.click('.game-open[data-juego="lonja"]')
    antes = admin.locator('.room.room-open').count(); admin.click('[data-open="lonja"]')
    expect(admin.locator('.room.room-open')).to_have_count(antes + 1)
    code = admin.locator('.room.room-open .code').first.inner_text().strip()
    ines = person(ctx, 'Inés', BASE + f'#/sala/{code}'); ines.click('[data-sit=J]')
    admin.goto(BASE + f'#/sala/{code}'); admin.click('[data-sit=J]')
    expect(admin.locator('.seat-J')).to_contain_text('Inés'); admin.click('[data-act=launch]')
    expect(admin.locator('.lo-camion .lo-caja')).to_have_count(3)
    quien = admin if admin.locator('.lo-accion[data-turno=mio]').count() else ines
    quien.click('[data-act=picar]'); expect(quien.locator('.lo-accion[data-turno=rival]')).to_have_count(1)
    admin.click('text=Empezar de nuevo esta jornada'); admin.click('text=¿Empezar de nuevo la jornada?')
    expect(quien.locator('.lo-accion[data-turno=mio]')).to_have_count(1); assert hielo(quien) == 2
    br.close()

print('Visto:', visto)
assert all(visto[k] for k in ('comprar', 'cambiar', 'vender', 'servir')), 'faltan casos: prueba otra LO_SEED'
if errors:
    print('\n'.join(errors)); sys.exit(1)
print('partida_lonja: OK')
