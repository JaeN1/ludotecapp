"""Artista falso: partida con Maestro (5 jugadores + tele), dos rondas, y reparto sin Maestro.

Uso:  npm run build && npx vite preview --port 4175
      python tests/partida_artista.py http://localhost:4175/ [carpeta_capturas]
"""
import sys, os, re
from playwright.sync_api import sync_playwright, expect

BASE = (sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:4175/') + '?demo'
SHOTS = sys.argv[2] if len(sys.argv) > 2 else 'tests/capturas'
os.makedirs(SHOTS, exist_ok=True)
errors = []
NAMES = ['Ana', 'Beto', 'Carla', 'Dani', 'Eva']

def person(ctx, name, url=BASE, vp=None):
    p = ctx.new_page()
    if vp: p.set_viewport_size(vp)
    p.on('pageerror', lambda e: errors.append(f'{name}: {e}'))
    p.goto(BASE); p.evaluate("localStorage.removeItem('biblioteca-nombre')")
    p.goto(url); p.reload()
    p.fill('input[name=name]', name); p.click('button:has-text("Entrar")')
    return p

def card_text(p):
    """Destapa la carta, la lee y la vuelve a tapar."""
    c = p.locator('.af-carta')
    expect(c).not_to_contain_text('Repartiendo')
    c.click(); t = c.inner_text(); c.click()
    return t

def stroke(p, k):
    box = p.locator('.lienzo-activo canvas').bounding_box()
    x0, y0, w = box['x'], box['y'], box['width']
    p.mouse.move(x0 + w * (0.2 + 0.07 * k), y0 + w * 0.3)
    p.mouse.down()
    for i in range(1, 12):
        p.mouse.move(x0 + w * (0.2 + 0.07 * k + 0.02 * i), y0 + w * (0.3 + 0.04 * i))
    p.mouse.up()

def draw_round(players, turns, shot=None):
    for k in range(turns):
        p = None
        for _ in range(100):
            p = next((q for q in players.values() if q.locator('.lienzo-activo').count()), None)
            if p: break
            next(iter(players.values())).wait_for_timeout(100)
        assert p, f'nadie tiene el turno {k}'
        stroke(p, k)
        if shot and k == 3: p.screenshot(path=f'{SHOTS}/af-03-mi-turno.png')
        p.click('[data-act=trazo-hecho]')
        expect(p.locator('.lienzo-activo')).to_have_count(0)

def maestro(P):
    """El Maestro sale al azar: busca a quién le ha tocado."""
    for _ in range(100):
        m = next((n for n, p in P.items() if p.get_by_text('Eres el Maestro').count()), None)
        if m: return m
        next(iter(P.values())).wait_for_timeout(100)
    raise AssertionError('nadie es el Maestro')

with sync_playwright() as pw:
    br = pw.chromium.launch()
    ctx = br.new_context(viewport={'width': 390, 'height': 844})
    admin = person(ctx, 'Org')
    admin.click('text=Iniciar sesión'); admin.fill('input[name=user]', 'org'); admin.fill('input[name=pass]', 'demo')
    admin.click('.dialog button[type=submit]'); expect(admin.locator('.badge-admin')).to_be_visible()
    admin.click('.game-open[data-juego="artista-falso"]'); admin.click('[data-open="artista-falso"]')
    code = admin.locator('.room .code').inner_text().strip()

    tv = person(ctx, 'TV salón', BASE + f'#/pantalla/{code}', vp={'width': 1280, 'height': 720})
    admin.locator('.room .screen-row button', has_text='Activar').click()
    expect(tv.locator('.board-code')).to_have_text(code)

    P = {}
    for n in NAMES:
        P[n] = person(ctx, n); P[n].click('.room [data-sit=J]')
        expect(P[n].locator('.room .seat-J')).to_contain_text(n)
    admin.click('[data-act=launch]')

    # ---- Ronda 1 (`ana` es quien salga de Maestro) ----
    M = maestro(P); ana = P[M]
    expect(ana.get_by_text('Eres el Maestro')).to_be_visible()
    expect(P[next(n for n in NAMES if n != M)].get_by_text('está eligiendo la categoría')).to_be_visible()
    expect(tv.get_by_text('está eligiendo el título')).to_be_visible()
    ana.locator('.af-chip', has_text='Animales').click()
    ana.fill('input[name=titulo]', 'León')
    ana.screenshot(path=f'{SHOTS}/af-01-maestro.png')
    ana.get_by_role('button', name='Repartir cartas').click()

    roles = {n: card_text(P[n]) for n in NAMES}
    fakes = [n for n, t in roles.items() if 'eres el artista falso' in t.lower() and n != M]
    assert len(fakes) == 1, roles
    fake = fakes[0]
    assert 'León' in roles[M] and fake in roles[M], roles[M]  # la Maestra sabe quién es
    for n in NAMES:
        if n not in (fake, M): assert 'León' in roles[n], (n, roles[n])
    assert 'León' not in roles[fake]
    expect(P[fake].locator('.af-categoria')).to_contain_text('Animales')
    P[fake].locator('.af-carta').click(); P[fake].screenshot(path=f'{SHOTS}/af-02-carta-falso.png'); P[fake].locator('.af-carta').click()

    artists = {n: P[n] for n in NAMES if n != M}
    draw_round(artists, 8, shot=True)
    tv.screenshot(path=f'{SHOTS}/af-04-tele-dibujo.png')

    # Votan todos al falso (el falso, a otro)
    others = [n for n in artists if n != fake]
    for n in artists:
        target = others[0] if n == fake else fake
        artists[n].click(f'[data-vote="{target}"]')
    expect(ana.get_by_text('¡Pillado!')).to_be_visible()
    expect(P[fake].get_by_text('Di en voz alta')).to_be_visible()
    expect(tv.get_by_text('¡Pillado!')).to_be_visible()
    P[others[0]].screenshot(path=f'{SHOTS}/af-05-validar.png')
    P[others[1]].get_by_role('button', name='✗ No').click()
    expect(ana.locator('.af-resultado h1')).to_have_text('¡Pillado!')
    expect(ana.locator('.af-resultado .secret-word')).to_have_text('León')
    for n in others:
        expect(ana.locator('.af-marcador li', has_text=n).locator('b')).to_have_text('1')
    expect(ana.locator('.af-marcador li', has_text=fake).locator('b')).to_have_text('0')
    ana.screenshot(path=f'{SHOTS}/af-06-fin-ronda.png', full_page=True)
    tv.screenshot(path=f'{SHOTS}/af-07-tele-resultado.png')

    # ---- Ronda 2 (`beto`, otro Maestro): saca el título del mazo. Nadie pilla al falso ----
    P[next(n for n in NAMES if n != M)].click('[data-act=siguiente]')
    M2 = maestro(P); assert M2 != M; beto = P[M2]
    expect(beto.get_by_text('Eres el Maestro')).to_be_visible()
    beto.get_by_role('button', name=re.compile('Sacar uno del mazo')).click()
    title2 = beto.input_value('input[name=titulo]'); assert title2
    beto.get_by_role('button', name='Repartir cartas').click()
    roles2 = {n: card_text(P[n]) for n in NAMES}
    fake2 = next(n for n, t in roles2.items() if 'eres el artista falso' in t.lower() and n != M2)
    artists2 = {n: P[n] for n in NAMES if n != M2}
    draw_round(artists2, 8)
    inocente = next(n for n in artists2 if n != fake2)
    for n in artists2:
        artists2[n].click(f'[data-vote="{inocente if n != inocente else fake2}"]')
    expect(beto.locator('.af-resultado h1')).to_have_text('¡Se ha escapado!')
    # El título lo desvela un móvil que lo conoce
    expect(beto.locator('.af-resultado .secret-word')).to_have_text(title2)
    expect(tv.locator('.af-resultado .secret-word')).to_have_text(title2)
    expect(beto.locator('.af-marcador li', has_text=M2).locator('.af-gana')).to_have_text('+2')  # Maestro
    expect(beto.locator('.af-marcador li', has_text=fake2).locator('.af-gana')).to_have_text('+2')  # falso
    tv.screenshot(path=f'{SHOTS}/af-08-tele-escapa.png')

    # ---- Otra sala: la app elige el título (sin Maestro) ----
    admin.goto(BASE + '#/'); admin.click('.game-open[data-juego="artista-falso"]'); admin.click('[data-open="artista-falso"]')
    expect(admin.locator('.room.room-open')).to_have_count(1)
    room2 = admin.locator('.room.room-open')
    room2.locator('[data-opt=autoTitulo]').check()
    room2.locator('[data-opt=mostrarCategoria]').uncheck()  # y con la categoría oculta
    expect(room2.locator('[data-opt=mostrarCategoria]')).not_to_be_checked()
    Q = {}
    for n in ['Fer', 'Gala', 'Hugo', 'Inés']:
        Q[n] = person(ctx, n); Q[n].locator('.room.room-open [data-sit=J]').click()
        expect(Q[n].locator('.room.room-open .seat-J')).to_contain_text(n)
    room2.locator('[data-act=launch]').click()
    roles3 = {n: card_text(Q[n]) for n in Q}
    f3 = [n for n, t in roles3.items() if 'eres el artista falso' in t.lower()]
    assert len(f3) == 1, roles3
    titles = {t.split('\n')[1] for n, t in roles3.items() if n not in f3}
    assert len(titles) == 1, roles3
    # Categoría oculta: nadie la ve en pantalla y el falso tampoco la tiene en su carta
    for n in Q: expect(Q[n].locator('.af-categoria')).to_have_text('Categoría oculta 🤐')
    assert 'Ni siquiera sabes la categoría' in roles3[f3[0]], roles3[f3[0]]
    Q[f3[0]].locator('.af-carta').click(); Q[f3[0]].screenshot(path=f'{SHOTS}/af-09-categoria-oculta.png'); Q[f3[0]].locator('.af-carta').click()
    draw_round(Q, 8)
    otros = [n for n in Q if n not in f3]
    for n in Q: Q[n].click(f'[data-vote="{otros[0] if n != otros[0] else otros[1]}"]')
    # Se escapa: al final se desvelan título y categoría
    expect(Q['Fer'].locator('.af-resultado .secret-word')).to_have_text(titles.pop())
    expect(Q['Fer'].locator('.af-resultado')).not_to_contain_text('Categoría: …')
    Q['Fer'].screenshot(path=f'{SHOTS}/af-09b-categoria-desvelada.png')
    br.close()

print('ERRORES:', errors or 'ninguno')
print('OK artista falso')
