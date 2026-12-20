"""Código Secreto: ronda completa a 4 con tele (aciertos, civil, regalo, pasar, recarga del jefe), otra ronda con
el asesino, y una ronda con un solo móvil por equipo y la pista en voz alta.

Uso:  npm run build && npx vite preview --port 4175
      python tests/partida_codigo.py http://localhost:4175/ [carpeta_capturas]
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
    p.on('console', lambda m: errors.append(f'{name}: {m.text}') if m.type == 'error' and 'codigo' in m.text else None)
    p.goto(BASE); p.evaluate("localStorage.removeItem('biblioteca-nombre')")
    p.goto(url); p.reload()
    p.fill('input[name=name]', name); p.click('button:has-text("Entrar")')
    return p

def sala(br, equipos, opciones={}):
    ctx = br.new_context(viewport={'width': 390, 'height': 844})
    admin = person(ctx, 'Org')
    admin.click('text=Iniciar sesión'); admin.fill('input[name=user]', 'org'); admin.fill('input[name=pass]', 'demo')
    admin.click('.dialog button[type=submit]'); expect(admin.locator('.badge-admin')).to_be_visible()
    admin.click('.game-open[data-juego="codigo-secreto"]'); admin.click('[data-open="codigo-secreto"]')
    code = admin.locator('.room .code').inner_text().strip()
    tv = person(ctx, 'TV', BASE + f'#/pantalla/{code}', vp={'width': 1280, 'height': 720})
    admin.locator('.room .screen-row button', has_text='Activar').click()
    expect(tv.locator('.board-code')).to_have_text(code)
    P = {}
    for t, nombres in equipos.items():
        for n in nombres:
            P[n] = person(ctx, n); P[n].click(f'.room [data-sit={t}]')
            expect(P[n].locator(f'.room .seat-{t}')).to_contain_text(n)
    for k, v in opciones.items():
        cb = admin.locator(f'.room [data-opt={k}]')
        cb.set_checked(v) if isinstance(v, bool) else cb.select_option(v)
    admin.click('[data-act=launch]')
    return ctx, admin, tv, P

def jefe_de(P, equipo):
    for n, p in P.items():
        if p.locator('.cs-rol').count() and 'jefe de espías' in p.locator('.cs-rol').inner_text() and f'Equipo {equipo}' in p.locator('.cs-rol').inner_text():
            return n
    raise AssertionError(f'no encuentro el jefe de {equipo}')

def clave(p):
    """Palabras sin destapar por color, vistas desde el móvil de un jefe"""
    expect(p.locator('.cs-carta.k-X')).to_have_count(1)
    out = {}
    for c in 'ABNX':
        out[c] = p.locator(f'.cs-carta.k-{c}').evaluate_all('es => es.map(e => e.dataset.carta)')
    return out

def turno(tv):
    return tv.locator('.cs-tele-eq.turno').get_attribute('class').split('eq-')[1][0]

def dar_pista(p, texto, n):
    expect(p.locator('.cs-form')).to_be_visible()
    if texto is not None: p.fill('.cs-form input[name=pista]', texto)
    p.click(f'[data-num="{n}"]'); p.click('[data-act=dar-pista]')
    expect(p.locator('.cs-form')).to_have_count(0)

def destapar(p, palabra, tv):
    p.click(f'button.cs-carta[data-carta="{palabra}"]'); p.click('[data-act=destapar]')
    expect(tv.locator(f'.cs-carta[data-carta="{palabra}"]')).to_have_class(re.compile(r'\bdest\b'))

def sin_scroll(tv):
    malo = tv.evaluate("""() => {
      const W = innerWidth, H = innerHeight, out = [];
      for (const e of document.querySelectorAll('.cs-tele *')) { const r = e.getBoundingClientRect();
        if (r.width && (r.left < -1 || r.top < -1 || r.right > W + 1 || r.bottom > H + 1)) out.push('fuera ' + e.className + ' ' + e.textContent.slice(0, 30)); }
      for (const e of document.querySelectorAll('.cs-tele .cs-carta')) if (e.scrollWidth > e.clientWidth + 1) out.push('palabra larga ' + e.dataset.carta);
      return out; }""")
    assert not malo, malo

with sync_playwright() as pw:
    br = pw.chromium.launch()
    ctx, admin, tv, P = sala(br, {'A': ['Ana', 'Beto'], 'B': ['Carla', 'Dani']})
    expect(tv.locator('.cs-grid.tele .cs-carta')).to_have_count(25)
    expect(P['Ana'].locator('.cs-rol')).to_contain_text('jefe de espías')
    expect(P['Carla'].locator('.cs-rol')).to_contain_text('jefe de espías')
    agentes = {'A': 'Beto', 'B': 'Dani'}
    jefes = {'A': 'Ana', 'B': 'Carla'}
    e = turno(tv); o = 'B' if e == 'A' else 'A'
    expect(tv.locator(f'.cs-tele-eq.eq-{e} .cs-tele-q')).to_have_text('9')
    # Los agentes no ven la clave; los jefes sí
    expect(P['Beto'].locator('.cs-carta.k-A')).to_have_count(0); expect(P['Dani'].locator('.cs-carta.k-B')).to_have_count(0)
    k = clave(P[jefes[e]]); assert len(k[e]) == 9 and len(k[o]) == 8 and len(k['N']) == 7 and len(k['X']) == 1
    assert clave(P[jefes[o]]) == k, 'los dos jefes ven la misma clave'
    P[jefes[e]].screenshot(path=f'{SHOTS}/cs-01-jefe.png', full_page=True)

    # La pista no puede ser una palabra de la mesa
    P[jefes[e]].fill('.cs-form input[name=pista]', k['N'][0].lower())
    expect(P[jefes[e]].locator('.cs-aviso')).to_be_visible(); expect(P[jefes[e]].locator('[data-act=dar-pista]')).to_be_disabled()
    dar_pista(P[jefes[e]], 'Prueba', '1')
    expect(tv.locator('.cs-pista.grande')).to_contain_text('Prueba')
    expect(P[agentes[o]].locator('button.cs-carta')).to_have_count(0)  # el rival no toca
    expect(P[jefes[e]].locator('button.cs-carta')).to_have_count(0)    # el jefe tampoco, tiene compañero
    destapar(P[agentes[e]], k[e][0], tv)
    expect(P[agentes[e]].locator('.cs-pista small')).to_have_text('quedan 1 intento')
    P[agentes[e]].screenshot(path=f'{SHOTS}/cs-02-agente.png', full_page=True)
    tv.screenshot(path=f'{SHOTS}/cs-03-tele.png'); sin_scroll(tv)
    destapar(P[agentes[e]], k[e][1], tv)  # 1+1 aciertos: turno del rival
    expect(tv.locator(f'.cs-tele-eq.eq-{o}.turno')).to_be_visible()
    expect(tv.locator(f'.cs-tele-eq.eq-{e} .cs-tele-q')).to_have_text('7')

    # El rival: civil → se acaba el turno
    P[jefes[o]].reload(); expect(P[jefes[o]].locator('.cs-carta.k-X')).to_have_count(1)  # tras recargar sigue con la clave
    dar_pista(P[jefes[o]], 'Otra', '2')
    destapar(P[agentes[o]], k['N'][0], tv)
    expect(tv.locator(f'.cs-carta[data-carta="{k["N"][0]}"]')).to_have_attribute('data-color', 'N')
    expect(tv.locator(f'.cs-tele-eq.eq-{e}.turno')).to_be_visible()
    # Regalo: el primero toca una del rival
    dar_pista(P[jefes[e]], 'Mal', '3')
    destapar(P[agentes[e]], k[o][0], tv)
    expect(tv.locator(f'.cs-tele-eq.eq-{o} .cs-tele-q')).to_have_text('7')
    # El rival acierta una y pasa
    dar_pista(P[jefes[o]], 'Bien', '3')
    destapar(P[agentes[o]], k[o][1], tv)
    P[agentes[o]].click('[data-act=pasar]')
    expect(tv.locator(f'.cs-tele-eq.eq-{e}.turno')).to_be_visible()
    expect(tv.locator('.cs-hist li')).to_have_count(4)
    # El primero termina con ∞
    dar_pista(P[jefes[e]], 'Todo', '∞')
    for w in k[e][2:]: destapar(P[agentes[e]], w, tv)
    expect(tv.locator('.cs-tele-gana')).to_contain_text(f'Gana el Equipo {e}')
    expect(tv.locator('.cs-carta.k-X')).to_have_count(1)  # al final, la clave completa en la tele
    expect(P[agentes[o]].locator('[data-gana]')).to_have_attribute('data-gana', e)
    tv.screenshot(path=f'{SHOTS}/cs-04-tele-fin.png'); sin_scroll(tv)
    P[agentes[o]].screenshot(path=f'{SHOTS}/cs-05-fin.png', full_page=True)

    # ---- Ronda 2: cambian los jefes; el asesino ----
    P['Dani'].click('[data-act=otra]')
    expect(P['Beto'].locator('.cs-rol')).to_contain_text('jefe de espías')
    expect(P['Dani'].locator('.cs-rol')).to_contain_text('jefe de espías')
    jefes = {'A': 'Beto', 'B': 'Dani'}; agentes = {'A': 'Ana', 'B': 'Carla'}
    expect(tv.locator('.cs-tele-eq.turno')).to_be_visible()
    e = turno(tv); o = 'B' if e == 'A' else 'A'
    k = clave(P[jefes[e]])
    dar_pista(P[jefes[e]], 'Peligro', '1')
    destapar(P[agentes[e]], k['X'][0], tv)
    expect(tv.locator('.cs-tele-gana')).to_contain_text(f'Gana el Equipo {o}')
    expect(tv.locator('.cs-tele-gana small')).to_contain_text('asesino')
    m = re.search(r'A (\d+)\D+(\d+) B', tv.locator('.cs-tele-pie .score').inner_text()); assert int(m[1]) + int(m[2]) == 2
    ctx.close(); print('A 4: rondas OK')

    # ---- Un móvil por equipo y pista en voz alta ----
    ctx, admin, tv, P = sala(br, {'A': ['Ana'], 'B': ['Carla']}, {'pistaEscrita': False})
    expect(tv.locator('.cs-tele-eq.turno')).to_be_visible()
    e = turno(tv); j = 'Ana' if e == 'A' else 'Carla'
    k = clave(P[j])
    expect(P[j].locator('.cs-form input[name=pista]')).to_have_count(0)
    dar_pista(P[j], None, '2')
    expect(tv.locator('.cs-pista.grande')).to_contain_text('🗣️')
    destapar(P[j], k[e][0], tv)  # el jefe solo toca lo que le dicen
    P[j].screenshot(path=f'{SHOTS}/cs-06-un-movil.png', full_page=True)
    ctx.close(); print('Un móvil por equipo: OK')

    br.close()

assert not errors, errors
print('Código Secreto: todo OK')
