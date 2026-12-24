"""Artista falso, variante «El cómplice»: el cómplice es descubierto en la 2.ª votación; luego el falso se escapa.

Uso:  npm run build && npx vite preview --port 4175
      python tests/partida_complice.py http://localhost:4175/ [carpeta_capturas]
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
    admin.locator('.room [data-opt=complice]').check()
    expect(admin.locator('.room [data-opt=complice]')).to_be_checked()
    P = {}
    for n in NAMES:
        P[n] = person(ctx, n); P[n].click('.room [data-sit=J]')
        expect(P[n].locator('.room .seat-J')).to_contain_text(n)
    admin.click('[data-act=launch]')

    M = maestro(P); ana = P[M]
    expect(ana.get_by_text('Eres el Maestro')).to_be_visible()
    ana.locator('.af-chip', has_text='Animales').click(); ana.fill('input[name=titulo]', 'Pulpo')
    ana.get_by_role('button', name='Repartir cartas').click()
    roles = {n: card_text(P[n]) for n in NAMES}
    fake = next(n for n, t in roles.items() if 'eres el artista falso' in t.lower() and n != M)
    acc = next(n for n, t in roles.items() if 'eres el cómplice' in t.lower())
    assert acc != fake and 'Pulpo' in roles[acc] and fake in roles[acc], roles[acc]
    assert acc in roles[fake] and 'Pulpo' not in roles[fake], roles[fake]
    assert fake in roles[M] and acc in roles[M], roles[M]
    P[acc].locator('.af-carta').click(); P[acc].screenshot(path=f'{SHOTS}/af-10-carta-complice.png'); P[acc].locator('.af-carta').click()
    P[fake].locator('.af-carta').click(); P[fake].screenshot(path=f'{SHOTS}/af-11-carta-falso-complice.png'); P[fake].locator('.af-carta').click()

    artists = {n: P[n] for n in NAMES if n != M}
    draw_round(artists, 8)
    inocentes = [n for n in artists if n not in (fake, acc)]
    for n in artists:
        artists[n].click(f'[data-vote="{inocentes[0] if n == fake else fake}"]')
    expect(P[fake].get_by_text('Di en voz alta')).to_be_visible()
    P[inocentes[0]].get_by_role('button', name='✓ Sí, acertado').click()
    # Segunda votación: todos menos el falso buscan al cómplice
    expect(P[inocentes[1]].get_by_text('¿Quién es el cómplice?')).to_be_visible()
    expect(P[fake].get_by_text('Los demás buscan a tu cómplice')).to_be_visible()
    assert P[inocentes[1]].locator(f'[data-vote="{fake}"]').count() == 0
    P[inocentes[1]].screenshot(path=f'{SHOTS}/af-12-buscar-complice.png')
    for n in inocentes: P[n].click(f'[data-vote="{acc}"]')
    P[acc].click(f'[data-vote="{inocentes[0]}"]')
    expect(ana.locator('.af-resultado h1')).to_have_text('¡Cómplice descubierto!')
    expect(ana.locator('.af-resultado')).to_contain_text(acc)
    for n in inocentes:
        expect(ana.locator('.af-marcador li', has_text=n).locator('b')).to_have_text('1')
    for n in (fake, acc, M):
        expect(ana.locator('.af-marcador li', has_text=n).locator('b')).to_have_text('0')
    ana.screenshot(path=f'{SHOTS}/af-13-complice-pillado.png', full_page=True)

    # Ronda 2: el falso se escapa → falso, cómplice y Maestro +2
    P[next(n for n in NAMES if n != M)].click('[data-act=siguiente]')
    M2 = maestro(P); assert M2 != M; beto = P[M2]
    expect(beto.get_by_text('Eres el Maestro')).to_be_visible()
    beto.get_by_role('button', name=re.compile('Sacar uno del mazo')).click()
    beto.get_by_role('button', name='Repartir cartas').click()
    roles = {n: card_text(P[n]) for n in NAMES}
    fake = next(n for n, t in roles.items() if 'eres el artista falso' in t.lower() and n != M2)
    acc = next(n for n, t in roles.items() if 'eres el cómplice' in t.lower())
    artists = {n: P[n] for n in NAMES if n != M2}
    draw_round(artists, 8)
    inocente = next(n for n in artists if n not in (fake, acc))
    for n in artists:
        artists[n].click(f'[data-vote="{inocente if n != inocente else acc}"]')
    expect(beto.locator('.af-resultado h1')).to_have_text('¡Se ha escapado!')
    for n in (fake, acc, M2):
        expect(beto.locator('.af-marcador li', has_text=n).locator('.af-gana')).to_have_text('+2')
    expect(beto.locator('.af-resultado .secret-word')).not_to_have_text('…')
    br.close()

print('ERRORES:', errors or 'ninguno')
print('OK cómplice')
