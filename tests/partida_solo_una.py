"""Solo una: partida completa a 4 con tele (pistas repetidas, tachar a mano, acierto, fallo, darla por buena, paso,
otra palabra, recarga) y una carta a 3 con dos pistas cada uno. Comprueba que ni la tele ni quien adivina ven
la palabra ni las pistas antes de tiempo.

Uso:  npm run build && npx vite preview --port 4175
      python tests/partida_solo_una.py http://localhost:4175/ [carpeta_capturas]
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
    p.on('console', lambda m: errors.append(f'{name}: {m.text}') if m.type == 'error' and 'solo-una' in m.text else None)
    p.goto(BASE); p.evaluate("localStorage.removeItem('biblioteca-nombre')")
    p.goto(url); p.reload()
    p.fill('input[name=name]', name); p.click('button:has-text("Entrar")')
    return p

def sala(br, nombres):
    ctx = br.new_context(viewport={'width': 390, 'height': 844})
    admin = person(ctx, 'Org')
    admin.click('text=Iniciar sesión'); admin.fill('input[name=user]', 'org'); admin.fill('input[name=pass]', 'demo')
    admin.click('.dialog button[type=submit]'); expect(admin.locator('.badge-admin')).to_be_visible()
    admin.click('.game-open[data-juego="solo-una"]'); admin.click('[data-open="solo-una"]')
    code = admin.locator('.room .code').inner_text().strip()
    tv = person(ctx, 'TV', BASE + f'#/pantalla/{code}', vp={'width': 1280, 'height': 720})
    admin.locator('.room .screen-row button', has_text='Activar').click()
    expect(tv.locator('.board-code')).to_have_text(code)
    P = {}
    for n in nombres:
        P[n] = person(ctx, n); P[n].click('.room [data-sit=J]')
        expect(P[n].locator('.room .seat-J')).to_contain_text(n)
    admin.click('[data-act=launch]')
    return ctx, admin, tv, P

def adivina(P):
    for _ in range(50):
        for n, p in P.items():
            if p.locator('.su-num').count(): return n  # solo quien adivina ve los números al empezar la carta
        p.wait_for_timeout(100)
    raise AssertionError('nadie adivina')

def confirmar(p, label):
    """Los botones de confirmar se pulsan dos veces (la segunda, ya en rojo)"""
    p.locator('button', has_text=label).click(); p.locator('button.danger').click()

def escribir(p, *pistas):
    for i, t in enumerate(pistas): p.fill(f'.su-form input[name=pista{i}]', t)
    p.click('[data-act=enviar]'); expect(p.locator('.su-enviada, [data-act=ensenar]')).to_be_visible()

def secreto(p, palabra, pistas=()):
    """Ni la palabra ni las pistas en esa pantalla"""
    txt = p.locator('body').inner_text()
    assert palabra not in txt, f'se ve la palabra «{palabra}»'
    for t in pistas: assert t not in txt, f'se ve la pista «{t}»'

def sin_scroll(tv):
    malo = tv.evaluate("""() => {
      const W = innerWidth, H = innerHeight, out = [];
      for (const e of document.querySelectorAll('.su-tele *')) { const r = e.getBoundingClientRect();
        if (r.width && (r.left < -1 || r.top < -1 || r.right > W + 1 || r.bottom > H + 1)) out.push('fuera ' + e.className + ' ' + e.textContent.slice(0, 30)); }
      return out; }""")
    assert not malo, malo

def carta(P, tv, pistas, respuesta=None, revisar=None):
    """Juega una carta: elige, cada uno escribe su pista, se revisa y quien adivina responde (None = pasa; True = la palabra)"""
    a = adivina(P); g = P[a]; otros = [n for n in P if n != a]
    g.click('[data-num="3"]')
    w = P[otros[0]].locator('[data-palabra]').inner_text()
    for n, t in zip(otros, pistas): escribir(P[n], *([t] if isinstance(t, str) else t))
    expect(P[otros[0]].locator('[data-act=ensenar]')).to_be_visible()
    secreto(g, w, [t for t in pistas if isinstance(t, str)]); secreto(tv, w, [t for t in pistas if isinstance(t, str)])
    if revisar: revisar(P[otros[0]])
    P[otros[0]].click('[data-act=ensenar]')
    if respuesta is None:
        confirmar(g, 'Paso')
    else:
        g.fill('.su-form input[name=respuesta]', w if respuesta is True else respuesta); g.click('[data-act=adivinar]')
    expect(tv.locator('[data-resultado]')).to_be_visible()
    return a, w

with sync_playwright() as pw:
    br = pw.chromium.launch()
    ctx, admin, tv, P = sala(br, ['Ana', 'Beto', 'Carla', 'Dani'])
    expect(tv.locator('.su-tele-fase')).to_contain_text('elige un número')
    a = adivina(P); g = P[a]; otros = [n for n in P if n != a]
    expect(P[otros[0]].locator('.su-espera')).to_contain_text('eligiendo')
    g.screenshot(path=f'{SHOTS}/su-01-elegir.png', full_page=True)
    g.click('[data-num="2"]')
    w0 = P[otros[0]].locator('[data-palabra]').inner_text()
    # «No la conocemos»: sale otra
    confirmar(P[otros[1]], 'No la conocemos')
    expect(P[otros[0]].locator('[data-palabra]')).not_to_have_text(w0)
    w = P[otros[0]].locator('[data-palabra]').inner_text()
    # Dos iguales («Sol» y «soles») y una que se tacha a mano
    escribir(P[otros[0]], 'Sol')
    P[otros[1]].reload(); escribir(P[otros[1]], 'soles')
    expect(tv.locator(f'[data-van="{otros[0]}"]')).to_have_class('ok')
    secreto(tv, w, ['Sol']); secreto(g, w, ['Sol'])
    tv.screenshot(path=f'{SHOTS}/su-02-tele-pistas.png'); P[otros[2]].screenshot(path=f'{SHOTS}/su-03-pista.png', full_page=True)
    escribir(P[otros[2]], 'Pista')
    r = P[otros[0]]
    expect(r.locator('[data-pista="Sol"]')).to_have_class('su-pista tachada')
    expect(r.locator('[data-pista="soles"]')).to_have_class('su-pista tachada')
    r.click('[data-pista="soles"]'); expect(r.locator('[data-pista="soles"]')).to_have_class('su-pista')  # se recupera
    P[otros[2]].click('[data-pista="soles"]'); expect(r.locator('[data-pista="soles"]')).to_have_class('su-pista tachada')
    expect(r.locator('[data-act=ensenar]')).to_contain_text('Enseñar 1 pista')
    r.screenshot(path=f'{SHOTS}/su-04-revisar.png', full_page=True)
    secreto(tv, w, ['Sol', 'Pista']); secreto(g, w, ['Sol', 'Pista'])
    r.click('[data-act=ensenar]')
    expect(tv.locator('[data-valida]')).to_have_text(['Pista']); expect(g.locator('[data-valida]')).to_have_text(['Pista'])
    secreto(tv, w); secreto(g, w)
    tv.screenshot(path=f'{SHOTS}/su-05-tele-adivinar.png'); sin_scroll(tv); g.screenshot(path=f'{SHOTS}/su-06-adivinar.png', full_page=True)
    g.fill('.su-form input[name=respuesta]', w.upper()); g.click('[data-act=adivinar]')
    expect(tv.locator('[data-resultado]')).to_have_attribute('data-resultado', 'acierto')
    expect(tv.locator('[data-aciertos]').first).to_have_attribute('data-aciertos', '1')
    tv.screenshot(path=f'{SHOTS}/su-07-tele-acierto.png'); sin_scroll(tv)
    g.click('[data-act=siguiente]')

    # Carta 2: fallo y «darla por buena»
    a2 = adivina(P); assert a2 != a, 'rota quien adivina'
    _, w2 = carta(P, tv, ['Qwx', 'Zyk', 'Jqv'], respuesta='zzz')
    expect(tv.locator('[data-resultado]')).to_have_attribute('data-resultado', 'fallo')
    expect(tv.locator('.su-castigo')).to_be_visible()
    expect(tv.locator('.su-marcador span').nth(1)).to_contain_text('10')
    otro = next(n for n in P if n != a2)
    confirmar(P[otro], 'Darla por buena')
    expect(tv.locator('[data-resultado]')).to_have_attribute('data-resultado', 'acierto')
    expect(tv.locator('.su-marcador span').nth(1)).to_contain_text('11')
    P[otro].click('[data-act=siguiente]')
    # Resto: aciertos hasta acabar
    for _ in range(20):
        if tv.locator('.su-final').count(): break
        carta(P, tv, ['Qwx', 'Zyk', 'Jqv'], respuesta=True)
        next(iter(P.values())).click('[data-act=siguiente]')
        expect(tv.locator('.su-final, .su-tele-fase:has-text("elige")')).to_be_visible()
    expect(tv.locator('.su-final')).to_have_text('13 de 13')
    tv.screenshot(path=f'{SHOTS}/su-08-tele-final.png'); sin_scroll(tv)
    P['Ana'].screenshot(path=f'{SHOTS}/su-09-final.png', full_page=True)
    P['Ana'].click('[data-act=otra]'); expect(tv.locator('.su-tele-fase')).to_contain_text('elige un número')
    ctx.close(); print('A 4: partida OK')

    # ---- A 3: dos pistas cada uno ----
    ctx, admin, tv, P = sala(br, ['Ana', 'Beto', 'Carla'])
    expect(tv.locator('.su-tele-fase')).to_contain_text('elige un número')
    a = adivina(P); P[a].click('[data-num="1"]')
    otros = [n for n in P if n != a]
    expect(P[otros[0]].locator('.su-form input')).to_have_count(2)
    escribir(P[otros[0]], 'rojo', 'azul'); escribir(P[otros[1]], 'Azul', 'verde')
    expect(P[otros[0]].locator('.su-pista.tachada')).to_have_count(2)
    P[otros[0]].click('[data-act=ensenar]')
    expect(tv.locator('[data-valida]')).to_have_text(['rojo', 'verde'])
    ctx.close(); print('A 3: dos pistas OK')
    br.close()

assert not errors, errors
print('Solo una: todo OK')
