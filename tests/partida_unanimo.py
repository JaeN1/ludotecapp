"""Unánimo: partida completa a 4 con tele (sinónimos, despistes, reabrir, recarga) y una carta a 12 para ver que cabe en la tele.

Uso:  npm run build && npx vite preview --port 4175
      python tests/partida_unanimo.py http://localhost:4175/ [carpeta_capturas]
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
    p.on('console', lambda m: errors.append(f'{name}: {m.text}') if m.type == 'error' and 'unanimo' in m.text else None)
    p.goto(BASE); p.evaluate("localStorage.removeItem('biblioteca-nombre')")
    p.goto(url); p.reload()
    p.fill('input[name=name]', name); p.click('button:has-text("Entrar")')
    return p

def sala(br, nombres, opciones={}):
    ctx = br.new_context(viewport={'width': 390, 'height': 844})
    admin = person(ctx, 'Org')
    admin.click('text=Iniciar sesión'); admin.fill('input[name=user]', 'org'); admin.fill('input[name=pass]', 'demo')
    admin.click('.dialog button[type=submit]'); expect(admin.locator('.badge-admin')).to_be_visible()
    admin.click('.game-open[data-juego="unanimo"]'); admin.click('[data-open="unanimo"]')
    code = admin.locator('.room .code').inner_text().strip()
    tv = person(ctx, 'TV', BASE + f'#/pantalla/{code}', vp={'width': 1280, 'height': 720})
    admin.locator('.room .screen-row button', has_text='Activar').click()
    expect(tv.locator('.board-code')).to_have_text(code)
    P = {}
    for n in nombres:
        P[n] = person(ctx, n); P[n].click('.room [data-sit=J]')
        expect(P[n].locator('.room .seat-J')).to_contain_text(n)
    for k, v in opciones.items(): admin.locator(f'.room [data-opt={k}]').select_option(v)
    admin.click('[data-act=launch]')
    for p in P.values(): expect(p.locator('.un-form')).to_be_visible()
    return ctx, admin, tv, P

def escribir(p, palabras):
    for i, w in enumerate(palabras): p.locator('.un-hueco input').nth(i).fill(w)
    p.click('[data-act=listo]')

def tocar(p, w): p.locator(f'button[data-mia="{w}"]').click()

def sin_scroll(tv, sel):
    """Nada se sale del lienzo de la tele ni de su caja"""
    malo = tv.evaluate("""(sel) => {
      const W = innerWidth, H = innerHeight, out = [];
      for (const e of document.querySelectorAll(sel)) { const r = e.getBoundingClientRect();
        if (r.left < -1 || r.top < -1 || r.right > W + 1 || r.bottom > H + 1) out.push('fuera ' + e.className + ' ' + e.textContent.slice(0, 30)); }
      for (const e of document.querySelectorAll('.un-tarjeta')) if (e.scrollHeight > e.clientHeight + 1) out.push('desborda ' + e.dataset.tarjeta + ' ' + e.scrollHeight + '>' + e.clientHeight);
      const cab = document.querySelector('.un-tele-cab').getBoundingClientRect(), c = document.querySelector('.un-tele-centro').getBoundingClientRect();
      if (c.bottom > cab.bottom + 1 || c.top < cab.top - 1) out.push('cabecera desborda');
      return out; }""", sel)
    assert not malo, malo

def jugar_carta(P, tv=None, maxp=200):
    """Termina la carta: cada uno dice su primera palabra libre y los demás pulsan «Yo también» si la app la reconoce"""
    uno = next(iter(P.values()))
    for _ in range(maxp):
        uno.wait_for_timeout(60)
        if uno.locator('[data-act=siguiente]').count(): return
        turno = uno.locator('[data-turno]').get_attribute('data-turno')
        p = P[turno]
        expect(p.locator('.un-mias.activa')).to_be_visible()
        p.locator('button.un-p.libre').first.click()
        expect(p.locator('[data-act=cerrar]')).to_be_visible()
        w = p.locator('[data-palabra]').inner_text()
        for n, q in P.items():
            if n == turno: continue
            expect(q.locator('[data-palabra]')).to_have_text(w)
            if q.locator('[data-act=yo-tambien]').count():
                q.click('[data-act=yo-tambien]'); expect(p.locator(f'[data-tambien="{n}"]')).to_be_visible()
        p.click('[data-act=cerrar]')
        expect(p.locator('[data-act=cerrar]')).to_have_count(0)
    raise AssertionError('la carta no acaba')

with sync_playwright() as pw:
    br = pw.chromium.launch()
    ctx, admin, tv, P = sala(br, ['Ana', 'Luis', 'Marta', 'Pepe'])
    ana, luis, marta, pepe = P.values()
    expect(tv.locator('.un-reloj')).to_be_visible()

    # ---- Carta 1: escribir (con recarga a medias) ----
    marta.locator('.un-hueco input').nth(0).fill('maletas'); marta.wait_for_timeout(900)
    marta.reload(); expect(marta.locator('.un-hueco input').nth(0)).to_have_value('maletas')
    ana.locator('.un-hueco input').nth(0).fill('123'); expect(ana.locator('.un-hueco em')).to_have_text('No valen números ni símbolos')
    escribir(ana, ['Maleta', 'hotel', 'avión', 'sol'])
    ana.click('[data-act=editar]'); escribir(ana, ['Maleta', 'hotel', 'avión', 'sol', 'mochila'])
    escribir(luis, ['valija', 'Avion', 'playa', 'hotel'])
    expect(tv.locator('[data-van="Ana"]')).to_contain_text('✓ 5')
    tv.screenshot(path=f'{SHOTS}/un-01-tele-escribir.png'); marta.screenshot(path=f'{SHOTS}/un-02-escribir.png')
    assert 'valija' not in tv.content() and 'valija' not in ana.content()
    escribir(marta, ['maletas', 'tren', 'avión', 'mapa'])
    escribir(pepe, ['maleta', 'dinero', 'tren', 'Hoteles'])

    # ---- «Yo he puesto maleta» ----
    expect(ana.locator('.un-mias.activa')).to_be_visible(); tocar(ana, 'Maleta')
    expect(tv.locator('[data-palabra]')).to_have_text('Maleta')
    expect(marta.locator('[data-act=yo-tambien]')).to_contain_text('maletas'); marta.click('[data-act=yo-tambien]')
    expect(luis.locator('[data-act=yo-tambien]')).to_have_count(0); tocar(luis, 'valija')
    expect(tv.locator('[data-tambien="Luis"]')).to_contain_text('valija')
    luis.screenshot(path=f'{SHOTS}/un-03-marcada.png'); ana.screenshot(path=f'{SHOTS}/un-04-dice.png')
    # La mesa no acepta «valija»… y luego sí
    ana.locator('[data-tambien="Luis"] button').click(); expect(tv.locator('[data-tambien="Luis"]')).to_have_count(0)
    tocar(luis, 'valija'); expect(ana.locator('[data-act=cerrar]')).to_contain_text('3 puntos')
    pepe.screenshot(path=f'{SHOTS}/un-05-yo-tambien.png')
    ana.click('[data-act=cerrar]')  # Pepe se ha despistado
    c = lambda n: tv.locator(f'[data-tarjeta="{n}"] li.acierto').first.evaluate('e => getComputedStyle(e).backgroundColor')
    expect(tv.locator('li.acierto')).to_have_count(3); assert c('Ana') == c('Luis') == c('Marta')
    pepe.click('[data-act=sumarme]'); expect(tv.locator('li.acierto')).to_have_count(4)
    expect(tv.locator('[data-tarjeta="Ana"] li.acierto small')).to_have_text('4')
    # Luis dice «playa»: nadie, tachada. La reabre y la vuelve a cerrar
    tocar(luis, 'playa'); luis.click('[data-act=cerrar]'); expect(tv.locator('li.sola')).to_have_count(1)
    luis.click('[data-act=reabrir]'); expect(tv.locator('[data-palabra]')).to_have_text('playa'); luis.click('[data-act=cerrar]')
    expect(tv.locator('[data-turno]')).to_have_attribute('data-turno', 'Marta')
    tocar(marta, 'tren'); pepe.click('[data-act=yo-tambien]'); expect(tv.locator('[data-tambien="Pepe"]')).to_be_visible()
    tv.screenshot(path=f'{SHOTS}/un-06-tele-decir.png'); sin_scroll(tv, '.un-tarjeta, .un-tele-centro *')
    marta.click('[data-act=cerrar]')
    jugar_carta(P)
    # maleta 4, hotel 3, avión 3 → Ana 10; tren 2
    for n, t in {'Ana': '10', 'Luis': '10', 'Marta': '9', 'Pepe': '9'}.items():
        expect(tv.locator(f'[data-tarjeta="{n}"] .un-total')).to_have_text(t)
    tv.wait_for_timeout(300)
    tv.screenshot(path=f'{SHOTS}/un-07-tele-fin-carta.png'); sin_scroll(tv, '.un-tarjeta, .un-tele-centro *')
    ana.screenshot(path=f'{SHOTS}/un-08-fin-carta.png', full_page=True)
    ana.click('[data-act=siguiente]')

    # ---- Carta 2: bonus. Carta 3: empate. Carta 4: desempate ----
    for p in P.values(): escribir(p, ['uno', 'dos', 'tres', 'cuatro'])
    expect(luis.locator('.un-mias.activa')).to_be_visible(); jugar_carta(P)
    expect(tv.locator('[data-tarjeta="Ana"] .un-total')).to_have_text('31')  # 10 + 16 + 5
    luis.click('[data-act=siguiente]')
    for p in P.values(): escribir(p, ['uno', 'dos'])
    jugar_carta(P)
    expect(ana.locator('[data-act=siguiente]')).to_have_text('Siguiente carta'); expect(tv.locator('.un-tele')).to_contain_text('Empate en cabeza')
    ana.click('[data-act=siguiente]'); expect(tv.locator('.un-tema')).to_contain_text('Desempate')
    escribir(ana, ['uno', 'dos']); escribir(luis, ['uno', 'tres']); escribir(marta, ['cinco', 'dos']); escribir(pepe, ['seis'])
    jugar_carta(P)
    ana.click('[data-act=siguiente]')
    expect(tv.locator('.un-gana')).to_have_text('¡Gana Ana!'); expect(pepe.locator('.winner')).to_be_visible()
    tv.screenshot(path=f'{SHOTS}/un-09-tele-final.png'); pepe.screenshot(path=f'{SHOTS}/un-10-final.png', full_page=True)
    ctx.close(); print('A 4: partida OK')

    # ---- A 12 con 60 s: se agota el tiempo y se envía solo ----
    N = ['Ana', 'Luis', 'Marta', 'Pepe', 'Carmen', 'Francisco Javier', 'Rocío', 'Dani', 'Elena', 'Maria del Carmen', 'Iván', 'Sofía']
    ctx, admin, tv, P = sala(br, N, {'tiempo': '60'})
    base = ['maleta', 'hotel', 'avión', 'playa', 'mochila', 'tren', 'pasaporte internacional', 'mapa']
    for k, p in enumerate(P.values()):
        ws = [w if (i + k) % 3 else f'{w[:12]} {k}x' for i, w in enumerate(base)]
        if k == 11:
            for i, w in enumerate(ws): p.locator('.un-hueco input').nth(i).fill(w)   # no pulsa «Ya está»
        else: escribir(p, ws)
    tv.screenshot(path=f'{SHOTS}/un-11-tele-12-escribir.png'); sin_scroll(tv, '.un-van li')
    expect(P['Ana'].locator('.un-mias.activa')).to_be_visible(timeout=75000)
    expect(tv.locator('[data-tarjeta="Sofía"] li.oculta')).to_have_count(8)
    for vuelta in range(8):
        turno = tv.locator('[data-turno]').get_attribute('data-turno'); p = P[turno]
        p.locator('button.un-p.libre').first.click(); expect(p.locator('[data-act=cerrar]')).to_be_visible()
        w = p.locator('[data-palabra]').inner_text()
        for n, q in P.items():
            if n == turno: continue
            expect(q.locator('[data-palabra]')).to_have_text(w)
            if vuelta == 7 and q.locator('button.un-p.libre').count(): q.locator('button.un-p.libre').first.click()  # peor caso: 11 sinónimos
            elif q.locator('[data-act=yo-tambien]').count(): q.click('[data-act=yo-tambien]')
        if vuelta == 7: tv.wait_for_timeout(400); tv.screenshot(path=f'{SHOTS}/un-12-tele-12.png'); sin_scroll(tv, '.un-tarjeta, .un-tele-centro *')
        p.click('[data-act=cerrar]'); expect(p.locator('[data-act=cerrar]')).to_have_count(0)
    p = P['Ana']
    jugar_carta(P); tv.wait_for_timeout(500)
    tv.screenshot(path=f'{SHOTS}/un-13-tele-12-fin.png'); sin_scroll(tv, '.un-tarjeta, .un-tele-centro *')
    print('A 12: cabe en la tele')
    print('Errores de página:', errors or 'ninguno')
    assert not errors
    br.close()
print('Unánimo: partida OK')
